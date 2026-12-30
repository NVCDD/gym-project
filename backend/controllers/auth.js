
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../database');
const { fail } = require('../middleware/auth');
const sendEmail = require('../utils/email');
const frontend = () => (process.env.FRONTEND_BASE_URL || process.env.FRONTEND_URL || 'http://localhost:8000').replace(/\/$/, '');
exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  if (typeof name !== 'string' || !name.trim()) throw fail(400, 'Enter your name');
  if (!/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Enter a valid email');
  if (typeof password !== 'string' || !/^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s]).{9,}$/.test(password)) throw fail(400, 'Password needs at least 9 characters, a capital letter and a symbol');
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

exports.requestPasswordReset = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Enter a valid email');
  if (!process.env.BREVO_API_KEY || !process.env.EMAIL_FROM) throw fail(503, 'Password recovery email is not configured');
  const [[user]] = await db.query('SELECT id FROM users WHERE email=?', [email]);
  // Always return the same message, whether or not the email exists.
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await db.query('DELETE FROM password_reset_tokens WHERE expires_at < NOW() OR used_at IS NOT NULL');
    await db.query('INSERT INTO password_reset_tokens (user_id,token_hash,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 30 MINUTE))', [user.id, tokenHash]);
    const link = `${frontend()}/reset-password.html?token=${token}`;
    await sendEmail(email, 'Reset your IronCore password', `This link expires in 30 minutes: ${link}`);
  }
  res.json({ message: 'If the account exists, a password reset link has been sent.' });
};

exports.resetPassword = async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || token.length !== 64) throw fail(400, 'Invalid or expired reset link');
  if (typeof password !== 'string' || !/^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s]).{9,}$/.test(password))
    throw fail(400, 'Password needs at least 9 characters, a capital letter and a symbol');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const con = await db.getConnection();
  try {
    await con.beginTransaction();
    const [[reset]] = await con.query('SELECT id,user_id FROM password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>NOW() FOR UPDATE', [hash]);
    if (!reset) throw fail(400, 'Invalid or expired reset link');
    await con.query('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(password, 10), reset.user_id]);
    await con.query('UPDATE password_reset_tokens SET used_at=NOW() WHERE id=?', [reset.id]);
    await con.query('DELETE FROM password_reset_tokens WHERE user_id=? AND id<>?', [reset.user_id, reset.id]);
    await con.commit();
    res.json({ message: 'Password updated. You can log in now.' });
  } catch (err) { await con.rollback(); throw err; }
  finally { con.release(); }
};
