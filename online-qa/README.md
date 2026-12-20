# M810 online QA (not production)
The existing Preview root remains the original offline-fixture test. This separate
route only serves the Test Firebase UI and only reads the two synthetic order IDs,
one at a time. It performs a new protected read before handing the label to native
Android. No writes, production data, logs containing secrets, local fallback,
or server-side password handling.

Prerequisites (owner's authenticated consoles):
- Preview-only M810_QA_WEB_API_KEY: verified Firebase Web API key from
  tolimoli-myanmar-test. This public Firebase identifier is not a database
  credential. Do not paste any password/token/service account key into source.
- Temporary Test Firebase Email/Password user. Only its UID may read these two
  exact children under qa_m810_waybills. Add an explicit short server-time expiry;
  root and parent deny, all writes deny. Preserve all pre-existing rules. Revert
  only this grant and remove the temporary user after the phone test.
- Verify unauthenticated and unrelated paths fail, authorized reads succeed,
  and no main/production binding changed. Use the immutable preview origin for
  the separately signed Android QA APK. Native Bluetooth still requires the
  phone/printer test. Do not treat the mocked browser test as online verification.
