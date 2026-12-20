Live M810 pilot candidate; default OFF. Main baseline a4caad8c99cef5b3d659e50daef256f1d29e205e.
Existing storefront, Shop Admin UI, Share / Save, order writes and database Rules are unchanged.
Enable only after installing the separate signed pilot app on the approved Android
and recording its public device fingerprint. Never paste the Admin PIN or native
device credential into settings or chat. Two order IDs are private runtime configuration.
Production Pages only, exact site host:
- Keep the current FIREBASE_DB_SECRET unchanged. Set M810_PILOT_DB_URL to the exact approved live instance, separate from the existing storefront configuration.
- Set M810_PILOT_DEVICE_SHA256 to the approved Android's enrollment fingerprint.
- Set M810_PILOT_ORDER_IDS to exactly the approved IDs, comma-separated.
- Set M810_PILOT_EXPIRES_AT to a UTC ISO timestamp within two hours.
- M810_PILOT_ENABLED=1 is the last activation step. If any check disagrees,
  leave unset. Expiry is checked server-side before and after the order read.
After successful pilot/expiry, unset the flag and clear the three pilot-only
scope values on the next Pages deployment. In the app, logout immediately clears
the page preview and memory-only Admin token. Do not add capability to other devices.
Never deploy production-source branches as Cloudflare Preview: production-bound
routes elsewhere in the unchanged repository are not part of this pilot.
