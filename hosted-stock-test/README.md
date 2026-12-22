# Dedicated hosted Stock TEST ONLY — NEVER MERGE
Cloudflare Pages project: **tolimoli-stock-test-20261222**
Exact URL: https://tolimoli-stock-test-20261222.pages.dev
Source branch: qa/stock-dedicated-20261222, root directory hosted-stock-test,
build output directory public, no build command. Do not add a custom domain.
Do not bind this application to any existing Database or existing QA D1.
The existing Tolimoli Pages project and live product/site configuration remain untouched.

Required for this isolated project only:
- APP_ENV = stock-test
- STOCK_TEST_SCOPE = tolimoli-stock-test-20261222-dedicated-v1
- STOCK_TEST_FIREBASE_WEB_API_KEY = existing Test Firebase Web API key (not production)
- STOCK_TEST_OWNER_UID = verified Test owner account UID
- Optional STOCK_TEST_PACKING_UID / STOCK_TEST_SHOPPER_UID = distinct Test UIDs
- D1 binding TLM_STOCK_V2_QA_DB = NEW empty dedicated D1 database (tolimoli-stock-v2-test-20261222).
  Apply migrations 0001 through 0011 in order **only on this new empty synthetic database**.
  Only synthetic stock/receipts are seeded. Dedicated marker 0011 is required before any command can run.

No production Firebase URL/secret, production database, payment providers or notifications in the app.
Test-only Firebase Authentication verifies every action with accounts:lookup; UI stores only a Test
ID token in sessionStorage, not password. Test user should never enter a production Admin PIN.
A created branch preview of the old Pages project is not this new application; it remains
protected by the existing exact-host owner QA middleware. This branch is not a production PR.

Run local regression hosted-stock-isolation.test.mjs before shipping. After deployment, verify
old host and wrong scope blocked, valid owner sign-in, stock 24 -> 29 -> 27 -> checkout/dispatch ->
inspected return and explicit 0 -> exact ledger; reload and same-ID retries. Do not ask Blue
to physically count before production-compatible Admin flow and writer fence are actually ready.

The wrangler.toml in this dedicated folder pins the D1 ID of the new empty
synthetic database and the exact stock-test scope; no production binding is
included. Configure the Test Firebase web key and verified Test owner UID
as encrypted project secrets, not repository files. For this dedicated
database only, the owner Test login can run "Test Database အစပြုမည်" once.
The fixed 11 migrations are batched in short atomic transactions; the first
stage refuses any non-empty database, subsequent stages require the immutable
scope progress marker, and the final dedicated marker blocks any re-run.
Arbitrary SQL/body input, wrong DB ID, non-owner, old host and production
mode are refused. Once initialized, normal API access requires the dedicated
database marker as well as verified Test Firebase identity.
