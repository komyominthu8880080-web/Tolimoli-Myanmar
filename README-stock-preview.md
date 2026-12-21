# Tolimoli Admin Test Stock candidate

Based on the existing standalone `qa/admin-owner` revision
`63865becfc4dc8460b12fd556dcdbd51085de818`. This folder is **not** a production
site or a replacement for the real Checkout.

## What is wired
The owner-only QA dashboard uses `POST /qa-stock` for synthetic checkout,
version-checked stock adjustment, and cancellation. The order adapter accepts
the current storefront's stock-related `items[].id/qty/color` and `focGift.id`
fields. Test product recipes and eligibility are server-owned. The production
checkout, referrals, uploads, notifications, production Firebase, and real
price/payment calculations are not exercised by these fixtures. Manual gifts
are deliberately unsupported in this candidate.

One SQLite statement reserves item, component and gift stock and records the
order, or rolls back all of it. Tests count a component twice when its recipe
requires two units, aggregate the same SKU/variant across lines, and verify
that cancelling once restores the recorded quantity. Existing owner, packing
and COD functions keep their separate database.

## Local tests
With Node 24: `node --test tests/*.test.mjs`.
Route tests exercise the actual Preview handler using SQLite and mocked
Firebase account verification; two UI tests use a simulated DOM. These do not
verify a deployed Cloudflare Pages build or a real sign-in.
A separate local Miniflare 5.20261217.0 D1 smoke also verified schema creation, checkout, replay, cancellation, stock adjustment and sold-out rollback. To rerun it, install Miniflare in a local test workspace and run `node tests/d1-smoke.mjs`. The statement list is generated from the bundled stock SQL, excluding the SQLite-only foreign keys PRAGMA.

## Cloudflare Preview gate
1. Provision a **new, empty, synthetic-only** D1 database. Do not use any
   current order/stock database or the existing owner QA database.
2. Verify and apply `storage/stock-000{1,2,3}.sql` in order in the D1 tooling;
   check the exact scope marker, seed quantities and empty stock order table.
3. Assign it to `TLM_STOCK_QA_DB` in **Preview only**. Preserve all existing
   variables, production bindings, roles and owner-activity records.
4. Deploy only to the existing QA branch after review; verify the preview
   revision, test auth, bundle+gift checkout and cancel, owner/staff isolation,
   and production/alternate-host rejection. Do not merge into or deploy main.
5. Current confirmation does not cover the real storefront integration. Test
   the complete Checkout/Admin workflows with fixtures before any proposal
   for production migration.
