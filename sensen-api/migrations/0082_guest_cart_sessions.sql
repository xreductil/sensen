CREATE TABLE IF NOT EXISTS guest_cart_sessions (
  token_hash TEXT PRIMARY KEY,
  guest_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guest_cart_sessions_expires_at
  ON guest_cart_sessions (expires_at);
