# Rose Finance - Project Status

Last updated: 2026-12-10
Current code version: 1.2.0
Default branch: main

## Confirmed in GitHub
- Worker entry point and static assets exist.
- D1 migrations 0001 and 0002 exist.
- Account and double-entry journal APIs exist.
- Persian RTL UI includes account setup, voucher entry and trial balance.
- API uses a server-side secret; the browser session keeps the key only in sessionStorage.
- SQL smoke test passed locally for the ledger schema, sequence generation, balanced lines and posted-entry immutability.
- Jalali conversion spot checks passed for 1404/01/01, 1405/01/01, 1405/09/17 and 1405/12/29.

## Not complete / not production ready
- No Cloudflare D1 database ID has been configured.
- Migrations have not been applied to a real Cloudflare database.
- Worker has not been deployed or tested against a live D1 binding.
- Multi-user authentication, user provisioning, roles and session management are not implemented.
- Shared API-token access is a temporary single-admin development gate, not a production identity system.
- No automated integration test suite, security review, backup/restore drill or load test.
- No edit/reversal workflow, attachments, bank reconciliation, closing periods or export files.

## Required before production
1. Configure the real D1 database ID in wrangler.toml.
2. Apply migrations to the target D1 database.
3. Set a strong ROSE_API_TOKEN Worker secret.
4. Implement proper user authentication and authorization (preferably Cloudflare Access JWT validation or a dedicated identity provider).
5. Add request rate limiting, backup policy, reversal workflow and automated tests.
6. Deploy to a staging Worker, run API/UI acceptance tests, then deploy production.


## 1.2.0 release notes
- Worker HTML bundle is synchronized with `public/index.html`.
- Restored the approved gold logo image and corrected the mobile creator-credit placement.
- Dashboard Jalali date range initialization is included in the deployed Worker HTML.
