# Final buyer and product editor Preview verification

Base: 83275aaf8e70e144ec35263e06b99d62d5037fa7. Preview-only. No production setting, deployment, stock, server inventory topology, old order, payment, member records or actual external media accessed.

## Product editor UI safety
- Existing variant names and available quantities now appear in a separate, read-only section. The new-color draft field is expressly names only; leave it empty when editing name, price, image or other product metadata. The draft clear button does not modify existing colors, stock, or other form values.
- If an old item has no variant, trying to add its first color remains blocked by the same unchanged `variant_topology_requires_separate_review` guard. It needs a separate owner-reviewed stock topology migration, not a reset or stock transfer by the Product form.
- If a color already exists, don't type that color into the new-color draft. Remove only the duplicate name; update counted quantity in Stock Inventory. New metadata may be saved separately with no stock counts (`counts:[]`).
- The same warning is delivered once via the accessible inline product status. Generic global status is cleared for this warning so it cannot duplicate. Server validation and original guards remain unchanged; no automatically added color or stock number.

## Actual synthetic browser test
Run `TLM_CHROME_BIN=/path/to/chromium node --test test/final-buyer-product-ui-browser.mjs`. Actual buyer and owner pages are loaded through intercepted origin and real production-shaped HTTP functions with isolated in-memory SQLite and synthetic identities. Mobile 320/390 and desktop 1440. All external media/auth/network are blocked except mocked test password authentication; no real login.
- Product-first catalog, SKU visible, hidden product omitted, saved-email cleanup simulated using browser input/animation events, search SKU and reset.
- Old video aliases / valid inert iframe / #vertical / share-tracking metadata normalized only. Gallery has inert video thumbnail and play control, never actually initiates playback or remote fetch. Sticky Chat and Cart controls remain visible while scrolling; Cart disabled throughout physical recount.
- Chat prefilled name/SKU/price, login/signup navigation restores draft, no message auto-send. Privacy Blur changes computed styles for pictures, title, category, SKU and detail title. All active internal menu destinations open, language/sound controls checked; phone/social links inspected only, not contacted. Menu gates Google/Group/Lucky OFF, no guest/checkout request after buyer actions, physical recount policy 503; actual checkout remains gated.
- Actual owner form rejects old uncolored and duplicate color attempts before any catalog write, then valid metadata-only Save succeeds while all stock rows unchanged. Role/access and scope remain in production candidate core tests.
- Run `node --test test/final-buyer-ui-static.test.mjs` for root/original identical, one actual runtime/module each, no duplicate static IDs/inline handlers and unchanged topology guard. Retained legacy-style HTML/CSS for compatibility is not duplicate runtime code. No assertion that all CSS is deduplicated; avoid deleting working legacy styles indiscriminately.

Limitations: no real device credential autofill, actual video playback, live messaging/call or checkout, no real data changes, no actual Apple/Android-native rendering. Browser checks at requested responsive widths are synthetic Chromium. Physical Stock opening count and explicit Blue Live approval remain separate.
