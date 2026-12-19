/**
 * Part 2 customer UX: trust bar, public articles, privacy title, product validation.
 * Run: node test/customer-ux-part2-browser.test.js
 */
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const ARTIFACTS = '/opt/cursor/artifacts';
const HOME_TRUST = ['၁၀၀% လျှို့ဝှက်ထုပ်ပိုးမှု', 'ရန်ကုန် (24hr အတွင်း)', 'နယ် COD (3/4 ရက်အတွင်း)'];
const DEFAULTS = HOME_TRUST;

function startServer() {
  const types = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
    '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml'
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

async function prepare(page) {
  await page.evaluate(() => {
    window.__tlmHoldArticles = true;
    if (window.fbDb && typeof window.fbDb.ref === 'function') {
      try { window.fbDb.ref('articles').off(); } catch (err) {}
    }
    localStorage.setItem('tm_age_verified_18', 'true');
    const ag = document.getElementById('ageGateModal');
    if (ag) { ag.classList.remove('active'); ag.style.display = 'none'; }
    if (window.fbDb && window.fbDb.ref && !window.fbDb.ref.__tlmStubbed) {
      const orig = window.fbDb.ref.bind(window.fbDb);
      const wrapped = function (p) {
        const ref = orig(p);
        if (/shop_products|shop_bot_config|shop_orders|shop_delivery_config|articles/.test(String(p || ''))) {
          ['set', 'update', 'remove', 'push'].forEach((method) => {
            if (ref && typeof ref[method] === 'function') ref[method] = function () { return Promise.resolve(); };
          });
        }
        return ref;
      };
      wrapped.__tlmStubbed = true;
      window.fbDb.ref = wrapped;
      if (window.database) window.database.ref = wrapped;
    }
    try { window.database && window.database.ref && window.database.ref('articles').off(); } catch (err) {}
  });
}

async function shoot(page, file) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({ path: path.join(ARTIFACTS, file), fullPage: false });
}

async function assertHomepageLayout(page, label) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForSelector('#productGrid .product-card .img-wrap', { timeout: 8000 });
  const layout = await page.evaluate(() => {
    const pick = (sel) => document.querySelector(sel);
    const y = (el) => el.getBoundingClientRect().top + window.scrollY;
    const nodes = ['#promoBannerBar', '.tlm-hero', '#tlmTrustBar', '#storyCategorySection', '#productGrid'].map(pick);
    const promo = pick('#promoBannerBar');
    const trust = pick('#tlmTrustBar');
    const hero = pick('.tlm-hero');
    const h1 = pick('.tlm-hero h1');
    const nav = pick('.tlm-bottom-pill').getBoundingClientRect();
    const labelEl = pick('.story-cat-label').getBoundingClientRect();
    const img = pick('#productGrid .product-card .img-wrap').getBoundingClientRect();
    const promoCs = getComputedStyle(promo);
    const trustCs = getComputedStyle(trust);
    return {
      tops: nodes.map((el) => (el ? y(el) : null)),
      scrollY: window.scrollY,
      heroH: hero.getBoundingClientRect().height,
      promoH: promo.getBoundingClientRect().height,
      promoOn: promoCs.display !== 'none',
      promoClip: promoCs.textOverflow,
      promoRadius: parseFloat(promoCs.borderRadius) || 0,
      promoText: promo.textContent,
      trustH: trust.getBoundingClientRect().height,
      trustBorder: trustCs.borderTopStyle,
      trustCards: [...document.querySelectorAll('#tlmTrustBar .tlm-trust-card')].map((el) => el.textContent.trim()),
      h1Spacing: getComputedStyle(h1).letterSpacing,
      noHeroLogo: !document.querySelector('.tlm-hero-mark') && !document.querySelector('.tlm-hero p'),
      noKnowledge: !document.getElementById('tlmKnowledgeHome'),
      quietCard: !document.querySelector('#productGrid .badge-stock, #productGrid .product-card-actions, #productGrid .btn-viber-direct-order') && !!document.querySelector('#productGrid .tlm-price-pill') && !!document.querySelector('#productGrid .tlm-card-cart'),
      cardBottom: (() => {
        const card = document.querySelector('#productGrid .product-card');
        return card ? card.getBoundingClientRect().bottom : 0;
      })(),
      cartBottom: (() => {
        const btn = document.querySelector('#productGrid .tlm-card-cart');
        return btn ? btn.getBoundingClientRect().bottom : 0;
      })(),
      labelBottom: labelEl.bottom,
      labelTop: labelEl.top,
      navTop: nav.top,
      photo: Math.min(img.bottom, nav.top, window.innerHeight) - Math.max(img.top, 0),
      imgTop: img.top,
      narrow: window.innerWidth < 500
    };
  });
  assert.ok(layout.tops.every((top) => top !== null), label + ': homepage block missing');
  for (let i = 1; i < layout.tops.length; i++) {
    assert.ok(layout.tops[i] >= layout.tops[i - 1] - 1, label + ': homepage order ' + layout.tops.join(' > '));
  }
  assert.ok(layout.scrollY < 2, label + ': page was scrolled');
  assert.ok(layout.heroH > 40 && layout.heroH <= 200, label + ': hero height ' + layout.heroH);
  assert.ok(layout.promoOn, label + ': promotion banner is off');
  assert.ok(layout.promoText.includes('ကြိုဆိုပါသည်'), label + ': promo text missing');
  assert.notStrictEqual(layout.promoClip, 'ellipsis', label + ': promo text is truncated');
  if (layout.narrow) assert.ok(layout.promoRadius >= 16, label + ': mobile promo is not a pill');
  assert.strictEqual(layout.trustBorder, 'none', label + ': trust bar still has a heavy box');
  assert.deepStrictEqual(layout.trustCards, ['၁၀၀% လျှို့ဝှက်ထုပ်ပိုးမှု', 'ရန်ကုန် (24hr အတွင်း)', 'နယ် COD (3/4 ရက်အတွင်း)'], label + ': trust cards');
  assert.ok(!layout.trustCards.some((text) => text.includes('ကားဂိတ်')), label + ': bus-gate fee is on the homepage');
  assert.ok(layout.trustH > 0 && layout.trustH <= 96, label + ': trust cards are too tall (' + layout.trustH + 'px)');
  assert.ok(layout.h1Spacing === 'normal' || layout.h1Spacing === '0px', label + ': Myanmar hero headline has letter-spacing');
  assert.strictEqual(layout.noHeroLogo, true, label + ': hero still has the logo box or subtitle');
  assert.strictEqual(layout.noKnowledge, true, label + ': knowledge preview is still on the homepage');
  assert.strictEqual(layout.quietCard, true, label + ': homepage card is missing the price or cart button, or brought back the old controls');
  if (layout.narrow) {
    assert.ok(layout.cardBottom <= layout.navTop + 2, label + ': first product card is under the bottom nav (' + layout.cardBottom + ' vs ' + layout.navTop + ')');
    assert.ok(layout.cartBottom <= layout.navTop + 2, label + ': cart button is under the bottom nav');
  }
  assert.ok(layout.labelTop >= 0 && layout.labelBottom <= layout.navTop + 1, label + ': bottom nav covers a category label');
  assert.ok(layout.imgTop < layout.navTop && layout.photo >= 100, label + ': first product photo is not on screen (' + layout.photo + 'px)');
}

async function trustBarText(page) {
  return page.evaluate(() => {
    const bar = document.getElementById('tlmTrustBar');
    const promo = document.getElementById('promoBannerBar');
    const hero = document.querySelector('.tlm-hero');
    const items = [...document.querySelectorAll('#tlmTrustBar .tlm-trust-item')].map((el) => ({
      text: el.textContent.trim(),
      spacing: getComputedStyle(el).letterSpacing
    }));
    const barBox = bar ? bar.getBoundingClientRect().toJSON() : null;
    const heroBox = hero ? hero.getBoundingClientRect().toJSON() : null;
    const promoBox = promo && getComputedStyle(promo).display !== 'none' ? promo.getBoundingClientRect().toJSON() : null;
    return {
      hidden: !bar || bar.hidden || getComputedStyle(bar).display === 'none',
      items,
      insidePromo: !!(promo && bar && promo.contains(bar)),
      belowHero: !!(barBox && heroBox && barBox.top >= heroBox.bottom - 2),
      promoSeparate: !promoBox || !barBox || promoBox.bottom <= barBox.top + 2 || promoBox.top >= barBox.bottom - 2,
      width: barBox ? barBox.width : 0,
      right: barBox ? barBox.right : 0,
      left: barBox ? barBox.left : 0
    };
  });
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
  await page.evaluateOnNewDocument(() => { window.__tlmHoldArticles = true; });
  const errors = [];
  const dialogs = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.accept();
  });

  try {
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load', timeout: 30000 });
    await prepare(page);
    await page.waitForSelector('#tlmTrustBar .tlm-trust-item', { timeout: 8000 });
    let trust = await trustBarText(page);
    assert.deepStrictEqual(trust.items.map((row) => row.text), DEFAULTS, 'default trust items');
    trust.items.forEach((row) => {
      assert.ok(row.spacing === 'normal' || row.spacing === '0px', 'trust bar letter-spacing ' + row.spacing);
    });
    assert.strictEqual(trust.insidePromo, false, 'trust bar is not inside the promotion banner');
    assert.strictEqual(trust.belowHero, true, 'trust bar sits under the hero');
    assert.ok(trust.left >= -1 && trust.right <= 1281, 'trust bar overflows the desktop viewport');
    await assertHomepageLayout(page, 'desktop 1280');
    const addedFromCard = await page.evaluate(() => {
      const before = Array.isArray(cart) ? cart.length : 0;
      products.push({
        id: 'ux-one-cart', sku: 'UX-CART', name: 'ခြင်းစမ်းသပ်', category: 'တုန်စက်',
        price: 11000, stock: 4, image: 'logo.png', images: ['logo.png'], colors: [], description: 'ဖော်ပြချက်'
      });
      if (typeof renderCatalog === 'function') renderCatalog();
      const card = [...document.querySelectorAll('#productGrid .product-card')].find((el) => el.textContent.includes('ခြင်းစမ်းသပ်'));
      card.querySelector('.tlm-card-cart').click();
      const last = cart[cart.length - 1];
      return { before, after: cart.length, id: last && last.id, detailOpen: document.getElementById('productDetailModal').classList.contains('active') };
    });
    assert.strictEqual(addedFromCard.after, addedFromCard.before + 1, 'card cart button did not add the product');
    assert.strictEqual(addedFromCard.id, 'ux-one-cart');
    assert.strictEqual(addedFromCard.detailOpen, false, 'card cart button opened the product detail');
    await page.evaluate((list) => window.__tlmSetTestArticles(list), [
      { id: 'pub-1', title: 'လျှို့ဝှက်ထုပ်ပိုးနည်း', status: 'published', category: 'ဗဟုသုတ', summary: 'အပြင်မှ မသိအောင် ထုပ်ပိုးပါ', content: 'ဤသည်မှာ ဆောင်းပါးအပြည့်အစုံ ဖြစ်ပါသည်။', relatedProduct: 'SKU-UX2' },
      { id: 'draft-1', title: 'မူကြမ်း သီးသန့်', status: 'draft', category: 'ဗဟုသုတ', summary: 'မပြရ', content: 'draft secret', relatedProduct: 'SKU-UX2' },
      { id: 'pub-2', title: 'အထွေထွေ ဗဟုသုတ', status: 'published', category: 'သတင်း', summary: 'ဝယ်စရာမလိုဘဲ ဖတ်နိုင်သည်', content: 'အများသူငါ ဖတ်နိုင်သော စာသား။' }
    ]);
    await page.evaluate(() => {
      if (!products.some((p) => p.id === 'ux-linked')) {
        products.push({
          id: 'ux-linked', sku: 'SKU-UX2', name: 'ချိတ်ဆက်ပစ္စည်း', category: 'တုန်စက်',
          price: 18000, stock: 5, image: 'logo.png', images: ['logo.png'],
          description: 'ရှိပြီးသား ပစ္စည်းကို ဆိုင်တွင် ဆက်ပြသည်'
        });
      }
      if (typeof renderCatalog === 'function') renderCatalog();
    });
    await shoot(page, 'ux2-trust-bar-desktop.png');

    const homeArticles = await page.evaluate(() => ({
      homeGone: !document.getElementById('tlmKnowledgeHome'),
      menu: !!document.querySelector('#tlmMenuDrawer button[onclick*="openKnowledgeBaseModal"]'),
      search: !!document.getElementById('tlmSearchArticlesBtn')
    }));
    assert.strictEqual(homeArticles.homeGone, true, 'homepage knowledge preview is still present');
    assert.ok(homeArticles.menu, 'menu drawer link to knowledge is missing');
    assert.ok(homeArticles.search, 'search area link to articles is missing');

    await page.evaluate(() => { if (typeof tlmOpenSearchOverlay === 'function') tlmOpenSearchOverlay(); });
    await page.click('#tlmSearchArticlesBtn');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('knowledgeListModal')).display !== 'none');
    const listTitles = await page.evaluate(() => [...document.querySelectorAll('#storefrontArticleContainer .tlm-article-card b')].map((el) => el.textContent.trim()));
    assert.deepStrictEqual(listTitles.filter((t) => t === 'မူကြမ်း သီးသန့်'), [], 'draft article is in the public list');
    assert.ok(listTitles.includes('အထွေထွေ ဗဟုသုတ'));
    await shoot(page, 'ux2-knowledge-list-desktop.png');

    await page.evaluate(() => document.querySelector('#storefrontArticleContainer .tlm-article-card[data-article-id="pub-2"]').click());
    await page.waitForFunction(() => getComputedStyle(document.getElementById('articleDetailModal')).display !== 'none');
    const reader = await page.evaluate(() => ({
      title: document.querySelector('#articleModalBody h1') ? document.querySelector('#articleModalBody h1').textContent : '',
      body: document.getElementById('articleModalBody').textContent,
      stack: window.__tlmNavDebug ? window.__tlmNavDebug() : []
    }));
    assert.ok(reader.title.includes('အထွေထွေ ဗဟုသုတ'));
    assert.ok(reader.body.includes('အများသူငါ ဖတ်နိုင်သော စာသား'));
    assert.ok(reader.stack[reader.stack.length - 1].indexOf('articleDetailModal') !== -1);

    await page.keyboard.press('Escape');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('articleDetailModal')).display === 'none');
    const afterArticleBack = await page.evaluate(() => getComputedStyle(document.getElementById('knowledgeListModal')).display !== 'none');
    assert.strictEqual(afterArticleBack, true, 'Escape/Back from the article returns to the list');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('knowledgeListModal')).display === 'none');

    await page.evaluate(() => openProductDetail('ux-linked'));
    await page.waitForSelector('#detailLinkedArticles .tlm-article-card');
    const linked = await page.evaluate(() => ({
      titles: [...document.querySelectorAll('#detailLinkedArticles .tlm-article-card b')].map((el) => el.textContent.trim()),
      productOpen: document.getElementById('productDetailModal').classList.contains('active')
    }));
    assert.deepStrictEqual(linked.titles, ['လျှို့ဝှက်ထုပ်ပိုးနည်း'], 'product page shows only its published linked article');
    assert.strictEqual(linked.productOpen, true);
    await page.evaluate(() => document.querySelector('#detailLinkedArticles .tlm-article-card').click());
    await page.waitForFunction(() => getComputedStyle(document.getElementById('articleDetailModal')).display !== 'none');
    await page.evaluate(() => document.querySelector('#articleDetailModal .tlm-article-product-btn').click());
    await page.waitForFunction(() => {
      const detail = document.getElementById('productDetailModal');
      const article = document.getElementById('articleDetailModal');
      return detail.classList.contains('active') && getComputedStyle(article).display === 'none';
    });
    const backToProduct = await page.evaluate(() => ({
      product: document.getElementById('productDetailModal').classList.contains('active'),
      title: document.getElementById('detailTitle').textContent
    }));
    assert.strictEqual(backToProduct.product, true, 'linked-product button returns to that product');
    assert.ok(backToProduct.title.includes('ချိတ်ဆက်ပစ္စည်း'));

    await page.evaluate(() => { if (typeof closeModal === 'function') closeModal('productDetailModal'); });
    await page.waitForFunction(() => !document.getElementById('productDetailModal').classList.contains('active'));
    await page.evaluate(() => openKnowledgeBaseModal());
    await page.waitForFunction(() => getComputedStyle(document.getElementById('knowledgeListModal')).display !== 'none');
    await page.evaluate(() => document.querySelector('#storefrontArticleContainer .tlm-article-card[data-article-id="pub-2"]').click());
    await page.waitForFunction(() => getComputedStyle(document.getElementById('articleDetailModal')).display !== 'none');
    const beforeProduct = await page.evaluate(() => window.__tlmNavDebug().slice());
    await page.evaluate(() => {
      products.push({ id: 'ux-open', sku: 'SKU-OPEN', name: 'ဖွင့်မည့်ပစ္စည်း', category: 'တုန်စက်', price: 12000, stock: 4, image: 'logo.png', images: ['logo.png', 'logo.webp'], description: 'ဖော်ပြချက်' });
      appArticles.find((a) => a.id === 'pub-2').relatedProduct = 'SKU-OPEN';
    });
    await page.evaluate(() => document.querySelector('#articleDetailModal .tlm-article-product-btn') && null);
    await page.evaluate(() => {
      const art = appArticles.find((a) => a.id === 'pub-2');
      openArticleModal(art.id);
    });
    await page.waitForSelector('#articleDetailModal .tlm-article-product-btn');
    await page.click('#articleDetailModal .tlm-article-product-btn');
    await page.waitForFunction(() => document.getElementById('productDetailModal').classList.contains('active') && document.getElementById('detailSku').textContent.includes('SKU-OPEN'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('productDetailModal').classList.contains('active') && getComputedStyle(document.getElementById('articleDetailModal')).display !== 'none');
    const afterProductBack = await page.evaluate(() => ({
      article: getComputedStyle(document.getElementById('articleDetailModal')).display !== 'none',
      list: getComputedStyle(document.getElementById('knowledgeListModal')).display !== 'none',
      stack: window.__tlmNavDebug()
    }));
    assert.strictEqual(afterProductBack.article, true, 'Back from the linked product returns to the article');
    assert.strictEqual(afterProductBack.list, true, 'the article list stays under the article');
    assert.ok(beforeProduct.length >= 1);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('articleDetailModal')).display === 'none' && getComputedStyle(document.getElementById('knowledgeListModal')).display !== 'none');

    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.evaluate(() => {
      if (typeof closeKnowledgeListModal === 'function') closeKnowledgeListModal();
      window.scrollTo(0, 0);
    });
    await new Promise((r) => setTimeout(r, 200));
    trust = await trustBarText(page);
    assert.deepStrictEqual(trust.items.map((row) => row.text), DEFAULTS);
    assert.ok(trust.left >= -1 && trust.right <= 391, 'trust bar overflows at 390px: ' + trust.right);
    await assertHomepageLayout(page, 'mobile 390x844');
    await page.setViewport({ width: 390, height: 700, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await assertHomepageLayout(page, 'mobile 390x700');
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await shoot(page, 'ux2-trust-bar-mobile.png');
    await page.evaluate((list) => window.__tlmSetTestArticles(list), [
      { id: 'pub-1', title: 'လျှို့ဝှက်ထုပ်ပိုးနည်း', status: 'published', category: 'ဗဟုသုတ', summary: 'အပြင်မှ မသိအောင် ထုပ်ပိုးပါ', content: 'ဤသည်မှာ ဆောင်းပါးအပြည့်အစုံ ဖြစ်ပါသည်။', relatedProduct: 'SKU-UX2' },
      { id: 'pub-2', title: 'အထွေထွေ ဗဟုသုတ', status: 'published', category: 'သတင်း', summary: 'ဝယ်စရာမလိုဘဲ ဖတ်နိုင်သည်', content: 'အများသူငါ ဖတ်နိုင်သော စာသား။' }
    ]);
    const openedArticle = await page.evaluate(() => {
      try {
        openArticleModal('pub-1');
        const el = document.getElementById('articleDetailModal');
        return {
          display: getComputedStyle(el).display,
          inline: el.getAttribute('style'),
          className: el.className,
          stack: window.__tlmNavDebug(),
          hasArt: !!(typeof appArticles !== 'undefined' && appArticles.some((a) => a.id === 'pub-1')),
          count: (typeof appArticles !== 'undefined' && appArticles.length) || 0,
          hold: window.__tlmHoldArticles,
          syncs: window.__tlmArticleSyncs,
          holdSeen: window.__tlmHoldSeen,
          lock: window.__tlmNavLock,
          fn: window.__tlmArticleState ? window.__tlmArticleState() : null
        };
      } catch (err) {
        return { error: String(err && err.stack || err) };
      }
    });
    if (openedArticle.display === 'none') throw new Error('article did not open ' + JSON.stringify(openedArticle));
    const mobileArticle = await page.evaluate(() => {
      const sheet = document.querySelector('#articleDetailModal .tlm-knowledge-sheet');
      const box = sheet.getBoundingClientRect();
      return { left: box.left, right: box.right, title: document.querySelector('#articleModalBody h1').textContent };
    });
    assert.ok(mobileArticle.left >= -1 && mobileArticle.right <= 391, 'article sheet overflows at 390px');
    assert.ok(mobileArticle.title.includes('လျှို့ဝှက်ထုပ်ပိုးနည်း'));
    await shoot(page, 'ux2-article-mobile.png');
    await page.keyboard.press('Escape');

    const originalTitle = await page.evaluate(() => window.__tlmOriginalTitle || document.title);
    await page.evaluate(() => tlmTogglePrivacy());
    assert.strictEqual(await page.title(), 'PS Online');
    const privateIcons = await page.evaluate(() => [...document.querySelectorAll('link[rel*="icon"]')].map((link) => link.getAttribute('href') || ''));
    privateIcons.forEach((href) => {
      assert.ok(!/logo|icon-192|tolimoli/i.test(href), 'privacy favicon still shows the shop: ' + href);
      assert.ok(href.startsWith('data:image/svg+xml'), 'privacy favicon is not the neutral icon');
    });
    await page.reload({ waitUntil: 'load', timeout: 30000 });
    await prepare(page);
    await page.waitForFunction(() => document.title === 'PS Online');
    assert.strictEqual(await page.title(), 'PS Online', 'privacy title persists across reload');
    const reloadedIcon = await page.evaluate(() => document.querySelector('link[rel="shortcut icon"]').getAttribute('href'));
    assert.ok(reloadedIcon.startsWith('data:image/svg+xml'));
    await page.evaluate(() => tlmTogglePrivacy());
    const restored = await page.title();
    assert.notStrictEqual(restored, 'PS Online');
    assert.ok(restored.includes('Tolimoli') || restored.includes('တိုလီမိုလီ') || restored === originalTitle, 'restored title was ' + restored);

    await page.setViewport({ width: 1280, height: 800, isMobile: false, deviceScaleFactor: 1 });
    const adminState = await page.evaluate(async () => {
      try {
        sessionStorage.setItem('admin_auth_token', 'ux2-test');
        sessionStorage.setItem('tlm_admin_token', 'ux2-test');
        await window.ensureAdminScriptLoaded();
        const adminEl = document.getElementById('adminModal');
        adminEl.classList.add('active');
        adminEl.style.display = 'flex';
        const btn = document.querySelector('.admin-nav-btn[onclick*="newsTab"]');
        switchAdminTab('newsTab', btn);
        if (typeof window.tlmSyncTrustBarEditor === 'function') window.tlmSyncTrustBarEditor();
        return {
          fixed: [...document.querySelectorAll('#cfgTrustItems .tlm-trust-fixed')].map((el) => el.textContent.trim()),
          tab: document.getElementById('newsTab') ? getComputedStyle(document.getElementById('newsTab')).display : 'missing',
          sync: typeof window.tlmSyncTrustBarEditor,
          box: !!document.getElementById('cfgTrustItems')
        };
      } catch (err) {
        return { error: String(err && err.stack || err) };
      }
    });
    if (!adminState.fixed) throw new Error('trust editor did not render ' + JSON.stringify(adminState));
    await page.evaluate(() => {
      botConfig.trustItems = ['၁၀၀% လျှို့ဝှက်ထုပ်ပိုး', 'ရန်ကုန် 24hr / နယ် COD', 'ကားဂိတ်ချ 2,500 Ks'];
      tlmRenderTrustBar();
    });
    trust = await trustBarText(page);
    assert.deepStrictEqual(trust.items.map((row) => row.text), HOME_TRUST, 'saved gate-fee text still replaces the homepage cards');
    await page.click('#tlmTrustBarEditor button[onclick="tlmSaveTrustBar()"]');
    await page.waitForFunction(() => document.getElementById('tlmTrustSaveNote').textContent.includes('ပြင်ဆင်ပြီး'));
    await shoot(page, 'ux2-admin-trust-editor.png');
    await page.evaluate(() => {
      document.getElementById('cfgTrustEnable').checked = false;
      tlmSaveTrustBar();
    });
    trust = await trustBarText(page);
    assert.strictEqual(trust.hidden, true, 'trust bar turns off');
    await page.evaluate(() => {
      document.getElementById('cfgTrustEnable').checked = true;
      tlmSaveTrustBar();
    });
    trust = await trustBarText(page);
    assert.deepStrictEqual(trust.items.map((row) => row.text), HOME_TRUST);
    assert.strictEqual(trust.hidden, false, 'trust bar turns back on');

    const thinStillShown = await page.evaluate(() => {
      if (!products.some((p) => p.id === 'ux-thin')) {
        products.push({
          id: 'ux-thin', sku: 'SKU-THIN', name: 'ပုံတစ်ပုံတည်း', category: 'တုန်စက်',
          price: 9000, stock: 3, image: 'logo.png', images: ['logo.png'], description: ''
        });
      }
      if (typeof renderCatalog === 'function') renderCatalog();
      const cards = [...document.querySelectorAll('#productGrid .product-card')].map((card) => card.textContent);
      return cards.some((text) => text.includes('ပုံတစ်ပုံတည်း') || text.includes('SKU-THIN'));
    });
    assert.strictEqual(thinStillShown, true, 'an existing thin product stays on the storefront');

    dialogs.length = 0;
    const blocked = await page.evaluate(() => {
      const before = products.length;
      switchAdminTab('productsTab', document.querySelector('.admin-nav-btn[onclick*="productsTab"]'));
      if (typeof setAdminImages === 'function') setAdminImages(['https://cdn.example/one.jpg']);
      if (typeof setAdminSelectedCategories === 'function') setAdminSelectedCategories(['တုန်စက်']);
      document.getElementById('pName').value = 'ပုံမပြည့်';
      document.getElementById('pSku').value = 'UX-ONE';
      document.getElementById('pPrice').value = '15000';
      document.getElementById('pCost').value = '8000';
      document.getElementById('pStock').value = '4';
      document.getElementById('pDesc').value = '';
      document.getElementById('productForm').requestSubmit();
      const err = document.getElementById('tlmProductSaveError');
      return {
        count: products.length,
        before,
        err: err ? err.textContent : '',
        hidden: err ? err.hidden : true
      };
    });
    await new Promise((r) => setTimeout(r, 200));
    assert.strictEqual(blocked.count, blocked.before, 'save with one photo was not blocked');
    assert.ok(blocked.err.includes('ဓာတ်ပုံ') && blocked.err.includes('ဖော်ပြချက်'), blocked.err);
    const shownBlock = await page.evaluate(() => document.body.innerText);
    assert.ok(shownBlock.includes('ဓာတ်ပုံ') && shownBlock.includes('ဖော်ပြချက်'));

    dialogs.length = 0;
    const descOnly = await page.evaluate(() => {
      const before = products.length;
      document.getElementById('pDesc').value = 'ဖော်ပြချက် ရှိပါသည်';
      document.getElementById('productForm').requestSubmit();
      const err = document.getElementById('tlmProductSaveError');
      return { count: products.length, before, err: err ? err.textContent : '' };
    });
    await new Promise((r) => setTimeout(r, 200));
    assert.strictEqual(descOnly.count, descOnly.before, 'save with one photo and a description was not blocked');
    assert.ok(descOnly.err.includes('၂ ပုံ'), descOnly.err);

    const saved = await page.evaluate(() => {
      const before = products.length;
      if (typeof setAdminImages === 'function') setAdminImages(['https://cdn.example/one.jpg', 'https://cdn.example/two.jpg']);
      document.getElementById('pName').value = 'ပြည့်စုံပစ္စည်း';
      document.getElementById('pSku').value = 'UX-OK';
      document.getElementById('pDesc').value = 'ပစ္စည်းအကြောင်း ဖော်ပြချက် ပြည့်ပါသည်';
      document.getElementById('productForm').requestSubmit();
      return { before };
    });
    await page.waitForFunction((before) => products.some((p) => p.sku === 'UX-OK' && p.description && p.images.length >= 2), {}, saved.before);
    const created = await page.evaluate(() => products.find((p) => p.sku === 'UX-OK'));
    assert.ok(created && created.images.length >= 2 && created.description);
    const shownSave = await page.evaluate(() => document.body.innerText);
    assert.ok(shownSave.includes('ထည့်သွင်းပြီး') || shownSave.includes('ပြည့်စုံပစ္စည်း'));

    const realErrors = errors.filter((msg) => !/firebase|Failed to fetch|NetworkError|ERR_|CORS|gtag|google|not valid JSON/i.test(msg));
    assert.deepStrictEqual(realErrors, [], 'page errors: ' + realErrors.join(' | '));
    console.log('customer UX part 2 browser checks passed');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
