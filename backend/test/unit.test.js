process.env.JWT_SECRET = process.env.JWT_SECRET || 'unit-test-secret-only';

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const validate = require('../utils/validate');
const notify = require('../utils/notify');
const rules = require('../controllers/permissions');
const db = require('../database');
const app = require('../app');

const originalQuery = db.query.bind(db);
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;

const TOKENS = {
  member: jwt.sign({ id: 10 }, process.env.JWT_SECRET, { expiresIn: '1h' }),
  trainer: jwt.sign({ id: 20 }, process.env.JWT_SECRET, { expiresIn: '1h' }),
  admin: jwt.sign({ id: 30 }, process.env.JWT_SECRET, { expiresIn: '1h' })
};

const USERS = {
  10: { id: 10, name: 'Sara Member', role: 'member', trainer_id: 20 },
  20: { id: 20, name: 'Alex Trainer', role: 'trainer', trainer_id: null },
  30: { id: 30, name: 'Admin User', role: 'admin', trainer_id: null }
};

function stubDb(handler) {
  db.query = async (sql, params) => {
    if (sql.includes('SELECT id,name,role,trainer_id FROM users WHERE id=?')) {
      const u = USERS[params[0]];
      return [u ? [u] : []];
    }
    return handler ? handler(sql, params) : [[]];
  };
}

after(async () => {
  db.query = originalQuery;
  await new Promise(resolve => server.close(resolve));
  await db.end().catch(() => {});
});

test('validation helpers normalize emails and enforce strong passwords and datetimes', () => {
  assert.equal(validate.normalizeEmail('  Alex@Example.COM  '), 'alex@example.com');
  assert.equal(validate.isValidEmail('alex@example.com'), true);
  assert.equal(validate.isValidEmail('not-an-email'), false);

  assert.equal(validate.isValidPassword('StrongPass!1'), true);
  assert.equal(validate.isValidPassword('Short!1A'), false); // 8 chars (needs 9+)
  assert.equal(validate.isValidPassword('lowercase!123'), false); // missing uppercase
  assert.equal(validate.isValidPassword('NoSymbol1234'), false); // missing symbol

  assert.equal(validate.normalizeDateTime('2027-01-15T14:30'), '2027-01-15 14:30:00');
  assert.equal(validate.normalizeDateTime('2027-01-15 14:30:45'), '2027-01-15 14:30:45');
  assert.equal(validate.normalizeDateTime('not-a-date'), null);
});

test('SQL error classifier distinguishes client constraint errors (400) from DB/auth failures (500)', () => {
  assert.equal(app.isClientSqlError({ code: 'ER_DUP_ENTRY', sqlState: '23000' }), true);
  assert.equal(app.isClientSqlError({ code: 'ER_CHECK_CONSTRAINT_VIOLATED', sqlState: 'HY000' }), true);
  assert.equal(app.isClientSqlError({ code: 'ER_NO_REFERENCED_ROW_2', sqlState: '23000' }), true);
  assert.equal(app.isClientSqlError({ sqlState: '22003' }), true);

  assert.equal(app.isClientSqlError({ code: 'ER_ACCESS_DENIED_ERROR', sqlState: '28000' }), false);
  assert.equal(app.isClientSqlError({ code: 'ER_BAD_DB_ERROR', sqlState: '42000' }), false);
  assert.equal(app.isClientSqlError({ code: 'ER_NO_SUCH_TABLE', sqlState: '42S02' }), false);
  assert.equal(app.isClientSqlError({ code: 'ECONNREFUSED' }), false);
});

test('RBAC permissions matrix restricts roles properly', () => {
  assert.equal(rules.users.member[0], 'ru');
  assert.equal(rules.users.member[1], 'id=?');
  assert.ok(!rules.users.member[2].includes('role'));

  assert.equal(rules.users.trainer[0], 'r');
  assert.equal(rules.users.trainer[1], 'trainer_id=?');

  assert.equal(rules.users.admin[0], 'crud');
  assert.ok(rules.memberships.admin[2].includes('status'));
  assert.ok(rules.payments.admin[2].includes('status'));
  assert.equal(rules.membership_plans.member[0], 'r');
});

test('HTTP endpoints enforce security headers, Bearer auth, and malformed JSON handling', async () => {
  const unauth = await fetch(`${base}/me`);
  assert.equal(unauth.status, 401);
  assert.equal(unauth.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(unauth.headers.get('x-frame-options'), 'DENY');

  // Non-Bearer scheme must be rejected
  const nonBearer = await fetch(`${base}/me`, {
    headers: { authorization: `Token ${TOKENS.member}` }
  });
  assert.equal(nonBearer.status, 401);

  const badJson = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{invalid-json'
  });
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error, 'Invalid JSON payload');
});

test('GET /api/health reports connected (200) and disconnected (503) without leaking secrets', async () => {
  db.query = async () => [[{ 1: 1 }]];
  const ok = await fetch(`${base}/health`);
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { status: 'ok', database: 'connected' });

  db.query = async () => {
    const err = new Error("Access denied for user 'root'@'localhost' (using password: YES)");
    err.code = 'ER_ACCESS_DENIED_ERROR';
    err.sqlState = '28000';
    throw err;
  };
  const down = await fetch(`${base}/health`);
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), { status: 'error', database: 'disconnected' });

  const plansErr = await fetch(`${base}/plans`);
  assert.equal(plansErr.status, 500);
  assert.deepEqual(await plansErr.json(), { error: 'Server error' });

  db.query = originalQuery;
});

test('CRUD enforces strict record IDs, numeric/integer bounds, date ranges, and enums', async () => {
  stubDb(async () => [{ affectedRows: 1, insertId: 99 }]);

  // Invalid record IDs on PUT and DELETE
  const badPutId = await fetch(`${base}/progress/abc`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.member}` },
    body: JSON.stringify({ weight_kg: 70 })
  });
  assert.equal(badPutId.status, 400);
  assert.equal((await badPutId.json()).error, 'Invalid record ID');

  const badDelId = await fetch(`${base}/progress/0`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TOKENS.member}` }
  });
  assert.equal(badDelId.status, 400);

  // Fractional sets rejected
  const badSets = await fetch(`${base}/workout_plan_exercises`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.trainer}` },
    body: JSON.stringify({ workout_plan_id: 1, exercise_id: 1, sets: 3.5, reps: 10 })
  });
  assert.equal(badSets.status, 400);

  // End date before start date rejected
  const badDates = await fetch(`${base}/memberships`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ member_id: 10, plan_id: 1, start_date: '2026-12-10', end_date: '2026-12-01' })
  });
  assert.equal(badDates.status, 400);
  assert.match((await badDates.json()).error, /End date/);

  // Invalid status enum rejected
  const badStatus = await fetch(`${base}/memberships/5`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ status: 'Expired' })
  });
  assert.equal(badStatus.status, 400);

  // Valid admin status update succeeds
  const okStatus = await fetch(`${base}/memberships/5`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ status: 'Cancelled' })
  });
  assert.equal(okStatus.status, 200);

  // Blank workout plan title rejected
  const blankTitle = await fetch(`${base}/workout_plans`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.trainer}` },
    body: JSON.stringify({ title: '   ', notes: 'test' })
  });
  assert.equal(blankTitle.status, 400);

  // Partial membership end_date update before existing start_date rejected
  stubDb(async (sql) => {
    if (sql.includes('SELECT start_date,end_date FROM memberships')) {
      return [[{ start_date: '2026-12-15', end_date: '2027-01-15' }]];
    }
    return [{ affectedRows: 1 }];
  });
  const badPartialDate = await fetch(`${base}/memberships/5`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ end_date: '2026-12-01' })
  });
  assert.equal(badPartialDate.status, 400);
  assert.match((await badPartialDate.json()).error, /End date/);

  // Self-trainer assignment rejected
  stubDb(async (sql) => {
    if (sql.includes('SELECT 1 FROM users WHERE id=? AND role=?')) return [[{ 1: 1 }]];
    return [{ affectedRows: 1 }];
  });
  const selfTrainer = await fetch(`${base}/users/20`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ trainer_id: 20 })
  });
  assert.equal(selfTrainer.status, 400);
  assert.match((await selfTrainer.json()).error, /own trainer/);

  db.query = originalQuery;
});

test('auth rate limiter enforces 429 when max attempts exceeded outside test mode', () => {
  const createRateLimiter = require('../middleware/rateLimit');
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
    let nextCalls = 0;
    let statusCode = 200;
    let retryAfter = null;
    const req = { ip: '192.0.2.10' };
    const res = {
      setHeader(k, v) { if (k === 'Retry-After') retryAfter = v; },
      status(code) { statusCode = code; return { json: () => {} }; }
    };
    limiter(req, res, () => { nextCalls++; });
    limiter(req, res, () => { nextCalls++; });
    limiter(req, res, () => { nextCalls++; });
    assert.equal(nextCalls, 2);
    assert.equal(statusCode, 429);
    assert.ok(Number(retryAfter) >= 1);
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
  }
});

test('role boundaries block privilege escalation, self-delete, and unconfigured providers gracefully', async () => {
  stubDb(async (sql, params) => {
    if (sql.startsWith('INSERT INTO workout_plans')) {
      assert.equal(params[0].trainer_id, 20);
      return [{ insertId: 7 }];
    }
    return [[]];
  });

  // Member cannot access unknown resource or create membership plans
  const unknownRes = await fetch(`${base}/unknown_table`, {
    headers: { authorization: `Bearer ${TOKENS.member}` }
  });
  assert.equal(unknownRes.status, 403);

  const memberCreatePlan = await fetch(`${base}/membership_plans`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.member}` },
    body: JSON.stringify({ name: 'Hack', price: 0, duration_days: 30 })
  });
  assert.equal(memberCreatePlan.status, 403);

  // Legacy subscribe returns 410 Gone for members
  const subscribe = await fetch(`${base}/subscribe`, {
    method: 'POST',
    headers: { authorization: `Bearer ${TOKENS.member}` }
  });
  assert.equal(subscribe.status, 410);

  // Trainer creates own workout plan (trainer_id forced from JWT/DB user)
  const trainerPlan = await fetch(`${base}/workout_plans`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.trainer}` },
    body: JSON.stringify({ title: 'Upper Body', notes: 'Focus on form' })
  });
  assert.equal(trainerPlan.status, 201);

  // Admin cannot change own role or delete self
  const selfRole = await fetch(`${base}/users/30`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ role: 'member' })
  });
  assert.equal(selfRole.status, 400);

  const selfDelete = await fetch(`${base}/users/30`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TOKENS.admin}` }
  });
  assert.equal(selfDelete.status, 400);

  // Unconfigured password recovery and Stripe checkout fail cleanly with 503
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevStripe = process.env.STRIPE_SECRET_KEY;
  delete process.env.BREVO_API_KEY;
  delete process.env.STRIPE_SECRET_KEY;
  try {
    const resetReq = await fetch(`${base}/password-reset/request`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com' })
    });
    assert.equal(resetReq.status, 503);

    const checkoutReq = await fetch(`${base}/checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.member}` },
      body: JSON.stringify({ plan_id: 1 })
    });
    assert.equal(checkoutReq.status, 503);

    // notify() returns cleanly without querying DB when no provider keys are set
    await notify(10, 'Test message');
  } finally {
    if (prevBrevo !== undefined) process.env.BREVO_API_KEY = prevBrevo;
    if (prevStripe !== undefined) process.env.STRIPE_SECRET_KEY = prevStripe;
  }

  db.query = originalQuery;
});
