# Changelog

## 1.4.6 — Responsive navigation fix (2026-12-15)
- Fixed mobile breakpoint detection so navigation submenus are moved into the mobile overlay layer only on compact screens.
- Kept the mobile hamburger drawer and the desktop fixed sidebar behavior.
- Re-synchronizes submenu placement when the viewport is resized or the device orientation changes.
- Updated the in-app release notes and Worker health version.
- No D1 migrations or financial/user data changes.

## 1.4.5 — Telegram and activity reporting
- Secure Telegram manager bot connection and automatic Chat ID registration after an authorized account starts the bot.
- Added latest operational activity, idle interval, and record-count reporting.
- Added manager reporting with payment details, service items, doctor/operator, discounts, amount, and payment method.

## 1.4.4 — Mobile layout
- Rebuilt the mobile dashboard layout while preserving the original clinic logo and financial data.
- Updated the clinic palette and the five-item mobile navigation/copyright area.

## 1.4.3 — Navigation and dashboard
- Unified menu and dashboard icons.
- Moved the refresh control beside the dashboard connection status.

## 1.4.1 — Mobile submenu visibility
- Fixed submenu visibility around authentication and ensured hidden menu layers remain hidden before login.

## 1.0.0 — White Rose Clinic replacement
- Replaced Rose Finance application identity and database configuration with White Rose Clinic.
- Created a separate clinic D1 database; the previous finance database remains untouched.
- Bundled the Persian RTL interface and PWA assets into the Worker module.
- Added one-time bootstrap form for creating the first administrator.

