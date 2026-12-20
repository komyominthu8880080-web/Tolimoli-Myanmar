# qa/m810-preview — isolated Android print rehearsal

This is a synthetic-only Cloudflare Pages branch. Do not merge it to main.
It does not contain the storefront, production admin login, business APIs,
credentials, or production order records. It reuses the tested M810 print
handoff module and dummy Active Admin/Order Detail shapes, so it can exercise
the Android app on a real Pages origin without loading the actual store code.

The middleware serves only the synthetic page and its local assets to the
Tolimoli hash Preview or exact QA branch alias, and only with APP_ENV=preview
and a test RTDB-looking configuration. It does not make any Firebase calls
or depend on authenticating to a database. CSP blocks runtime connections.
No endpoint is included for data or writes. Keep the actual Admin/DB connected
version separate until its preview isolation is verified.

Test via npm test (no package installation). Before any GitHub push/deploy,
review only this branch and choose Preview > Custom branches > Include
qa/m810-preview (do not change Production / main). Nothing has been pushed or
deployed. After deployment confirm /api/orders, /api/admin-auth, /api/admin-db
return 404, the fixture page advertises no-data, and the new exact deployment
hash origin is the one passed into the Android Preview build.
