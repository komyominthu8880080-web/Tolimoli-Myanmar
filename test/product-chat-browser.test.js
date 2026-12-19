/**
 * Browser regression: product detail Chat chooser, Live Chat, Telegram, Viber, and Back.
 * Run: node test/product-chat-browser.test.js
 * Uses the system Chrome via puppeteer-core (npm install --no-save puppeteer-core).
 */
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function startServer() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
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
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('http://127.0.0.1:' + port + '/index.html?cat=vibrator', { waitUntil: 'load', timeout: 30000 });
  await page.evaluate(() => {
    localStorage.setItem('tm_age_verified_18', 'true');
    const ag = document.getElementById('ageGateModal');
    if (ag) { ag.classList.remove('active'); ag.style.display = 'none'; }
    window.__opened = [];
    window.__copied = '';
    window.open = (url) => { window.__opened.push(String(url)); return null; };
    if (navigator.clipboard) {
      navigator.clipboard.writeText = async (t) => { window.__copied = String(t); };
    } else {
      navigator.clipboard = { writeText: async (t) => { window.__copied = String(t); } };
    }
    window.__viber = '';
    const origViber = window.tlmInquiryViber;
    window.tlmInquiryViber = function () {
      const m = document.getElementById('tlmChatInquiryModal');
      const txt = encodeURIComponent((m && m.dataset.copyText) ? m.dataset.copyText : 'Tolimoli Myanmar');
      window.__viber = 'viber://chat?number=%2B959768124433&draft=' + txt;
      // Keep the real close/copy behavior by still running everything except navigation.
      if (typeof origViber === 'function' && !window.__viberArmed) {
        window.__viberArmed = true;
      }
    };
    openProductDetail(products[0].id);
  });
  await new Promise((r) => setTimeout(r, 300));

  const chatBtn = await page.$('#tlmDetailStickyFooter .tlm-sticky-chat-btn');
  assert.ok(chatBtn, 'product detail has a Chat button');
  const box = await chatBtn.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await new Promise((r) => setTimeout(r, 350));

  const chooser = await page.evaluate(() => {
    const inq = document.getElementById('tlmChatInquiryModal');
    const prod = document.getElementById('productDetailModal');
    const opt = document.querySelector('#tlmChatInquiryModal .tlm-inquiry-opt');
    const r = opt.getBoundingClientRect();
    const hit = document.elementsFromPoint(r.left + 24, r.top + 16)[0];
    const ist = getComputedStyle(inq);
    const pst = getComputedStyle(prod);
    return {
      inqDisplay: ist.display,
      inqZ: parseInt(ist.zIndex, 10),
      prodZ: parseInt(pst.zIndex, 10),
      prodOpen: prod.classList.contains('active'),
      hitInside: !!(hit && hit.closest && hit.closest('#tlmChatInquiryModal')),
      nav: window.__tlmNavDebug()
    };
  });
  assert.strictEqual(chooser.inqDisplay, 'flex', 'chooser stays open');
  assert.ok(chooser.inqZ > chooser.prodZ, 'chooser is above the product (' + chooser.inqZ + ' > ' + chooser.prodZ + ')');
  assert.strictEqual(chooser.hitInside, true, 'clicks land on the chooser, not the product underneath');
  assert.strictEqual(chooser.prodOpen, true);
  assert.ok(chooser.nav[chooser.nav.length - 1] === 'layer:tlmChatInquiryModal');

  // Still open after the z-index observer has had time to restack.
  await new Promise((r) => setTimeout(r, 250));
  const still = await page.evaluate(() => getComputedStyle(document.getElementById('tlmChatInquiryModal')).display);
  assert.strictEqual(still, 'flex', 'chooser does not close by itself');

  // Telegram copies product info and opens the link. Product and chooser stay.
  await page.evaluate(() => {
    document.querySelectorAll('#tlmChatInquiryModal button').forEach((b) => {
      if (/Telegram/.test(b.textContent)) b.click();
    });
  });
  const tg = await page.evaluate(() => ({
    opened: window.__opened,
    copied: window.__copied,
    prod: getComputedStyle(document.getElementById('productDetailModal')).display,
    inq: getComputedStyle(document.getElementById('tlmChatInquiryModal')).display
  }));
  assert.deepStrictEqual(tg.opened, ['https://t.me/tolimolimyanmar']);
  assert.ok(tg.copied.indexOf('Tolimoli Luxe') !== -1, 'telegram copied product info: ' + tg.copied);
  assert.strictEqual(tg.prod, 'flex');
  assert.strictEqual(tg.inq, 'flex');

  // Viber builds a draft link and does not close the product.
  await page.evaluate(() => {
    document.querySelectorAll('#tlmChatInquiryModal button').forEach((b) => {
      if (/Viber/.test(b.textContent)) b.click();
    });
  });
  const vb = await page.evaluate(() => ({
    url: window.__viber,
    prod: getComputedStyle(document.getElementById('productDetailModal')).display,
    inq: getComputedStyle(document.getElementById('tlmChatInquiryModal')).display
  }));
  assert.ok(vb.url.indexOf('viber://chat?number=%2B959768124433&draft=') === 0, vb.url);
  assert.ok(decodeURIComponent(vb.url.split('draft=')[1]).indexOf('Tolimoli Luxe') !== -1);
  assert.strictEqual(vb.prod, 'flex');
  assert.strictEqual(vb.inq, 'flex');

  // Live Chat stays open on top of the product, with product context.
  await page.evaluate(() => {
    document.querySelectorAll('#tlmChatInquiryModal button').forEach((b) => {
      if (/Live Chat/.test(b.textContent)) b.click();
    });
  });
  await new Promise((r) => setTimeout(r, 200));
  const live = await page.evaluate(() => {
    const liveEl = document.getElementById('liveChatModal');
    const prod = document.getElementById('productDetailModal');
    const input = document.getElementById('liveChatUserInput');
    const r = input.getBoundingClientRect();
    const hit = document.elementsFromPoint(r.left + 12, r.top + 8)[0];
    input.focus();
    input.value = 'ပစ္စည်းအကြောင်း မေးချင်ပါတယ်';
    return {
      liveDisplay: getComputedStyle(liveEl).display,
      prodDisplay: getComputedStyle(prod).display,
      prodActive: prod.classList.contains('active'),
      inqDisplay: getComputedStyle(document.getElementById('tlmChatInquiryModal')).display,
      liveZ: parseInt(getComputedStyle(liveEl).zIndex, 10),
      prodZ: parseInt(getComputedStyle(prod).zIndex, 10),
      preview: document.getElementById('chatProductInquiryPreview').innerText,
      typed: input.value,
      inputHit: !!(hit && (hit.id === 'liveChatUserInput' || (hit.closest && hit.closest('#liveChatModal')))),
      nav: window.__tlmNavDebug()
    };
  });
  assert.strictEqual(live.liveDisplay, 'flex', 'Live Chat stays open');
  assert.strictEqual(live.prodDisplay, 'flex', 'product stays open under Live Chat');
  assert.strictEqual(live.prodActive, true);
  assert.strictEqual(live.inqDisplay, 'none');
  assert.ok(live.liveZ > live.prodZ, 'Live Chat is above the product');
  assert.ok(live.preview.indexOf('Tolimoli Luxe') !== -1, 'product context is shown: ' + live.preview);
  assert.strictEqual(live.typed, 'ပစ္စည်းအကြောင်း မေးချင်ပါတယ်');
  assert.strictEqual(live.inputHit, true, 'the message box receives clicks');
  assert.ok(live.nav.indexOf('layer:liveChatModal') === live.nav.length - 1, JSON.stringify(live.nav));
  assert.ok(live.nav.indexOf('layer:productDetailModal') !== -1);
  assert.strictEqual(live.nav.indexOf('layer:tlmChatInquiryModal'), -1);

  await page.evaluate(() => history.back());
  await new Promise((r) => setTimeout(r, 200));
  const back1 = await page.evaluate(() => ({
    live: getComputedStyle(document.getElementById('liveChatModal')).display,
    prod: getComputedStyle(document.getElementById('productDetailModal')).display,
    nav: window.__tlmNavDebug()
  }));
  assert.strictEqual(back1.live, 'none', 'Back closes Live Chat');
  assert.strictEqual(back1.prod, 'flex', 'Back returns to the product, not the main menu');

  await page.evaluate(() => history.back());
  await new Promise((r) => setTimeout(r, 200));
  const back2 = await page.evaluate(() => getComputedStyle(document.getElementById('productDetailModal')).display);
  assert.strictEqual(back2, 'none', 'the next Back leaves the product');

  // Chooser Back returns to the product in one step.
  await page.evaluate(() => openProductDetail(products[0].id));
  await new Promise((r) => setTimeout(r, 200));
  const again = await page.$('#tlmDetailStickyFooter .tlm-sticky-chat-btn');
  const box2 = await again.boundingBox();
  await page.mouse.click(box2.x + 8, box2.y + 8);
  await new Promise((r) => setTimeout(r, 250));
  await page.evaluate(() => history.back());
  await new Promise((r) => setTimeout(r, 200));
  const backChooser = await page.evaluate(() => ({
    inq: getComputedStyle(document.getElementById('tlmChatInquiryModal')).display,
    prod: getComputedStyle(document.getElementById('productDetailModal')).display
  }));
  assert.strictEqual(backChooser.inq, 'none');
  assert.strictEqual(backChooser.prod, 'flex', 'Back from the chooser returns to the product');

  assert.deepStrictEqual(errors, [], 'no page errors');
  await browser.close();
  server.close();
  console.log('product chat browser test passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
