-- Migration number: 0010  2026-09-04
-- Re-hash the seeded administrator password using the Worker's PBKDF2 settings.
-- The plaintext password remains in the git-ignored sensen-backend/.env only.

UPDATE users
SET password_salt = 'removed-salt',
    password_hash = 'removed-hash',
    updated_at = CURRENT_TIMESTAMP
WHERE lower(email) = 'admin@sensen.local';
