## 1.2.1 — 2026-12-10
- Hardened Jalali date parsing against invisible Unicode direction marks that can be included by mobile RTL text inputs.
- Incremented the service-worker cache from v5 to v6 so mobile browsers discard the previous cached app shell and fetch the deployed release.
- Preserved the approved logo assets, mobile Powered by placement, sidebar credit, page-bottom copyright, Telegram link, navigation, and financial logic.
- No database schema, stored data, permissions, or financial calculations changed.

## 1.2.0 — 2026-12-10
- Replaced the truncated embedded logo with a verified WebP logo from the user's supplied project assets.
- Removed the mobile header credit under the title and restored “Powered by Foad Barzin” at the bottom navigation area; desktop sidebar credit remains at its original bottom position.
- Made dashboard date-range initialization resilient: initialize the current Jalali month after digit localization and recover missing range values before API requests.
- Preserved the page-bottom copyright footer and Telegram creator link.
- No navigation, database schema, stored data, permissions, or financial calculations changed.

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
