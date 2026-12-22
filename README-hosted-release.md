# Hosted Test release rehearsal
Available on the existing Admin Owner Test Preview only, with the existing Test Firebase owner and preview-only stock D1 binding. Owner clicks the Hosted Test button to run the six stages. The fixed initialization only creates prefixed rqa_* tables and seeds synthetic stock in the old Test binding, after checking its exact marker. Existing demo tables, settings, the storefront, and all Live data remain unchanged. Stable rehearsal IDs allow interrupted runs to resume by repeating the button.
Checks: separate Test schema, server-side quote and idempotent receipt read, simulated packing permissions behind verified owner sign-in, transactional bulk return, synthetic parsed Excel rows with preview/confirmation, and final stock reconciliation. This does not upload real Excel files, verify a real staff login, or integrate live customer checkout/business rules. The whole hosted result is only confirmed after the owner starts it and all six stages report success.
Local tests: node --test tests/*.test.mjs. The hosted entry test uses a mock Test Firebase verifier and in-memory SQLite D1 interface.

## Hosted Wallet test

The owner-only **Hosted Wallet** button uses the existing exact-host Test
Firebase gate and a separate set of `wqa_` tables in the already-isolated Test
D1 binding. It only executes fixed synthetic fixtures. It checks 41,000 Ks
merchandise + 3,000 Ks delivery − 2,000 Ks test wallet = 42,000 Ks.
It displays the server quote, submits the same total, verifies recovery and
an idempotent retry, then cancels and verifies the original 2,000 Ks balance
and all 63 stock units are restored. Re-running or resuming after a connection
failure reuses the original receipt. No real checkout, customer wallet,
payment, production database or existing QA stock rows are used.

## Hosted VIP and coupon test
The owner-only VIP/coupon button uses new `bqa_` fixture tables in the isolated
Test database. It confirms 41,000 Ks merchandise + 3,000 Ks delivery − 1,230 Ks
VIP − 4,100 Ks coupon − 2,000 Ks Wallet = 36,670 Ks, with prepaid marked
awaiting verification. One receipt/retry uses the coupon once. Cancellation
restores Test Wallet and Stock; the consumed coupon remains recorded under the
test policy. The earlier Stock and Hosted Wallet fixture tables are untouched.

## Hosted buyer and Admin browser rehearsal
An owner-only section exercises quote acceptance, intentionally discards the visible
test acknowledgement, recovers the original receipt, marks a synthetic packer
transition, then cancels and checks Wallet and Stock restoration. Only fixed
synthetic entries in the separate `cqa_` namespace are allowed. This is a
hosted rehearsal screen, not the complete live storefront or live payment flow.

## Full storefront rehearsal
The verified Test owner can open a real full storefront document in an opaque
sandbox. Original local layout, cart and checkout scripts are used with fake
catalog, carrier and member data. The frame uses volatile fake storage and
Firebase; its CSP forbids network API calls, frames, forms and workers. The
parent only brokers three fixed quote/order/lookup messages from that exact
frame. Firebase credentials never enter the frame. The Test order, Wallet,
coupon and Stock live in `dqa_` synthetic tables, not the previous Hosted
fixture or production tables. The buyer sees 36,670 Ks and recovers the existing
receipt; the parent Admin controls pack and cancel it. No real payment,
notifications, or customer information are used.
