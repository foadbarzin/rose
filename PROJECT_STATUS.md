# White Rose Clinic — Project Status

Last updated: 2026-12-15
Current production version: 1.5.2
GitHub repository: foadbarzin/rose
Working branch: feature/white-rose-clinic-v1

## Production environment
- Cloudflare Worker: `white-rose-clinic`
- Production URL: https://white-rose-clinic.foadbarzin.workers.dev
- D1 database: `white-rose-clinic-db`
- D1 binding: `DB`
- Telegram bot secret binding: `TELEGRAM_BOT_TOKEN`

## 1.5.2 Telegram diagnostics and delivery validation
- Added bot identity, webhook, and manager chat validation.
- Added real test-message action and clearer Telegram API errors.
- No database migrations or financial data changes.

## 1.5.1 UI correction
- Removed the duplicate dashboard server-connection badge. Only the header shows server connectivity.
- Telegram diagnostics remain separate.

## 1.5.0 Telegram changes
- Admin-only Telegram status endpoint checks bot identity, webhook URL, pending updates, Telegram's latest webhook error, and manager chat identity.
- Setup verifies bot identity before setting the webhook and checks Telegram's returned webhook configuration.
- Admin-only test-message endpoint checks the saved Chat ID username against the configured manager before sending a test message.
- Webhook records the timestamp of the manager's `/start` message.
- Dashboard duplicate server connection badge removed; header indicator is the single server connection status.

## Data protection
- No database migrations were changed or applied for this release.
- No financial, invoice, customer, user, session, or audit records were modified.
- Existing D1 and secret bindings are retained.
