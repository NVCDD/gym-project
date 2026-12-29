const db = require('../database');
const notify = require('../utils/notify');
const { fail } = require('../middleware/auth');
exports.plans = async (req, res) => res.json((await db.query('SELECT * FROM membership_plans ORDER BY price'))[0]);
// Dashboard numbers. Each query only counts what that role may see.
const STATS = {
  admin: { Members: "SELECT COUNT(*) FROM users WHERE role='member'", Trainers: "SELECT COUNT(*) FROM users WHERE role='trainer'",
    'Active memberships': 'SELECT COUNT(*) FROM memberships WHERE CURDATE() BETWEEN start_date AND end_date',
    'Total paid ($)': 'SELECT COALESCE(SUM(amount),0) FROM payments' },
  trainer: { 'My members': 'SELECT COUNT(*) FROM users WHERE trainer_id=?', 'Workout plans': 'SELECT COUNT(*) FROM workout_plans WHERE trainer_id=?',
    'Pending requests': "SELECT COUNT(*) FROM training_sessions WHERE trainer_id=? AND status='Pending' AND starts_at>=NOW()" },
  member: { 'Membership ends': 'SELECT MAX(end_date) FROM memberships WHERE member_id=?',
    'Completed workouts': 'SELECT COUNT(*) FROM workout_logs l JOIN workout_assignments a ON a.id=l.assignment_id WHERE a.member_id=?',
    'Latest weight (kg)': 'SELECT weight_kg FROM progress WHERE member_id=? ORDER BY recorded_on DESC, id DESC LIMIT 1',
    'Next session': "SELECT MIN(starts_at) FROM training_sessions WHERE member_id=? AND status<>'Rejected' AND starts_at>=NOW()" }
};
exports.stats = async (req, res) => {
  const out = {};
  for (const [label, sql] of Object.entries(STATS[req.user.role])) {
    const [[row]] = await db.query(sql, [req.user.id]);
    out[label] = (row && Object.values(row)[0]) ?? 'None';
  }
  res.json(out);
};
// Creates the membership and its payment record together (no real money is taken)
exports.subscribe = async (req, res) => {
  const con = await db.getConnection();
  try {
    await con.beginTransaction();
    await con.query('SELECT id FROM users WHERE id=? FOR UPDATE', [req.user.id]); // stops double clicks
    const [[plan]] = await con.query('SELECT * FROM membership_plans WHERE id=?', [req.body.plan_id]);
    if (!plan) throw fail(404, 'Plan not found');
    const [active] = await con.query('SELECT id FROM memberships WHERE member_id=? AND end_date>=CURDATE()', [req.user.id]);
    if (active.length) throw fail(400, 'You already have an active membership');
    const [m] = await con.query('INSERT INTO memberships (member_id,plan_id,start_date,end_date) VALUES (?,?,CURDATE(),CURDATE()+INTERVAL ? DAY)',
      [req.user.id, plan.id, plan.duration_days]);
    await con.query('INSERT INTO payments (membership_id,amount,paid_on) VALUES (?,?,CURDATE())', [m.insertId, plan.price]);
    await con.commit();
    notify(req.user.id, `Your ${plan.name} membership is now active`);
    res.status(201).json({ message: 'Subscribed' });
  } catch (err) { await con.rollback(); throw err; }
  finally { con.release(); }
};
