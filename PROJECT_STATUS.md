# White Rose Clinic — Project Status

Last updated: 2026-12-15
Current production version: 1.4.9
GitHub repository: foadbarzin/rose
Working branch: feature/white-rose-clinic-v1

## Production environment
- Cloudflare Worker: `white-rose-clinic`
- Production URL: https://white-rose-clinic.foadbarzin.workers.dev
- D1 database: `white-rose-clinic-db`
- D1 binding: `DB`
- Telegram bot secret binding is retained during Worker uploads.

## 1.4.9 navigation changes
- A submenu is visible only when its own parent group is explicitly open.
- Closed groups are hidden and non-interactive even if older CSS rules remain.
- The active child page can still open its parent group.
- Desktop sidebar and existing permissions remain unchanged.

## Data protection
- No database migrations were changed or applied for this release.
- No financial, invoice, customer, user, session, or audit records were modified.
- Existing D1 and secret bindings are retained.
