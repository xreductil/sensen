-- Migration number: 0069  2026-11-29
-- Existing sessions were created without a server-side expiry. Revoke them
-- before enforcing expiry for newly issued sessions.
DELETE FROM sessions;

CREATE TRIGGER IF NOT EXISTS sessions_default_expiry
AFTER INSERT ON sessions
WHEN NEW.expires_at IS NULL
BEGIN
    UPDATE sessions
    SET expires_at = unixepoch() + 2592000
    WHERE token = NEW.token;
END;
