-- Store only SHA-256 digests of session tokens in D1.
-- Existing sessions are revoked because their plaintext tokens cannot be
-- safely converted inside SQLite. Users must sign in again after this migration.
DELETE FROM sessions;
