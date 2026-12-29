// Email (Brevo) and SMS (Twilio) through their web APIs. Skipped when keys are not set.
const db = require('../database');
async function send(url, headers, body) {
  const res = await fetch(url, { method: 'POST', headers, body });
  if (!res.ok) console.error('Notification failed:', res.status);
}
module.exports = async function notify(userId, text) {
  try {
    const e = process.env;
    const [[user]] = await db.query('SELECT email,phone FROM users WHERE id=?', [userId]);
    if (!user) return;
    if (e.BREVO_API_KEY) await send('https://api.brevo.com/v3/smtp/email',
      { 'api-key': e.BREVO_API_KEY, 'content-type': 'application/json' },
      JSON.stringify({ sender: { email: e.EMAIL_FROM, name: 'IronCore Gym' }, to: [{ email: user.email }], subject: 'IronCore Gym', textContent: text }));
    if (e.TWILIO_SID && user.phone) await send(`https://api.twilio.com/2010-04-01/Accounts/${e.TWILIO_SID}/Messages.json`,
      { Authorization: 'Basic ' + Buffer.from(`${e.TWILIO_SID}:${e.TWILIO_TOKEN}`).toString('base64') },
      new URLSearchParams({ From: e.TWILIO_FROM, To: user.phone, Body: text }));
  } catch (err) { console.error('Notification failed:', err.message); } // never break the main request
};
