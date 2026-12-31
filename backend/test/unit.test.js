process.env.JWT_SECRET = process.env.JWT_SECRET || 'unit-test-secret-only';

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const validate = require('../utils/validate');
const notify = require('../utils/notify');
const { normalizeRole } = require('../middleware/auth');
const rules = require('../controllers/permissions');
const db = require('../database');
const app = require('../app');

const originalQuery = db.query.bind(db);
const originalGetConnection = db.getConnection.bind(db);
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;

const TOKENS = {
  customer: jwt.sign({ id: 10 }, process.env.JWT_SECRET, { expiresIn: '1h' }),
  staff: jwt.sign({ id: 20 }, process.env.JWT_SECRET, { expiresIn: '1h' }),
  admin: jwt.sign({ id: 30 }, process.env.JWT_SECRET, { expiresIn: '1h' })
};

const USERS = {
  10: { id: 10, name: 'Sara Customer', email: 'sara@test.local', role: 'customer', phone: null, address: 'Beirut' },
  20: { id: 20, name: 'Maya Staff', email: 'maya@test.local', role: 'staff', phone: null, address: null },
  30: { id: 30, name: 'Admin User', email: 'admin@test.local', role: 'admin', phone: null, address: null }
};

function stubDb(handler) {
  db.query = async (sql, params) => {
    if (sql.includes('SELECT id,name,email,role,phone,address FROM users WHERE id=?')) {
      const u = USERS[params[0]];
      return [u ? [u] : []];
    }
    return handler ? handler(sql, params) : [[]];
  };
}

after(async () => {
  db.query = originalQuery;
  db.getConnection = originalGetConnection;
  await new Promise(resolve => server.close(resolve));
  await db.end().catch(() => {});
});

test('validation helpers normalize emails and enforce strong passwords', () => {
  assert.equal(validate.normalizeEmail('  Alex@Example.COM  '), 'alex@example.com');
  assert.equal(validate.isValidEmail('alex@example.com'), true);
  assert.equal(validate.isValidEmail('bad-email'), false);
  assert.equal(validate.isValidPassword('StrongPass!1'), true);
  assert.equal(validate.isValidPassword('Short!1A'), false);
  assert.equal(validate.isValidPassword('lowercase!123'), false);
  assert.equal(validate.isValidPassword('NoSymbol1234'), false);
  assert.equal(normalizeRole('member'), 'customer');
  assert.equal(normalizeRole('trainer'), 'staff');
  assert.equal(normalizeRole('admin'), 'admin');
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

test('RBAC permissions matrix enforces customer, staff, and admin boundaries', () => {
  assert.equal(rules.users.customer[0], 'ru');
  assert.equal(rules.users.customer[1], 'id=?');
  assert.ok(!rules.users.customer[2].includes('role'));

  assert.equal(rules.products.customer[0], 'r');
  assert.equal(rules.products.staff[0], 'crud');
  assert.equal(rules.products.admin[0], 'crud');
  assert.ok(rules.products.admin[2].includes('available_colors'));

  assert.equal(rules.orders.customer[1], 'customer_id=?');
  assert.equal(rules.product_reviews.customer[0], 'crud');
});

test('HTTP security headers, Bearer auth, malformed JSON, and /api/health work cleanly', async () => {
  const unauth = await fetch(`${base}/me`);
  assert.equal(unauth.status, 401);
  assert.equal(unauth.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(unauth.headers.get('x-frame-options'), 'DENY');

  const nonBearer = await fetch(`${base}/me`, { headers: { authorization: `Token ${TOKENS.customer}` } });
  assert.equal(nonBearer.status, 401);

  const badJson = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{broken'
  });
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error, 'Invalid JSON payload');

  db.query = async () => [[{ 1: 1 }]];
  const okHealth = await fetch(`${base}/health`);
  assert.equal(okHealth.status, 200);
  assert.deepEqual(await okHealth.json(), { status: 'ok', database: 'connected' });

  db.query = async () => {
    const err = new Error('Access denied');
    err.code = 'ER_ACCESS_DENIED_ERROR';
    err.sqlState = '28000';
    throw err;
  };
  const downHealth = await fetch(`${base}/health`);
  assert.equal(downHealth.status, 503);
  const productsErr = await fetch(`${base}/products`);
  assert.equal(productsErr.status, 500);
  assert.deepEqual(await productsErr.json(), { error: 'Server error' });

  db.query = originalQuery;
});

test('product and review CRUD validate categories, prices, stock, ratings, and IDs', async () => {
  stubDb(async (sql) => {
    if (sql.includes('SELECT 1 FROM products WHERE id=?')) return [[{ 1: 1 }]];
    return [{ affectedRows: 1, insertId: 55 }];
  });

  // Customer cannot create products (403)
  const forbiddenProd = await fetch(`${base}/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.customer}` },
    body: JSON.stringify({ name: 'Test', brand: 'Nike', category: 'Men', price: 40, stock: 5 })
  });
  assert.equal(forbiddenProd.status, 403);

  // Invalid category rejected
  const badCat = await fetch(`${base}/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ name: 'Test', brand: 'Nike', category: 'InvalidCat', price: 40, stock: 5 })
  });
  assert.equal(badCat.status, 400);

  // Negative stock rejected
  const badStock = await fetch(`${base}/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.staff}` },
    body: JSON.stringify({ name: 'Test', brand: 'Nike', category: 'Women', price: 40, stock: -2 })
  });
  assert.equal(badStock.status, 400);

  // Valid Machines product created by staff
  const okProd = await fetch(`${base}/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.staff}` },
    body: JSON.stringify({ name: 'Pro Cable Tower', brand: 'Technogym', category: 'Machines', price: 1990, stock: 3, available_colors: 'Matte Black' })
  });
  assert.equal(okProd.status, 201);

  // Invalid review rating (>5) rejected
  const badRating = await fetch(`${base}/product_reviews`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.customer}` },
    body: JSON.stringify({ product_id: 1, rating: 7, comment: 'Too high' })
  });
  assert.equal(badRating.status, 400);

  // Non-integer record ID rejected
  const badId = await fetch(`${base}/products/not-a-number`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.admin}` },
    body: JSON.stringify({ stock: 10 })
  });
  assert.equal(badId.status, 400);

  // Admin cannot self-delete or demote self
  const selfDel = await fetch(`${base}/users/30`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TOKENS.admin}` }
  });
  assert.equal(selfDel.status, 400);

  db.query = originalQuery;
});

test('POST /api/orders validates address, cart items, and enforces atomic stock checks (409)', async () => {
  stubDb();

  // Short address rejected
  const badAddr = await fetch(`${base}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.customer}` },
    body: JSON.stringify({ shipping_address: 'Hi', items: [{ product_id: 1, quantity: 1 }] })
  });
  assert.equal(badAddr.status, 400);

  // Empty cart rejected
  const emptyCart = await fetch(`${base}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.customer}` },
    body: JSON.stringify({ shipping_address: 'Hamra Street, Beirut', items: [] })
  });
  assert.equal(emptyCart.status, 400);

  // Insufficient stock returns 409 Conflict and rolls back transaction
  let rolledBack = false;
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    query: async (sql) => {
      if (sql.includes('FROM products WHERE id IN')) {
        return [[{ id: 1, name: 'Metcon 9', brand: 'Nike', price: '149.99', stock: 1 }]];
      }
      return [[]];
    },
    commit: async () => {},
    rollback: async () => { rolledBack = true; },
    release: () => {}
  });

  const outOfStock = await fetch(`${base}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKENS.customer}` },
    body: JSON.stringify({
      shipping_address: 'Hamra Street, Beirut',
      items: [{ product_id: 1, quantity: 5, selected_option: 'EU 42 · Black' }]
    })
  });
  assert.equal(outOfStock.status, 409);
  assert.equal(rolledBack, true);

  // Guest checkout works without JWT token and saves customer_id=NULL, is_guest=1
  let guestInserted = null;
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    query: async (sql, params) => {
      if (sql.includes('FROM products WHERE id IN')) {
        return [[{ id: 1, name: 'Metcon 9', brand: 'Nike', price: '149.99', stock: 5 }]];
      }
      if (sql.startsWith('INSERT INTO orders')) {
        guestInserted = params;
        return [{ insertId: 77 }];
      }
      return [{ affectedRows: 1 }];
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });
  const guestOrder = await fetch(`${base}/orders/guest`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      shipping_address: 'Beirut Guest St 12',
      items: [{ product_id: 1, quantity: 1, selected_option: 'EU 42 · Black' }]
    })
  });
  assert.equal(guestOrder.status, 201);
  const guestBody = await guestOrder.json();
  assert.equal(guestBody.is_guest, true);
  assert.equal(guestInserted[0], null); // customer_id is NULL
  assert.equal(guestInserted[1], 1);    // is_guest is 1

  db.getConnection = originalGetConnection;
  db.query = originalQuery;
});

test('auth rate limiter enforces 429 outside test mode and notify() no-ops safely when unconfigured', async () => {
  const createRateLimiter = require('../middleware/rateLimit');
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
    let calls = 0;
    let code = 200;
    const req = { ip: '198.51.100.7' };
    const res = { setHeader() {}, status(c) { code = c; return { json() {} }; } };
    limiter(req, res, () => { calls++; });
    limiter(req, res, () => { calls++; });
    limiter(req, res, () => { calls++; });
    assert.equal(calls, 2);
    assert.equal(code, 429);
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
  }

  const prevBrevo = process.env.BREVO_API_KEY;
  const prevTwilio = process.env.TWILIO_SID;
  delete process.env.BREVO_API_KEY;
  delete process.env.TWILIO_SID;
  try {
    await notify(10, 'Order #1 shipped');
  } finally {
    if (prevBrevo !== undefined) process.env.BREVO_API_KEY = prevBrevo;
    if (prevTwilio !== undefined) process.env.TWILIO_SID = prevTwilio;
  }
});
