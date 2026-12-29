module.exports = async function sendEmail(to, subject, text) {
  const e = process.env;
  if (!e.BREVO_API_KEY || !e.EMAIL_FROM) return false;
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': e.BREVO_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ sender: { email: e.EMAIL_FROM, name: 'IronCore Gym' }, to: [{ email: to }], subject, textContent: text })
    });
    if (!res.ok) console.error('Email delivery failed:', res.status);
    return res.ok;
  } catch (err) { console.error('Email delivery failed:', err.message); return false; }
};
