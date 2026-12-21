ALTER TABLE users ADD COLUMN email_verified_at TEXT;
UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE email_verified_at IS NULL;

ALTER TABLE sessions ADD COLUMN mfa_verified_at TEXT;
DELETE FROM sessions WHERE user_id IN (
  SELECT id FROM users WHERE role IN ('admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager')
);
CREATE TRIGGER users_role_change_revoke_sessions
AFTER UPDATE OF role ON users
WHEN OLD.role != NEW.role
BEGIN
  DELETE FROM sessions WHERE user_id = NEW.id;
END;

CREATE TABLE account_action_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('verify_email', 'change_email', 'reset_password')),
  target_email TEXT NOT NULL DEFAULT '',
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_account_action_tokens_user ON account_action_tokens(user_id, action);
CREATE INDEX idx_account_action_tokens_expiry ON account_action_tokens(expires_at);
