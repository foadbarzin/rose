PRAGMA foreign_keys = ON;

-- Rate-limit failed sign-in attempts without storing raw client IP addresses.
CREATE TABLE IF NOT EXISTS clinic_login_attempts (
  ip_hash TEXT PRIMARY KEY,
  failed_count INTEGER NOT NULL DEFAULT 0 CHECK(failed_count >= 0),
  window_started_at TEXT NOT NULL,
  locked_until TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
