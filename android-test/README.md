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
