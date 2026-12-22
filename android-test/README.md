# Tolimoli M810 TEST v1
This separate Android package (io.tolimoli.m810staging) can coexist with the live APK.
It can open a short-lived, one-time Dashboard link in Android Chrome and show only
the settled synthetic waybill. There is deliberately no Bluetooth or printing
permission, no production address, no WebView and no PIN or credential storage.
The custom scheme is package constrained in Chrome's intent link; the actual
access scope is enforced on the server by the single-use ticket. Manually launching
the APK just gives instructions to obtain a new link from the Test Dashboard.
Neither this intent contract nor the backend is a production print integration.

Build Tools 35, platform 35, an ordinary Java 8-compatible compiler and a separate
Test signer are sufficient. Compile the source against Android platform 35, run
D8 with min API 23, link the manifest with AAPT2, add classes.dex, zipalign,
sign with the Test key and verify the resulting package with apksigner.
No Test or production signing key belongs in the repository.

## Version 2: one physical print, still Test-only
Version 2 updates the staging package only, using the same separate Test signer.
It requests Android 12+ Nearby devices access only when asked to choose a printer.
The app enumerates already-paired M810/B11/YAEN-named devices; it does not scan,
pair or connect in the background. The user selects a device and explicitly
confirms a single Test job. It sends a bordered 576-dot monochrome label over
classic Bluetooth SPP (ESC/POS raster striping). No automatic retry or cut is sent.
A submitted job is not proof that paper came out. Only the current, settled
synthetic order from the previous handoff is accepted (DO NOT COLLECT).
The byte framing is exercised by RasterSmoke.java. Physical M810 compatibility
must be verified on the user's device; no live Android app/backend is changed.

## Version 3: isolate where the test job stopped
Version 3 retains the same test package, matched signer, allowlisted Test endpoint,
paired-device picker, and 576-dot layout. The prior Admin v7 APK was inspected
locally: it uses the same secure Classic SPP connection, but submits one bounded
write of 96-row raster bands. This rehearsal matches that frame and separates
formatting (BT-00), connect (BT-01), post-connect write (BT-02), and permission
(BT-03) failures. If a write might have started, do not send another job until
checking the physical paper. No automatic retries, unpair/re-pair, discovery,
insecure fallback, production settings change, or actual printer verification.

## Version 4: verified pending COD, plus previous settled Test case
The staging APK recognizes only QACLOUD01 (settled) and QACLOUD02 (packed,
pending COD 15,000 MMK). A separate hwb_ Test D1 fixture and ticket table
leave the settled QA fixture and all live records untouched. The exact
status, payment and amount must agree with the server collection field;
preview, confirmation dialog and bitmap use the same validated text.
CollectionSmoke covers both fixtures and rejected combinations. The v3
Bluetooth transport is unchanged and was physically confirmed by Blue
for the settled test; pending COD still needs a physical confirmation.
