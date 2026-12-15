# White Rose Clinic — Project Status

Last updated: 2026-12-15
Current production version: 1.4.8
GitHub repository: foadbarzin/rose
Working branch: feature/white-rose-clinic-v1

## Production environment
- Cloudflare Worker: `white-rose-clinic`
- Production URL: https://white-rose-clinic.foadbarzin.workers.dev
- D1 database: `white-rose-clinic-db`
- D1 binding: `DB`
- Telegram bot secret binding is retained during Worker uploads.

## 1.4.8 navigation changes
- Mobile menu uses a compact header and aligned vertical menu items.
- Submenus remain inside the drawer and expand inline below their parent groups.
- Outside-touch handling ignores taps inside submenu items so their click actions can run.
- Desktop retains the fixed right-to-left sidebar and permission filtering.

## Data protection
- No database migrations were changed or applied for this release.
- No financial, invoice, customer, user, session, or audit records were modified.
- Existing D1 and secret bindings are retained.

## Verification
- Worker bundle structure and navigation selectors are checked in CI.
- JavaScript syntax checks run against Worker modules and embedded UI scripts.
- Production deployment and version are checked after upload.
