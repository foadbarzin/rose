## 1.2.6 — 2026-12-10
- Made merged navigation groups synchronize open/closed state, `aria-expanded`, submenu visibility and responsive display explicitly, preventing CSS cascade differences from hiding menus on desktop or mobile.
- Replaced isolated/synthetic navigation testing with Chromium checks that execute the complete production HTML and inline scripts, click every desktop destination and every mobile submenu child, and verify copyright visibility.
- Bumped the PWA shell cache to force installed clients to fetch the updated navigation and copyright UI.

## 1.2.5 — 2026-12-10
- Replaced per-button navigation wiring with one delegated click handler registered before app initialization, covering desktop and mobile group toggles and child-page navigation.
- Ensured hidden navigation groups and entries remain hidden despite sidebar layout CSS.
- Added a persistent mobile copyright line with explicit `Copyright ©` and `All rights reserved`, while retaining the page and sidebar copyright notices.
- Updated browser regression checks to execute the production delegated navigation handler rather than synthetic click handlers.

## 1.2.4 — 2026-12-10
- Added explicit `Copyright ©` and `All rights reserved` wording to the app footer and sidebar copyright notice; copyright years update dynamically.
- Moved password change under the Users submenu.
- Grouped invoice/service registration and customers under “ثبت خدمات”.
- Grouped service definitions, doctors, operators and commissions under “تعاریف”.
- Restored a visible mobile bottom-navigation logout icon while retaining the desktop sidebar logout control and shared logout action.
- Preserved permission checks, login flow, existing panel IDs, data, database schema and financial calculations.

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
