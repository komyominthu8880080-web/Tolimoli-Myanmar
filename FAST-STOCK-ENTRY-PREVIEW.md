# Fast Stock Entry preview
Base: 20016f4ef817c15dc2ee2d9953eea29afc64e41d. This is a frontend-only candidate; no DB migration, backend policy, feature flags, provider configuration, or Checkout changes.
- Stock Inventory adds direct blank-color editor and all-unconfirmed-color count shortcuts.
- General Color name/quantity builder accepts explicit Myanmar digits. Existing server preflight, per-day budget, and both owner confirmations remain mandatory.
- Successful conversion receipt may prefill a fresh all-color count form only when the complete product/variant set, zero unconfirmed status and expected current versions match. No automatic stock transaction. The owner must explicitly confirm the batch.
- One existing versioned, idempotent count command saves all unconfirmed color rows. Existing confirmed stock and old order/return evidence are preserved. Empty count is not zero; confirmed rows remain individually editable through the existing workflow.
- Lost response recovery replays the same operation journal. Stale stock requires refresh. Existing quantity and adjustment rules remain unchanged.
- Prior counted blank rows and historical/ambiguous references still require separate reviewed reconciliation. Free D1 conversion quota remains unchanged.
- Local exact-main regression: 33/34 passed in concurrent run; integrated test initially timed out waiting for a notice that did arrive. Repeat isolated with a 30-second notice wait passed at 390/1440 against exact current synthetic D1. Independent full original Dashboard route test 1/1 passed. Total 35 unique checks passed. No Live D1 writes; no full-size Live scan.
- Rollback: revert the frontend release, preserving all confirmed Stock writes. Do not restore D1 automatically.
