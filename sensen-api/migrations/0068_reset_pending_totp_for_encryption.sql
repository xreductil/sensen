-- Pending TOTP setup values were stored before application-layer encryption.
-- Reset only incomplete setups so the next login creates a fresh encrypted secret.

UPDATE users
SET totp_secret = NULL,
    totp_setup_token_hash = NULL,
    totp_setup_expires_at = NULL,
    updated_at = CURRENT_TIMESTAMP
WHERE role = 'admin'
  AND COALESCE(totp_enabled, 0) = 0;
