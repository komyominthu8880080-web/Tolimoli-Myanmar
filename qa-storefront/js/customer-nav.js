/**
 * Customer (and admin modal) Back stack.
 *
 * One browser-history entry per screen. Hardware Back, Escape, and the X
 * buttons all unwind a single step: lightbox -> product, cart/checkout ->
 * product, product -> category, category -> previous category -> main catalog.
 *
 * Older popstate listeners each closed a layer on the same event, and the
 * capture handler in ui-shell.js closed the product detail whenever it was
 * still visible underneath the cart. Category changes used replaceState, so
 * they were not steps. Together, one Back landed on the main catalog.
 */
(function () {
  if (window.__tlmStepNav) return;
  window.__tlmStepNav = true;

  const stack = [];
  let ignorePop = 0;
  let syncing = false;
  window.__tlmNavLock = 0;

  const EXTRA_IDS = [
    'tlmLuxLightbox',
    'tlmVideoLightbox',
    'tlmVideoFullscreenModal',
    'imageLightboxModal',
    'tlmChatInquiryModal',
    'tlmReceiptModal',
    'tlmSearchOverlay',
    'tlmMenuDrawer',
    'categorySheetModal',
    'publicDeliveryModal',
    'articleDetailModal',
    'knowledgeListModal',
    'productCompareModal'
  ];

  function isLayerOpen(el) {
    if (!el || !el.id || el.id === 'ageGateModal') return false;
    if (el.id === 'tlmMenuDrawer') return el.classList.contains('open');
    const cs = window.getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (el.id === 'tlmSearchOverlay' || el.id === 'tlmLuxLightbox' || el.id === 'tlmReceiptModal') {
      return el.classList.contains('open');
    }
    if (el.id === 'tlmChatInquiryModal') {
      return el.classList.contains('open') || el.classList.contains('active');
    }
    if (el.id === 'categorySheetModal' || el.id === 'imageLightboxModal') {
      return el.classList.contains('active');
    }
    if (el.classList.contains('modal-overlay')) {
      return el.classList.contains('active') || el.style.display === 'flex' || el.style.display === 'block';
    }
    return true;
  }

  function collectOpen() {
    const out = [];
    const seen = new Set();
    function add(el) {
      if (!el || !el.id || seen.has(el.id) || !isLayerOpen(el)) return;
      seen.add(el.id);
      out.push(el);
    }
    document.querySelectorAll('.modal-overlay').forEach(add);
    EXTRA_IDS.forEach((id) => add(document.getElementById(id)));
    return out;
  }

  function pauseMedia(el) {
    if (!el) return;
    try {
      el.querySelectorAll('video').forEach((v) => {
        try { v.pause(); v.muted = true; } catch (err) {}
      });
    } catch (err) {}
  }

  function hideLayer(el) {
    if (!el) return;
    pauseMedia(el);
    const id = el.id;

    if (id === 'tlmLuxLightbox') {
      el.classList.remove('open');
      const box = el.querySelector('#tlmLbContent');
      if (box) box.innerHTML = '';
      window.__tlmLastLbClose = Date.now();
      return;
    }
    if (id === 'tlmSearchOverlay') {
      el.classList.remove('open');
      const bd = document.getElementById('tlmSearchBackdrop');
      if (bd) bd.classList.remove('open');
      const input = document.getElementById('tlmOverlaySearchInput');
      if (input) input.value = '';
      return;
    }
    if (id === 'tlmMenuDrawer') {
      el.classList.remove('open');
      const bd = document.getElementById('tlmDrawerBackdrop');
      if (bd) bd.classList.remove('open');
      return;
    }
    if (id === 'tlmChatInquiryModal') {
      el.classList.remove('open', 'active');
      el.style.setProperty('display', 'none', 'important');
      return;
    }
    if (id === 'tlmReceiptModal' || id === 'categorySheetModal') {
      el.classList.remove('open', 'active');
      return;
    }
    if (id === 'imageLightboxModal') {
      el.classList.remove('active');
      el.style.setProperty('display', 'none', 'important');
      return;
    }
    if (id === 'articleDetailModal' || id === 'knowledgeListModal') {
      el.classList.remove('active', 'open');
      el.style.setProperty('display', 'none', 'important');
      const article = document.getElementById('articleDetailModal');
      const list = document.getElementById('knowledgeListModal');
      const articleOpen = article && article !== el && window.getComputedStyle(article).display !== 'none';
      const listOpen = list && list !== el && window.getComputedStyle(list).display !== 'none';
      if (document.body && !articleOpen && !listOpen) document.body.style.overflow = '';
      if (id === 'articleDetailModal') {
        if (typeof window.tlmRestoreArticleChrome === 'function') window.tlmRestoreArticleChrome();
        else if (document.body && document.body.classList.contains('tlm-privacy-blur')) document.title = 'PS Online';
        else if (window.__tlmOriginalTitle) document.title = window.__tlmOriginalTitle;
      }
      return;
    }
    if (id === 'tlmVideoFullscreenModal' && typeof window.tlmCloseVideoFullscreen === 'function') {
      window.tlmCloseVideoFullscreen();
      if (!isLayerOpen(el)) return;
    }
    if (id === 'publicDeliveryModal' && typeof window.closePublicDeliveryModal === 'function') {
      window.closePublicDeliveryModal();
      if (!isLayerOpen(el)) return;
    }
    if (typeof window.closeModal === 'function') {
      try { window.closeModal(id); } catch (err) {}
      if (!isLayerOpen(el)) return;
    }
    el.classList.remove('active', 'open', 'show');
    el.style.setProperty('display', 'none', 'important');
  }

  function pushHistory(entry) {
    stack.push(entry);
    try {
      history.pushState({ tlmStep: 1, key: entry.key }, '');
    } catch (err) {
      stack.pop();
    }
  }

  function pushLayer(el) {
    if (!el || !el.id || window.__tlmNavLock) return;
    if (stack.some((s) => s.layerId === el.id)) return;
    pushHistory({
      key: 'layer:' + el.id,
      layerId: el.id,
      close: function () { hideLayer(el); }
    });
  }

  // Replace the top screen (chooser -> Live Chat) without history.back().
  // back() and a new pushState in the same turn race: the pop lands on the
  // chat that just opened and closes it immediately.
  window.__tlmNavSwapLayer = function (fromId, toEl) {
    if (!toEl || !toEl.id || window.__tlmNavLock) return false;
    const idx = stack.map(function (s) { return s.layerId; }).lastIndexOf(fromId);
    if (idx === -1 || idx !== stack.length - 1) return false;
    if (stack.some(function (s) { return s.layerId === toEl.id; })) return false;
    window.__tlmNavLock++;
    try {
      stack.pop();
      hideLayer(document.getElementById(fromId));
      const entry = {
        key: 'layer:' + toEl.id,
        layerId: toEl.id,
        close: function () { hideLayer(toEl); }
      };
      stack.push(entry);
      history.replaceState({ tlmStep: 1, key: entry.key }, '');
    } catch (err) {
      window.__tlmNavLock = Math.max(0, window.__tlmNavLock - 1);
      return false;
    }
    setTimeout(function () {
      window.__tlmNavLock = Math.max(0, window.__tlmNavLock - 1);
      if (!window.__tlmNavLock) sync();
    }, 0);
    return true;
  };

  function pushStep(key, closeFn) {
    if (window.__tlmNavLock) return;
    pushHistory({ key: key, layerId: null, close: closeFn });
  }

  function consumeHistory(count) {
    for (let i = 0; i < count; i++) {
      ignorePop++;
      try { history.back(); } catch (err) {
        ignorePop = Math.max(0, ignorePop - 1);
      }
    }
  }

  function isSoftStep(entry) {
    if (!entry || entry.layerId) return false;
    const key = String(entry.key || '');
    return key.indexOf('product:') === 0 || key === 'checkout:step2';
  }

  function layerCanStepBack(id) {
    const idx = stack.findIndex((s) => s.layerId === id);
    if (idx === -1) return false;
    const above = stack.slice(idx + 1);
    return above.every((s) => !s.layerId && String(s.key).indexOf('product:') === 0);
  }

  // Checkout step 2 is its own history entry on top of the cart modal.
  // Back / Escape / the modal back control pop only that entry.
  window.__tlmPushCheckoutStep = function (closeFn) {
    if (window.__tlmNavLock) return false;
    if (stack.length && stack[stack.length - 1].key === 'checkout:step2') return true;
    pushStep('checkout:step2', closeFn);
    return stack.length > 0 && stack[stack.length - 1].key === 'checkout:step2';
  };

  window.__tlmIsCheckoutStep2 = function () {
    return !!(stack.length && stack[stack.length - 1].key === 'checkout:step2');
  };

  function noteClosed(id) {
    if (window.__tlmNavLock || !id) return;
    const el = document.getElementById(id);
    if (el && isLayerOpen(el)) return;
    const idx = stack.findIndex((s) => s.layerId === id);
    if (idx === -1) return;

    if (idx !== stack.length - 1) {
      const above = stack.slice(idx + 1);
      const blocked = above.some((s) => !isSoftStep(s));
      if (blocked) {
        stack.splice(idx, 1);
        return;
      }
    }
    const removed = stack.length - idx;
    stack.splice(idx);
    consumeHistory(removed);
  }

  function sync() {
    if (syncing || window.__tlmNavLock) return;
    syncing = true;
    try {
      const open = collectOpen();
      const openIds = new Set(open.map((el) => el.id));
      const closedIds = [];
      for (let i = stack.length - 1; i >= 0; i--) {
        const id = stack[i].layerId;
        if (id && !openIds.has(id)) closedIds.push(id);
      }
      closedIds.forEach(noteClosed);
      open.forEach((el) => {
        if (!stack.some((s) => s.layerId === el.id)) pushLayer(el);
      });
    } finally {
      syncing = false;
    }
  }

  window.__tlmNavSync = sync;
  window.__tlmNavDebug = function () { return stack.map((s) => s.key); };

  function popTop() {
    const entry = stack.pop();
    if (!entry) return;
    window.__tlmNavLock++;
    try {
      entry.close();
    } catch (err) {
      console.warn('[tlm-nav] failed to close step', entry.key, err);
    } finally {
      setTimeout(function () {
        window.__tlmNavLock = Math.max(0, window.__tlmNavLock - 1);
        if (!window.__tlmNavLock) sync();
      }, 0);
    }
  }

  window.addEventListener('popstate', function (e) {
    if (ignorePop > 0) {
      ignorePop--;
      e.stopImmediatePropagation();
      return;
    }
    if (!stack.length) return;
    e.stopImmediatePropagation();
    popTop();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !stack.length) return;
    const onCheckoutStep2 = stack[stack.length - 1].key === 'checkout:step2';
    if (!onCheckoutStep2) {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
    }
    history.back();
  });

  window.__tlmAfterCategory = function (prev, next, updateUrl) {
    if (window.__tlmNavLock || updateUrl === false) return;
    if (prev === next) return;
    pushStep('cat:' + next + ':' + stack.length, function () {
      if (typeof window.selectCategoryByName === 'function') {
        window.selectCategoryByName(prev, true);
      }
    });
  };

  window.__tlmAfterProductOpen = function (prevId, nextId, wasOpen) {
    if (window.__tlmNavLock || !wasOpen) return;
    if (!prevId || String(prevId) === String(nextId)) return;
    pushStep('product:' + nextId + ':' + stack.length, function () {
      if (typeof window.openProductDetail === 'function') {
        window.openProductDetail(prevId);
      }
    });
  };

  const OPEN_NAMES = [
    'openModal', 'openCartModal', 'openImageLightbox', 'tlmOpenVideoFullscreen',
    'openPublicDeliveryModal', 'tlmOpenSearchOverlay', 'tlmOpenMenuDrawer',
    'tlmOpenChatInquiry', 'openCategorySheet', 'openArticleModal',
    'openKnowledgeBaseModal', 'tlmShowOrderReceipt', 'openComparisonModal'
  ];
  const CLOSE_NAMES = [
    'closeModal', 'closeImageLightbox', 'tlmCloseVideoFullscreen',
    'closePublicDeliveryModal', 'tlmCloseSearchOverlay', 'tlmCloseMenuDrawer',
    'tlmCloseChatInquiry', 'closeCategorySheet', 'closeArticleModal',
    'closeKnowledgeListModal'
  ];

  function closeLayerId(name, args) {
    if (name === 'closeModal') return args[0];
    if (name === 'closeArticleModal') return 'articleDetailModal';
    if (name === 'closeKnowledgeListModal') return 'knowledgeListModal';
    return null;
  }

  function wrapNamed(name) {
    const prev = window[name];
    if (typeof prev !== 'function' || prev.__tlmNavWrapped) return;
    const wrapped = function () {
      // X / close controls step back once. Hiding the layer directly and then
      // consuming history would also close the screen underneath.
      if (!window.__tlmNavLock) {
        const id = closeLayerId(name, arguments);
        if (id && layerCanStepBack(id)) {
          history.back();
          return;
        }
      }
      const res = prev.apply(this, arguments);
      if (!window.__tlmNavLock) sync();
      return res;
    };
    wrapped.__tlmNavWrapped = true;
    try { Object.defineProperty(wrapped, 'name', { value: name }); } catch (err) {}
    window[name] = wrapped;
  }

  function installHooks() {
    OPEN_NAMES.forEach(wrapNamed);
    CLOSE_NAMES.forEach(wrapNamed);
  }

  installHooks();
  window.addEventListener('load', function () {
    installHooks();
    setTimeout(installHooks, 0);
  });

  let queued = false;
  function queueSync() {
    if (queued || window.__tlmNavLock) return;
    queued = true;
    queueMicrotask(function () {
      queued = false;
      sync();
    });
  }

  function watch() {
    if (!document.body) return;
    const observer = new MutationObserver(queueSync);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style']
    });
  }
  if (document.body) watch();
  else document.addEventListener('DOMContentLoaded', watch);
})();
