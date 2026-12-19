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

  console.log('customer-nav tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
