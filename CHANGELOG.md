## 1.0.1 — 2026-12-10
- Changed the footer product label to «اپ مالی».
- Made “Foad Barzin” a keyboard-accessible link to https://t.me/FoadBarzin; opens Telegram in a new tab/window with safe rel attributes.
- Added matching footer styling to the source HTML and deployed Worker HTML bundle.
- No database schema, records, authentication, or financial calculations changed.

# Changelog

## 1.0.0 — White Rose Clinic replacement
- Replaced Rose Finance application identity and database configuration with White Rose Clinic.
- Removed the legacy finance migrations and tests from the active project.
- Consolidated the clinic schema into a clean first migration.
- Created a separate clinic D1 database; the previous finance database remains untouched for rollback.
- Bundled the Persian RTL interface and PWA assets into the Worker module for direct deployment.
- Added one-time bootstrap form for creating the first administrator with an owner-selected password.
- CI now verifies that legacy finance tables are absent from the clinic schema.

## Earlier development
- Initial clinic APIs and interface, authentication, permissions, invoices, expenses, commissions, audit logging, and PWA shell were developed on the feature branch.
