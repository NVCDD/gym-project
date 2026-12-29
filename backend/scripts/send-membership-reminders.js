require('dotenv').config();
const db = require('../database');
const { sendMembershipReminders } = require('../utils/reminders');

sendMembershipReminders().then(count => console.log(`Sent ${count} membership reminder(s).`))
  .catch(err => { console.error('Membership reminder job failed:', err.message); process.exitCode = 1; })
  .finally(() => db.end());
