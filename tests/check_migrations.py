import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")

for migration in sorted((ROOT / "migrations").glob("*.sql")):
    db.executescript(migration.read_text(encoding="utf-8"))

required = {
    "users", "accounts", "transactions", "audit_log",
    "account_code_sequences", "document_sequences",
    "journal_entries", "journal_lines",
}
found = {
    row[0] for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table'"
    )
}
assert required.issubset(found), f"Missing tables: {required - found}"

# Account code and document number sequences must increment safely.
for expected in (1, 2, 3):
    row = db.execute(
        """INSERT INTO account_code_sequences(parent_key, next_value)
           VALUES ('ROOT', 1)
           ON CONFLICT(parent_key) DO UPDATE SET next_value=next_value+1
           RETURNING next_value"""
    ).fetchone()
    assert row[0] == expected

db.execute(
    "INSERT INTO accounts(id, code, name, account_type) VALUES (?, ?, ?, ?)",
    ("cash", "01", "Cash", "asset"),
)
db.execute(
    "INSERT INTO accounts(id, code, name, account_type) VALUES (?, ?, ?, ?)",
    ("capital", "02", "Capital", "equity"),
)
db.execute(
    """INSERT INTO journal_entries
       (id, document_no, entry_date, fiscal_year, description)
       VALUES ('entry-1', 'JV-1405-000001', '2026-12-08', '1405', 'Opening')"""
)
db.execute(
    """INSERT INTO journal_lines
       (id, journal_entry_id, line_no, account_id, debit_rial, credit_rial)
       VALUES ('line-1', 'entry-1', 1, 'cash', 125000, 0)"""
)
db.execute(
    """INSERT INTO journal_lines
       (id, journal_entry_id, line_no, account_id, debit_rial, credit_rial)
       VALUES ('line-2', 'entry-1', 2, 'capital', 0, 125000)"""
)

debit, credit = db.execute(
    "SELECT SUM(debit_rial), SUM(credit_rial) FROM journal_lines"
).fetchone()
assert debit == credit == 125000, "Double-entry journal is not balanced"

# A line cannot be both debit and credit or neither.
for values in (
    ("bad-1", "entry-1", 3, "cash", 10, 10),
    ("bad-2", "entry-1", 4, "cash", 0, 0),
):
    try:
        db.execute(
            """INSERT INTO journal_lines
               (id, journal_entry_id, line_no, account_id, debit_rial, credit_rial)
               VALUES (?, ?, ?, ?, ?, ?)""",
            values,
        )
        raise AssertionError("Invalid journal line was accepted")
    except sqlite3.IntegrityError:
        pass

# Posted entries and their lines are immutable.
for statement in (
    "UPDATE journal_entries SET description='Changed' WHERE id='entry-1'",
    "DELETE FROM journal_entries WHERE id='entry-1'",
    "UPDATE journal_lines SET debit_rial=1 WHERE id='line-1'",
    "DELETE FROM journal_lines WHERE id='line-1'",
):
    try:
        db.execute(statement)
        raise AssertionError(f"Immutable-ledger trigger failed: {statement}")
    except sqlite3.IntegrityError:
        pass

print("PASS: migrations, foreign keys, account sequences, balanced lines and immutable posted entries")
