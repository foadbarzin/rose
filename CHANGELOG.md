## 1.2.0 — 2026-12-10
- Fixed the deployed dashboard by synchronizing `src/assets.js` with the current `public/index.html`; the Worker had been serving a stale HTML bundle missing Jalali report-date initialization.
- Restored the approved gold clinic logo from the saved original image asset; replaced the corrupted/truncated embedded WebP data with a valid JPEG data URI in header, login, and invoice views.
- Removed the duplicate creator credit from the top header. Kept “Powered by Foad Barzin” at the bottom of the desktop sidebar and at the bottom of the mobile page.
- Kept the White Rose Clinic identity, menu structure, dashboard layout, data, and existing copyright/date footer; no database records or financial calculations changed.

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
