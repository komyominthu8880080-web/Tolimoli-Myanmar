# Restricted variant Admin · proposed isolated D1 TEST rehearsal

**Proposal only. No database, binding, migration, deploy, route or production record has been created or changed.** The previous Group migration database and the existing business rehearsal database are prohibited for this work. The real SKU remains unchanged.

## 1. Authorize and verify free tier before any setup

Proposed new dedicated D1 database name: `tolimoli-variant-topology-qa24` in the existing Cloudflare account. Use the exact currently verified UUID after creation; do not reuse an existing UUID or database. Verify account Free plan, database count, today’s read/write utilization, and storage first. The earlier Group DB setup verified a then-current count 6/10 before creation; that is not a claim about current availability.

Official Cloudflare D1 Free documentation (checked 2026-12-24): 10 databases/account, 500 MB per DB, 5 GB total, 5M rows read/day, 100k rows written/day, SQL statement maximum 100KB, SQL query duration 30 seconds, largest string/row 2 MB. Free limits are hard; do not enable any paid plan or use a DB above capacity. See [limits](https://developers.cloudflare.com/d1/platform/limits/) and [pricing](https://developers.cloudflare.com/d1/platform/pricing/). D1 reports row counts/duration through [return metadata](https://developers.cloudflare.com/d1/worker-api/return-object/). Do not assume local SQLite duration predicts actual D1 cost.

Require Blue's explicit permission for the named new free TEST DB and TEST Pages binding/deployment, not for live migration. If unavailable, keep local proof and do not add fees, delete other databases, repurpose Group, business, or media storage, or use production data.

## 2. Separate binding, exact scope, TEST authority

Only the existing TEST Pages project `tolimoli-business-rehearsal-20261223` (exact HTTPS TEST hostname `tolimoli-business-rehearsal-20261223.pages.dev`, `APP_ENV=rehearsal`) may later receive:
- `QA_VARIANT_TOPOLOGY_DB`: new dedicated TEST binding; manually verify displayed exact name and UUID before any code executes.
- `QA_VARIANT_TOPOLOGY_DB_ID`: exact new verified UUID from the control plane, not client-supplied.
- `QA_VARIANT_TOPOLOGY_ENABLED=1`: explicit flag only after reviewed TEST deploy. Unset/other means deny. This is in addition to existing runtime scope, no production flag.
- A proposed separate fixed `/variant-topology-test` page and exact owner-authenticated API route, no fallback binding, no arbitrary SQL/IDs. Do not mount a public Admin conversion in real `business-http`.

Use existing verified TEST Owner session/password authentication restricted to the known TEST Firebase project/owner identity; verify the JWT server-side per existing QA-owner pattern. Require exact host/origin, role identity, request schema, idempotency and no-store; reject live, shopper and guest credentials. After verification map only this purpose to internally fixed `synthetic-variant-owner` actor and gate to the dedicated DB; never expose flag/role/actor or DB selection to client. No actual owner passwords, live credentials, or real product data in source/logs. The local one-time loopback token is **not** hosted authentication.

## 3. Exact controlled schema and synthetic fixture only

Recheck actual candidate Git commit, blob hashes and schema manifest first. The exact local source had 75 base schema statements + 29 boundary statements + 8 restricted statements = 112 schema statements; largest is 37,551 UTF-8 bytes (fits published per-statement 100KB). This excludes future setup guard and seed statements; recalculate final manifest, each bound value/row and batch size before deployment. Keep all statements in a D1-managed batch (no manual BEGIN/COMMIT; [batch transactions](https://developers.cloudflare.com/d1/worker-api/d1-database/)). D1 must prove actual atomic behavior.

Create fixed synthetic safe and blocked product IDs inside the new empty DB. No live IDs, names, orders, contacts, customer data, historical backup or copy of real inventory. Use zero opening receipt/movement, exact marker and frozen writer/archive evidence synthetic only. Blocker has a known direct historical SKU, optionally another valid nested combo/gift with unrelated products. Include a production-sized **synthetic** data set representative of 336 products, ~423 stock rows and ~456 order rows (known valid synthetic shapes; exact actual legacy shape remains separately unverified). Use bounded multirow inserts without exceeding D1 statement/row limits; persist fixture manifest of only synthetic schema/state.

Empty verification must whitelist only expected internal SQLite/D1 system objects. In the same atomic initialization batch, create first setup guard table; INSERT with CHECK rejects any unknown existing user object except the new guard itself. Create exact schema without IF NOT EXISTS, seed explicit fixture and marker last, so duplicate or concurrent setup refuses; never drop or overwrite unknown tables. First perform intentional middle-batch constraint failure on the empty dedicated DB, require exact injected error and confirm no setup/user tables survive. Then exact successful batch + readback; repeat must fail without altering state. If platform rejects syntax/trigger or size, stop without loosening conditions or attempting Live.

## 4. Hosted restricted workflow acceptance

Owner only: review safe fixed SKU and blocked historical SKU; Pending and terminal are both blocked, crafted direct API bypass denied. Safe review yields only eligible/blocked codes and target ID/SKU/current versions (no row content/PII). Enter generic Myanmar labels အကြည် 1၊ ပန်းရောင် 0၊ ခရမ်းရောင် 0 on the safe synthetic SKU. Convert with one immutable Admin OP receipt, archive zero blank row, preserve original opening/order/receipt/financial/movement records and SKU, verify new active rows all zero/unconfirmed. Count each separately using existing Admin Count, including explicit zero; verify 3 distinct Count receipts, exact names and total 1, refresh/reload same, checkout OFF. Block mismatched counts, stale metadata/stock, concurrent count and activation, unknown mappings, old receipts/replay, injected second-row conversion failure rollback. Use synthetic fixtures/reserved test-only operations for fault injection; no externally accessible arbitrary SQL. Existing TEST Group/biz tools must still work unchanged.

Instrument approved rehearsal queries with D1 `meta.rows_read`, `rows_written`, duration (where application uses .first, rehearsal wrapper can use bounded .all and return first row, preserving semantics). Report real per-operation metrics and quota. Proposed initial conservative stop caps: 500k reads / 5k writes cumulative per rehearsal session or any query >=10s, unexpected schema/mapping/SQL error, or insufficient remaining daily quota; no automatic retry storm. These are proposed operational caps, not Cloudflare prices/guarantees. Recheck remaining quota before setup and scale benchmark. Fail closed on any uncertainty.

Rollback: disable only TEST feature flag and keep immutable synthetic evidence; remove only dedicated binding after separate approval if desired, never delete Group/biz/media or production DBs, restore real limits or old aggregate stock. Cleanup of dedicated synthetic DB itself is a separate explicit decision. No real user data, no purchases, no Live deploy, no migration against an existing DB.

## 5. Production boundary

A hosted TEST PASS is not a production authorization. Real SKU requires exact owner-approved targeted read-only aggregate eligibility check including actual legacy structural scan, conservative dependency checks, audited additive migration, verified source/backup/checkout OFF and separate Live approval. The restricted candidate excludes any historical reference, prior Count even zero, positive blank or unknown shape. Do not loosen existing normal catalog_save guard or silently map old returns to new colors. Preserve SKU and history. Only after separately reviewed real workflow, convert then individually count; checkout activation is a separate owner decision.
