-- Record break-glass administrator recovery actions without storing credentials.
CREATE TABLE IF NOT EXISTS admin_security_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    actor TEXT NOT NULL,
    target_email TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_security_events_created_at
    ON admin_security_events(created_at);
