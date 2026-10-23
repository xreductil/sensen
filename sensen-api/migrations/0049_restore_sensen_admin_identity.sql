-- Migration number: 0049  2026-10-23
-- Restore the Sensen employee account after the shared Nooboo/Sensen data was separated.
-- Keep the existing row and its related records, but put the Sensen identity back.

UPDATE users
SET name = '管理員',
    email = 'admin@sensen.local',
    role = 'admin',
    storefront_channel = 'b2c',
    password_salt = 'removed-salt',
    password_hash = 'removed-hash',
    updated_at = CURRENT_TIMESTAMP
WHERE id = 27
  AND lower(email) = 'admin@nooboo.local';
