# White Rose Clinic — Project Status

Last updated: 2026-12-15
Current production version: 1.4.6
GitHub repository: foadbarzin/rose
Working branch: feature/white-rose-clinic-v1

## Production environment
- Cloudflare Worker: `white-rose-clinic`
- Production URL: https://white-rose-clinic.foadbarzin.workers.dev
- D1 database: `white-rose-clinic-db`
- Database binding: `DB`
- Existing Telegram bot secret binding is retained during Worker uploads.

## 1.4.6 navigation changes
- Mobile uses the hamburger button and off-canvas sidebar drawer.
- Desktop retains the fixed right-to-left sidebar.
- Navigation group submenus use the actual 760px responsive breakpoint.
- Submenu placement is synchronized on resize and orientation changes.
- The release dialog and health endpoint report version 1.4.6.

## Data protection
- No database migrations were changed or applied for this release.
- No financial, invoice, customer, user, session, or audit records were modified.
- Existing D1 and secret bindings are retained.

## Verification
- Worker bundle structure and navigation selectors are checked in CI.
- JavaScript syntax checks run against the Worker modules and embedded UI scripts.
- Production health endpoint is checked after deployment.
