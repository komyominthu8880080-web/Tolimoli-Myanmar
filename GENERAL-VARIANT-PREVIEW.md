# General uncolored SKU color conversion — dormant Preview candidate

Base: 3d5799577093c6619e0b7b10108fda1a0bbff102. Scope: existing owner Product form only, with original Stock Inventory confirmations. Existing CC-SPA v1 schema, permissions and receipts are not edited. No active Live database changes or checkout activation.

## How the candidate works
- An uncolored product with exactly one original blank row, zero untouched opening stock, and no unresolved order/return/config/receipt dependencies may be reviewed. Owner enters each color and counted quantity (explicit zero accepted), sees the server-side proposal, then explicitly confirms both physical count and no historical remapping.
- Review is read-only. Valid proposal is bound to exact owner, product body, source, metadata/Stock versions, reviewed alias evidence, quantities and a 10-minute window. On conversion, the per-product immutable approval and receipt are committed in one D1 batch. The trigger repeats the historical, stock, source, checkout and unique identity guards and atomically retires the original blank row. New color rows start at zero (no automatic counts). Existing Stock Inventory confirms each row separately.
- One owner can repeat the action for separate eligible products. Both v1 and v2 immutable retirement evidence coexist. Receipt recovery validates the corresponding retirement evidence; mismatched IDs, altered proposals, stale data and concurrent/injected failures fail closed.
- Existing colored products continue using ordinary color-add Save. Prior counted blank rows, referenced orders/returns, unknown historical identity aliases, duplicate SKUs and ambiguous mappings remain blocked pending separate reviewed reconciliation; this is not a method to guess historic colors or allocate existing quantities.
- General candidate remains OFF unless exact verified owner, release scope/source, backup/reviewed commit, UI flag, explicit review and conversion flags, and both exact namespaces are present. The migration is additive and does not auto-install.

## Before any Live activation
1. Review diff independently, especially exact trigger generation, owner policy, return/legacy mappings and recovery. Verify immutable current v1 objects; preserve old order/Stock/customer/finance records.
2. Rehearse using a dedicated free isolated TEST D1, synthetic accounts/stock only. Compare exact schema and actual transaction rollback / replay across two products; test pending/previously counted blockers and mobile. No Live database binding in TEST; no public customer actions.
3. Verify fresh backup/reconciliation and Checkout OFF. Explicit owner approval for general additive migration and scope. Do not enable production flags automatically. Do not change current main or live checkout merely because preview tests pass.
4. Treat products with old order/return or prior physical count as a separate reconciliation problem. Never delete old evidence, zero existing counts or assign colors by guess.

Local tests: `QA_CHROMIUM_PATH=<available-headless-chromium> node --test test/variant-topology-production-candidate.test.mjs`.
The test fixtures use synthetic identity/data, exact D1 limits, actual owner API, and original Admin HTML with all network intercepted (no real site calls), at phone and desktop sizes. No actual hosted TEST or Live general feature activation.
