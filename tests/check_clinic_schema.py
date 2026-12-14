import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parents[1]
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
for path in sorted((root / "migrations").glob("*.sql")):
    db.executescript(path.read_text(encoding="utf-8"))

tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
required = {
    "clinic_users", "clinic_sessions", "clinic_login_attempts", "clinic_audit_log", "clinic_customers", "clinic_services",
    "clinic_providers", "clinic_provider_service_rates", "clinic_invoices",
    "clinic_invoice_items", "clinic_expenses", "clinic_invoice_sequences",
    "clinic_sync_receipts", "clinic_settings", "clinic_discount_requests"
}
assert required <= tables, required - tables
assert "amount_rial" in {r[1] for r in db.execute("PRAGMA table_info(clinic_discount_requests)")}
assert "is_active" in {r[1] for r in db.execute("PRAGMA table_info(clinic_customers)")}
assert "is_active" in {r[1] for r in db.execute("PRAGMA table_info(clinic_expenses)")}
legacy = {"users", "accounts", "transactions", "audit_log", "account_code_sequences", "document_sequences", "journal_entries", "journal_lines"}
assert not (legacy & tables), f"Legacy finance tables remain: {legacy & tables}"

db.execute("""INSERT INTO clinic_customers(id,first_name,last_name,phone) VALUES
 ('c1','Test','Customer','09120000001')""")
try:
    db.execute("INSERT INTO clinic_customers(id,first_name,last_name,phone) VALUES ('c2','Duplicate','Customer','09120000001')")
    raise AssertionError("Duplicate phone accepted")
except sqlite3.IntegrityError:
    pass

db.execute("""INSERT INTO clinic_services(id,name,price_rial) VALUES ('s1','Test service',100000)""")
db.execute("""INSERT INTO clinic_providers(id,provider_type,first_name,last_name,default_commission_bp) VALUES
 ('d1','doctor','Doc','One',1000),('o1','operator','Op','One',500)""")
db.execute("""INSERT INTO clinic_provider_service_rates(id,provider_id,service_id,commission_bp)
 VALUES ('r1','d1','s1',1500)""")
db.execute("""INSERT INTO clinic_invoices(id,invoice_no,customer_id,invoice_date,gross_rial,row_discount_rial,
 invoice_discount_rial,payable_rial,idempotency_key)
 VALUES ('i1','1405-000001','c1','2026-12-08',100000,0,0,100000,'idem-1')""")
db.execute("""INSERT INTO clinic_invoice_items(id,invoice_id,line_no,service_id,service_name_snapshot,
 doctor_id,doctor_name_snapshot,operator_id,operator_name_snapshot,quantity,unit_price_rial,row_discount_bp,
 row_gross_rial,row_discount_rial,invoice_discount_share_rial,net_rial,doctor_commission_bp,doctor_commission_rial,
 operator_commission_bp,operator_commission_rial)
 VALUES ('it1','i1',1,'s1','Test service','d1','Doc One','o1','Op One',1,100000,0,100000,0,0,100000,1500,15000,500,5000)""")
try:
    db.execute("UPDATE clinic_invoices SET payable_rial=1 WHERE id='i1'")
    raise AssertionError("Invoice update accepted")
except sqlite3.IntegrityError:
    pass
try:
    db.execute("DELETE FROM clinic_invoice_items WHERE id='it1'")
    raise AssertionError("Invoice item delete accepted")
except sqlite3.IntegrityError:
    pass

summary = db.execute("SELECT revenue_rial,expenses_rial,doctor_commission_rial,operator_commission_rial FROM clinic_admin_financial_summary").fetchone()
assert summary == (100000,0,15000,5000), summary
print("PASS: clinic schema, unique customers, provider rates, immutable invoice lines, financial summary")
