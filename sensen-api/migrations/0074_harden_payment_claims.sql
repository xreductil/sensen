-- Serialize LINE Pay request/confirmation calls and add a separate callback
-- capability digest so the payment request id is not the only secret.
ALTER TABLE orders ADD COLUMN payment_request_claimed_at TEXT;
ALTER TABLE orders ADD COLUMN payment_confirm_claimed_at TEXT;
ALTER TABLE orders ADD COLUMN payment_callback_token_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_payment_status_claims
ON orders(payment_status, payment_request_claimed_at, payment_confirm_claimed_at);
