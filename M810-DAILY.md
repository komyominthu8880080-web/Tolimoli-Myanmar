# M810 Admin / first-shift release candidate

The two-order Live Pilot and Share / Save are unchanged. This branch stages a different feature.
Do not deploy this source as a public Preview: unrelated legacy routes on main may still point at production.

## Flow

1. On Android, open an order in the existing Admin Dashboard. If the shift is enabled, **M810 ဖြင့်ထုတ်မည်** appears alongside the original controls.
2. Preparing a link requires the existing signed Admin session. The browser sends the selected order ID to the same origin; the server does not read the order yet. The five-minute opaque handoff is carried in a URL fragment, not a query. It only selects an order and cannot authorize a read.
3. **M810 app ဖွင့်မည်** opens the verified Android App Link. The Android app still requires Admin sign-in, the enrolled device, and a valid handoff to read a single saved order. It uses only the server-projected printable fields and makes no order writes.
4. Preview is a user action. Print re-reads and compares the printable fields. Any change stops the print and requires review again. After a print attempt, re-review before retrying and check the paper for duplicates. No background or automatic printing.

## First shift, not permanent activation

Leave `M810_DAILY_ENABLED` absent or set to 0 until launch approval. Use only **the existing one approved Android**, with a planned first-shift end (server permits at most 10 hours). Keep current production/Admin/Firebase credentials and rules unchanged. The new `M810_DAILY_LINK_KEY` is an independent, random 32-byte hex secret in host secret storage; never paste it in chat or reuse the Admin PIN. Set exact DB and the previously enrolled device fingerprint via `M810_DAILY_DB_URL` and `M810_DAILY_DEVICE_SHA256`. Set `M810_DAILY_EXPIRES_AT` in UTC. Only the enable toggle starts the feature. Disable by removing this toggle and redeploying unchanged source; expiry closes admission and reads server-side.

The APK updates the Pilot Android package in place to preserve its private device enrollment and printer selection. Do not uninstall the Pilot first. Before any on-device test, confirm the production host serves `/.well-known/assetlinks.json` directly (HTTP 200 JSON, no redirects) and Android has verified precisely `/m810-print/`. The public fallback page cannot see or submit the selected order. Do not share live order photos or details from the phone. For verification first use mock COD/prepaid and changed totals; then first-shift Android verify both paper outputs. If link verification or permission is off, inspect it rather than switching to unverified app links or broadening database access.


## Standard use on the same Android

Normal use is separately approved. After testing the off switch, set
`M810_DAILY_MODE=standard` and `M810_DAILY_ENABLED=1` in Production. Unknown modes
fail closed. The old trial deadline continues to apply if mode is absent or
`trial`. The approved device fingerprint does not change. In standard mode,
the Dashboard/Android must sign back in after eight hours; the per-order
handoff still expires after five minutes and trial links cannot be reused in
standard mode. There is no background printing, order write, or broad order
list read through this feature.

To revoke this Android, set only `M810_DAILY_ENABLED=0` in Production and
redeploy the current verified code; also consider removing the device
fingerprint if lost. Verify the public endpoint
`GET https://www.tolimolimyanmar.com/api/m810-daily` reads **Unavailable**
after deployment. It exposes no records and never contacts Firebase for an
availability check. Turning off the gate also denies existing handoffs on
the active deployment. The fallback Waybill / Share / Save remains available.
