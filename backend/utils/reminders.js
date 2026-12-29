const db = require('../database');
const sendEmail = require('./email');

async function sendMembershipReminders() {
  if (!process.env.BREVO_API_KEY || !process.env.EMAIL_FROM) return 0;
  const [memberships] = await db.query(`
    SELECT m.id,m.end_date,u.email,u.name,DATEDIFF(m.end_date,CURDATE()) AS days_left
    FROM memberships m JOIN users u ON u.id=m.member_id
    WHERE m.status='Active' AND DATEDIFF(m.end_date,CURDATE()) IN (7,1)
      AND NOT EXISTS (SELECT 1 FROM membership_reminders r WHERE r.membership_id=m.id AND r.days_before=DATEDIFF(m.end_date,CURDATE()))`);
  let sentCount = 0;
  for (const m of memberships) {
    const [claim] = await db.query('INSERT IGNORE INTO membership_reminders (membership_id,days_before) VALUES (?,?)', [m.id, m.days_left]);
    if (!claim.affectedRows) continue;
    const unit = m.days_left === 1 ? 'day' : 'days';
    const sent = await sendEmail(m.email, 'Your IronCore membership is ending soon',
      `Hi ${m.name}, your gym membership ends in ${m.days_left} ${unit} (${m.end_date}). Visit IronCore to renew.`);
    if (sent) sentCount++;
    else await db.query('DELETE FROM membership_reminders WHERE membership_id=? AND days_before=?', [m.id, m.days_left]);
  }
  return sentCount;
}

function scheduleMembershipReminders() {
  const runNext = () => {
    const now = new Date();
    const next = new Date(now);
    next.setUTCHours(8, 0, 0, 0);
    if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
    setTimeout(async () => {
      try { console.log(`Sent ${await sendMembershipReminders()} membership reminder(s).`); }
      catch (err) { console.error('Membership reminder job failed:', err.message); }
      runNext();
    }, next - now).unref();
  };
  runNext();
}

module.exports = { sendMembershipReminders, scheduleMembershipReminders };
