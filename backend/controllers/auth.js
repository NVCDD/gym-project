
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { fail } = require('../middleware/auth');
exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  if (typeof name !== 'string' || !name.trim()) throw fail(400, 'Enter your name');
  if (!/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Enter a valid email');
  if (typeof password !== 'string' || !/^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s]).{8,}$/.test(password)) throw fail(400, 'Password needs 8+ characters, a capital letter and a symbol');
  // The role is not read from the request: public sign-up always creates a member
  await db.query('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)', [name.trim(), email, await bcrypt.hash(password, 10)]);
  res.status(201).json({ message: 'Account created. You can log in now.' });
};
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const [[user]] = await db.query('SELECT id,password_hash FROM users WHERE email=?', [String(email)]);
  if (!user || !await bcrypt.compare(String(password), user.password_hash)) throw fail(401, 'Wrong email or password');
  res.json({ token: jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '2h' }) });
};
 