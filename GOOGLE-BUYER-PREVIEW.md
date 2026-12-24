# Google shopper login — independently isolated, dormant Preview candidate

## Approved authority boundary

The existing production Firebase project `tolimoli-myanmar` remains Email/Password and owner/printer authority. Read-only inspection on 2026-12-24 confirmed app `1:735927568202:web:df9ca669990aaa16ebe3b3`, auth domain `tolimoli-myanmar.firebaseapp.com`, existing authorized apex and www domains, Email/Password ON and Google OFF. No production Firebase setting was changed.

Google shoppers must authenticate only in a **separate, new dedicated Firebase project** approved by the owner. Do not use the current production project, existing TEST project, or its configuration. Firebase can automatically link/replace sign-in credentials within a project; separate projects prevent this from altering existing production password credentials when a customer signs in to the new shopper project. Existing password and Guest sessions stay unchanged. No email-based business account merge or auto-link. Password-provider owner/printer tokens from the original project remain valid (including historical linked-provider metadata); old-project Google tokens, separate-project owner/password credentials, mismatched issuer/project, and unexpected tenant tokens fail closed. Google never confers owner or printer privileges.

The production-specific project must be separately confirmed by Blue; this branch does not create or activate it. The rehearsal-only independent project `tolimoli-shopper-auth-qa24` (project number 863659181413) is explicitly denied as a production authority, as are old TEST project number 335018722434 and original password authority number 735927568202. Known TEST public key fingerprints are also rejected. The browser profile is precisely `googleAuth.enabled=false`. The server also defaults OFF until both explicit environment gates and the exact owner-reviewed configuration pin are present. Production CSP, old and TEST Firebase, source branches, database data, and live checkout settings have not been changed.

## Future free-tier setup — owner confirmation required

Current official Firebase pricing lists non-SMS/social Authentication in its no-cost products. Use a dedicated Firebase **Spark** project on the existing owner's Google account, standard Firebase Authentication only, with no billing account or Identity Platform upgrade. Stay within applicable free limits. Do not enable phone/SMS, paid services, Firestore, Realtime Database, Storage, Analytics, or service-account secrets for this sign-in. See https://firebase.google.com/docs/projects/billing/firebase-pricing-plans and https://firebase.google.com/pricing and https://firebase.google.com/docs/auth/limits .

1. After separate owner approval to provision, create a new dedicated Project with unique ID conforming to `tolimoli-shopper-auth-<3–8 lowercase letters/digits>`. Verify the resulting project ID and project number differ from the old production and TEST projects; do not select or import any existing project. Keep Spark, leave optional paid products disabled and do not attach billing. Names/IDs here are proposed format, not an existing project or guaranteed-available ID.
2. Register an exact Web App in that new project. From Project Settings record only public Web configuration: project ID, project number (messaging sender ID), canonical auth domain `<new-project>.firebaseapp.com`, exact app ID `1:<new-project-number>:web:<hex>`, browser API key. The API key must differ from the old project. No client secret, service account, password, or user identity should be pasted into chat, source or config.
3. Set only the Google provider in that independent project; don't enable Email/Password, phone, anonymous or other providers. Configure the project's proper display name and support email in the console; do not alter old production provider policy or users. Review browser API key restrictions as supported by Firebase. Authorize only the required exact storefront domain `www.tolimolimyanmar.com` (apex already redirects; no admin subdomain or broad preview/test domain). Review Google OAuth consent scope, app support/contact and the redirect/auth handler. Do not provision or enable production-facing sign-in until individually approved; test actual isolated Google sign-in using a separate rehearsal authority, synthetic shoppers and no real business records. See https://firebase.google.com/docs/auth/web/google-signin and https://firebase.google.com/docs/auth/faq-and-troubleshooting .
4. Confirm whether the provider is enabled, exact authorized domain, web app IDs and Firebase project number. Verify console shows Spark; ensure there are no imported users, no production D1/Firebase writes, no service account access. The Google shopper project does not need database access.
5. Operator enters the approved public config into **server deployment environment only**:

```text
GOOGLE_SHOPPER_AUTH_PROJECT
GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER
GOOGLE_SHOPPER_AUTH_DOMAIN
GOOGLE_SHOPPER_AUTH_APP_ID
GOOGLE_SHOPPER_AUTH_WEB_API_KEY
GOOGLE_SHOPPER_AUTH_CONFIG_SHA256
BUSINESS_GOOGLE_ACCOUNT_POLICY=separate-project-unbound-v1
BUSINESS_GOOGLE_BUYER_ENABLED=1
```

Keep both feature gates unset/off until explicit release approval. Compute SHA-256 pin as lowercase hexadecimal of UTF-8 JSON.stringify of array `[projectId,projectNumber,authDomain,appId,apiKey]` (all strings, exact verified values, no whitespace). Example operator script using environment values, not credentials:

```sh
node -e 'const {createHash}=require("node:crypto");const e=process.env;console.log(createHash("sha256").update(JSON.stringify([e.GOOGLE_SHOPPER_AUTH_PROJECT,e.GOOGLE_SHOPPER_AUTH_PROJECT_NUMBER,e.GOOGLE_SHOPPER_AUTH_DOMAIN,e.GOOGLE_SHOPPER_AUTH_APP_ID,e.GOOGLE_SHOPPER_AUTH_WEB_API_KEY])).digest("hex"))'
```

A missing or inconsistent pin, wrong project ID or number, noncanonical domain, wrong app ID prefix, duplicate/malformed browser key or wrong policy all fail closed. The exact same server authority chooses the project/issuer and API key for Firebase accounts:lookup. The browser requests this public configuration only through an exact-origin POST with no supplied settings when profile switch is true. It verifies the shape and pin again, then initializes the SDK. It never uses the original password browser key for Google. Server checks are independent of the browser and all tokens still undergo verified account lookup. ID tokens attest to the Firebase project (not a particular browser app ID); the app ID is an exact deployment/browser config pin, not a claim of web-app attestation.

## Data/privacy and privilege

Verified Google-only identities (email verified, Google subject and provider account metadata agree) map to a stable provider-separated business UID hashed from the **new project's ID and Google subject**. Raw Firebase UID or email collisions do not inherit prior business history, chat, Group membership, VIP, Wallet or Points. Any already mapped namespaced member identity fails closed until a separate owner-reviewed claim workflow is designed and approved. Google member invitation claim is deliberately disabled in this candidate; owner-approved linking/migration would require fresh independent identity proof, explicit review and atomic handling of history/benefit ownership. A Google shopper can use their own new private chat and separately opt in to Group Chat, if those gates are otherwise active. No owner/M810 privileges or access to old history. Existing password login and guest behavior remains intact.

## Separate activation approval and rollback

- On an isolated rehearsal project/origin with synthetic identities verify duplicate emails, password-origin owner login and M810 pairing, Guest, phone and desktop Google popup, cancellation, blocked popups, sign-out, context preservation, independent group gate, private history and no automatic member claim. No real identity or real business records needed.
- CSP is unchanged here. If activation is approved later, use measured isolated tests for narrowly scoped additions to storefront script-src `https://www.gstatic.com/firebasejs/13.5.1/`, exact new auth domain in frame-src and only the exact Firebase/Google auth endpoints proven necessary in connect-src. Keep original admin, object-src, frame-ancestors, base-uri, form-action, default-src restrictions, no wildcards or unsafe script allowances. Never add broad access to the old database/auth project.
- Review exact commit, current backup, separate authority config fingerprint, provider and authorized domain, no old-account changes, and explicit Blue approval before any release/flag/provider activation. Keep checkout blocked until physical Stock verification; no real payment/stock/order changes here.
- Rollback: browser switch false, backend feature gate off, restore original CSP; disable only new shopper project's provider if needed. Old production password project and TEST never changed. No automatic account merges or data restores.

## Local tests (synthetic)

```sh
node --test test/google-buyer-production-candidate.test.mjs test/storefront-release-isolation.test.mjs test/group-community-production-candidate.test.mjs
node --test test/google-buyer-browser-candidate.mjs
```

Requires Node with node:sqlite; browser suite requires Playwright+Chromium (optional TLM_CHROME_BIN). Every network request intercepted; no real Firebase sign-in, project provisioning, deploy or database operations. Browser mocks do not prove real OAuth/CSP operation.


## Production-shaped offline operator preflight (additional review)

With approved **public** Web configuration ready, record it in a temporary local shell environment using the six GOOGLE_SHOPPER_AUTH_* variables above; compute the exact pin. Keep BUSINESS_GOOGLE_BUYER_ENABLED unset or 0 and the checked-in buyer profile false. Do not paste passwords/API keys in chat, commit actual configuration, or write production environment variables at this stage. Run `node scripts/google-shopper-preflight.mjs --offline` locally. Its output is a sanitized offline draft (does not print keys); exit 2 means review required. This validates format, known TEST exclusion, exact pin and dormant CSP/profile, and returns only the proposed canonical host, auth-handler URL and narrowly augmented storefront CSP sections for /, /index.html, /original/, /original/index.html. It does **not** make settings, header edits, database/network calls or deployment changes. It does not prove key/project association, provider state, actual OAuth, Cloudflare header behavior or readiness to activate.

Before later explicit Live approval, separately verify in Firebase Console that the new **production** Spark project has exactly the reviewed public project ID/number, Web app/auth domain/key and approved OAuth support settings. Confirm Google-only provider and `www.tolimolimyanmar.com` as the only required custom storefront hostname; leave existing old password project untouched. Firebase may retain service-managed auth hosts; review them, do not remove blindly. Exact handler is the Firebase auth domain's own /__/auth/handler; do not expose or redirect an auth handler on apex/www. Do not enable TEST or preview hosts in the production project. App may be Google OAuth external-testing or production mode; review actual consent, approved test users during rehearsal, and applicable verification requirements before rollout. Browser support (Android/iPhone/macOS Chrome/Safari) and CSP report-only/staged response checks must be done separately under explicit permission; do not assume the successful TEST popup proves production CSP.

Rollback sequence: first turn off server Google gate (prior Google bearer now rejected before provider lookup); set browser profile false and restore original exact CSP to remove OAuth requests. Verify Google config 404 on canonical www, apex/static 308 remains, existing password owner/M810 and Guest unchanged, no old account data modifications. If rollback of the entire release is necessary, follow existing release fence/verified backup operator process; do not mutate schema or delete Google users automatically. Re-enable only after diagnosing failure and explicit owner approval. No automatic email mapping or import of old buyer credentials.


### Verified separate production-shaped project inventory — 2026-12-24

Operator verified the newly created dedicated project in Firebase Console (no credentials recorded):

| Configuration | Verified value |
| --- | --- |
| Plan | Spark, $0/month; no billing enabled |
| Project ID | `tolimoli-shopper-auth-live24` |
| Project number | `122462719995` |
| Web app display name | Tolimoli Shopper Web |
| Web app ID | `1:122462719995:web:5206c31fc05939c2e2055e` |
| Canonical auth domain | `tolimoli-shopper-auth-live24.firebaseapp.com` |
| Analytics / Gemini | Off |
| Authentication | Console still shows Get started; not enabled |
| Production custom authorized domain / Google provider / deployment env | Not enabled or changed |

This is operator review evidence, not hardcoded implementation configuration. Continue with Preview-only source and offline preflight. The public Web key and exact configuration pin must be independently verified and entered only when authorized in the later appropriate environment; neither is recorded here. Do not enable Authentication, authorize production domain, turn on the provider, edit live environment/CSP or deploy without explicit activation approval. The earlier TEST project remains separate and forbidden in production.
