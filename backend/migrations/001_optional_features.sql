-- Apply once to an existing database. Fresh installs should use database.sql.
ALTER TABLE memberships ADD COLUMN status ENUM('Pending','Active','Cancelled') NOT NULL DEFAULT 'Active';
ALTER TABLE payments MODIFY paid_on DATE NULL;
ALTER TABLE payments ADD COLUMN status ENUM('Pending','Paid','Cancelled') NOT NULL DEFAULT 'Paid';
ALTER TABLE payments ADD COLUMN stripe_checkout_session_id VARCHAR(255) NULL UNIQUE;
ALTER TABLE training_sessions ADD INDEX idx_trainer_starts(trainer_id,starts_at);
CREATE TABLE password_reset_tokens (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  used_at DATETIME,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_password_reset_expiry(expires_at)
);
CREATE TABLE membership_reminders (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  membership_id INT NOT NULL,
  days_before INT NOT NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_membership_reminder(membership_id,days_before),
  FOREIGN KEY (membership_id) REFERENCES memberships(id) ON DELETE CASCADE
);
