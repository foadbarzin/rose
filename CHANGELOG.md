# Changelog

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

## 1.4.6 — Responsive navigation breakpoint fix (2026-12-15)
- Fixed compact/mobile breakpoint detection so navigation submenus are moved into the mobile overlay layer only on compact screens.
- Kept the mobile hamburger drawer and the desktop fixed sidebar behavior.
- Re-synchronizes submenu placement when the viewport is resized or the device orientation changes.
- Updated the in-app release notes and Worker health version.
- No D1 migrations or financial/user data changes.
