-- Harden LINE Pay callbacks with an expiring, one-time server-side capability.
ALTER TABLE orders ADD COLUMN payment_callback_expires_at TEXT;
ALTER TABLE orders ADD COLUMN payment_callback_used_at TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_payment_request
ON orders(payment_request_id);

-- Existing pending callbacks receive a short compatibility window. New payment
-- requests always overwrite this value with their own 30-minute expiry.
UPDATE orders
SET payment_callback_expires_at = datetime('now', '+30 minutes')
WHERE payment_request_id IS NOT NULL
  AND payment_status = 'pending'
  AND payment_callback_expires_at IS NULL;
