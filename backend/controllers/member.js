const db = require('../database');
const { fail } = require('../middleware/auth');

exports.plans = async (req, res) => {
  const [rows] = await db.query('SELECT * FROM membership_plans ORDER BY price');
  res.json(rows);
};

// Dashboard numbers. Each query only counts what that role may see.
const STATS = {
  admin: {
    Members: "SELECT COUNT(*) FROM users WHERE role='member'",
    Trainers: "SELECT COUNT(*) FROM users WHERE role='trainer'",
    'Active memberships': "SELECT COUNT(*) FROM memberships WHERE status='Active' AND CURDATE() BETWEEN start_date AND end_date",
    'Total paid ($)': "SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='Paid'"
  },
  trainer: {
    'My members': 'SELECT COUNT(*) FROM users WHERE trainer_id=?',
    'Workout plans': 'SELECT COUNT(*) FROM workout_plans WHERE trainer_id=?',
    'Pending requests': "SELECT COUNT(*) FROM training_sessions WHERE trainer_id=? AND status='Pending' AND starts_at>=NOW()"
  },
  member: {
    'Membership ends': "SELECT MAX(end_date) FROM memberships WHERE member_id=? AND status='Active' AND end_date>=CURDATE()",
    'Completed workouts': 'SELECT COUNT(*) FROM workout_logs l JOIN workout_assignments a ON a.id=l.assignment_id WHERE a.member_id=?',
    'Latest weight (kg)': 'SELECT weight_kg FROM progress WHERE member_id=? ORDER BY recorded_on DESC, id DESC LIMIT 1',
    'Next session': "SELECT MIN(starts_at) FROM training_sessions WHERE member_id=? AND status<>'Rejected' AND starts_at>=NOW()"
  }
};

exports.stats = async (req, res) => {
  const queries = STATS[req.user.role] || {};
  const out = {};
  for (const [label, sql] of Object.entries(queries)) {
    const [[row]] = await db.query(sql, [req.user.id]);
    const value = row ? Object.values(row)[0] : null;
    out[label] = value ?? 'None';
  }
  res.json(out);
};

exports.subscribe = async () => {
  throw fail(410, 'Use secure online checkout');
};
