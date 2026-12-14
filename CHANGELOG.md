## 1.4.4 — 2026-12-14
- Rebuild the mobile dashboard to match the supplied reference: branded emerald header, dashboard title/actions/welcome sequence, report-range panel, two-column white KPI cards, and fixed five-item bottom navigation.
- Match the reference palette, gold separators, icon alignment, spacing, and mobile copyright/creator-credit placement.
- Preserve the existing desktop layout, menu navigation, report filters, data calculations, permissions, and D1 schema.
- Bump app/API version to 1.4.4 and PWA shell cache to v18.

## 1.4.3 — 2026-12-14
- Standardize navigation, dashboard KPI, and action icons with one lightweight inline SVG outline family.
- Use consistent stroke width, sizing, alignment, and clinic colors across navigation and dashboard cards.
- Remove legacy pseudo-element glyphs to prevent duplicate or mismatched navigation icons.
- Move dashboard refresh beside the connection status in the dashboard heading row while preserving its loading and refresh behavior.
- Bump the PWA shell cache to v17 and app/API version to 1.4.3.
- No database schema, users, invoices, permissions, or financial data changed.

## 1.4.2 — 2026-12-14
- Move the dashboard refresh action directly beside the daily, weekly, monthly and custom date-range controls on mobile and desktop.
- Remove the auto-push spacing that forced the refresh button onto a separate row and created excess blank space in the dashboard toolbar.
- Preserve the dashboard refresh handler, date filters, report data, and existing mobile layout.
- Bump the PWA shell cache to v16 and app/API version to 1.4.2.
- No database schema, user, invoice, permission, or financial data changes.

## 1.4.1 — 2026-12-14
- Prevent portalled mobile navigation submenus from appearing over the login/setup screen before authentication.
- Initialize closed mobile submenu portals as hidden and synchronize their accessibility state when navigation is reparented.
- Reject submenu-open requests outside an authenticated session and close any stale open groups before entering a session.
- Preserve the existing anchored two-column mobile submenu layout, navigation destinations, copyright, and all 1.4.0 clinic features.
- Bump the PWA shell cache to v15 so mobile clients receive the corrected navigation.
- No D1 schema, records, users, invoices, permissions, authentication data, or financial calculations changed.

## 1.4.0 — 2026-12-14
- Add admin-only Telegram chat ID settings; bot token is read only from the Cloudflare TELEGRAM_BOT_TOKEN secret.
- Send an invoice notification after the immutable invoice transaction succeeds; Telegram delivery failures do not undo invoice creation.
- Require administrator approval before issuing invoices with a whole-invoice discount; approvals create the invoice and rejected requests remain auditable.
- Add an admin information-management panel for selective and bulk soft-deactivation; financial invoices and invoice items remain immutable.
- Add optional browser-generated ambient audio with explicit opt-in, off by default, and a volume control.
- Additive D1 migration only; existing clinic records and financial history are preserved.
- Bump the PWA shell cache to v14.
 
# Changelog

## 1.3.2 — 2026-12-11
- Clear the previously active standalone navigation item when opening a different navigation group.
- Keep the selected child page and its parent group highlighted consistently when switching between grouped and standalone navigation.
- Add browser regression coverage for Expenses → Definitions → Services → Expenses on mobile and desktop viewports.
- No D1 schema, records, users, invoices, permissions, authentication, or financial calculations changed.

## 1.3.1 — 2026-12-11
- Anchor mobile submenu panels to the active navigation item and place them directly above the bottom navigation.
- Reduce submenu width, height, spacing and button dimensions for a compact two-column layout.
- Reserve scroll space while a submenu is open so lower form fields remain reachable.
- Move the submenu close control to the right side of its RTL heading.
- Add browser regression assertions for compact panel dimensions and separation from bottom navigation.
- No database schema, records, users, invoices, permissions, authentication, or financial calculations changed.

## 1.3.0 — 2026-12-11
- Removed duplicate logout actions from the bottom navigation and sidebar; the workspace header logout remains the single exit action.
- Reworked mobile submenus into compact, titled two-column panels with a close control, smaller consistent actions and clearer active states.
- Unified desktop navigation spacing, typography, group toggles and nested submenu styling.
- Balanced the five primary mobile navigation destinations across the bottom bar.
- Added navigation regression checks for submenu headers, duplicate logout removal, active states and viewport geometry.
- No D1 schema, users, invoices, permissions, financial calculations or authentication behavior changed.

## 1.2.9 — 2026-12-11
- Unified dimensions, typography, borders and active/hover feedback for grouped and standalone navigation items.
- Made open groups visibly active and kept the selected page highlighted.
- Added a short-landscape phone layout with a compact vertical sidebar; submenus flow directly below their group instead of floating above the navigation.
- Kept portrait mobile bottom navigation and its independent submenu behavior.
- Added browser regression coverage for 736×390 landscape navigation and active group feedback.
- No D1 schema, user records, invoices, financial calculations, authentication rules or permissions changed.

## 1.2.8 — 2026-12-11
- Rebuilt mobile navigation layout to prevent the fixed bottom bar, copyright credit and submenu from overlapping the page or one another.
- Moved mobile submenus to the document layer so iOS Safari scrolling containers and backdrop filters cannot clip or intercept menu taps.
- Kept desktop submenus in their original sidebar groups and synchronized placement on viewport resize/orientation changes.
- Added outside-tap and Escape dismissal, accessible expanded state, touch targets and reserved page space for the bottom navigation.
- Expanded browser navigation coverage to portrait, landscape, narrow-phone and desktop viewports.
- Preserved the existing D1 binding, schema, user records, invoices, financial calculations, authentication, permissions, logo and creator copyright.

## 1.2.7 — 2026-12-11
- Replaced capture-phase delegated navigation with direct click listeners for every group toggle and submenu item.
- Kept the merged groups functional: Registration (service entry and customers), Definitions (services, doctors, operators and commissions), and Users (user management and password change).
- Synchronized submenu visibility, ARIA state, selected page visibility and mobile close behavior.
- Added real Chromium browser regression tests for all 10 pages at desktop and mobile viewport sizes, using the production application script and real menu listeners.
- Bumped the PWA shell cache to v7 so installed clients fetch the corrected interface.
- No D1 schema, user records, invoices, financial calculations, authentication rules or permissions were changed.

## 1.2.3 — 2026-12-10
- Standardized the app-wide footer copyright as “© [current year] White Rose Clinic · کلیه حقوق محفوظ است” with a live Persian date.
- Preserved copyright at the bottom of the app and sidebar; made the creator name in printed invoices clickable to Telegram.
- All visible “Foad Barzin” creator credits open https://t.me/FoadBarzin.
- No menus, dashboard layout, logo artwork, database records, or financial calculations changed.

## 1.2.2 — 2026-12-10
- Made the “Foad Barzin” name clickable to https://t.me/FoadBarzin in both mobile and desktop Powered by credits, while preserving the page-bottom creator link.
- No layout, navigation, database, data, Jalali date logic, permissions or financial calculations changed.

## 1.2.1 — 2026-12-10
- Normalized Persian/Arabic digits, bidi marks and common separators in Jalali dashboard date inputs.
- Fixed the report end-date formatter typo that left the Jalali end date unset; normalized Persian/Arabic digits, bidi marks and common separators, and restored the current range when either value is empty or malformed.
- Added browser-level checks for the real embedded logo, Jalali date conversion/defaults, and mobile creator-credit placement.
- No navigation, visual layout, database, stored records, permissions or financial calculations changed.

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
