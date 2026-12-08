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
    "clinic_sync_receipts", "clinic_rooms", "clinic_equipment", "clinic_appointments", "clinic_medical_profiles", "clinic_clinical_notes", "clinic_consents", "clinic_treatment_plans", "clinic_treatment_sessions", "clinic_suppliers", "clinic_inventory_items", "clinic_inventory_batches", "clinic_inventory_movements", "clinic_payments", "clinic_customer_files", "clinic_message_preferences", "clinic_message_log"
}
assert required <= tables, required - tables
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

# Appointment scheduling must reject overlapping reservations for the same provider/resource.
db.execute("INSERT INTO clinic_rooms(id,name) VALUES ('room1','Room 1')")
db.execute("INSERT INTO clinic_appointments(id,customer_id,service_id,doctor_id,room_id,starts_at,ends_at) VALUES ('a1','c1','s1','d1','room1','2026-12-09T09:00:00Z','2026-12-09T10:00:00Z')")
try:
    db.execute("INSERT INTO clinic_appointments(id,customer_id,service_id,doctor_id,room_id,starts_at,ends_at) VALUES ('a2','c1','s1','d1','room1','2026-12-09T09:30:00Z','2026-12-09T10:30:00Z')")
    raise AssertionError("Overlapping appointment accepted")
except sqlite3.IntegrityError:
    pass
print("PASS: appointment overlap prevention and extended clinic modules")

# Payment guard must reject amounts above the invoice balance.
try:
    db.execute("INSERT INTO clinic_payments(id,invoice_id,amount_rial,method,paid_at) VALUES ('p1','i1',100001,'cash','2026-12-09T10:00:00Z')")
    raise AssertionError("Overpayment accepted")
except sqlite3.IntegrityError:
    pass
# Inventory guard must reject consumption above the received batch quantity.
db.execute("INSERT INTO clinic_inventory_items(id,name,unit) VALUES ('item1','Filler','ml')")
db.execute("INSERT INTO clinic_inventory_batches(id,item_id,batch_number,received_date,quantity_received) VALUES ('batch1','item1','LOT-1','2026-12-08',5)")
db.execute("INSERT INTO clinic_inventory_movements(id,batch_id,movement_type,quantity) VALUES ('move1','batch1','receipt',5)")
try:
    db.execute("INSERT INTO clinic_inventory_movements(id,batch_id,movement_type,quantity) VALUES ('move2','batch1','consumption',6)")
    raise AssertionError("Negative inventory accepted")
except sqlite3.IntegrityError:
    pass
print("PASS: inventory and payment database integrity guards")
