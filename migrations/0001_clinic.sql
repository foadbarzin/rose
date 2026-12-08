PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS clinic_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','staff')),
  permissions_json TEXT NOT NULL DEFAULT '{}',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  must_change_password INTEGER NOT NULL DEFAULT 1 CHECK(must_change_password IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS clinic_audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES clinic_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_clinic_audit_created ON clinic_audit_log(created_at);

CREATE TABLE IF NOT EXISTS clinic_sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES clinic_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS clinic_customers (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS clinic_services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price_rial INTEGER NOT NULL CHECK(price_rial >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS clinic_providers (
  id TEXT PRIMARY KEY,
  provider_type TEXT NOT NULL CHECK(provider_type IN ('doctor','operator')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT,
  default_commission_bp INTEGER NOT NULL DEFAULT 0 CHECK(default_commission_bp BETWEEN 0 AND 10000),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_clinic_providers_type ON clinic_providers(provider_type,is_active);

CREATE TABLE IF NOT EXISTS clinic_provider_service_rates (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL REFERENCES clinic_providers(id) ON DELETE CASCADE,
  service_id TEXT NOT NULL REFERENCES clinic_services(id) ON DELETE CASCADE,
  commission_bp INTEGER NOT NULL CHECK(commission_bp BETWEEN 0 AND 10000),
  UNIQUE(provider_id,service_id)
);

CREATE TABLE IF NOT EXISTS clinic_invoices (
  id TEXT PRIMARY KEY,
  invoice_no TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES clinic_customers(id) ON DELETE RESTRICT,
  invoice_date TEXT NOT NULL,
  gross_rial INTEGER NOT NULL CHECK(gross_rial >= 0),
  row_discount_rial INTEGER NOT NULL CHECK(row_discount_rial >= 0),
  invoice_discount_rial INTEGER NOT NULL CHECK(invoice_discount_rial >= 0),
  payable_rial INTEGER NOT NULL CHECK(payable_rial >= 0),
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK(payment_method='cash'),
  idempotency_key TEXT NOT NULL UNIQUE,
  created_by TEXT REFERENCES clinic_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_clinic_invoices_date ON clinic_invoices(invoice_date);
CREATE INDEX IF NOT EXISTS idx_clinic_invoices_customer ON clinic_invoices(customer_id,invoice_date);

CREATE TABLE IF NOT EXISTS clinic_invoice_items (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES clinic_invoices(id) ON DELETE RESTRICT,
  line_no INTEGER NOT NULL,
  service_id TEXT NOT NULL REFERENCES clinic_services(id) ON DELETE RESTRICT,
  service_name_snapshot TEXT NOT NULL,
  doctor_id TEXT REFERENCES clinic_providers(id) ON DELETE RESTRICT,
  doctor_name_snapshot TEXT,
  operator_id TEXT REFERENCES clinic_providers(id) ON DELETE RESTRICT,
  operator_name_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_price_rial INTEGER NOT NULL CHECK(unit_price_rial >= 0),
  row_discount_bp INTEGER NOT NULL CHECK(row_discount_bp BETWEEN 0 AND 10000),
  row_gross_rial INTEGER NOT NULL CHECK(row_gross_rial >= 0),
  row_discount_rial INTEGER NOT NULL CHECK(row_discount_rial >= 0),
  invoice_discount_share_rial INTEGER NOT NULL CHECK(invoice_discount_share_rial >= 0),
  net_rial INTEGER NOT NULL CHECK(net_rial >= 0),
  doctor_commission_bp INTEGER NOT NULL DEFAULT 0 CHECK(doctor_commission_bp BETWEEN 0 AND 10000),
  doctor_commission_rial INTEGER NOT NULL DEFAULT 0 CHECK(doctor_commission_rial >= 0),
  operator_commission_bp INTEGER NOT NULL DEFAULT 0 CHECK(operator_commission_bp BETWEEN 0 AND 10000),
  operator_commission_rial INTEGER NOT NULL DEFAULT 0 CHECK(operator_commission_rial >= 0),
  UNIQUE(invoice_id,line_no)
);
CREATE INDEX IF NOT EXISTS idx_clinic_invoice_items_invoice ON clinic_invoice_items(invoice_id);

CREATE TABLE IF NOT EXISTS clinic_expenses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  amount_rial INTEGER NOT NULL CHECK(amount_rial > 0),
  expense_date TEXT NOT NULL,
  description TEXT,
  created_by TEXT REFERENCES clinic_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_clinic_expenses_date ON clinic_expenses(expense_date);

CREATE TABLE IF NOT EXISTS clinic_invoice_sequences (
  fiscal_year TEXT PRIMARY KEY,
  next_value INTEGER NOT NULL DEFAULT 1 CHECK(next_value >= 1)
);

CREATE TABLE IF NOT EXISTS clinic_sync_receipts (
  idempotency_key TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TRIGGER IF NOT EXISTS clinic_invoice_no_update
BEFORE UPDATE ON clinic_invoices BEGIN SELECT RAISE(ABORT,'invoices are immutable'); END;
CREATE TRIGGER IF NOT EXISTS clinic_invoice_no_delete
BEFORE DELETE ON clinic_invoices BEGIN SELECT RAISE(ABORT,'invoices are immutable'); END;
CREATE TRIGGER IF NOT EXISTS clinic_invoice_item_no_update
BEFORE UPDATE ON clinic_invoice_items BEGIN SELECT RAISE(ABORT,'invoice items are immutable'); END;
CREATE TRIGGER IF NOT EXISTS clinic_invoice_item_no_delete
BEFORE DELETE ON clinic_invoice_items BEGIN SELECT RAISE(ABORT,'invoice items are immutable'); END;

CREATE VIEW IF NOT EXISTS clinic_admin_financial_summary AS
SELECT
  (SELECT COALESCE(SUM(payable_rial),0) FROM clinic_invoices) AS revenue_rial,
  (SELECT COALESCE(SUM(amount_rial),0) FROM clinic_expenses) AS expenses_rial,
  (SELECT COALESCE(SUM(doctor_commission_rial),0) FROM clinic_invoice_items) AS doctor_commission_rial,
  (SELECT COALESCE(SUM(operator_commission_rial),0) FROM clinic_invoice_items) AS operator_commission_rial,
  (SELECT COUNT(*) FROM clinic_customers) AS customer_count,
  (SELECT COUNT(*) FROM clinic_invoice_items) AS service_count,
  (SELECT COUNT(*) FROM clinic_invoices) AS invoice_count;

PRAGMA foreign_keys = ON;

-- Rate-limit failed sign-in attempts without storing raw client IP addresses.
CREATE TABLE IF NOT EXISTS clinic_login_attempts (
  ip_hash TEXT PRIMARY KEY,
  failed_count INTEGER NOT NULL DEFAULT 0 CHECK(failed_count >= 0),
  window_started_at TEXT NOT NULL,
  locked_until TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
