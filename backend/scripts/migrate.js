// Additive, repeat-safe migration runner for existing IronCore databases.
// Never drops or truncates tables or rows. Uses DB_* settings from backend/.env or environment.
require('dotenv').config();
const db = require('../database');

async function hasColumn(table, column) {
  const [rows] = await db.query(
    'SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',
    [table, column]
  );
  return rows[0] || null;
}

async function hasIndex(table, indexName) {
  const [rows] = await db.query(
    'SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND INDEX_NAME=? LIMIT 1',
    [table, indexName]
  );
  return rows.length > 0;
}

async function migrate() {
  const [[{ dbName }]] = await db.query('SELECT DATABASE() AS dbName');
  if (!dbName) throw new Error('No database selected. Check DB_NAME in environment.');
  console.log(`Running additive migration against database "${dbName}"...`);

  if (!await hasColumn('memberships', 'status')) {
    await db.query("ALTER TABLE memberships ADD COLUMN status ENUM('Pending','Active','Cancelled') NOT NULL DEFAULT 'Active'");
    console.log('Added memberships.status');
  }

  const paidOn = await hasColumn('payments', 'paid_on');
  if (paidOn && paidOn.IS_NULLABLE !== 'YES') {
    await db.query('ALTER TABLE payments MODIFY paid_on DATE NULL');
    console.log('Made payments.paid_on nullable');
  }

  if (!await hasColumn('payments', 'status')) {
    await db.query("ALTER TABLE payments ADD COLUMN status ENUM('Pending','Paid','Cancelled') NOT NULL DEFAULT 'Paid'");
    console.log('Added payments.status');
  }

  if (!await hasColumn('payments', 'stripe_checkout_session_id')) {
    await db.query('ALTER TABLE payments ADD COLUMN stripe_checkout_session_id VARCHAR(255) NULL UNIQUE');
    console.log('Added payments.stripe_checkout_session_id');
  }

  if (!await hasIndex('training_sessions', 'idx_trainer_starts')) {
    await db.query('ALTER TABLE training_sessions ADD INDEX idx_trainer_starts(trainer_id,starts_at)');
    console.log('Added training_sessions.idx_trainer_starts index');
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      token_hash CHAR(64) NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL,
      used_at DATETIME,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_password_reset_expiry(expires_at)
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS membership_reminders (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      membership_id INT NOT NULL,
      days_before INT NOT NULL,
      sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_membership_reminder(membership_id,days_before),
      FOREIGN KEY (membership_id) REFERENCES memberships(id) ON DELETE CASCADE
    )
  `);

  console.log('Migration complete (all checks passed).');
}

migrate()
  .catch(err => {
    console.error('Migration failed:', err.code || err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
