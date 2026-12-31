const bcrypt = require('bcryptjs');
const db = require('../database');
const notify = require('../utils/notify');
const rules = require('./permissions');
const { fail } = require('../middleware/auth');
const {
  normalizeEmail,
  isValidEmail,
  isValidPassword,
  PASSWORD_MESSAGE
} = require('../utils/validate');

const ENUMS = {
  users: { role: ['customer', 'staff', 'admin'] },
  products: { category: ['Men', 'Women', 'Machines', 'Equipment', 'Footwear', 'Accessories'] },
  orders: { status: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] }
};

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw fail(400, 'Invalid record ID');
  return id;
}

function allow(req, action) {
  const table = req.params.resource;
  const rule = Object.hasOwn(rules, table) && rules[table][req.user.role];
  if (!rule || !rule[0].includes(action)) throw fail(403, 'Not allowed');
  const [, where, fields] = rule;
  return { table, where, fields, ids: (where.match(/\?/g) || []).map(() => req.user.id) };
}

async function exists(sql, params, message) {
  const [rows] = await db.query(sql, params);
  if (!rows.length) throw fail(400, message);
}

async function clean(req, table, fields) {
  const body = req.body || {};
  const data = {};

  for (const f of fields) {
    const v = body[f];
    if (v === undefined) continue;
    if (v !== null && !['string', 'number', 'boolean'].includes(typeof v)) throw fail(400, 'Invalid value');
    if (typeof v === 'boolean') {
      data[f] = v ? 1 : 0;
    } else if (typeof v === 'string') {
      const trimmed = f === 'password' ? v : v.trim();
      data[f] = trimmed === '' ? null : trimmed;
    } else {
      data[f] = v;
    }
  }

  if (data.password !== undefined) {
    if (data.password) {
      if (!isValidPassword(data.password)) throw fail(400, PASSWORD_MESSAGE);
      data.password_hash = await bcrypt.hash(String(data.password), 10);
    }
    delete data.password;
  }

  if (data.email !== undefined) {
    const cleanEmail = normalizeEmail(data.email);
    if (!isValidEmail(cleanEmail)) throw fail(400, 'Enter a valid email');
    data.email = cleanEmail;
  }

  if (data.name !== undefined && ['users', 'products'].includes(table) && !data.name) {
    throw fail(400, 'Enter a name');
  }
  if (data.brand !== undefined && table === 'products' && !data.brand) {
    throw fail(400, 'Enter a brand name');
  }

  const tableEnums = ENUMS[table] || {};
  for (const [field, allowed] of Object.entries(tableEnums)) {
    if (data[field] !== undefined && data[field] !== null && !allowed.includes(data[field])) {
      throw fail(400, `Choose a valid ${field}: ${allowed.join(', ')}`);
    }
  }

  if (data.price !== undefined && data.price !== null) {
    const n = Number(data.price);
    if (!Number.isFinite(n) || n < 0) throw fail(400, 'Price cannot be negative');
    data.price = Number(n.toFixed(2));
  }

  if (data.stock !== undefined && data.stock !== null) {
    const n = Number(data.stock);
    if (!Number.isInteger(n) || n < 0) throw fail(400, 'Stock must be a whole number (0 or higher)');
    data.stock = n;
  }

  if (data.featured !== undefined && data.featured !== null) {
    const n = Number(data.featured);
    if (![0, 1].includes(n)) throw fail(400, 'Featured must be 0 or 1');
    data.featured = n;
  }

  if (data.rating !== undefined && data.rating !== null) {
    const n = Number(data.rating);
    if (!Number.isInteger(n) || n < 1 || n > 5) throw fail(400, 'Rating must be a whole number between 1 and 5');
    data.rating = n;
  }

  if (data.product_id) {
    await exists('SELECT 1 FROM products WHERE id=?', [data.product_id], 'Choose a valid product');
  }

  return data;
}

exports.list = async (req, res) => {
  const { table, where, ids } = allow(req, 'r');
  const columns = table === 'users'
    ? "id,name,email,CASE WHEN role='member' THEN 'customer' WHEN role='trainer' THEN 'staff' ELSE role END AS role,phone,address"
    : '*';
  const [rows] = await db.query(`SELECT ${columns} FROM ${table} WHERE ${where} ORDER BY id DESC`, ids);
  res.json(rows);
};

exports.create = async (req, res) => {
  const { table, fields } = allow(req, 'c');
  const data = await clean(req, table, fields);

  if (table === 'users' && !data.password_hash) throw fail(400, 'Enter a password');
  if (table === 'product_reviews') {
    if (!data.product_id || !data.rating) throw fail(400, 'Choose a product and rating (1-5)');
    data.customer_id = req.user.id;
  }
  if (table === 'products' && !data.image_url) {
    const byCat = {
      Men: 'images/prod-apparel-tee.jpg',
      Women: 'images/prod-women-set.jpg',
      Machines: 'images/prod-machine-smith.jpg',
      Equipment: 'images/prod-dumbbells.jpg',
      Footwear: 'images/prod-shoes.jpg',
      Accessories: 'images/prod-accessories.jpg'
    };
    data.image_url = byCat[data.category] || 'images/prod-dumbbells.jpg';
  }

  const [result] = await db.query(`INSERT INTO ${table} SET ?`, [data]);
  res.status(201).json({ id: result.insertId });
};

exports.update = async (req, res) => {
  const { table, where, fields, ids } = allow(req, 'u');
  const recordId = parseId(req.params.id);
  const data = await clean(req, table, fields);

  if (table === 'users' && recordId === req.user.id && data.role && data.role !== req.user.role) {
    throw fail(400, 'You cannot change your own role');
  }
  if (!Object.keys(data).length) throw fail(400, 'Nothing to update');

  const [result] = await db.query(`UPDATE ${table} SET ? WHERE id=? AND (${where})`, [data, recordId, ...ids]);
  if (!result.affectedRows) throw fail(404, 'Record not found');

  if (table === 'orders' && data.status) {
    const [[ord]] = await db.query('SELECT customer_id FROM orders WHERE id=?', [recordId]);
    if (ord) notify(ord.customer_id, `Your IronCore Pro Gear order #${recordId} is now ${data.status}.`);
  }
  res.json({ message: 'Saved' });
};

exports.remove = async (req, res) => {
  const { table, where, ids } = allow(req, 'd');
  const recordId = parseId(req.params.id);
  if (table === 'users' && recordId === req.user.id) {
    throw fail(400, 'You cannot delete yourself');
  }
  const [result] = await db.query(`DELETE FROM ${table} WHERE id=? AND (${where})`, [recordId, ...ids]);
  if (!result.affectedRows) throw fail(404, 'Record not found');
  res.json({ message: 'Deleted' });
};
