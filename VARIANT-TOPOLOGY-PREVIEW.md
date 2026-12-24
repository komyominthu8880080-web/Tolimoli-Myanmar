# Previously uncolored SKU → colored variants — synthetic Preview only

Base: `83275aaf8e70e144ec35263e06b99d62d5037fa7`. Existing product, SKU and stock guard remain unchanged. No Live data was read or edited; no database migration, hosted deployment, checkout activation or order/customer modification. The planner is confined to `test/fixtures/variant-topology-preview.mjs`, requires a fixed synthetic marker, synthetic verified owner and zero-pending checkout OFF, and is not imported by any application runtime or API.

## Blue ရေ၊ လက်ရှိ Stock ရေတွက်နေစဉ်

1. အရောင်မခွဲထားခဲ့သော SKU ကို ယခုအချိန်တွင် **ခဏကျော်ထားပါ**။ SKU အသစ်ထပ်မဖန်တီးပါနှင့်၊ ရှိပြီးသား SKU မပြောင်းပါနှင့်။
2. ထို SKU၊ အရောင်အမည် အတိအကျနှင့် အရောင်တစ်မျိုးချင်း ရေတွက်ရရှိသော အရေအတွက်ကို သီးခြားမှတ်ထားပါ။ မရှိသည့်အရောင်ကို အမှန်တကယ် စစ်ပြီးမှ 0 ရေးပါ။ အရောင်မခွဲသေးသော ယခင်စုစုပေါင်း Stock ကို ခန့်မှန်းခွဲမထည့်ပါနှင့်။
3. ယခင်အရောင်မခွဲ Stock ကို ရေတွက်ပြီးသားဖြစ်လျှင် ထိုစုစုပေါင်းနှင့် အခုအရောင်တစ်မျိုးချင်း စုစုပေါင်းကို ပြန်တိုက်စစ်ပါ။ မတူလျှင် သီးခြားဖြေရှင်းရမည်။ အခြား SKU များ ရေတွက်တာ ဆက်လုပ်နိုင်ပါတယ်။

## Why the current guard is correct

- `bounded-admin.mjs` permits `catalog_edit.addColors` only when the current product already has a non-empty colors array. The existing product UI also blocks adding colors if its stock rows contain the blank variant key. These guards were not loosened.
- `storefront-read.mjs` requires exactly one blank stock row for an uncolored product, or exactly one row for every explicit color. Simply adding colored rows beside the blank row makes catalog mapping fail.
- Active order cancellation/return intake uses original or current effective demand `(productId, variantKey)` in `bo_receipts` / `bo_order_demand_override`. Historical enrollment and return intake uses the original item's ID/color and the reviewed legacy demand. Removing the blank active row while an obligation is open breaks that exact mapping; reassigning old demand to a newly named color would invent evidence.
- Opening movements, order receipts, historical orders, and admin movements/receipts remain immutable. A prior physical-count confirmation belongs to the old blank variant, not a newly created color.

## Verified safe workflow in synthetic model

- Require verified synthetic owner, matching release scope/opening evidence, checkout mode `zero_pending` and OFF, product ID/SKU, unique SKU, exact metadata version, exact blank Stock version and quantity, exact old count confirmation receipt/count (or explicitly null), one existing blank row, and genuinely uncolored metadata.
- Require distinct exact NFC color names, nonnegative integer counts including explicit 0, owner confirmation of physical counts and no automatic historical mapping. With an already counted blank row, color totals must reconcile to the recorded blank count; if count evidence is absent for a nonzero aggregate, stale, or totals disagree, block for separate owner reconciliation.
- Read-only review of source items, receipt/override demand, active/legacy state and received references. Missing/ambiguous ID, SKU, color or malformed records block. Historical labels like Settled alone do not prove closure. Active delivered/dispatched/settled orders may still be returned; pending obligations block. Only authoritative terminal legacy closure or definitive cancelled active order with no financial-return review may proceed, and the owner must explicitly acknowledge each exact closed-reference review digest. The test does not close or remap an order by itself.
- The atomic synthetic trigger rechecks metadata, Stock, recount receipt, historical snapshot/version, scope and checkout OFF at commit. It stores immutable retirement evidence for the old blank row (old qty/version/metadata/count receipt and operation), retires only the active blank stock projection and its active confirmation, preserves the old count receipt/movements and blank references in order/opening/stock history, updates only product colors and version, and creates the exact new color rows with quantity 0, version 0 and **no recount confirmation**. Old aggregate is never allocated.
- The owner must deliberately use the existing separate count command for each new color and check physical Stock. Draft counts in conversion evidence are not actual stock movements. Checkout remains OFF even after successful new-row recount. Conversion operation is idempotent; stale/concurrent change, conflicting operation ID, partial SQL failure or unexpected evidence cannot partially mutate product/stock; a lost response recovers the existing receipt.

## Production release blockers / next exact steps

This synthetic proof is not a production conversion implementation. In the test, retiring the *active* blank row means archiving its old state first and removing that row from the synthetic active projection. The final production design must explicitly approve either this retired-row archive model or separate active/inactive variant routing, review every current catalog, checkout, count, ledger, admin, receipt, waybill, cancellation and return read/write path, and support verified late-return mapping without guessing an old color. It must also define how to preserve old audit/display references, reconcile discrepant counts, and block or route any unresolved historical obligations. No direct deletion, dummy color, duplicate SKU, or bypass of the existing guard on Live.

After owner approval: operate on one verified SKU at a time in isolated hosted TEST with synthetic data and the exact reviewed schema/identity; prove archive/rollback, late-return policy, no duplicate SKU/order/financial movement and checkout OFF before/after. Only a separately reviewed and explicitly authorized production release may then inspect real **minimum** relevant order/stock references, prepare current backup/reconciliation evidence and implement a production-safe topology-change workflow. Until that is complete, leave affected Live SKU unchanged and continue physical counting separately. No automatic checkout enable.

## Tests

Run `node --test test/variant-topology-preview.test.mjs` (Node with built-in SQLite). 9 local synthetic tests passed on actual production-shaped schema and existing `boundedAdmin` and `publicCatalog` APIs. Covers preserved guard, zero/unconfirmed color rows then real physical count, old count evidence and discrepancy refusal, invalid/duplicate/stale inputs, historical/return ambiguity and explicit terminal review, concurrent/stale history and injected partial write rollback, lost-response/idempotency. No production data or account identities in the tests.

## Standalone owner-screen rehearsal (not hosted, not production)

Run on a machine where this exact branch is checked out with Node 24+:

```sh
node test/variant-topology-ui/server.mjs
```

Open the printed **127.0.0.1** URL ending in `/variant-topology-test` in that machine's browser. Enter the generated one-time local owner token from the local terminal (never a real Firebase account or password). The token is not persistent. Session uses HttpOnly, SameSite=Strict cookie with a 30-minute lifetime; only exact local origin, host, JSON requests allowed. No environment-variable DB URLs, cloud credentials, live database, file-backed database, forwarded headers, external network API, real SKUs or customer data. Stop with Ctrl+C; all fixture states vanish. Sign-out ends the session; restart server to get a fresh token.

Steps: A safe synthetic SKU with no colors; B unresolved historical pending is blocked; C owner-verified historical closure needs separate acknowledgement of exact evidence reference. In A/C enter exact color names and physical test counts, including explicit zero. Confirm physical test count and no automatic historical mapping. Review immutable conversion receipt and retired blank row; each new color starts at zero and uncounted. Confirm each color separately through the actual bounded admin count command. Receipt persists across browser reload while server session stays alive. Checkout remains OFF throughout. The UI has no activation route, and cannot select arbitrary products or arbitrary admin commands; all scenarios are fixed synthetic fixtures. The existing real catalog edit guard stays unchanged.

Run backend and HTTP/Chromium checks:

```sh
node --test test/variant-topology-preview.test.mjs
# Playwright dependency with Chromium installed; optional local executable path:
QA_CHROMIUM_PATH=/path/to/chromium node --test test/variant-topology-ui.test.mjs
```

Local proof: backend 9/9; HTTP and real Chromium 3/3, desktop 1440px/mobile 390px, synthetic closed evidence acknowledgement, fresh count rows + explicit zero, count receipts on reload, block unresolved pending, isolated owner/guest and origin checks. The test server and all UI code live only under `test/`; there is no Cloudflare Pages function or public asset and no deployment. Do not publish the loopback token system or expose this server on a non-loopback interface. A separately reviewed hosted TEST implementation needs an independently isolated synthetic DB or session store, exact TEST hostname and existing verified TEST owner authority, fixed fixture scope, default-disabled feature flag, no production binding, a reviewed migration, and explicit deployment approval. Production also needs the unresolved late-return/retired blank mapping policy and independent review of all historical lookup and return paths.
