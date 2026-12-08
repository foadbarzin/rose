# Changelog

## Unreleased — White Rose Clinic foundation
- Replaced the legacy finance interface with a Persian RTL clinic management interface.
- Added clinic schema for users, sessions, login throttling, customers, services, providers, commissions, invoices, expenses, audit events, and idempotency receipts.
- Added PBKDF2-SHA256 password hashing, session tokens, role/permission checks, failed-login throttling, and secure owner-selected initial admin credentials.
- Added customer, service, doctor, operator, commission, invoice, expense, dashboard, and admin user APIs.
- Added invoice history/detail, Jalali invoice numbering, service-specific commission rates, and dashboard reporting.
- Added installable PWA metadata and offline static-shell caching without caching private API responses.
- Expanded CI to check Worker, frontend, service-worker syntax, manifest structure, and database schema invariants.
- Rewrote setup/API/deployment documentation and documented production safety gates.

### Remaining before real operation
- D1 staging migration and integration testing.
- Production migration and Worker deployment.
- Independent security review and backup/restore rehearsal.
- Full user lifecycle management, invoice correction workflow, and PDF/Excel exports.

## 0.2.0 - 2026-12-08
- Added three-level account hierarchy with generated account codes.
- Added double-entry journal tables and immutable posted entries.
- Added unique voucher numbering by Jalali fiscal year.
- Added protected account, journal and trial-balance API endpoints.
- Added Persian RTL screens for accounts, journal entry and trial balance.
- Added Jalali date input conversion to Gregorian ISO storage.
- Added setup instructions and documented security limitations.

## 0.1.0 - 2026-12-08
- Initialized Cloudflare Workers and D1 project structure.
- Added Persian RTL dashboard shell and health endpoint.
- Added initial database schema.
