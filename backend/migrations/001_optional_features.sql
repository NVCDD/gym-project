-- Additive, repeat-safe migration for existing databases (e.g., Railway `railway` or local `gym_management`).
-- Select your target database first; this script does NOT drop, truncate, or switch databases.
-- Fresh installs should use the root database.sql file instead.

SET @db = DATABASE();

-- 1. memberships.status
SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'memberships' AND COLUMN_NAME = 'status'),
  'SELECT 1',
  "ALTER TABLE memberships ADD COLUMN status ENUM('Pending','Active','Cancelled') NOT NULL DEFAULT 'Active'"
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. payments.paid_on nullable (allows pending Stripe checkout payments)
SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'payments' AND COLUMN_NAME = 'paid_on' AND IS_NULLABLE = 'YES'),
  'SELECT 1',
  'ALTER TABLE payments MODIFY paid_on DATE NULL'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. payments.status
SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'payments' AND COLUMN_NAME = 'status'),
  'SELECT 1',
  "ALTER TABLE payments ADD COLUMN status ENUM('Pending','Paid','Cancelled') NOT NULL DEFAULT 'Paid'"
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4. payments.stripe_checkout_session_id
SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'payments' AND COLUMN_NAME = 'stripe_checkout_session_id'),
  'SELECT 1',
  'ALTER TABLE payments ADD COLUMN stripe_checkout_session_id VARCHAR(255) NULL UNIQUE'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 5. training_sessions index for 60-minute conflict checks
SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'training_sessions' AND INDEX_NAME = 'idx_trainer_starts'),
  'SELECT 1',
  'ALTER TABLE training_sessions ADD INDEX idx_trainer_starts(trainer_id,starts_at)'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 6. password_reset_tokens table
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  used_at DATETIME,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_password_reset_expiry(expires_at)
);

-- 7. membership_reminders table
CREATE TABLE IF NOT EXISTS membership_reminders (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  membership_id INT NOT NULL,
  days_before INT NOT NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_membership_reminder(membership_id,days_before),
  FOREIGN KEY (membership_id) REFERENCES memberships(id) ON DELETE CASCADE
);
