/**
 * Two-step checkout, grouped delivery picker, and cart-to-chat orders.
 * Run: node test/checkout-steps-browser.test.js
 * Uses system Chrome via puppeteer-core.
 */
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

const DELIVERY = {
  companies: [
    {
      id: 'ygn',
      name: 'ရန်ကုန်မြို့တွင်း Deli',
      fee: 3000,
      days: '1 - 2 ရက်',
      isCod: true,
      customerNotice: 'ရန်ကုန်အတွင်း မနက်ဖြန်ရောက်ပါသည်',
      townDetails: [
        { name: 'လှိုင်', fee: 3000, duration: '1 - 2 ရက်', cod: true },
        { name: 'စမ်းချောင်း', fee: 3500, duration: '1 - 2 ရက်', cod: true }
      ]
    },
    {
      id: 'royal',
      name: 'Royal Express(အိမ်ရောက်ငွေချေစနစ်)',
      fee: 6000,
      days: '2 - 3 ရက်',
      isCod: true,
      customerNotice: 'အိမ်အရောက် ငွေချေ ရပါသည်',
      townDetails: [
        { name: 'မန္တလေး', fee: 6000, duration: '2 - 3 ရက်', cod: true }
      ]
    },
    {
      id: 'bus',
      name: 'ကားဂိတ်ချ Deli',
      fee: 2500,
      days: '3 - 4 ရက်',
      isCod: false,
      customerNotice: 'တန်ဆာခ ဂိတ်ရောက်မှ ရှင်းပါ',
      townDetails: [
        { name: 'မြစ်ကြီးနား', fee: 2500, duration: '3 - 4 ရက်', cod: false }
      ]
    }
  ]
};

function startServer() {
  const types = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
    '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json'
  };
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      let file = path.join(ROOT, decodeURIComponent(url.pathname));
      if (url.pathname === '/') file = path.join(ROOT, 'index.html');
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end('no'); return; }
        res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function overlaps(a, b) {
  if (!a || !b || a.width < 2 || b.width < 2 || a.height < 2 || b.height < 2) return false;
  return !(a.right < b.left + 1 || a.left > b.right - 1 || a.bottom < b.top + 1 || a.top > b.bottom - 1);
}

function inside(inner, outer) {
  if (!inner || !outer || inner.width < 2) return false;
  return inner.left >= outer.left - 2 && inner.right <= outer.right + 2
    && inner.top >= outer.top - 2 && inner.bottom <= outer.bottom + 2;
}

function horiz(inner, outer) {
  if (!inner || !outer || inner.width < 2) return false;
  return inner.left >= outer.left - 2 && inner.right <= outer.right + 2;
}

async function shoot(page, file) {
  const dir = '/opt/cursor/artifacts';
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, file), fullPage: false });
}

async function prepare(page) {
  await page.evaluate(() => {
    localStorage.setItem('tm_age_verified_18', 'true');
    localStorage.removeItem('tm_cart');
    if (typeof cart !== 'undefined' && Array.isArray(cart)) {
      cart.length = 0;
      if (typeof renderCartUI === 'function') renderCartUI();
    }
    const ag = document.getElementById('ageGateModal');
    if (ag) { ag.classList.remove('active'); ag.style.display = 'none'; }
  });
  await page.waitForSelector('#productGrid .product-card', { timeout: 8000 });
  await page.waitForFunction(() => {
    const comps = (typeof deliveryConfig !== 'undefined' && deliveryConfig && deliveryConfig.companies) || [];
    const names = comps.map((c) => c.name || '').join('\n');
    return names.includes('ရန်ကုန်မြို့တွင်း') && names.includes('Royal Express') && names.includes('ကားဂိတ်ချ');
  }, { timeout: 8000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 400));
}

async function openFilledCart(page) {
  await page.evaluate(() => {
    cart.length = 0;
    cart.push({
      id: 'chk1',
      name: 'လက်ဆောင် ပစ္စည်း',
      price: 15000,
      qty: 2,
      color: 'အနီ',
      sku: 'CHK-1',
      image: 'logo.png'
    });
    if (typeof saveCart === 'function') saveCart();
    if (typeof renderCartUI === 'function') renderCartUI();
    if (typeof openModal === 'function') openModal('cartModal');
  });
  await new Promise((r) => setTimeout(r, 250));
}

function layoutScript() {
  const box = (el) => (el ? el.getBoundingClientRect().toJSON() : null);
  const modal = document.querySelector('#cartModal .modal-content');
  const scroll = document.querySelector('#cartModal .tlm-cart-scroll-body');
  const onPay = document.getElementById('cartModal').classList.contains('tlm-checkout-step-2');
  const focusEl = onPay ? document.getElementById('slipFileInput') : document.getElementById('tlmChatOrderRow');
  if (focusEl && focusEl.scrollIntoView) focusEl.scrollIntoView({ block: 'center', inline: 'nearest' });
  const tabs = document.getElementById('tlmDeliCompanyTabs');
  const search = document.getElementById('tlmTownshipSearch');
  const footer = document.getElementById('checkoutStickyFooterBar');
  const submit = document.getElementById('btnSubmitOrder');
  const viber = document.getElementById('tlmCartViberBtn');
  const telegram = document.getElementById('tlmCartTelegramBtn');
  const steps = document.getElementById('checkoutStepIndicator');
  const close = document.querySelector('#cartModal .modal-close');
  const back = document.getElementById('tlmCheckoutBackBtn');
  const slip = document.getElementById('slipFileInput');
  const cards = [...document.querySelectorAll('#checkoutStep2 .payment-card')].filter((el) => getComputedStyle(el).display !== 'none');
  const edit = document.getElementById('tlmCheckoutEditBtn');
  return {
    modal: box(modal),
    overflow: modal ? modal.scrollWidth - modal.clientWidth : 99,
    tabs: box(tabs),
    search: box(search),
    footer: box(footer),
    submit: box(submit),
    viber: box(viber),
    telegram: box(telegram),
    steps: box(steps),
    close: box(close),
    back: back && !back.hidden ? box(back) : null,
    slip: slip && getComputedStyle(slip).display !== 'none' ? box(slip) : null,
    edit: edit && getComputedStyle(edit).display !== 'none' ? box(edit) : null,
    cards: cards.map(box),
    step2: document.getElementById('cartModal').classList.contains('tlm-checkout-step-2')
  };
}

async function assertLayout(page, label) {
  const ui = await page.evaluate(layoutScript);
  assert.ok(ui.overflow <= 4, label + ': cart modal clips horizontally (' + ui.overflow + 'px)');
  assert.ok(inside(ui.steps, ui.modal), label + ': step indicator is outside the cart');
  assert.ok(inside(ui.footer, ui.modal), label + ': submit bar is outside the cart');
  assert.ok(inside(ui.submit, ui.modal), label + ': submit button is clipped');
  assert.ok(!overlaps(ui.steps, ui.close), label + ': step indicator overlaps the close button');
  if (ui.back) assert.ok(!overlaps(ui.back, ui.close), label + ': back control overlaps the close button');
  if (!ui.step2) {
    assert.ok(horiz(ui.tabs, ui.modal), label + ': delivery tabs are clipped on the side');
    assert.ok(horiz(ui.search, ui.modal), label + ': township search is clipped on the side');
    assert.ok(ui.viber && ui.telegram && !overlaps(ui.viber, ui.telegram), label + ': chat order buttons overlap');
    assert.ok(horiz(ui.viber, ui.modal) && horiz(ui.telegram, ui.modal), label + ': chat buttons are clipped on the side');
    assert.ok(!overlaps(ui.viber, ui.footer), label + ': Viber button overlaps the submit bar');
    assert.ok(!overlaps(ui.telegram, ui.footer), label + ': Telegram button overlaps the submit bar');
  } else {
    assert.ok(ui.edit && inside(ui.edit, ui.modal), label + ': edit button is clipped');
    assert.ok(ui.slip && ui.slip.bottom <= ui.footer.top + 1, label + ': submit bar covers the payment slip');
    for (let i = 0; i < ui.cards.length; i++) {
      assert.ok(inside(ui.cards[i], ui.modal), label + ': a payment card is clipped');
      for (let j = i + 1; j < ui.cards.length; j++) {
        assert.ok(!overlaps(ui.cards[i], ui.cards[j]), label + ': payment cards overlap');
      }
    }
  }
}

async function runFlow(page, label) {
  await openFilledCart(page);
  const step1 = await page.evaluate(() => {
    const text = document.getElementById('checkoutStepIndicator').textContent;
    const empty = document.querySelector('#cartModal .tlm-cart-empty');
    document.getElementById('btnSubmitOrder').click();
    const errs = ['tlmErrName', 'tlmErrPhone', 'tlmErrTown', 'tlmErrAddress'].map((id) => {
      const el = document.getElementById(id);
      return { id, hidden: el.hidden, text: el.textContent };
    });
    const tabs = [...document.querySelectorAll('.tlm-deli-tab')].map((el) => el.textContent);
    return {
      text,
      stillDelivery: !document.getElementById('cartModal').classList.contains('tlm-checkout-step-2'),
      empty: !!empty,
      errs,
      tabs
    };
  });
  assert.ok(step1.text.includes('၁။ ပို့ဆောင်ရန်'), label + ': step 1 label missing');
  assert.ok(step1.text.includes('၂။ ငွေပေးချေမှု'), label + ': step 2 label missing');
  assert.ok(step1.stillDelivery, label + ': invalid step 1 advanced to payment');
  assert.ok(!step1.empty, label + ': filled cart shows the empty state');
  step1.errs.forEach((row) => {
    assert.strictEqual(row.hidden, false, label + ': missing error ' + row.id);
    assert.ok(row.text.trim().length > 0, label + ': blank error ' + row.id);
  });
  assert.ok(step1.tabs.some((t) => t.includes('ရန်ကုန်မြို့တွင်း Deli') && t.includes('COD') && !t.includes('Prepaid')), label + ': Yangon company tab missing');
  assert.ok(step1.tabs.some((t) => t.includes('Royal Express(အိမ်ရောက်ငွေချေစနစ်)') && t.includes('COD')), label + ': Royal Express tab missing');
  assert.ok(step1.tabs.some((t) => t.includes('ကားဂိတ်ချ Deli') && t.includes('Prepaid')), label + ': bus company tab missing');
  assert.ok(step1.tabs.every((t) => /မြို့နယ်/.test(t)), label + ': company tab is missing its township count');

  await assertLayout(page, label + ' step1');

  const picked = await page.evaluate(() => {
    const comps = deliveryConfig.companies;
    const royal = comps.find((c) => String(c.name).includes('Royal Express'));
    const rows = royal.townDetails || royal.townships || [];
    const town = rows.map((t) => (typeof t === 'string' ? { name: t, fee: royal.fee, duration: royal.days, cod: royal.isCod !== false } : t)).find((t) => t && t.name);
    const query = String(town.name).replace(/မြို့နယ်|မြို့/g, '').trim();
    const search = document.getElementById('tlmTownshipSearch');
    search.value = query;
    search.dispatchEvent(new Event('input', { bubbles: true }));
    const hit = [...document.querySelectorAll('#tlmTownshipResults .tlm-town-option')].find((el) => el.textContent.includes(town.name));
    if (hit) hit.click();
    const summary = document.getElementById('tlmDeliLiveSummary');
    const fee = Number(town.fee != null ? town.fee : royal.fee) || 0;
    const eta = town.duration || royal.days || '';
    return {
      found: !!hit,
      query,
      town: town.name,
      feeText: fee.toLocaleString() + ' Ks',
      eta,
      notice: royal.customerNotice || '',
      summary: summary ? summary.textContent : '',
      hidden: summary ? summary.hidden : true
    };
  });
  assert.ok(picked.found, label + ': cross-company township search missed ' + picked.town + ' (' + picked.query + ')');
  assert.strictEqual(picked.hidden, false, label + ': delivery summary stayed hidden');
  assert.ok(picked.summary.includes('Royal Express(အိမ်ရောက်ငွေချေစနစ်)'), label + ': summary company');
  assert.ok(picked.summary.includes(picked.town), label + ': summary township');
  assert.ok(picked.summary.includes(picked.feeText), label + ': summary fee');
  assert.ok(picked.summary.includes(picked.eta), label + ': summary ETA');
  if (picked.notice) assert.ok(picked.summary.includes(picked.notice), label + ': summary notice');
  assert.ok(picked.summary.includes('COD ရရှိသည်'), label + ': summary COD flag');

  const prepaid = await page.evaluate(() => {
    const bus = deliveryConfig.companies.find((c) => String(c.name).includes('ကားဂိတ်ချ'));
    if (!bus.customerNotice) bus.customerNotice = 'တန်ဆာခ ဂိတ်ရောက်မှ ရှင်းပါ';
    const rows = (bus.townDetails || bus.townships || []).map((t) => (typeof t === 'string' ? { name: t, fee: bus.fee, duration: bus.days, cod: false } : t));
    const town = rows.find((t) => String(t.name).includes('မြစ်ကြီးနား')) || rows[0];
    const tab = [...document.querySelectorAll('.tlm-deli-tab')].find((el) => el.textContent.includes('ကားဂိတ်ချ Deli'));
    tab.click();
    const search = document.getElementById('tlmTownshipSearch');
    search.value = town.name;
    search.dispatchEvent(new Event('input', { bubbles: true }));
    const btn = [...document.querySelectorAll('#tlmTownshipResults .tlm-town-option')].find((el) => el.textContent.includes(town.name) && !el.querySelector('em'));
    if (btn) btn.click();
    const gate = document.getElementById('checkoutBusGateSelect');
    const sec = document.getElementById('customerBusGateSection');
    if (sec && getComputedStyle(sec).display !== 'none' && gate) gate.value = 'AUTO_SHOP_DELI';
    document.getElementById('custName').value = 'မောင်မောင်';
    document.getElementById('custPhone').value = '09123456789';
    document.getElementById('custAddress').value = 'အမှတ် ၁၂၊ ဘူတာလမ်း';
    const summary = document.getElementById('tlmDeliLiveSummary').textContent;
    document.getElementById('btnSubmitOrder').click();
    const note = document.getElementById('tlmPrepaidCodNote');
    const cod = document.getElementById('payMethod_cod');
    const kpay = document.getElementById('payMethod_kpay');
    const fee = Number(town.fee != null ? town.fee : bus.fee) || 0;
    const grand = 30000 + fee;
    return {
      summary,
      town: town.name,
      feeText: fee.toLocaleString() + ' Ks',
      eta: town.duration || bus.days || '',
      grandText: grand.toLocaleString() + ' Ks',
      step2: document.getElementById('cartModal').classList.contains('tlm-checkout-step-2'),
      recap: document.getElementById('checkoutStepRecap').textContent,
      note: note.textContent,
      noteHidden: note.hidden,
      codDisplay: getComputedStyle(cod).display,
      kpayDisplay: getComputedStyle(kpay).display,
      cartOpen: document.getElementById('cartModal').classList.contains('active')
    };
  });
  assert.ok(prepaid.summary.includes('Prepaid'), label + ': prepaid summary missing');
  assert.ok(prepaid.summary.includes('တန်ဆာခ ဂိတ်ရောက်မှ ရှင်းပါ'), label + ': bus notice missing');
  assert.ok(prepaid.summary.includes(prepaid.feeText), label + ': bus fee missing');
  assert.ok(prepaid.summary.includes(prepaid.eta), label + ': bus ETA missing');
  assert.ok(prepaid.step2 && prepaid.cartOpen, label + ': did not reach payment');
  assert.ok(prepaid.recap.includes('ကားဂိတ်ချ Deli'), label + ': recap company');
  assert.ok(prepaid.recap.includes(prepaid.town), label + ': recap township');
  assert.ok(prepaid.recap.includes(prepaid.feeText), label + ': recap fee');
  assert.ok(prepaid.recap.includes('30,000 Ks'), label + ': recap subtotal');
  assert.ok(prepaid.recap.includes(prepaid.grandText), label + ': recap grand total');
  assert.strictEqual(prepaid.note, 'ဤမြို့နယ်/ကားဂိတ်ချစနစ်သည် ကြိုတင်ငွေလွှဲ (Prepaid) ဖြင့်သာ ပို့ဆောင်ပါသည်', label + ': prepaid note');
  assert.strictEqual(prepaid.noteHidden, false, label + ': prepaid note hidden');
  assert.strictEqual(prepaid.codDisplay, 'none', label + ': COD stayed available on prepaid delivery');
  assert.notStrictEqual(prepaid.kpayDisplay, 'none', label + ': KBZPay hidden');

  await page.evaluate(() => {
    const scroll = document.querySelector('#cartModal .tlm-cart-scroll-body');
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
  });
  await assertLayout(page, label + ' step2');
  if (label === 'mobile') await shoot(page, 'checkout-step2-mobile.png');

  await page.evaluate(() => document.getElementById('tlmCheckoutEditBtn').click());
  await new Promise((r) => setTimeout(r, 80));
  const afterEdit = await page.evaluate(() => ({
    step2: document.getElementById('cartModal').classList.contains('tlm-checkout-step-2'),
    open: document.getElementById('cartModal').classList.contains('active')
  }));
  assert.strictEqual(afterEdit.step2, false, label + ': edit button did not return to delivery');
  assert.strictEqual(afterEdit.open, true, label + ': edit button closed the cart');

  await page.evaluate(() => document.getElementById('btnSubmitOrder').click());
  await new Promise((r) => setTimeout(r, 50));
  await page.evaluate(() => history.back());
  await new Promise((r) => setTimeout(r, 80));
  const afterHardware = await page.evaluate(() => ({
    step2: document.getElementById('cartModal').classList.contains('tlm-checkout-step-2'),
    open: document.getElementById('cartModal').classList.contains('active')
  }));
  assert.strictEqual(afterHardware.step2, false, label + ': hardware Back did not return to delivery');
  assert.strictEqual(afterHardware.open, true, label + ': hardware Back closed the cart from payment');

  await page.evaluate(() => history.back());
  await new Promise((r) => setTimeout(r, 80));
  const closed = await page.evaluate(() => document.getElementById('cartModal').classList.contains('active'));
  assert.strictEqual(closed, false, label + ': Back on delivery did not close the cart');

  await openFilledCart(page);
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('.tlm-deli-tab')].find((el) => el.textContent.includes('ကားဂိတ်ချ Deli'));
    tab.click();
    const townBtn = [...document.querySelectorAll('#tlmTownshipResults .tlm-town-option')][0];
    if (townBtn) townBtn.click();
    const gate = document.getElementById('checkoutBusGateSelect');
    if (gate) gate.value = 'AUTO_SHOP_DELI';
    document.getElementById('custName').value = 'မောင်မောင်';
    document.getElementById('custPhone').value = '09123456789';
    document.getElementById('custAddress').value = 'အမှတ် ၁၂၊ ဘူတာလမ်း';
    document.getElementById('btnSubmitOrder').click();
    document.getElementById('slipFileInput').focus();
  });
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 80));
  const afterEsc = await page.evaluate(() => ({
    step2: document.getElementById('cartModal').classList.contains('tlm-checkout-step-2'),
    open: document.getElementById('cartModal').classList.contains('active')
  }));
  assert.strictEqual(afterEsc.step2, false, label + ': Escape did not return to delivery');
  assert.strictEqual(afterEsc.open, true, label + ': Escape closed the cart');

  await page.evaluate(() => document.getElementById('btnSubmitOrder').click());
  await new Promise((r) => setTimeout(r, 40));
  await page.evaluate(() => document.getElementById('tlmCheckoutBackBtn').click());
  await new Promise((r) => setTimeout(r, 80));
  const afterHeader = await page.evaluate(() => document.getElementById('cartModal').classList.contains('tlm-checkout-step-2'));
  assert.strictEqual(afterHeader, false, label + ': header back did not return to delivery');

  const codOn = await page.evaluate(async () => {
    const ygn = deliveryConfig.companies.find((c) => String(c.name).includes('ရန်ကုန်မြို့တွင်း'));
    const yRows = (ygn.townDetails || ygn.townships || []).map((t) => (typeof t === 'string' ? { name: t, fee: ygn.fee, duration: ygn.days } : t));
    const yTown = yRows.find((t) => String(t.name).includes('လှိုင်')) || yRows[0];
    window.__ygnPick = { name: yTown.name, fee: Number(yTown.fee != null ? yTown.fee : ygn.fee) || 0 };
    const tab = [...document.querySelectorAll('.tlm-deli-tab')].find((el) => el.textContent.includes('ရန်ကုန်မြို့တွင်း Deli'));
    tab.click();
    [...document.querySelectorAll('#tlmTownshipResults .tlm-town-option')].find((el) => el.textContent.includes(yTown.name)).click();
    document.getElementById('btnSubmitOrder').click();
    const cod = document.getElementById('payMethod_cod');
    const note = document.getElementById('tlmPrepaidCodNote');
    const before = getComputedStyle(cod).display;
    const noteBefore = note.hidden;
    cart[0].cod = false;
    if (typeof renderCartUI === 'function') renderCartUI();
    await new Promise((r) => setTimeout(r, 250));
    return {
      before,
      noteBefore,
      noteAfter: note.hidden,
      after: getComputedStyle(cod).display
    };
  });
  assert.notStrictEqual(codOn.before, 'none', label + ': COD hidden for Yangon delivery');
  assert.strictEqual(codOn.noteBefore, true, label + ': prepaid note showed for COD delivery');
  assert.strictEqual(codOn.after, 'none', label + ': item-level COD block did not hide COD');
  assert.strictEqual(codOn.noteAfter, false, label + ': item COD note stayed hidden');

  await page.evaluate(() => {
    cart[0].cod = true;
    document.getElementById('tlmCheckoutEditBtn').click();
  });
  await new Promise((r) => setTimeout(r, 80));

  if (label === 'mobile') await shoot(page, 'checkout-step1-mobile.png');
  if (label === 'desktop') await shoot(page, 'checkout-step1-desktop.png');
  await assertLayout(page, label + ' step1b');

  const chat = await page.evaluate(async () => {
    window.__copied = '';
    window.__tlmSuppressChatNav = true;
    window.__tlmLastOutboundChat = '';
    navigator.clipboard = {
      writeText: (t) => { window.__copied = t; return Promise.resolve(); }
    };
    const pick = window.__ygnPick || { name: '', fee: 0 };
    const viberBase = document.querySelector('a[href^="viber:"]').getAttribute('href');
    const tgBase = document.querySelector('a[href*="t.me/"]').getAttribute('href');
    document.getElementById('tlmCartViberBtn').click();
    await new Promise((r) => setTimeout(r, 30));
    const viberUrl = window.__tlmLastOutboundChat;
    const viberText = window.__copied;
    const viberToast = (document.getElementById('tlmToast') || {}).textContent || '';
    document.getElementById('tlmCartTelegramBtn').click();
    await new Promise((r) => setTimeout(r, 30));
    return {
      viberBase, tgBase, viberUrl, viberText, viberToast,
      tgUrl: window.__tlmLastOutboundChat,
      tgText: window.__copied,
      town: pick.name,
      feeText: pick.fee.toLocaleString() + ' Ks',
      grandText: (30000 + pick.fee).toLocaleString() + ' Ks'
    };
  });
  assert.ok(chat.viberBase.indexOf('viber:') === 0, label + ': shop Viber link missing');
  assert.ok(/t\.me\//.test(chat.tgBase), label + ': shop Telegram link missing');
  assert.ok(chat.viberUrl.indexOf(chat.viberBase) === 0, label + ': Viber opened a different link');
  assert.ok(chat.viberUrl.includes('draft='), label + ': Viber link has no draft text');
  assert.ok(chat.tgUrl.indexOf(chat.tgBase) === 0, label + ': Telegram opened a different link');
  assert.ok(chat.tgUrl.includes('text='), label + ': Telegram link has no prefilled text');
  const viberBody = new URLSearchParams((chat.viberUrl.split('?')[1] || '')).get('draft') || chat.viberText;
  const tgBody = new URLSearchParams((chat.tgUrl.split('?')[1] || '')).get('text') || chat.tgText;
  [viberBody, tgBody].forEach((text) => {
    assert.ok(text.includes('လက်ဆောင် ပစ္စည်း'), label + ': order text missing the item');
    assert.ok(text.includes('အနီ'), label + ': order text missing the color');
    assert.ok(text.includes('× 2'), label + ': order text missing quantity');
    assert.ok(text.includes('15,000 Ks'), label + ': order text missing the price');
    assert.ok(text.includes('30,000 Ks'), label + ': order text missing the subtotal');
    assert.ok(text.includes('ရန်ကုန်မြို့တွင်း Deli'), label + ': order text missing the company');
    assert.ok(text.includes(chat.town), label + ': order text missing the township');
    assert.ok(text.includes(chat.feeText), label + ': order text missing the delivery fee');
    assert.ok(text.includes(chat.grandText), label + ': order text missing the grand total');
  });
  assert.ok(chat.viberToast.includes('ကူးယူပြီး'), label + ': copy toast missing');

  const live = await page.evaluate(() => {
    const comp = deliveryConfig.companies.find((c) => String(c.name).includes('ရန်ကုန်မြို့တွင်း'));
    if (!comp.townDetails) comp.townDetails = (comp.townships || []).map((t) => (typeof t === 'string' ? { name: t, fee: comp.fee, duration: comp.days, cod: true } : t));
    comp.townDetails.push({ name: 'ဇော်ဂျီစမ်းသပ်မြို့', fee: 3200, duration: '1 ရက်', cod: true });
    comp.customerNotice = 'LIVE-NOTICE-CHECK';
    if (typeof initTownshipDatalist === 'function') initTownshipDatalist();
    const search = document.getElementById('tlmTownshipSearch');
    search.value = 'ဇော်ဂျီစမ်းသပ်';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    const hit = [...document.querySelectorAll('#tlmTownshipResults .tlm-town-option')].some((el) => el.textContent.includes('ဇော်ဂျီစမ်းသပ်မြို့'));
    const found = [...document.querySelectorAll('#tlmTownshipResults .tlm-town-option')].find((el) => el.textContent.includes('ဇော်ဂျီစမ်းသပ်မြို့'));
    if (found) found.click();
    return {
      hit,
      notice: document.getElementById('tlmDeliLiveSummary').textContent
    };
  });
  assert.ok(live.hit, label + ': new admin township did not appear');
  assert.ok(live.notice.includes('LIVE-NOTICE-CHECK'), label + ': customer notice did not follow admin data');

  await page.evaluate(() => { if (typeof closeModal === 'function') closeModal('cartModal'); });
}

async function main() {
  if (!fs.existsSync(CHROME)) {
    console.log('skip browser test, chrome not found at ' + CHROME);
    return;
  }
  const puppeteer = require('puppeteer-core');
  const server = await startServer();
  const port = server.address().port;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('dialog', (dialog) => dialog.dismiss());
  await page.evaluateOnNewDocument((cfg) => {
    localStorage.setItem('tm_age_verified_18', 'true');
    localStorage.setItem('tm_delivery_config', JSON.stringify(cfg));
  }, DELIVERY);
  try {
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load', timeout: 30000 });
    await prepare(page);
    await runFlow(page, 'mobile');

    await page.setViewport({ width: 1280, height: 800, isMobile: false, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load', timeout: 30000 });
    await prepare(page);
    await runFlow(page, 'desktop');

    const realErrors = errors.filter((msg) => !/firebase|Failed to fetch|NetworkError|ERR_|localStorage|SecurityError/i.test(msg));
    assert.deepStrictEqual(realErrors, [], 'page errors: ' + realErrors.join(' | '));
    console.log('checkout steps browser checks passed');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
