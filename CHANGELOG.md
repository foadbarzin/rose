# Changelog

## 1.4.8 — Mobile navigation and submenu rebuild (2026-12-15)
- Rebuilt mobile navigation as a consistent vertical list with a compact brand header.
- Submenus now expand inline inside the right-side drawer instead of being portalled behind/over the drawer.
- Fixed outside-touch handling so tapping a submenu item does not close its parent before the click action.
- Preserved desktop fixed sidebar and role/permission visibility.
- No D1 migrations or financial/user data changes.

## 1.4.7 — Hamburger drawer interaction fix (2026-12-15)
- Reworked mobile hamburger interaction with explicit open/close state and direct sidebar visibility, transform, pointer-event, and stacking updates.
- Raised the mobile drawer/backdrop layer above dashboard content and preserved the fixed desktop sidebar.
- Close the drawer after selecting a menu item, tapping the backdrop, pressing Escape, or switching to desktop width/orientation.
- Updated in-app release notes and Worker health version.
- No D1 migrations or financial/user data changes.

## 1.4.6 — Responsive navigation breakpoint fix (2026-12-15)
- Fixed compact/mobile breakpoint detection so navigation submenus are moved into the mobile overlay layer only on compact screens.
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
