/**
 * Step-by-step customer Back stack.
 * Run: node test/customer-nav.test.js
 * Requires jsdom (installed locally for the test run; not a production dependency).
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

function tick() {
  // jsdom delivers same-document popstate on a later task. Browsers do it synchronously.
  return new Promise((resolve) => setTimeout(resolve, 40));
}

async function setup() {
  const html = `<!DOCTYPE html><html><head><style>
    .modal-overlay { display: none; }
    .modal-overlay.active { display: flex !important; }
    #tlmSearchOverlay, #tlmLuxLightbox, #categorySheetModal, #imageLightboxModal { display: none; }
    #tlmSearchOverlay.open, #tlmLuxLightbox.open { display: flex; }
    #categorySheetModal.active, #imageLightboxModal.active { display: flex; }
    #tlmMenuDrawer { display: flex; transform: translateX(100%); }
    #tlmChatInquiryModal { display: none; }
    #tlmChatInquiryModal.open, #tlmChatInquiryModal.active { display: flex; }
    #knowledgeListModal, #articleDetailModal { display: none; }
  </style></head><body>
    <div class="modal-overlay" id="productDetailModal"></div>
    <div class="modal-overlay" id="cartModal"></div>
    <div class="modal-overlay" id="adminModal"></div>
    <div class="modal-overlay" id="adminOrderDetailModal"></div>
    <div id="tlmSearchOverlay"></div>
    <div id="tlmSearchBackdrop"></div>
    <div id="tlmMenuDrawer"></div>
    <div id="tlmDrawerBackdrop"></div>
    <div id="tlmLuxLightbox"><div id="tlmLbContent">vid</div></div>
    <div id="categorySheetModal"></div>
    <div id="imageLightboxModal"></div>
    <div id="tlmChatInquiryModal"></div>
    <div class="modal-overlay" id="liveChatModal"></div>
    <div id="knowledgeListModal"></div>
    <div id="articleDetailModal"></div>
  </body></html>`;

  const dom = new JSDOM(html, { url: 'https://shop.test/', pretendToBeVisual: true, runScripts: 'dangerously' });
  const { window } = dom;
  window.selectedCategory = 'All';
  window.currentDetailProduct = null;
  window.__opens = [];

  window.openModal = function (id) {
    const el = window.document.getElementById(id);
    el.classList.add('active');
    el.style.display = 'flex';
    window.__opens.push(id);
  };
  window.closeModal = function (id) {
    const el = window.document.getElementById(id);
    el.classList.remove('active');
    el.style.display = 'none';
  };
  window.selectCategoryByName = function (cat, updateUrl) {
    const prev = window.selectedCategory;
    window.selectedCategory = cat;
    if (updateUrl !== false) {
      const url = cat === 'All' ? '/catalog' : '/catalog?cat=' + encodeURIComponent(cat);
      window.history.replaceState({ cat: cat }, '', url);
    }
    if (typeof window.__tlmAfterCategory === 'function') {
      window.__tlmAfterCategory(prev, cat, updateUrl);
    }
  };
  window.openProductDetail = function (id) {
    const prev = window.currentDetailProduct ? window.currentDetailProduct.id : '';
    const el = window.document.getElementById('productDetailModal');
    const wasOpen = !!(el && el.classList.contains('active'));
    window.currentDetailProduct = { id: id };
    window.openModal('productDetailModal');
    if (typeof window.__tlmAfterProductOpen === 'function') {
      window.__tlmAfterProductOpen(prev, id, wasOpen);
    }
  };
  window.tlmOpenSearchOverlay = function () {
    window.document.getElementById('tlmSearchOverlay').classList.add('open');
  };
  window.tlmCloseSearchOverlay = function () {
    window.document.getElementById('tlmSearchOverlay').classList.remove('open');
  };
  window.tlmOpenMenuDrawer = function () {
    window.document.getElementById('tlmMenuDrawer').classList.add('open');
  };
  window.tlmCloseMenuDrawer = function () {
    window.document.getElementById('tlmMenuDrawer').classList.remove('open');
  };
  window.tlmOpenChatInquiry = function () {
    const m = window.document.getElementById('tlmChatInquiryModal');
    m.classList.add('open', 'active');
    m.style.display = 'flex';
    m.dataset.copyText = 'Tolimoli Luxe (SKU: TM-LUX-01) - 58,000 MMK';
  };
  window.tlmCloseChatInquiry = function () {
    const m = window.document.getElementById('tlmChatInquiryModal');
    m.classList.remove('open', 'active');
    m.style.display = 'none';
  };
  window.inquireProductInLiveChat = function () {
    window.__closedProduct = false;
    const orig = window.closeModal;
    window.closeModal = function (id) {
      if (id === 'productDetailModal') window.__closedProduct = true;
      return orig.apply(this, arguments);
    };
    window.openModal('liveChatModal');
    window.closeModal = orig;
  };
  window.tlmInquiryLiveChat = function () {
    const live = window.document.getElementById('liveChatModal');
    if (live && typeof window.__tlmNavSwapLayer === 'function' && window.__tlmNavSwapLayer('tlmChatInquiryModal', live)) {
      window.inquireProductInLiveChat();
      return;
    }
    window.tlmCloseChatInquiry();
    window.setTimeout(function () { window.inquireProductInLiveChat(); }, 60);
  };
  window.__opened = [];
  window.__copied = '';
  window.open = function (url) { window.__opened.push(url); return null; };
  window.navigator.clipboard = { writeText: function (t) { window.__copied = t; return Promise.resolve(); } };
  window.tlmInquiryTelegram = function () {
    const m = window.document.getElementById('tlmChatInquiryModal');
    const txt = (m && m.dataset.copyText) ? m.dataset.copyText : '';
    if (txt && window.navigator.clipboard) window.navigator.clipboard.writeText(txt);
    window.open('https://t.me/tolimolimyanmar', '_blank', 'noopener,noreferrer');
  };
  window.__viber = '';
  function showLayer(id) {
    const el = window.document.getElementById(id);
    el.classList.add('open', 'active');
    el.style.setProperty('display', 'block', 'important');
  }
  function hideLayer(id) {
    const el = window.document.getElementById(id);
    el.classList.remove('open', 'active');
    el.style.setProperty('display', 'none', 'important');
  }
  window.openKnowledgeBaseModal = function () { showLayer('knowledgeListModal'); };
  window.closeKnowledgeListModal = function () { hideLayer('knowledgeListModal'); };
  window.openArticleModal = function () { showLayer('articleDetailModal'); };
  window.closeArticleModal = function () { hideLayer('articleDetailModal'); };
  window.tlmInquiryViber = function () {
    const m = window.document.getElementById('tlmChatInquiryModal');
    const txt = encodeURIComponent((m && m.dataset.copyText) ? m.dataset.copyText : 'Tolimoli Myanmar');
    window.__viber = 'viber://chat?number=%2B959768124433&draft=' + txt;
  };

  let pushes = 0;
  const origPush = window.history.pushState.bind(window.history);
  window.history.pushState = function () {
    pushes++;
    return origPush.apply(window.history, arguments);
  };
  window.__pushCount = () => pushes;

  const src = fs.readFileSync(path.join(__dirname, '../js/customer-nav.js'), 'utf8');
  const scriptEl = window.document.createElement('script');
  scriptEl.textContent = src;
  window.document.body.appendChild(scriptEl);
  await tick();
  return window;
}

function active(window, id) {
  const el = window.document.getElementById(id);
  return !!(el && (el.classList.contains('active') || el.classList.contains('open')));
}

function stackKeys(window) {
  return Array.from(window.__tlmNavDebug());
}

async function main() {
  const window = await setup();
  assert.strictEqual(window.__tlmStepNav, true, 'step nav installs');
  assert.deepStrictEqual(stackKeys(window), [], 'refresh/direct entry pushes nothing');
  const basePushes = window.__pushCount();
  assert.strictEqual(basePushes, 0, 'no history entry on startup');

  window.selectCategoryByName('တုန်စက်');
  window.selectCategoryByName('ချောဆီ');
  assert.deepStrictEqual(
    stackKeys(window).map((k) => k.split(':')[0]),
    ['cat', 'cat']
  );
  assert.strictEqual(window.selectedCategory, 'ချောဆီ');

  window.history.back();
  await tick();
  assert.strictEqual(window.selectedCategory, 'တုန်စက်', 'one Back returns to the previous category');

  window.history.back();
  await tick();
  assert.strictEqual(window.selectedCategory, 'All', 'next Back returns to the main catalog');
  assert.deepStrictEqual(stackKeys(window), []);

  window.selectCategoryByName('တုန်စက်');
  window.openProductDetail('p1');
  await tick();
  window.openModal('cartModal');
  await tick();
  assert.ok(active(window, 'productDetailModal'));
  assert.ok(active(window, 'cartModal'));
  assert.strictEqual(stackKeys(window).filter((k) => k.indexOf('layer:') === 0).length, 2);

  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'cartModal'), false, 'Back closes the cart/checkout only');
  assert.strictEqual(active(window, 'productDetailModal'), true, 'product stays open under the cart');
  assert.strictEqual(window.selectedCategory, 'တုန်စက်');

  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'productDetailModal'), false, 'next Back closes the product');
  assert.strictEqual(window.selectedCategory, 'တုန်စက်', 'category is still the previous step');

  window.history.back();
  await tick();
  assert.strictEqual(window.selectedCategory, 'All');

  window.openProductDetail('p1');
  await tick();
  window.openProductDetail('p2');
  await tick();
  assert.strictEqual(window.currentDetailProduct.id, 'p2');
  assert.ok(stackKeys(window).some((k) => k.indexOf('product:') === 0));
  window.history.back();
  await tick();
  assert.strictEqual(window.currentDetailProduct.id, 'p1', 'Back returns to the previous product');
  assert.strictEqual(active(window, 'productDetailModal'), true);
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'productDetailModal'), false);

  window.openProductDetail('p1');
  await tick();
  window.openProductDetail('p2');
  await tick();
  window.closeModal('productDetailModal');
  await tick();
  assert.strictEqual(window.currentDetailProduct.id, 'p1', 'X steps back one product, not to the main menu');
  assert.strictEqual(active(window, 'productDetailModal'), true);
  window.closeModal('productDetailModal');
  await tick();
  assert.strictEqual(active(window, 'productDetailModal'), false);

  window.selectCategoryByName('ချောဆီ');
  window.openProductDetail('p1');
  await tick();
  window.openModal('cartModal');
  await tick();
  const pushesBeforeX = window.__pushCount();
  window.closeModal('cartModal');
  await tick();
  assert.strictEqual(active(window, 'cartModal'), false);
  assert.strictEqual(active(window, 'productDetailModal'), true, 'cart X does not close the product');
  assert.strictEqual(window.__pushCount(), pushesBeforeX, 'closing does not push another entry');
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'productDetailModal'), false);
  window.history.back();
  await tick();
  assert.strictEqual(window.selectedCategory, 'All');

  const beforeSearch = window.__pushCount();
  window.tlmOpenSearchOverlay();
  await tick();
  assert.strictEqual(window.__pushCount(), beforeSearch + 1, 'search is a single step');
  window.history.back();
  await tick();
  assert.strictEqual(window.document.getElementById('tlmSearchOverlay').classList.contains('open'), false);

  window.tlmOpenMenuDrawer();
  await tick();
  window.tlmOpenSearchOverlay();
  await tick();
  window.history.back();
  await tick();
  assert.strictEqual(window.document.getElementById('tlmSearchOverlay').classList.contains('open'), false);
  assert.strictEqual(window.document.getElementById('tlmMenuDrawer').classList.contains('open'), true, 'drawer stays after closing search');
  window.history.back();
  await tick();
  assert.strictEqual(window.document.getElementById('tlmMenuDrawer').classList.contains('open'), false);

  window.openProductDetail('p1');
  await tick();
  const lb = window.document.getElementById('tlmLuxLightbox');
  lb.classList.add('open');
  window.__tlmNavSync();
  await tick();
  window.history.back();
  await tick();
  assert.strictEqual(lb.classList.contains('open'), false, 'Back closes the lightbox only');
  assert.strictEqual(active(window, 'productDetailModal'), true);
  assert.strictEqual(lb.querySelector('#tlmLbContent').innerHTML, '');
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'productDetailModal'), false);

  window.openModal('adminModal');
  await tick();
  window.openModal('adminOrderDetailModal');
  await tick();
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'adminOrderDetailModal'), false);
  assert.strictEqual(active(window, 'adminModal'), true, 'admin detail Back does not close the admin shell');
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'adminModal'), false);

  window.openModal('cartModal');
  await tick();
  window.openModal('cartModal');
  await tick();
  assert.strictEqual(stackKeys(window).filter((k) => k === 'layer:cartModal').length, 1, 'reopening the cart does not duplicate history');
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'cartModal'), false);
  assert.deepStrictEqual(stackKeys(window), []);

  // Product -> Chat chooser stays open, and Back returns only to the product.
  window.openProductDetail('p-chat');
  await tick();
  window.tlmOpenChatInquiry();
  await tick();
  assert.strictEqual(active(window, 'tlmChatInquiryModal'), true, 'chat chooser stays open');
  assert.strictEqual(active(window, 'productDetailModal'), true);
  assert.ok(stackKeys(window).indexOf('layer:tlmChatInquiryModal') === stackKeys(window).length - 1);
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'tlmChatInquiryModal'), false, 'Back closes the chooser only');
  assert.strictEqual(active(window, 'productDetailModal'), true, 'Back from chooser returns to the product');

  // Product -> chooser -> Live Chat keeps the product, and one Back returns to it.
  window.tlmOpenChatInquiry();
  await tick();
  const pushesBeforeLive = window.__pushCount();
  window.tlmInquiryLiveChat();
  await tick();
  await tick();
  assert.strictEqual(window.__closedProduct, false, 'Live Chat must not close the product');
  assert.strictEqual(active(window, 'tlmChatInquiryModal'), false, 'chooser closes when Live Chat opens');
  assert.strictEqual(active(window, 'liveChatModal'), true, 'Live Chat stays open');
  assert.strictEqual(active(window, 'productDetailModal'), true, 'product stays under Live Chat');
  assert.ok(stackKeys(window).indexOf('layer:liveChatModal') !== -1);
  assert.strictEqual(stackKeys(window).indexOf('layer:tlmChatInquiryModal'), -1, 'chooser step is replaced, not stacked');
  assert.strictEqual(window.__pushCount(), pushesBeforeLive, 'opening Live Chat does not push an extra history entry');
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'liveChatModal'), false, 'Back closes Live Chat only');
  assert.strictEqual(active(window, 'productDetailModal'), true, 'Back from Live Chat returns to the product');
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'productDetailModal'), false, 'next Back leaves the product');

  // Telegram copies product info and opens the link without closing the product.
  window.openProductDetail('p-chat');
  await tick();
  window.tlmOpenChatInquiry();
  await tick();
  window.tlmInquiryTelegram();
  assert.strictEqual(window.__copied, 'Tolimoli Luxe (SKU: TM-LUX-01) - 58,000 MMK');
  assert.deepStrictEqual(window.__opened, ['https://t.me/tolimolimyanmar']);
  assert.strictEqual(active(window, 'productDetailModal'), true, 'Telegram leaves the product open');
  assert.strictEqual(active(window, 'tlmChatInquiryModal'), true, 'Telegram leaves the chooser open');
  window.tlmInquiryViber();
  assert.ok(window.__viber.indexOf('viber://chat?number=%2B959768124433&draft=') === 0, 'Viber link carries the product draft');
  assert.ok(decodeURIComponent(window.__viber.split('draft=')[1]).indexOf('Tolimoli Luxe') !== -1);
  assert.strictEqual(active(window, 'productDetailModal'), true, 'Viber leaves the product open');
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'tlmChatInquiryModal'), false);
  assert.strictEqual(active(window, 'productDetailModal'), true);
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'productDetailModal'), false);

  // Public article reader unwinds one step: article -> list -> previous screen.
  window.openKnowledgeBaseModal();
  await tick();
  window.openArticleModal('a1');
  await tick();
  assert.strictEqual(active(window, 'articleDetailModal'), true);
  assert.strictEqual(active(window, 'knowledgeListModal'), true);
  assert.strictEqual(stackKeys(window).indexOf('layer:articleDetailModal'), stackKeys(window).length - 1);
  window.history.back();
  await tick();
  assert.strictEqual(active(window, 'articleDetailModal'), false, 'Back closes the article only');
  assert.strictEqual(active(window, 'knowledgeListModal'), true, 'Back from the article returns to the list');
  window.closeArticleModal();
  await tick();
  assert.strictEqual(active(window, 'knowledgeListModal'), true, 'article X while the list is open does not close the list');
  window.openArticleModal('a1');
  await tick();
  window.closeArticleModal();
  await tick();
  assert.strictEqual(active(window, 'articleDetailModal'), false, 'article X closes the article');
  assert.strictEqual(active(window, 'knowledgeListModal'), true);
  window.document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await tick();
  assert.strictEqual(active(window, 'knowledgeListModal'), false, 'Escape closes the article list');
  assert.deepStrictEqual(stackKeys(window), []);

  // Checkout step 2 is its own Back step. The cart stays open underneath it.
  window.openModal('cartModal');
  await tick();
  let returnedToDelivery = false;
  assert.strictEqual(window.__tlmPushCheckoutStep(function () { returnedToDelivery = true; }), true);
  assert.ok(stackKeys(window).indexOf('checkout:step2') === stackKeys(window).length - 1);
  window.history.back();
  await tick();
  assert.strictEqual(returnedToDelivery, true, 'Back from checkout step 2 returns to delivery');
  assert.strictEqual(active(window, 'cartModal'), true, 'cart stays open on the delivery step');
  assert.strictEqual(stackKeys(window).indexOf('checkout:step2'), -1);
  window.document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await tick();
  assert.strictEqual(active(window, 'cartModal'), false, 'Back on step 1 closes the cart');
  assert.deepStrictEqual(stackKeys(window), []);

  const shellSrc = fs.readFileSync(path.join(__dirname, '../js/ui-shell.js'), 'utf8');
  const featSrc = fs.readFileSync(path.join(__dirname, '../js/ui-features.js'), 'utf8');
  assert.ok(shellSrc.includes("__tlmNavSwapLayer('tlmChatInquiryModal', live)"), 'Live Chat reuses the chooser history step');
  assert.ok(!/history\.pushState\(\{\s*tlmLayer:\s*'liveChat'/.test(shellSrc), 'Live Chat must not push a phantom history entry');
  assert.ok(shellSrc.includes('https://t.me/tolimolimyanmar'), 'Telegram opens the shop link');
  assert.ok(shellSrc.includes('viber://chat?number=%2B959768124433&draft='), 'Viber draft link is still sent');
  const inquireFn = featSrc.slice(featSrc.indexOf('function inquireProductInLiveChat'), featSrc.indexOf('function closeInAppMediaViewer'));
  assert.ok(inquireFn.includes("openModal('liveChatModal')"));
  assert.ok(!inquireFn.includes("closeModal('productDetailModal')"), 'Live Chat must not close the product detail');

  console.log('customer-nav tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
