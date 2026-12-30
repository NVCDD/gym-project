const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.test') });

const required = ['TEST_DB_HOST', 'TEST_DB_NAME', 'TEST_DB_USER', 'TEST_DB_PASSWORD', 'JWT_SECRET'];
const missing = required.filter(k => !process.env[k]);
if (missing.length) throw new Error(`Integration tests require ${missing.join(', ')} in backend/.env.test`);
if (!/_test$/i.test(process.env.TEST_DB_NAME)) throw new Error('Refusing test writes: TEST_DB_NAME must end in _test');
if (!['127.0.0.1', 'localhost', '::1'].includes(process.env.TEST_DB_HOST.toLowerCase())) throw new Error('Integration tests are restricted to a local database host');
if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run integration tests in production mode');

process.env.DB_HOST = process.env.TEST_DB_HOST;
process.env.DB_PORT = process.env.TEST_DB_PORT || '3306';
process.env.DB_NAME = process.env.TEST_DB_NAME;
process.env.DB_USER = process.env.TEST_DB_USER;
process.env.DB_PASSWORD = process.env.TEST_DB_PASSWORD;
process.env.DB_SSL = 'false';
// MySQL 8's default auth plugin needs key retrieval when connecting without TLS.
// This suite enforces loopback-only DB hosts above, so the key is never fetched remotely.
process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL = 'true';
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const db = require('../database');
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;
const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
const users = {};
const made = { plans: [], exercises: [], workouts: [], memberships: [], progress: [] };
const password = 'TestPass!426';

async function call(route, { method = 'GET', token, body, expected } = {}) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (expected !== undefined) assert.equal(response.status, expected, `${method} ${route}: ${JSON.stringify(data)}`);
  return { response, data };
}

async function register(role, email) {
  const name = `Integration ${role} ${suffix}`;
  const r = await call('/register', { method: 'POST', body: { name, email, password }, expected: 201 });
  const [[row]] = await db.query('SELECT id FROM users WHERE email=?', [email]);
  assert.ok(row?.id, 'signup persisted a user row');
  users[role] = { id: row.id, name, email };
  return r;
}
async function login(email) {
  const { data } = await call('/login', { method: 'POST', body: { email, password }, expected: 200 });
  assert.equal(typeof data.token, 'string');
  return data.token;
}

before(async () => {
  await db.query('SELECT 1');
  await register('member', `member-${suffix}@example.test`);
  await register('trainer', `trainer-${suffix}@example.test`);
  await register('admin', `admin-${suffix}@example.test`);
  await db.query("UPDATE users SET role='trainer' WHERE id=?", [users.trainer.id]);
  await db.query("UPDATE users SET role='admin' WHERE id=?", [users.admin.id]);
  await db.query('UPDATE users SET trainer_id=? WHERE id=?', [users.trainer.id, users.member.id]);
  for (const role of Object.keys(users)) users[role].token = await login(users[role].email);
});

after(async () => {
  try {
    if (users.admin) {
      for (const id of made.memberships) await db.query('DELETE FROM memberships WHERE id=?', [id]);
      for (const id of made.progress) await db.query('DELETE FROM progress WHERE id=?', [id]);
      for (const id of made.workouts) await db.query('DELETE FROM workout_plans WHERE id=?', [id]);
      for (const id of made.exercises) await db.query('DELETE FROM exercises WHERE id=?', [id]);
      for (const id of made.plans) await db.query('DELETE FROM membership_plans WHERE id=?', [id]);
      for (const user of Object.values(users)) await db.query('DELETE FROM users WHERE id=?', [user.id]);
    }
  } finally {
    server.close();
    await db.end();
  }
});

test('signup validates inputs and never accepts a public role escalation', async () => {
  const email = `public-${suffix}@example.test`;
  await call('/register', { method: 'POST', body: { name: 'Role guard', email, password, role: 'admin' }, expected: 201 });
  const [[user]] = await db.query('SELECT role FROM users WHERE email=?', [email]);
  assert.equal(user.role, 'member');
  const [[created]] = await db.query('SELECT id FROM users WHERE email=?', [email]);
  users.publicSignup = { id: created.id, email };
  await call('/register', { method: 'POST', body: { name: '', email: 'bad', password: 'weak' }, expected: 400 });
  await call('/register', { method: 'POST', body: { name: 'Too short', email: `short-${suffix}@example.test`, password: 'Abcdef!8' }, expected: 400 });
  await call('/register', { method: 'POST', body: { name: 'Duplicate', email, password }, expected: 400 });
});

test('login, valid token, invalid token, and unauthenticated access', async () => {
  const token = await login(users.member.email);
  const me = await call('/me', { token, expected: 200 });
  assert.equal(me.data.id, users.member.id);
  assert.equal(me.data.role, 'member');
  await call('/me', { token: 'not-a-valid-token', expected: 401 });
  await call('/me', { expected: 401 });
  await call('/login', { method: 'POST', body: { email: users.member.email, password: 'WrongPass!426' }, expected: 401 });
});

test('member can CRUD only own progress; invalid values fail and others remain forbidden', async () => {
  const token = users.member.token;
  const create = await call('/progress', { method: 'POST', token, body: { weight_kg: 70, recorded_on: '2026-12-01', note: 'integration' }, expected: 201 });
  const id = create.data.id; made.progress.push(id);
  const listed = await call('/progress', { token, expected: 200 });
  assert.ok(listed.data.some(row => row.id === id));
  await call(`/progress/${id}`, { method: 'PUT', token, body: { weight_kg: 69.5 }, expected: 200 });
  const otherToken = await login(users.publicSignup.email);
  const other = await call('/progress', { method: 'POST', token: otherToken, body: { weight_kg: 81, recorded_on: '2026-12-02', note: 'other member fixture' }, expected: 201 });
  made.progress.push(other.data.id);
  assert.ok(!(await call('/progress', { token, expected: 200 })).data.some(row => row.id === other.data.id));
  await call(`/progress/${other.data.id}`, { method: 'PUT', token, body: { weight_kg: 1 }, expected: 404 });
  await call('/progress', { method: 'POST', token, body: { weight_kg: -1, recorded_on: '2026-12-01' }, expected: 400 });
  await call(`/progress/${id}`, { method: 'DELETE', token, expected: 200 });
  made.progress = made.progress.filter(x => x !== id);
  await call('/users', { method: 'POST', token, body: { name: 'Escalation', email: `no-${suffix}@example.test`, password }, expected: 403 });
  await call('/exercises', { method: 'POST', token, body: { name: `member-${suffix}` }, expected: 403 });
});

test('trainer permissions, CRUD, and workout-plan relationships', async () => {
  const token = users.trainer.token;
  const members = await call('/users', { token, expected: 200 });
  assert.ok(members.data.some(row => row.id === users.member.id));
  assert.ok(!members.data.some(row => row.id === users.publicSignup.id));
  await call('/users', { method: 'POST', token, body: { name: 'Forbidden', email: `trainer-no-${suffix}@example.test`, password }, expected: 403 });
  const workout = await call('/workout_plans', { method: 'POST', token, body: { title: `Test plan ${suffix}`, notes: 'suite' }, expected: 201 });
  made.workouts.push(workout.data.id);
  const exercise = await call('/exercises', { method: 'POST', token, body: { name: `Test exercise ${suffix}`, instructions: 'safe test fixture' }, expected: 201 });
  made.exercises.push(exercise.data.id);
  const relation = await call('/workout_plan_exercises', { method: 'POST', token, body: { workout_plan_id: workout.data.id, exercise_id: exercise.data.id, sets: 3, reps: 8 }, expected: 201 });
  const [[joined]] = await db.query('SELECT p.trainer_id,e.name,x.sets FROM workout_plan_exercises x JOIN workout_plans p ON p.id=x.workout_plan_id JOIN exercises e ON e.id=x.exercise_id WHERE x.id=?', [relation.data.id]);
  assert.equal(joined.trainer_id, users.trainer.id);
  assert.equal(joined.name, `Test exercise ${suffix}`);
  assert.equal(joined.sets, 3);
  await call(`/workout_plans/${workout.data.id}`, { method: 'PUT', token, body: { title: `Updated ${suffix}` }, expected: 200 });
  await call(`/workout_plans/${workout.data.id}`, { method: 'DELETE', token, expected: 200 });
  made.workouts = made.workouts.filter(x => x !== workout.data.id);
  await call('/membership_plans', { method: 'POST', token, body: { name: `trainer-${suffix}`, price: 4, duration_days: 3 }, expected: 403 });
});

test('admin CRUD and membership foreign-key relationships', async () => {
  const token = users.admin.token;
  const allUsers = await call('/users', { token, expected: 200 });
  assert.ok(allUsers.data.some(row => row.id === users.member.id));
  const plan = await call('/membership_plans', { method: 'POST', token, body: { name: `Integration ${suffix}`, price: 12, duration_days: 30, description: 'suite fixture' }, expected: 201 });
  made.plans.push(plan.data.id);
  const membership = await call('/memberships', { method: 'POST', token, body: { member_id: users.member.id, plan_id: plan.data.id, start_date: '2026-12-01', end_date: '2027-01-01' }, expected: 201 });
  made.memberships.push(membership.data.id);
  const [[joined]] = await db.query('SELECT m.member_id,p.name FROM memberships m JOIN membership_plans p ON p.id=m.plan_id WHERE m.id=?', [membership.data.id]);
  assert.equal(joined.member_id, users.member.id);
  assert.equal(joined.name, `Integration ${suffix}`);
  const changed = `Changed ${suffix}`;
  await call(`/membership_plans/${plan.data.id}`, { method: 'PUT', token, body: { name: changed }, expected: 200 });
  const list = await call('/membership_plans', { token, expected: 200 });
  assert.ok(list.data.some(row => row.id === plan.data.id && row.name === changed));
  await call(`/memberships/${membership.data.id}`, { method: 'PUT', token, body: { status: 'Cancelled' }, expected: 200 });
  await call(`/membership_plans/${plan.data.id}`, { method: 'DELETE', token, expected: 400 });
  await call('/membership_plans', { method: 'POST', token, body: { name: `invalid-${suffix}`, price: -5, duration_days: 10 }, expected: 400 });
});

test('health check and transactional 60-minute trainer booking conflict detection', async () => {
  const health = await call('/health', { expected: 200 });
  assert.equal(health.data.status, 'ok');
  assert.equal(health.data.database, 'connected');

  const futureSlot = '2028-06-15 10:00:00';
  const overlapSlot = '2028-06-15 10:30:00';
  const created = await call('/training_sessions', {
    method: 'POST',
    token: users.member.token,
    body: { starts_at: futureSlot },
    expected: 201
  });
  await call('/training_sessions', {
    method: 'POST',
    token: users.member.token,
    body: { starts_at: overlapSlot },
    expected: 409
  });
  await call(`/training_sessions/${created.data.id}`, {
    method: 'PUT',
    token: users.trainer.token,
    body: { status: 'Accepted' },
    expected: 200
  });
  await call(`/training_sessions/${created.data.id}`, {
    method: 'DELETE',
    token: users.member.token,
    expected: 200
  });
});
