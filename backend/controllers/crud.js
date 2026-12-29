const bcrypt = require('bcryptjs');
const db = require('../database');
const notify = require('../utils/notify');
const rules = require('./permissions');
const { fail } = require('../middleware/auth');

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
async function checkTrainerSlot(query, trainerId, startsAt, excludeId) {
  const start = new Date(startsAt);
  if (!startsAt || Number.isNaN(start.valueOf()) || start <= new Date()) throw fail(400, 'Choose a future date and time');
  const normalized = String(startsAt).replace('T', ' ').slice(0, 19);
  const sql = `SELECT id FROM training_sessions WHERE trainer_id=? AND status<>'Rejected'
    AND starts_at < DATE_ADD(?, INTERVAL 60 MINUTE) AND DATE_ADD(starts_at, INTERVAL 60 MINUTE) > ?
    ${excludeId ? 'AND id<>?' : ''} LIMIT 1`;
  const [rows] = await query(sql, excludeId ? [trainerId, normalized, normalized, excludeId] : [trainerId, normalized, normalized]);
  if (rows.length) throw fail(409, 'Trainer already has a session within that 60-minute slot');
  return normalized;
}
// Copies only the permitted fields, then checks that linked records are valid
async function clean(req, fields) {
  const data = {}, { id, role } = req.user;
  for (const f of fields) {
    const v = req.body[f];
    if (v === undefined) continue;
    if (v !== null && !['string', 'number'].includes(typeof v)) throw fail(400, 'Invalid value');
    data[f] = v === '' ? null : v;
  }
  if (data.password !== undefined) {
    if (data.password) {
      if (!/^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s]).{8,}$/.test(data.password)) throw fail(400, 'Password needs 8+ characters, a capital letter and a symbol');
      data.password_hash = await bcrypt.hash(String(data.password), 10);
    }
    delete data.password;
  }
  if (data.email !== undefined && !/^\S+@\S+\.\S+$/.test(data.email)) throw fail(400, 'Enter a valid email');
  const isRole = (user, r) => exists('SELECT 1 FROM users WHERE id=? AND role=?', [user, r], `Choose a valid ${r}`);
  if (data.member_id) await isRole(data.member_id, 'member');
  if (data.trainer_id) await isRole(data.trainer_id, 'trainer');
  if (role === 'trainer') {
    if (data.member_id) await exists('SELECT 1 FROM users WHERE id=? AND trainer_id=?', [data.member_id, id], 'Not your member');
    if (data.workout_plan_id) await exists('SELECT 1 FROM workout_plans WHERE id=? AND trainer_id=?', [data.workout_plan_id, id], 'Not your plan');
  }
  if (role === 'member' && data.assignment_id)
    await exists('SELECT 1 FROM workout_assignments WHERE id=? AND member_id=?', [data.assignment_id, id], 'Not your workout');
  return data;
}
exports.list = async (req, res) => {
  const { table, where, ids } = allow(req, 'r');
  const columns = table === 'users' ? 'id,name,email,role,phone,trainer_id' : table === 'memberships' ? 'id,member_id,plan_id,start_date,end_date' : '*'; // never send password hashes
  // Extra calculated columns
  const extra = {
    memberships: ", IF(status='Cancelled','Cancelled',IF(status='Pending','Pending',IF(CURDATE()>end_date,'Expired',IF(CURDATE()<start_date,'Not started','Active')))) AS status",
    training_sessions: ", IF(starts_at>=NOW(),'Upcoming','Past') AS timing"
  }[table] || '';
  const order = table === 'training_sessions' ? 'starts_at<NOW(), starts_at' : 'id DESC';
  const [rows] = await db.query(`SELECT ${columns}${extra} FROM ${table} WHERE ${where} ORDER BY ${order}`, ids);
  res.json(rows);
};
exports.create = async (req, res) => {
  const { table, fields } = allow(req, 'c');
  const data = await clean(req, fields);
  const { id, role, trainer_id } = req.user;
  if (table === 'users' && !data.password_hash) throw fail(400, 'Enter a password');
  // Ownership comes from the logged-in user, not from the request
  if (table === 'workout_plans') data.trainer_id = id;
  if (role === 'member' && table === 'progress') data.member_id = id;
  let result;
  if (table === 'training_sessions') {
    if (role === 'member' && !trainer_id) throw fail(400, 'Ask the admin to assign you a trainer first');
    const assignedTrainer = role === 'member' ? trainer_id : Number(data.trainer_id);
    if (!assignedTrainer || !data.starts_at) throw fail(400, 'Choose a trainer and future date and time');
    const con = await db.getConnection();
    try {
      await con.beginTransaction();
      await con.query('SELECT id FROM users WHERE id=? FOR UPDATE', [assignedTrainer]);
      data.starts_at = await checkTrainerSlot(con.query.bind(con), assignedTrainer, data.starts_at);
      if (role === 'member') Object.assign(data, { member_id: id, trainer_id: assignedTrainer });
      [result] = await con.query(`INSERT INTO ${table} SET ?`, [data]);
      await con.commit();
    } catch (err) { await con.rollback(); throw err; }
    finally { con.release(); }
  } else {
    [result] = await db.query(`INSERT INTO ${table} SET ?`, [data]);
  }
  if (table === 'training_sessions') notify(data.trainer_id, `New session request for ${data.starts_at.replace('T', ' ')}`);
  res.status(201).json({ id: result.insertId });
};
exports.update = async (req, res) => {
  const { table, where, fields, ids } = allow(req, 'u');
  const data = await clean(req, fields);
  if (table === 'users' && Number(req.params.id) === req.user.id && data.role && data.role !== req.user.role)
    throw fail(400, 'You cannot change your own role');
  if (!Object.keys(data).length) throw fail(400, 'Nothing to update');
  if (table === 'training_sessions' && data.starts_at) data.starts_at = String(data.starts_at).replace('T', ' ').slice(0, 19);
  if (table === 'training_sessions' && (data.status === 'Accepted' || data.starts_at || data.trainer_id)) {
    const [[session]] = await db.query('SELECT trainer_id,starts_at,status FROM training_sessions WHERE id=? AND (' + where + ')', [req.params.id, ...ids]);
    if (!session) throw fail(404, 'Record not found');
    const trainerId = Number(data.trainer_id || session.trainer_id);
    const con = await db.getConnection();
    try {
      await con.beginTransaction();
      await con.query('SELECT id FROM users WHERE id=? FOR UPDATE', [trainerId]);
      await checkTrainerSlot(con.query.bind(con), trainerId, data.starts_at || session.starts_at, Number(req.params.id));
      const [result] = await con.query(`UPDATE ${table} SET ? WHERE id=? AND (${where})`, [data, req.params.id, ...ids]);
      if (!result.affectedRows) throw fail(404, 'Record not found');
      await con.commit();
    } catch (err) { await con.rollback(); throw err; }
    finally { con.release(); }
  } else {
    const [result] = await db.query(`UPDATE ${table} SET ? WHERE id=? AND (${where})`, [data, req.params.id, ...ids]);
    if (!result.affectedRows) throw fail(404, 'Record not found');
  }
  if (table === 'training_sessions' && data.status) {
    const [[s]] = await db.query('SELECT member_id,starts_at FROM training_sessions WHERE id=?', [req.params.id]);
    notify(s.member_id, `Your session on ${s.starts_at} is now ${data.status}`);
  }
  res.json({ message: 'Saved' });
};
exports.remove = async (req, res) => {
  const { table, where, ids } = allow(req, 'd');
  if (table === 'users' && Number(req.params.id) === req.user.id) throw fail(400, 'You cannot delete yourself');
  const [result] = await db.query(`DELETE FROM ${table} WHERE id=? AND (${where})`, [req.params.id, ...ids]);
  if (!result.affectedRows) throw fail(404, 'Record not found');
  res.json({ message: 'Deleted' });
};
