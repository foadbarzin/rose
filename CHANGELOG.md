# Changelog

## 1.5.2 — Telegram diagnostics and delivery validation (2026-12-15)
- Added admin-only status checks for bot identity, webhook URL, pending updates, and manager chat identity.
- Setup validates bot identity and confirms the webhook after registration.
- Added real test-message action and manager chat validation before sending reports.
- Telegram API errors are surfaced to the admin instead of a generic internal server error.
- No D1 migrations or financial data changes.

## 1.5.1 — Single server connection indicator (2026-12-15)
- Removed the second server connection badge beside the dashboard title.
- Kept the header commandbar connection indicator as the single server connection status.
- Kept Telegram connection diagnostics independent in the Telegram settings panel.
- No D1 migrations or data changes.

## 1.5.0 — Telegram diagnostics and connection test (2026-12-15)
- Added an authenticated Telegram status endpoint that verifies bot identity, webhook URL, pending updates, last Telegram API error, and manager chat identity without exposing the chat ID or bot token.
- Setup now verifies getMe, registers the webhook, and confirms getWebhookInfo instead of treating setWebhook alone as a successful connection.
- Added a test-message action that verifies the saved chat belongs to the configured manager before sending.
- Records the timestamp when the manager's /start update is received.
- Removed the duplicate dashboard server-connection badge; the header remains the single server connection indicator.
- No D1 migrations or financial/user data changes.

## 1.4.9 — Closed submenu state fix (2026-12-15)
- Fixed the mobile drawer showing multiple submenus while their groups were not selected.
- Added explicit closed-state visibility, accessibility, and pointer-event rules; only an explicitly open group can show its submenu.
- Preserved the active child page behavior and desktop sidebar.
- No D1 migrations or financial/user data changes.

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
