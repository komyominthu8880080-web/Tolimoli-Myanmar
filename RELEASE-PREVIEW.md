# Customer UI release checkpoint (Preview only)

## Scope of this candidate
- Product-first Navy/Gold storefront; search autofill separation/reset, SKU, responsive Product Detail, Menu, language labels (only provided English names), native video sound and compatible legacy video metadata.
- Remove inert legacy phone-based lucky-draw markup and checked default setting. Do not expose simulated Group Chat/Lucky Wheel to real shoppers. Admin accurately indicates these features have not launched.
- Existing private Admin Chat, guest browsing, member accounts, delivery, news, history and Stock/recount controls remain separate.
- The production Google switch remains absent; no provider SDK or QA identities/URLs added to the production profile.

## Test vs production
TEST-only hosted rehearsal branch: `qa/business-rehearsal-20261223` at `7fbfa1deea1a0cd66ec11ae95f270eb4861c041a`. Owner manually verified Google TEST sign-in, private chat read, Lucky Wheel ON/OFF and receipt, and Group consent/alias/moderation/leave while OFF. Synthetic wheel results have no value.
Do not merge the rehearsal branch into main or copy its credentials, fixtures, demo endpoints, database marker or migrations into production. Run `node --test test/storefront-release-isolation.test.mjs` on this candidate before any release.

## Remaining production activation gates
1. Google: verify production Firebase project/app and authorized origin, provider configuration, narrowly scoped CSP and verified account identity. No automatic VIP/Wallet linking. Must retain email/password and optional guest browsing. Separate explicit production approval.
2. Group Chat: production-specific authenticated schema/ACL and atomic moderation/opt-out, independently reviewed migration, verified roles, privacy rules and rate limits. Default OFF; leave and removal must work while OFF. Never expose raw profile/customer/order data. Test with synthetic non-owner and owner roles before activation.
3. Lucky Wheel: default OFF, no paid entry/purchase, one free attempt per verified account per Myanmar calendar day; no real rewards until owner approves non-cash values, budget, daily campaign cap, expiry, eligible items and stacking. Explicit terms for already-issued valid coupons if campaign closes. Atomic grants and single-use redemption; never mutate Wallet/points or stock for a draw. Owner activation only after end-to-end tests and separate approval.
4. Live deployment: explicitly approved exact commit only, current backup and rollback plan verified. Physical Stock recount and explicit Owner checkout enable remain separate; never open checkout during UI deployment. Preserve archived/Pending sales and customer data. No database write, schema update or provider activation performed by this candidate.

This is a release checkpoint, not approval to deploy or a claim that the TEST-only features are production-ready.
