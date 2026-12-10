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

## 1.1.8 — Dashboard first-load reliability, release identity, and copyright (2026-12-10 | 1405/09/19)
- Initialize the current Jalali month start/end before the first dashboard request after login.
- Add a defensive date-bound initializer so empty dashboard filters are never sent to the API.
- Correct signed integer division in the Jalali-to-Gregorian conversion (truncate toward zero for negative month offsets); verify the known conversion 1405/09/19 → 2026-12-10 in Chromium.
- Replace fail-fast initial loading with `Promise.allSettled`; one failed panel no longer prevents other panels from loading.
- Surface dashboard API errors in the dashboard status and connection indicator instead of masking request failures as zero-valued metrics.
- Synchronize the visible version chip and the Worker health endpoint to version 1.1.8.
- Add a dated release entry with exact user-facing change details.
- Bump the PWA shell cache to v6 so installed iPhone/Safari clients discard the prior cached shell and fetch the current release.
- Add the White Rose Clinic copyright notice and the exact attribution `Powered by Foad Barzin`, plus a live Persian calendar date in the footer.
- Refine the mobile report toolbar, KPI card sizing, numeric alignment, error messaging, and footer layout.
