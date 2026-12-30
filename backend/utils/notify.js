// Email (Brevo) and SMS (Twilio) notifications. Skipped safely when credentials are not configured.
const db = require('../database');
const sendEmail = require('./email');

async function sendSms(to, text) {
  const e = process.env;
  if (!e.TWILIO_SID || !e.TWILIO_TOKEN || !e.TWILIO_FROM || !to) return false;
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${e.TWILIO_SID}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${e.TWILIO_SID}:${e.TWILIO_TOKEN}`).toString('base64') },
      body: new URLSearchParams({ From: e.TWILIO_FROM, To: to, Body: text })
    });
    if (!res.ok) console.error('SMS delivery failed:', res.status);
    return res.ok;
  } catch (err) {
    console.error('SMS delivery failed:', err.message);
    return false;
  }
}

module.exports = async function notify(userId, text) {
  try {
    const e = process.env;
    const emailReady = Boolean(e.BREVO_API_KEY && e.EMAIL_FROM);
    const smsReady = Boolean(e.TWILIO_SID && e.TWILIO_TOKEN && e.TWILIO_FROM);
    if (!emailReady && !smsReady) return;
    const [[user]] = await db.query('SELECT email,phone FROM users WHERE id=?', [userId]);
    if (!user) return;
    if (emailReady && user.email) await sendEmail(user.email, 'IronCore Gym', text);
    if (smsReady && user.phone) await sendSms(user.phone, text);
  } catch (err) {
    console.error('Notification failed:', err.message); // never break the main request
  }
};
