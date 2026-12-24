# Google shopper login — dormant production candidate (do not activate)

## Read-only verified production configuration

On 2026-12-24 the owner-console inspection of Firebase project `tolimoli-myanmar` confirmed:
- Web app Tolimoli Web, app ID `1:735927568202:web:df9ca669990aaa16ebe3b3`.
- Auth domain `tolimoli-myanmar.firebaseapp.com`; existing public browser API key matches the app.
- Authorized domains already include `www.tolimolimyanmar.com` and the apex (also admin); no new or broader domain needed.
- Email/Password provider is enabled. Google provider is **OFF**. Account-linking policy is **Link accounts that use the same email**.
- The user-facing production URL is exactly `https://www.tolimolimyanmar.com` (the apex redirects). No TEST project ID, fixture accounts, or TEST site origins are present in the production profile.

No console setting, Firebase provider, D1 production data, existing account, allowed domain, live checkout gate, main branch, or PR 30 has been changed. The candidate profile pins the verified app ID but sets `googleAuth.enabled: false`. The current CSP remains unchanged (no live Google script or frame permission). Backend is separately fail-closed unless both `BUSINESS_GOOGLE_BUYER_ENABLED=1` and `BUSINESS_GOOGLE_ACCOUNT_POLICY=separate-unbound-v1` are explicitly configured; **do not configure them before owner approval**.

## Important account-linking risk

Firebase's own same-email policy may automatically link trusted providers and in some cases replace an untrusted existing provider. The application never requests linking credentials and cannot prevent Firebase from changing provider state during a successful sign-in. A blocked application session does not undo any upstream Auth-side change. In particular, this is **not** confirmation that an old password account cannot be altered. Review and test sign-in against synthetic duplicate-email cases (verified and unverified password, owner, linked provider, revoked account, existing member) in an isolated Firebase project. Prefer a separate shopper authentication project or a separately reviewed owner isolation/account migration policy if collision risk cannot be eliminated. Do not change the current project's account-linking policy automatically. Official references: https://firebase.google.com/docs/auth/users ; https://firebase.google.com/docs/auth/web/google-signin .

The candidate's planned Google shopper sessions:
- Only supported sign-in providers (password or Google), exact project, issuer, expiry, account lookup and UID verification. Google requires both verified email claims and matching Google subject in the verified account records. Google linked/mixed-provider accounts, owner UIDs (including printer owner) and raw/member-mapped UIDs are denied. Password owner sessions still work; owner and printer sessions with linked Google identity are denied. Native printer pairing remains owner-code only.
- Verified new Google-only shopper gets a deterministic SHA-256-derived provider-separated business identity, not a password session's Firebase UID. It cannot inherit old private chat/orders, existing member identity, VIP/Wallet/Points, or activate owner permissions. Member invite claim is disabled for Google; self returns member:null and the UI does not offer a member claim. Existing password owner/shopper/member account workflow remains unchanged.
- Signed Google credential is held only in memory, confirmed by server before adoption, not linked by email, and not automatically sent in a product inquiry. Google account sign-in remains optional; password, signup/reset and guest browsing remain.

## Required activation checklist (separate owner approval)

1. Retain both dormant gates and current CSP until collision policy is decided and verified in the separate TEST project. Do not import real users, secrets or production data into tests.
2. Verify existing password owner and shopper continuity, secure account recovery, member mappings and private chat/order ownership, and M810 pairing, against the exact reviewed branch; no checkout opening or financial mutation. If a Google account may later add a password/unlink its provider, confirm this cannot change an existing account or cross identity namespaces; a separate shopper project is the safest option. This candidate does not claim to resolve upstream Firebase credential replacement.
3. If approved, only enable the exact production app and provider after a backup/recovery plan and explicit owner approval. Google-only identities remain isolated from existing business accounts. No automatic VIP/Wallet linking. For existing members, choose existing password login; any future migration needs explicit owner-reviewed identity proof.
4. Before changing CSP, use an isolated Google-enabled TEST origin to capture actual allowed SDK network/resource types (without logging credentials). Proposed narrow additions to the existing storefront-only CSP: script-src `https://www.gstatic.com/firebasejs/13.5.1/`; frame-src `https://tolimoli-myanmar.firebaseapp.com`; connect-src exact Firebase Auth/Google SDK endpoints required by the measured trace, initially `https://securetoken.googleapis.com`, `https://www.googleapis.com` if proven needed, and existing `https://identitytoolkit.googleapis.com`. Keep all original restrictions on object-src, frame-ancestors, base-uri, form-action, default-src, admin routes, and media. Do not add wildcard hosts, unsafe-eval, unsafe-inline scripts, broad `accounts.google.com` permissions, or redirect URLs without evidence. Validate cross-origin popup behavior, mobile WebKit/Chrome, blocked popups, cancellation, and no SDK traffic while disabled. Existing synthetic browser tests explicitly mock external SDK; they are **not** proof the live CSP or real Google login works.
5. Release the reviewed code only after exact-commit approval and backup/reconciliation; separately activate provider and both application gates only after the above approval. Rollback: restore profile disabled and both backend flags off first, then restore previous CSP/provider configuration; never touch historical customer/sales/Stock data. Upstream identity changes, if any, require separately planned recovery and must not be assumed reversible by disabling the button.

## Local isolated verification

Node 22+ with node:sqlite:
```
node --test test/google-buyer-production-candidate.test.mjs test/storefront-release-isolation.test.mjs
```
Manual browser test requires Playwright and its Chromium; all actual network traffic is intercepted with fixtures:
```
node --test test/google-buyer-browser-candidate.mjs
```
Optionally set TLM_CHROME_BIN to the local Chromium executable. This suite exercises actual storefront files, but a fake SDK and fake identity boundary. No production account sign-in or actual production D1 operations.
