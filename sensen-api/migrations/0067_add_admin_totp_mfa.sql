-- Add Microsoft Authenticator-compatible TOTP protection for administrator logins.

ALTER TABLE users ADD COLUMN totp_secret TEXT;
ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN totp_setup_token_hash TEXT;
ALTER TABLE users ADD COLUMN totp_setup_expires_at TEXT;

CREATE TABLE IF NOT EXISTS admin_mfa_attempts (
    user_id INTEGER PRIMARY KEY,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    window_started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Force existing administrator sessions to complete the new setup flow.
DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role = 'admin');
