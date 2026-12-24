# Customer UI release checkpoint (Preview only)

## Scope of this candidate
- Product-first Navy/Gold storefront; search autofill separation/reset, SKU, responsive Product Detail, Menu, language labels (only provided English names), native video sound and compatible legacy video metadata.
- Remove inert legacy phone-based lucky-draw markup and checked default setting. Do not expose simulated Group Chat/Lucky Wheel to real shoppers. Admin accurately indicates these features have not launched.
- Existing private Admin Chat, guest browsing, member accounts, delivery, news, history and Stock/recount controls remain separate.
- Google buyer and Group Chat candidate modules are integrated but independently dormant: exact Google app config is disabled, Google backend flags absent/off; Group profile flag absent, server flag absent/off, schema migration unapplied. Production CSP remains unchanged; no QA identities/URLs are added. Existing password owner and native printer access remain password-verified.

## Test vs production
TEST-only hosted rehearsal branch: `qa/business-rehearsal-20261223` at `7fbfa1deea1a0cd66ec11ae95f270eb4861c041a`. Owner manually verified Google TEST sign-in, private chat read, Lucky Wheel ON/OFF and receipt, and Group consent/alias/moderation/leave while OFF. Synthetic wheel results have no value.
Do not merge the rehearsal branch into main or copy its credentials, fixtures, demo endpoints, database marker or migrations into production. Run `node --test test/storefront-release-isolation.test.mjs test/google-buyer-production-candidate.test.mjs test/group-community-production-candidate.test.mjs` on this candidate before any release; manually run mocked-browser checks as documented.

## Remaining production activation gates
1. Google: production project/app/authorized origin and provider OFF verified read-only. See GOOGLE-BUYER-PREVIEW.md: existing Firebase same-email policy can link or replace credentials upstream, so separate shopper identity project or independently approved collision/account recovery policy and measured narrowly scoped CSP are required before activation. No automatic VIP/Wallet linking; existing business histories remain isolated. Email/password and guest browsing remain. Separate explicit production approval.
2. Group Chat: separate authenticated schema and moderation/opt-out candidate integrated, default OFF. No migration or activation applied; independently review and approve exact migration/roles/retention/privacy rules. Synthetic independent-gate tests verify Google cannot inherit old password Group membership. See GROUP-CHAT-PREVIEW.md. Leave/removal works while OFF; no raw profile/customer/order data exposure. Separate approval before activation.
3. Lucky Wheel: default OFF, no paid entry/purchase, one free attempt per verified account per Myanmar calendar day; no real rewards until owner approves non-cash values, budget, daily campaign cap, expiry, eligible items and stacking. Explicit terms for already-issued valid coupons if campaign closes. Atomic grants and single-use redemption; never mutate Wallet/points or stock for a draw. Owner activation only after end-to-end tests and separate approval.
4. Live deployment: explicitly approved exact commit only, current backup and rollback plan verified. Physical Stock recount and explicit Owner checkout enable remain separate; never open checkout during UI deployment. Preserve archived/Pending sales and customer data. No database write, schema update or provider activation performed by this candidate.

This combined release checkpoint is not approval to deploy or activate any optional feature, and is not proof of real production Google sign-in or hosted production Group Chat.
