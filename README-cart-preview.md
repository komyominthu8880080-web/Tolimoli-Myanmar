# Isolated checkout cart / stock test
Owner-only on the existing admin-owner QA host, with the existing dedicated QA D1 stock database.
Open Stock → Test balance → Test cart. Set pack 1, Rose 1, and gift. Submit, then cancel.
Only test product IDs, quantities, variant IDs and a gift flag are accepted; prices and bundle contents come from the test server. The UI retains the same request ID within the active session when confirmation is lost. Cancel restores the recorded line quantities. No database migration is needed.
Run: node --test tests/cart.test.mjs tests/cart-ui.test.mjs (Node 22.13+, in-memory SQLite, mocked test identity, simulated DOM).
This does not replace customer checkout, real payments, fulfillment, or the existing stock writers. A future real checkout rollout needs durable retry across reloads, checkout/member side-effect separation, server-authoritative order totals, other inventory writers migrated, and a rollback plan. Do not deploy this QA branch to production.
