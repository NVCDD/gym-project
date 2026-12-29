require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { wrap } = require('./middleware/auth');
const payments = require('./controllers/payments');
if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in .env');
const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), wrap(payments.webhook));
app.use(express.json());
app.use('/api', require('./routes'));
require('./utils/reminders').scheduleMembershipReminders();
// One error handler for the whole API
app.use((err, req, res, next) => {
  const known = { ER_DUP_ENTRY: 'That record already exists', ER_ROW_IS_REFERENCED_2: 'This record is in use, so it cannot be deleted' };
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(err.sqlState ? 400 : 500).json({ error: known[err.code] || (err.sqlState ? 'Invalid or missing value' : 'Server error') });
});
app.listen(process.env.PORT || 5000, () => console.log('API running'));
