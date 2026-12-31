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
process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL = 'true';
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const db = require('../database');
const { ensureStoreSchema } = require('../utils/ensureSchema');

const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;
const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
const users = {};
const made = { products: [], orders: [] };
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
  const name = `Store ${role} ${suffix}`;
  await call('/register', { method: 'POST', body: { name, email, password }, expected: 201 });
  const [[row]] = await db.query('SELECT id FROM users WHERE email=?', [email]);
  users[role] = { id: row.id, name, email };
}

async function login(email) {
  const { data } = await call('/login', { method: 'POST', body: { email, password }, expected: 200 });
  return data.token;
}

before(async () => {
  await ensureStoreSchema({ seedCatalog: true });
  await register('customer', `cust-${suffix}@example.test`);
  await register('staff', `staff-${suffix}@example.test`);
  await register('admin', `admin-${suffix}@example.test`);
  await db.query("UPDATE users SET role='staff' WHERE id=?", [users.staff.id]);
  await db.query("UPDATE users SET role='admin' WHERE id=?", [users.admin.id]);
  for (const role of Object.keys(users)) users[role].token = await login(users[role].email);
});

after(async () => {
  try {
    for (const id of made.orders) await db.query('DELETE FROM orders WHERE id=?', [id]);
    for (const id of made.products) await db.query('DELETE FROM products WHERE id=?', [id]);
    for (const u of Object.values(users)) await db.query('DELETE FROM users WHERE id=?', [u.id]);
  } finally {
    server.close();
    await db.end();
  }
});

test('public catalog, brands, health check, and role-guard signup', async () => {
  await call('/health', { expected: 200 });
  const prods = await call('/products', { expected: 200 });
  assert.ok(prods.data.length >= 10);
  const brands = await call('/brands', { expected: 200 });
  assert.ok(brands.data.length >= 4);

  const email = `public-${suffix}@example.test`;
  await call('/register', { method: 'POST', body: { name: 'Guard', email, password, role: 'admin' }, expected: 201 });
  const [[u]] = await db.query('SELECT id,role FROM users WHERE email=?', [email]);
  assert.equal(u.role, 'customer');
  users.publicSignup = { id: u.id, email };
});

test('admin & staff product CRUD and transactional order stock deduction + cancellation restore', async () => {
  const created = await call('/products', {
    method: 'POST',
    token: users.admin.token,
    body: { name: `Barbell ${suffix}`, brand: 'Rogue Fitness', category: 'Equipment', price: 250, stock: 4, size_or_spec: '20 kg', available_colors: 'Black' },
    expected: 201
  });
  const pid = created.data.id;
  made.products.push(pid);

  // Customer cannot create products
  await call('/products', {
    method: 'POST',
    token: users.customer.token,
    body: { name: 'Forbidden', brand: 'Nike', category: 'Men', price: 10, stock: 1 },
    expected: 403
  });

  // Customer orders 2 units -> stock drops from 4 to 2
  const ord = await call('/orders', {
    method: 'POST',
    token: users.customer.token,
    body: { shipping_address: 'Beirut Main St 44', items: [{ product_id: pid, quantity: 2, selected_option: '20 kg · Black' }] },
    expected: 201
  });
  made.orders.push(ord.data.id);
  const [[afterOrder]] = await db.query('SELECT stock FROM products WHERE id=?', [pid]);
  assert.equal(afterOrder.stock, 2);

  // Ordering 5 units exceeds remaining stock (409)
  await call('/orders', {
    method: 'POST',
    token: users.customer.token,
    body: { shipping_address: 'Beirut Main St 44', items: [{ product_id: pid, quantity: 5 }] },
    expected: 409
  });

  // Customer cancels Pending order -> stock restored to 4
  await call(`/orders/${ord.data.id}/status`, {
    method: 'PUT',
    token: users.customer.token,
    body: { status: 'Cancelled' },
    expected: 200
  });
  const [[afterCancel]] = await db.query('SELECT stock FROM products WHERE id=?', [pid]);
  assert.equal(afterCancel.stock, 4);
});
