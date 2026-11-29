-- Migration number: 0070  2026-11-29
-- Small D1-backed limits for unauthenticated abuse-sensitive endpoints.
CREATE TABLE IF NOT EXISTS public_rate_limits (
    rate_key TEXT PRIMARY KEY,
    request_count INTEGER NOT NULL DEFAULT 0,
    window_started_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_public_rate_limits_updated
ON public_rate_limits(updated_at);
