PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS account_code_sequences (
  parent_key TEXT PRIMARY KEY,
  next_value INTEGER NOT NULL DEFAULT 1 CHECK (next_value BETWEEN 1 AND 99)
);

CREATE TABLE IF NOT EXISTS document_sequences (
  sequence_key TEXT PRIMARY KEY,
  next_value INTEGER NOT NULL DEFAULT 1 CHECK (next_value >= 1)
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  document_no TEXT NOT NULL UNIQUE,
  entry_date TEXT NOT NULL,
  fiscal_year TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'posted' CHECK (status = 'posted'),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS journal_lines (
  id TEXT PRIMARY KEY,
  journal_entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE RESTRICT,
  line_no INTEGER NOT NULL CHECK (line_no > 0),
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  description TEXT,
  debit_rial INTEGER NOT NULL DEFAULT 0 CHECK (debit_rial >= 0),
  credit_rial INTEGER NOT NULL DEFAULT 0 CHECK (credit_rial >= 0),
  CHECK ((debit_rial > 0 AND credit_rial = 0) OR (credit_rial > 0 AND debit_rial = 0)),
  UNIQUE (journal_entry_id, line_no)
);

CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_journal_entries_fiscal_year ON journal_entries(fiscal_year, document_no);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account ON journal_lines(account_id, journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_accounts_parent ON accounts(parent_id, code);

CREATE TRIGGER IF NOT EXISTS prevent_posted_journal_update
BEFORE UPDATE ON journal_entries
BEGIN
  SELECT RAISE(ABORT, 'posted journal entries are immutable');
END;

CREATE TRIGGER IF NOT EXISTS prevent_posted_journal_delete
BEFORE DELETE ON journal_entries
BEGIN
  SELECT RAISE(ABORT, 'posted journal entries are immutable');
END;

CREATE TRIGGER IF NOT EXISTS prevent_journal_line_update
BEFORE UPDATE ON journal_lines
BEGIN
  SELECT RAISE(ABORT, 'journal lines are immutable');
END;

CREATE TRIGGER IF NOT EXISTS prevent_journal_line_delete
BEFORE DELETE ON journal_lines
BEGIN
  SELECT RAISE(ABORT, 'journal lines are immutable');
END;
