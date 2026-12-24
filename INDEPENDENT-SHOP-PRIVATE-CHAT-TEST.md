# TEST ONLY — independent shopper Product Detail and private chat

New rehearsal routes:
- Shopper: `/independent-shop-test`
- Owner: `/independent-shop-admin-test`

The customer uses the already verified, independent Google TEST project via exact pinned config and new authority token lookup. Only the designated verified account hash and Google-only provider are admitted. Existing prior TEST/production tokens and old customer histories are not used. Account adoption requires server verification, the SDK signs out after obtaining the in-memory application token, and explicit account logout/page exit clears all UI session state. Google sign-in itself does not send a message.

The product-first Luxury Navy storefront uses three synthetic product fixtures, clearly labeled TEST ONLY. Search by product name/SKU, product detail includes visual placeholder/name/SKU/price. Chat draft contains canonical product name/SKU/price plus a selected canned TEST-only question. No arbitrary text, contacts, identity, stock count, real product images, real data or notifications. Draft persists across account popup. Send is explicit only. The owner reply uses a selected canned TEST response. This is genuine isolated test database message persistence, not a simulated reply.

## One explicit owner setup

Before initialization the shopper can sign in/read status, but not send. Existing designated TEST Owner privately enters their own TEST credentials in owner page (never in chat) and verifies their original TEST password-provider token. Tick the TEST-only confirmation and click **TEST စနစ်စတင်ပြီး ON ဖွင့်မည်** once. The owner-authenticated handler creates only the exact `qa_ind_chat_*` namespace in one atomic additive batch and enables this test chat. No schema migration is automatic; any existing partial/conflicting namespace blocks initialization. No DROP or ALTER. No business data tables are read except read-only exact rehearsal release marker/scope guard. No production D1 binding is accessed.

Buyer then refreshes TEST Chat, explicitly sends the canonical product message, owner refreshes and replies; buyer refreshes and sees the actual stored reply. Owner can pause OFF to stop new writes, and previously sent messages remain read-only. Application token is never printed or persisted; the new namespace stores only a double-hashed independent shopper binding, bounded synthetic product/reply identifiers, operation idempotency receipt, and timestamps. First verified shopper binds the namespace; alternative identity cannot inherit prior messages or bind again. Owner verification is separate and does not grant Google buyer owner privileges. No raw IDs, emails, token or unnecessary identity metadata are returned. No old TEST customer data, Private Chat, VIP, Wallet, Order, stock, Group Chat or Lucky Wheel mutations. No external notification.

Manual testing only in designated hosted TEST branch, no Live deployment. Owner can leave TEST Chat OFF after confirmation and sign out. Keep #2 coupon protection work separate.

Synthetic tests:
```sh
node --test test/independent-shop-private-chat.test.mjs test/independent-google-test.test.mjs
node --test test/independent-shop-private-chat-browser.mjs
```
Browser tests need Playwright/Chromium (optional TLM_CHROME_BIN). All remote provider calls intercepted and SQLite in memory. Actual hosted login/chat still requires approved TEST user steps. No free-text production chat feature or actual checkout enabled.
