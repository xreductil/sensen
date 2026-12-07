-- Track whether checkout has reserved product stock so cancellation and expiry
-- can restore it exactly once without affecting historical orders.
ALTER TABLE orders ADD COLUMN stock_reserved_at TEXT;
ALTER TABLE orders ADD COLUMN stock_released_at TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_stock_reservations
  ON orders(stock_reserved_at, stock_released_at, payment_status, created_at);
