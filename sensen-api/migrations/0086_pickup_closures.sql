CREATE TABLE IF NOT EXISTS pickup_closures (
  closed_date TEXT PRIMARY KEY,
  reason TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_pickup_closures_date ON pickup_closures(closed_date);
