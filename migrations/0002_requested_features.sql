-- Additive feature tables and soft-deactivation flags. Existing invoices/items remain immutable.
ALTER TABLE clinic_customers ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1));
ALTER TABLE clinic_expenses ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1));

CREATE TABLE IF NOT EXISTS clinic_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_by TEXT REFERENCES clinic_users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS clinic_discount_requests (
  id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  requested_by TEXT NOT NULL REFERENCES clinic_users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  reviewed_by TEXT REFERENCES clinic_users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  invoice_id TEXT REFERENCES clinic_invoices(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
ALTER TABLE clinic_discount_requests ADD COLUMN amount_rial INTEGER NOT NULL DEFAULT 0 CHECK(amount_rial >= 0);
CREATE INDEX IF NOT EXISTS idx_clinic_discount_requests_status ON clinic_discount_requests(status,created_at);
