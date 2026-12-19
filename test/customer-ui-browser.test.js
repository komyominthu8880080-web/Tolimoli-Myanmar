/**
 * Customer-facing UI audit checks in real Chrome.
 * Run: node test/customer-ui-browser.test.js
 * Uses system Chrome via puppeteer-core (npm install --no-save puppeteer-core).
 */
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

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
  if (!a || !b || a.width === 0 || b.width === 0) return false;
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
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
  await new Promise((r) => setTimeout(r, 700));
}

async function audit(page, label) {
  const menu = await page.evaluate(() => {
    const icons = document.querySelectorAll('svg.tlm-menu-ico');
    const headerBtn = document.querySelector('.tlm-icon-btn[title="Menu"]');
    const navBtn = document.querySelector('.tlm-bottom-pill .tlm-nav-btn:last-child');
    return {
      count: icons.length,
      headerText: headerBtn ? headerBtn.textContent : '',
      navText: navBtn ? navBtn.textContent : ''
    };
  });
  assert.ok(menu.count >= 2, label + ': hamburger SVGs missing');
  assert.ok(!menu.headerText.includes('≡') && !menu.headerText.includes('■'), label + ': header menu still uses a text glyph');
  assert.ok(!menu.navText.includes('≡'), label + ': bottom Menu still uses a text glyph');

  await page.evaluate(() => { if (typeof tlmOpenMenuDrawer === 'function') tlmOpenMenuDrawer(); });
  await new Promise((r) => setTimeout(r, 200));
  const drawer = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.tlm-drawer-group-label')].map((el) => ({
      text: el.textContent.trim(),
      spacing: getComputedStyle(el).letterSpacing
    }));
    const eyebrow = getComputedStyle(document.querySelector('.tlm-hero-eyebrow')).letterSpacing;
    const tel = document.querySelector('#tlmMenuDrawer a[href^="tel:"]');
    const viber = document.querySelector('#tlmMenuDrawer a[href^="viber:"]');
    return {
      labels,
      eyebrow,
      tel: tel ? tel.textContent : '',
      hasViberPill: !!viber
    };
  });
  assert.ok(drawer.labels.length >= 3, label + ': drawer section labels missing');
  drawer.labels.forEach((row) => {
    assert.ok(row.spacing === 'normal' || row.spacing === '0px', label + ': Myanmar drawer label still has letter-spacing (' + row.text + ' = ' + row.spacing + ')');
  });
  assert.ok(drawer.eyebrow !== 'normal' && drawer.eyebrow !== '0px', label + ': Latin eyebrow tracking was removed');
  assert.ok(!drawer.tel.includes('Viber'), label + ': phone row still repeats Viber');
  assert.ok(drawer.hasViberPill, label + ': Viber contact pill missing');
  await page.evaluate(() => { if (typeof tlmCloseMenuDrawer === 'function') tlmCloseMenuDrawer(); });

  const catalog = await page.evaluate(() => {
    const grid = document.getElementById('productGrid');
    const card = grid && grid.querySelector('.product-card');
    if (card) {
      for (let i = 0; i < 10; i++) grid.appendChild(card.cloneNode(true));
    }
    document.documentElement.style.scrollBehavior = 'auto';
    document.documentElement.scrollTop = document.documentElement.scrollHeight;
    const cards = [...document.querySelectorAll('#productGrid .product-card')];
    const last = cards[cards.length - 1];
    const nav = document.querySelector('.tlm-bottom-pill');
    const pad = grid ? getComputedStyle(grid).paddingBottom : '';
    return {
      last: last ? last.getBoundingClientRect().toJSON() : null,
      nav: nav ? nav.getBoundingClientRect().toJSON() : null,
      pad
    };
  });
  const padPx = parseFloat(catalog.pad);
  assert.ok(padPx >= 120, label + ': catalog bottom padding is ' + catalog.pad);
  assert.ok(catalog.last && catalog.nav, label + ': catalog or bottom nav missing');
  assert.ok(catalog.last.bottom <= catalog.nav.top + 2, label + ': bottom nav covers the last product card');

  const emptyCart = await page.evaluate(() => {
    if (typeof openModal === 'function') openModal('cartModal');
    const form = document.getElementById('checkoutFormSection');
    const footer = document.getElementById('checkoutStickyFooterBar');
    const keep = document.querySelector('#cartModal .tlm-cart-empty button');
    const phrase = document.querySelector('#cartModal .tlm-cart-empty p');
    return {
      form: form ? getComputedStyle(form).display : 'missing',
      footer: footer ? getComputedStyle(footer).display : 'missing',
      keep: keep ? keep.textContent.trim() : '',
      phrase: phrase ? phrase.textContent.trim() : '',
      disabled: document.getElementById('btnSubmitOrder') ? document.getElementById('btnSubmitOrder').disabled : null
    };
  });
  assert.strictEqual(emptyCart.form, 'none', label + ': empty cart still shows the checkout form');
  assert.strictEqual(emptyCart.footer, 'none', label + ': empty cart still shows the order bar');
  assert.ok(emptyCart.keep.includes('ဈေးဝယ်'), label + ': empty cart has no keep-shopping button');
  assert.strictEqual(emptyCart.phrase, 'ခြင်းတောင်းထဲတွင် ပစ္စည်းမရှိသေးပါ', label + ': empty-cart phrase changed');
  assert.strictEqual(emptyCart.disabled, true, label + ': order button stays enabled on an empty cart');

  await page.evaluate(() => {
    cart.push({ id: 'p1', name: 'UI Audit Item', price: 20000, qty: 1, image: 'logo.png', sku: 'UI-1', color: '' });
    if (typeof saveCart === 'function') saveCart();
    if (typeof renderCartUI === 'function') renderCartUI();
  });
  await new Promise((r) => setTimeout(r, 250));
  const filled = await page.evaluate(() => {
    const scroll = document.querySelector('#cartModal .tlm-cart-scroll-body');
    const head = document.querySelector('#cartModal .tlm-cart-modal-head');
    const close = document.querySelector('#cartModal .modal-close');
    const footer = document.getElementById('checkoutStickyFooterBar');
    const file = document.getElementById('slipFileInput');
    const form = document.getElementById('checkoutFormSection');
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
    const pill = document.querySelector('#cartModal .quick-town-pill');
    return {
      closeInHead: !!(head && close && head.contains(close)),
      closeInScroll: !!(scroll && close && scroll.contains(close)),
      footerInScroll: !!(scroll && footer && scroll.contains(footer)),
      form: form ? getComputedStyle(form).display : 'missing',
      file: file ? file.getBoundingClientRect().toJSON() : null,
      footer: footer ? footer.getBoundingClientRect().toJSON() : null,
      close: close ? close.getBoundingClientRect().toJSON() : null,
      pill: pill ? pill.getBoundingClientRect().toJSON() : null,
      disabled: document.getElementById('btnSubmitOrder') ? document.getElementById('btnSubmitOrder').disabled : null
    };
  });
  assert.ok(filled.closeInHead, label + ': cart close button is not in the header');
  assert.ok(!filled.closeInScroll, label + ': cart close button still scrolls with the form');
  assert.ok(!filled.footerInScroll, label + ': order bar still sits inside the scrolling form');
  assert.notStrictEqual(filled.form, 'none', label + ': checkout form stays hidden after adding an item');
  assert.strictEqual(filled.disabled, false, label + ': order button stays disabled with an item in the cart');
  assert.ok(filled.pill && filled.close && !overlaps(filled.pill, filled.close), label + ': close button covers a township pill');

  const payment = await page.evaluate(() => {
    if (!document.getElementById('checkoutStep2')) {
      const file = document.getElementById('slipFileInput');
      const footer = document.getElementById('checkoutStickyFooterBar');
      return {
        stepped: false,
        file: file ? file.getBoundingClientRect().toJSON() : null,
        footer: footer ? footer.getBoundingClientRect().toJSON() : null
      };
    }
    const name = document.getElementById('custName');
    const phone = document.getElementById('custPhone');
    const addr = document.getElementById('custAddress');
    if (name) name.value = 'မောင်မောင်';
    if (phone) phone.value = '09123456789';
    if (addr) addr.value = 'အမှတ် ၁၊ လမ်း ၂';
    const pill = document.querySelector('#tlmTownshipResults .tlm-town-option, #cartModal .quick-town-pill');
    if (pill) pill.click();
    if (typeof tlmContinueToPayment === 'function') tlmContinueToPayment();
    const scroll = document.querySelector('#cartModal .tlm-cart-scroll-body');
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
    const file = document.getElementById('slipFileInput');
    const footer = document.getElementById('checkoutStickyFooterBar');
    return {
      stepped: document.getElementById('cartModal').classList.contains('tlm-checkout-step-2'),
      file: file ? file.getBoundingClientRect().toJSON() : null,
      footer: footer ? footer.getBoundingClientRect().toJSON() : null
    };
  });
  if (payment.stepped) {
    assert.ok(payment.file && payment.file.width > 0, label + ': slip upload is not visible on the payment step');
  }
  assert.ok(payment.file && payment.footer && payment.file.bottom <= payment.footer.top + 1, label + ': order bar covers the slip upload');

  await page.evaluate(() => { if (typeof closeModal === 'function') closeModal('cartModal'); });

  const detail = await page.evaluate(() => {
    products.push({
      id: 'ui-empty-desc',
      sku: 'UI-EMPTY',
      name: 'No Description Item',
      category: 'တုန်စက်',
      price: 15000,
      stock: 4,
      image: 'logo.png',
      images: ['logo.png'],
      description: '',
      video: 'https://youtu.be/dQw4w9WgxcQ',
      youtube: 'https://www.youtube.com/watch?v=dQw4w9WgxcQ'
    });
    openProductDetail('ui-empty-desc');
    const scroller = document.querySelector('#productDetailModal .tlm-detail-scroller');
    const footer = document.getElementById('tlmDetailStickyFooter');
    const closeBar = document.querySelector('#productDetailModal .tlm-detail-close-bar');
    const close = document.querySelector('#productDetailModal .modal-close');
    const rec = document.getElementById('detailRecommendedContainer');
    const pane = document.getElementById('tlmPaneRelated');
    const head = document.getElementById('detailDescriptionHeading');
    const info = document.getElementById('tlmPaneInfo');
    const fallback = document.getElementById('tlmDescFallback');
    const yt = document.querySelector('#detailSocialLinks .fa-youtube');
    const videoThumb = document.querySelector('#detailGalleryThumbs .gallery-video-thumb');
    if (typeof tlmSwitchDetailTab === 'function') tlmSwitchDetailTab('related');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    const card = document.querySelector('#detailRecommendedList > div');
    return {
      closeInBar: !!(closeBar && close && closeBar.contains(close)),
      mediaInScroller: !!(scroller && scroller.querySelector('.detail-sticky-top')),
      footerInScroller: !!(scroller && footer && scroller.contains(footer)),
      recInPane: !!(pane && rec && pane.contains(rec)),
      headInInfo: !!(info && head && info.contains(head)),
      headDisplay: head ? getComputedStyle(head).display : 'missing',
      fallback: fallback ? getComputedStyle(fallback).display : 'missing',
      hasYoutube: !!yt,
      hasVideoThumb: !!videoThumb,
      scroller: scroller ? scroller.getBoundingClientRect().toJSON() : null,
      footer: footer ? footer.getBoundingClientRect().toJSON() : null,
      closeBar: closeBar ? closeBar.getBoundingClientRect().toJSON() : null,
      card: card ? card.getBoundingClientRect().toJSON() : null
    };
  });
  assert.ok(detail.closeInBar, label + ': product close button is not in its own bar');
  assert.ok(detail.mediaInScroller, label + ': product photo does not scroll with the details');
  assert.ok(!detail.footerInScroller, label + ': product footer still sits inside the scrolling body');
  assert.ok(detail.recInPane, label + ': related products are not only on the related tab');
  assert.ok(detail.headInInfo, label + ': description heading is outside the info tab');
  assert.strictEqual(detail.headDisplay, 'none', label + ': empty description heading still takes space');
  assert.notStrictEqual(detail.fallback, 'none', label + ': empty description has no fallback');
  assert.ok(!detail.hasYoutube, label + ': YouTube button duplicates the video thumb');
  assert.ok(detail.hasVideoThumb, label + ': video thumb missing');
  assert.ok(detail.footer && detail.scroller && detail.footer.top >= detail.scroller.bottom - 2, label + ': product footer overlaps the detail scroller');
  assert.ok(detail.closeBar && detail.scroller && detail.closeBar.bottom <= detail.scroller.top + 2, label + ': product close bar overlaps the photo');
  assert.ok(detail.card && detail.scroller && detail.card.bottom <= detail.scroller.bottom + 2, label + ': related-product price is clipped');

  await page.evaluate(() => { if (typeof closeModal === 'function') closeModal('productDetailModal'); });
  console.log('ok', label);
}

async function shoot(page, file) {
  const dir = '/opt/cursor/artifacts';
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, file), fullPage: false });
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
  try {
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.goto('http://127.0.0.1:' + port + '/index.html?cat=vibrator', { waitUntil: 'load', timeout: 30000 });
    await prepare(page);
    await audit(page, 'mobile');
    await page.evaluate(() => { if (typeof tlmOpenMenuDrawer === 'function') tlmOpenMenuDrawer(); });
    await new Promise((r) => setTimeout(r, 250));
    await shoot(page, 'ui-drawer-mobile.png');
    await page.evaluate(() => { if (typeof tlmCloseMenuDrawer === 'function') tlmCloseMenuDrawer(); });
    await page.evaluate(() => {
      cart.length = 0;
      localStorage.removeItem('tm_cart');
      if (typeof renderCartUI === 'function') renderCartUI();
      if (typeof dismissAbandonedCartBar === 'function') dismissAbandonedCartBar();
    });
    await new Promise((r) => setTimeout(r, 250));
    await page.evaluate(() => { if (typeof openModal === 'function') openModal('cartModal'); });
    await new Promise((r) => setTimeout(r, 200));
    await shoot(page, 'ui-cart-empty-mobile.png');
    await page.evaluate(() => {
      if (!cart.length) cart.push({ id: 'p1', name: 'UI Audit Item', price: 20000, qty: 1, image: 'logo.png', sku: 'UI-1' });
      if (typeof renderCartUI === 'function') renderCartUI();
    });
    await new Promise((r) => setTimeout(r, 250));
    await page.evaluate(() => {
      const scroll = document.querySelector('#cartModal .tlm-cart-scroll-body');
      if (scroll) scroll.scrollTop = 180;
    });
    await shoot(page, 'ui-cart-filled-mobile.png');
    await page.evaluate(() => {
      if (typeof closeModal === 'function') closeModal('cartModal');
      if (typeof openProductDetail === 'function') openProductDetail('ui-empty-desc');
    });
    await new Promise((r) => setTimeout(r, 400));
    await shoot(page, 'ui-product-mobile.png');

    await page.setViewport({ width: 1280, height: 800, isMobile: false, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:' + port + '/index.html?cat=vibrator', { waitUntil: 'load', timeout: 30000 });
    await prepare(page);
    await audit(page, 'desktop');
    await page.evaluate(() => { if (typeof openProductDetail === 'function') openProductDetail(products[0].id); });
    await new Promise((r) => setTimeout(r, 300));
    await shoot(page, 'ui-product-desktop.png');
    await page.evaluate(() => {
      if (typeof closeModal === 'function') closeModal('productDetailModal');
      cart.length = 0;
      localStorage.removeItem('tm_cart');
      if (typeof renderCartUI === 'function') renderCartUI();
      if (typeof dismissAbandonedCartBar === 'function') dismissAbandonedCartBar();
      document.documentElement.style.scrollBehavior = 'auto';
      document.documentElement.scrollTop = 0;
    });
    await new Promise((r) => setTimeout(r, 300));
    await shoot(page, 'ui-catalog-desktop.png');

    const realErrors = errors.filter((msg) => !/firebase|Failed to fetch|NetworkError|ERR_/i.test(msg));
    assert.deepStrictEqual(realErrors, [], 'page errors: ' + realErrors.join(' | '));
    console.log('customer UI browser checks passed');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
