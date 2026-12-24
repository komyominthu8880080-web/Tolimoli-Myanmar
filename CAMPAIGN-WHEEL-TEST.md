# TEST ONLY | Promotional wheel campaign v2
Based on hosted QA commit 7fbfa1d. This branch is separate from PR30/main. It does not issue real coupons, give discounts, or touch stock, wallets, orders, payments, production accounts, or real customer data.

## Blue-approved Preview terms
- Verified TEST shopper, one free draw per Myanmar calendar day, no purchase/entry fee.
- Fixed proposed synthetic chances: 40% no reward, 30% 500 Ks merchandise discount, 20% 1,000 Ks merchandise discount, 10% delivery subsidy up to 1,500 Ks. These are clearly labeled simulated and have no value.
- Seven Myanmar calendar days, counting the day the owner first enables. OFF/ON never restarts campaign. Default OFF; initialize, confirm fixed policy, then explicitly ON.
- Daily max 20 draws, 5,000 Ks simulated reserved liability; cumulative 35,000 Ks. No new draw if remaining budget cannot cover the largest possible result (1,500 Ks). This preserves displayed odds rather than rerolling or depriving winners; remaining budget may not be spent.
- Reserve full nominal amount at issuance atomically, even if coupon expires or delivery subsidy is smaller, so no budget reuse.
- Simulate redemption once within 7 x 24 hours of grant; at least 20,000 Ks simulated merchandise subtotal, no VIP or other coupon stacking. Delivery simulation uses min(actual entered simulated Deli fee, 1,500 Ks). OFF and campaign end block new draws but honor already-issued valid synthetic receipts.
- Separate additive `qa_campaign_wheel_*` namespace. No old `qa_lucky_wheel_*` tables or receipts are migrated, deleted, or edited. No migration occurs on deployment; an authenticated TEST owner must manually initialize after verification of the exact rehearsal release scope. Only the previous TEST origin and TEST D1 binding are valid, and DB triggers recheck scope/release/toggle/limits atomically. The older prototype is preserved in the old namespace but no longer displayed by this v2 screen.
- Browser/test fixtures use only synthetic operations. Production launch requires a separate decision, independent review, account/data separation, actual reward policy validation, and specific approval. Do not merge TEST branch to main.

Run `node --test test/qa-campaign-wheel.test.mjs` (Node with node:sqlite). Browser regression with mocked Firebase identity and local SQLite was also run at 320/390 widths through actual Owner and Shopper screens.
