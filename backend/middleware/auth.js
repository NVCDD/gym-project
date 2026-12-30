const jwt = require('jsonwebtoken');
const db = require('../database');

const fail = (status, message) => Object.assign(new Error(message), { status });

// Express 4 does not catch rejected promises from async route handlers
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const login = wrap(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw fail(401, 'Please log in');

  let id;
  try {
    id = jwt.verify(token, process.env.JWT_SECRET).id;
  } catch {
    throw fail(401, 'Please log in');
  }

  // Read the role from the database, never from the browser
  const [[user]] = await db.query('SELECT id,name,role,trainer_id FROM users WHERE id=?', [id]);
  if (!user) throw fail(401, 'Please log in');
  req.user = user;
  next();
});

const only = role => (req, res, next) => next(req.user.role === role ? undefined : fail(403, 'Not allowed'));

module.exports = { login, only, wrap, fail };
