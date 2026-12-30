const express = require('express');
const cors = require('cors');
const { wrap } = require('./middleware/auth');
const payments = require('./controllers/payments');

if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in .env');

const KNOWN_CLIENT_ERRORS = {
  ER_DUP_ENTRY: 'That record already exists',
  ER_ROW_IS_REFERENCED_2: 'This record is in use, so it cannot be deleted',
  ER_NO_REFERENCED_ROW_2: 'The selected related record does not exist',
  ER_BAD_NULL_ERROR: 'Please fill in all required fields',
  ER_CHECK_CONSTRAINT_VIOLATED: 'One or more values are outside the allowed range',
  ER_DATA_TOO_LONG: 'One of the entered values is too long',
  ER_TRUNCATED_WRONG_VALUE: 'Invalid date, time, or numeric value',
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: 'Invalid value format for one of the fields',
  ER_WRONG_VALUE: 'Invalid value',
  ER_WRONG_VALUE_FOR_TYPE: 'Invalid value format'
};

function isClientSqlError(err) {
  if (!err) return false;
  if (Object.hasOwn(KNOWN_CLIENT_ERRORS, err.code)) return true;
  if (typeof err.sqlState === 'string') {
    return err.sqlState.startsWith('22') || err.sqlState.startsWith('23');
  }
  return false;
}

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), wrap(payments.webhook));
app.use(express.json({ limit: '100kb' }));
app.use('/api', require('./routes'));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  if (err && err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  if (isClientSqlError(err)) {
    return res.status(400).json({ error: KNOWN_CLIENT_ERRORS[err.code] || 'Invalid or missing value' });
  }
  res.status(500).json({ error: 'Server error' });
});

app.isClientSqlError = isClientSqlError;
module.exports = app;
