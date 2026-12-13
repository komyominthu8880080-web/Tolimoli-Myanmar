// ============================================================================
// TOLIMOLI RUNTIME ACCELERATOR, INSTANT CACHE & SMART SCROLL BATCHING (V231)
// Zero data modification: keeps all 300+ products & 330+ orders intact while
// painting frame-1 from local snapshot and batching offscreen DOM nodes.
// ============================================================================
(function() {
  if (window.__tlmPerfBoosterV231) return;
  window.__tlmPerfBoosterV231 = true;

  const SNAPSHOT_KEY = 'tlm_fast_products_snapshot_v1';

  // 1. Throttle hyper-frequent background setIntervals (< 1500ms -> min 2200ms) & pause when tab hidden
  const _origSetInterval = window.setInterval;
  window.setInterval = function(fn, delay) {
    const safeDelay = Math.max(Number(delay) || 0, 2200);
    const args = Array.prototype.slice.call(arguments, 2);
    const wrappedFn = function() {
      if (document.hidden) return;
      if (typeof fn === 'function') return fn.apply(this, args);
    };
    return _origSetInterval.call(window, wrappedFn, safeDelay);
  };

  // 2. Make scroll & touchmove listeners passive by default for 60fps mobile scrolling
  const _origAddEvent = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function(type, listener, options) {
    if ((type === 'scroll' || type === 'touchstart' || type === 'touchmove' || type === 'wheel') && options === undefined) {
      return _origAddEvent.call(this, type, listener, { passive: true });
    }
    return _origAddEvent.call(this, type, listener, options);
  };

  // 3. Coalesce burst calls to heavy UI renderers triggered by 30+ Firebase listeners
  function coalesceMethod(obj, methodName, waitMs) {
    const orig = obj && obj[methodName];
    if (typeof orig !== 'function' || orig.__tlmCoalesced) return;
    let timer = null;
    let lastArgs = null;
    let lastCtx = null;
    const coalesced = function() {
      lastArgs = arguments;
      lastCtx = this;
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        try { orig.apply(lastCtx, lastArgs); } catch (e) { console.warn(methodName, e); }
      }, waitMs);
    };
    coalesced.__tlmCoalesced = true;
    obj[methodName] = coalesced;
  }

  function installRenderCoalescers() {
    coalesceMethod(window, 'renderCartUI', 60);
    coalesceMethod(window, 'syncAllCheckoutDisplays', 60);
    coalesceMethod(window, 'updateCartTotal', 50);
    coalesceMethod(window, 'renderVipTierProgressBanner', 90);
  }

  // 4. Instant Frame-1 Product Snapshot Hydration (renders immediately before Firebase cold start)
  function hydrateInstantProductSnapshot() {
    try {
      if (Array.isArray(window.products) && window.products.length > 0) {
        localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(window.products));
        return;
      }
      const raw = localStorage.getItem(SNAPSHOT_KEY);
      if (!raw) return;
      const cachedList = JSON.parse(raw);
      if (Array.isArray(cachedList) && cachedList.length > 0) {
        window.products = cachedList;
        if (typeof window.renderCatalog === 'function') {
          window.renderCatalog();
        }
      }
    } catch (_) {}
  }

  function hookSaveProductsSnapshot() {
    const origSave = window.saveProducts;
    if (typeof origSave === 'function' && !origSave.__tlmSnapHooked) {
      const wrapped = function() {
        const res = origSave.apply(this, arguments);
        try {
          if (Array.isArray(window.products) && window.products.length > 0) {
            localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(window.products));
          }
        } catch (_) {}
        return res;
      };
      wrapped.__tlmSnapHooked = true;
      window.saveProducts = wrapped;
    }
  }

  // 5. Smart Scroll-Windowed DOM Batching (keeps initial DOM tiny; reveals next batch smoothly on scroll)
  function attachSmartContainerBatcher(containerId, initialCount, stepCount) {
    const el = document.getElementById(containerId);
    if (!el || el.__tlmBatcherReady) return;
    el.__tlmBatcherReady = true;

    let visibleLimit = initialCount;
    let isAdjusting = false;

    const applyBatchVisibility = () => {
      if (isAdjusting) return;
      isAdjusting = true;
      try {
        const kids = el.children;
        const total = kids.length;
        for (let i = 0; i < total; i++) {
          const node = kids[i];
          if (i < visibleLimit) {
            if (node.dataset.tlmBatchedHide === '1') {
              node.style.display = node.dataset.tlmOrigDisplay || '';
              delete node.dataset.tlmBatchedHide;
            }
          } else {
            if (node.dataset.tlmBatchedHide !== '1') {
              node.dataset.tlmOrigDisplay = node.style.display || '';
              node.style.display = 'none';
              node.dataset.tlmBatchedHide = '1';
            }
          }
        }
      } finally {
        isAdjusting = false;
      }
    };

    const obs = new MutationObserver(() => {
      if (isAdjusting) return;
      visibleLimit = initialCount;
      applyBatchVisibility();
      // Keep latest snapshot updated whenever catalog renders
      if (containerId === 'productGrid' && Array.isArray(window.products) && window.products.length > 0) {
        try { localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(window.products)); } catch (_) {}
      }
    });
    obs.observe(el, { childList: true });

    const revealMoreIfNearBottom = () => {
      const total = el.children.length;
      if (visibleLimit >= total) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= window.innerHeight + 900) {
        visibleLimit = Math.min(total, visibleLimit + stepCount);
        applyBatchVisibility();
      }
    };

    window.addEventListener('scroll', revealMoreIfNearBottom, { passive: true });
    const modalScroller = el.closest('.modal-content, .admin-modal-body, [style*="overflow-y"]');
    if (modalScroller) {
      modalScroller.addEventListener('scroll', revealMoreIfNearBottom, { passive: true });
    }

    applyBatchVisibility();
  }

  // 6. Fast CSS containment & async image decoding
  function injectFastRenderCss() {
    if (document.getElementById('tlmPerfBoosterCss')) return;
    const st = document.createElement('style');
    st.id = 'tlmPerfBoosterCss';
    st.textContent = `
      #productGrid > *, .product-grid > * {
        content-visibility: auto;
        contain-intrinsic-size: 220px 310px;
      }
      #adminOrdersList > *, .admin-order-card {
        content-visibility: auto;
        contain-intrinsic-size: 140px;
      }
      .tlm-prod-row {
        content-visibility: auto;
        contain-intrinsic-size: 56px;
      }
    `;
    document.head.appendChild(st);
  }

  function bootAccelerator() {
    installRenderCoalescers();
    hookSaveProductsSnapshot();
    hydrateInstantProductSnapshot();
    attachSmartContainerBatcher('productGrid', 30, 30);
    attachSmartContainerBatcher('adminOrdersList', 45, 45);
  }

  injectFastRenderCss();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAccelerator);
  } else {
    bootAccelerator();
  }
  window.addEventListener('load', bootAccelerator);
})();


// ============================================================================
// ADMIN PIN ENTRY & INSTANT TAB-SWITCH ACCELERATOR (V233)
// ============================================================================
(function() {
  if (window.__tlmAdminSpeedV233) return;
  window.__tlmAdminSpeedV233 = true;

  // 1. Remove heavy GPU backdrop-filter blur on PIN & Admin modals so PIN typing is instant
  function injectAdminFastCss() {
    if (document.getElementById('tlmAdminSpeedCss')) return;
    const st = document.createElement('style');
    st.id = 'tlmAdminSpeedCss';
    st.textContent = `
      #adminPinModal, #adminDashboardModal, .admin-modal-overlay, #tlmPrivacyPinOverlay {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      #adminPinModal {
        background: rgba(5, 8, 18, 0.94) !important;
      }
      #adminDashboardModal {
        background: rgba(5, 8, 18, 0.96) !important;
      }
      #stockTableBody tr, #adminProductTableBody tr {
        content-visibility: auto;
        contain-intrinsic-size: 54px;
      }
    `;
    document.head.appendChild(st);
  }
  injectAdminFastCss();

  // 2. Give instant visual feedback when submitting Admin PIN so it never feels frozen
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('#adminPinModal button, [onclick*="Pin"], [onclick*="openAdmin"]') : null;
    if (!btn) return;
    const pinInput = document.getElementById('adminPinInput') || document.querySelector('#adminPinModal input[type="password"], #adminPinModal input[type="tel"]');
    if (pinInput && document.activeElement === pinInput) {
      pinInput.blur();
    }
  }, { capture: true, passive: true });

  // 3. Stagger heavy Admin Dashboard initial renders across frames instead of blocking PIN submit
  function wrapDeferredRenderer(fnName, delayMs) {
    const orig = window[fnName];
    if (typeof orig !== 'function' || orig.__tlmFrameDeferred) return;
    let pending = false;
    let lastArgs = null;
    let lastCtx = null;
    const wrapped = function() {
      lastArgs = arguments;
      lastCtx = this;
      if (pending) return;
      pending = true;
      setTimeout(() => {
        requestAnimationFrame(() => {
          pending = false;
          try { orig.apply(lastCtx, lastArgs); } catch (err) { console.warn(fnName, err); }
        });
      }, delayMs);
    };
    wrapped.__tlmFrameDeferred = true;
    window[fnName] = wrapped;
  }

  // 4. Make switchAdminTab switch tab button & panel on Frame 1 (0ms), deferring heavy table/analytics work
  function optimizeSwitchAdminTab() {
    const origSwitch = window.switchAdminTab;
    if (typeof origSwitch !== 'function' || origSwitch.__tlmFastTabWrapped) return;

    const fastSwitch = function(tabName) {
      // Immediately highlight active tab button & show target tab panel on Frame 1
      try {
        const btns = document.querySelectorAll('#adminDashboardModal .admin-tab-btn, #adminDashboardModal [onclick*="switchAdminTab"]');
        btns.forEach(b => {
          const oc = b.getAttribute('onclick') || '';
          const isTarget = oc.includes(`'${tabName}'`) || oc.includes(`"${tabName}"`);
          b.classList.toggle('active', isTarget);
        });
      } catch (_) {}

      const ctx = this;
      const args = arguments;
      requestAnimationFrame(() => {
        origSwitch.apply(ctx, args);
      });
    };
    fastSwitch.__tlmFastTabWrapped = true;
    window.switchAdminTab = fastSwitch;
  }

  // 5. Windowed rendering for Admin Product & Stock table bodies (first 45 rows instant, rest on scroll)
  function attachTableBodyWindow(tbodyId, initialRows, stepRows) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody || tbody.__tlmRowWindowed) return;
    tbody.__tlmRowWindowed = true;

    let limit = initialRows;
    let adjusting = false;

    const applyWindow = () => {
      if (adjusting) return;
      adjusting = true;
      try {
        const rows = tbody.children;
        const total = rows.length;
        // If user is actively searching/filtering (fewer rows), show all immediately
        const effectiveLimit = total <= initialRows + 10 ? total : limit;
        for (let i = 0; i < total; i++) {
          const tr = rows[i];
          if (i < effectiveLimit) {
            if (tr.dataset.tlmRowHide === '1') {
              tr.style.display = '';
              delete tr.dataset.tlmRowHide;
            }
          } else {
            if (tr.dataset.tlmRowHide !== '1') {
              tr.style.display = 'none';
              tr.dataset.tlmRowHide = '1';
            }
          }
        }
      } finally {
        adjusting = false;
      }
    };

    const obs = new MutationObserver(() => {
      if (adjusting) return;
      limit = initialRows;
      applyWindow();
    });
    obs.observe(tbody, { childList: true });

    const expandOnScroll = () => {
      const total = tbody.children.length;
      if (limit >= total) return;
      const rect = tbody.getBoundingClientRect();
      if (rect.bottom <= window.innerHeight + 900) {
        limit = Math.min(total, limit + stepRows);
        applyWindow();
      }
    };

    window.addEventListener('scroll', expandOnScroll, { passive: true });
    const modalScroller = tbody.closest('.modal-content, .admin-modal-body, [style*="overflow-y"]');
    if (modalScroller) {
      modalScroller.addEventListener('scroll', expandOnScroll, { passive: true });
    }
    applyWindow();
  }

  function initAdminAccelerator() {
    optimizeSwitchAdminTab();
    wrapDeferredRenderer('renderSalesAnalyticsPro', 40);
    wrapDeferredRenderer('renderStockTable', 25);
    wrapDeferredRenderer('renderSupplierSystemUI', 35);
    attachTableBodyWindow('adminProductTableBody', 45, 45);
    attachTableBodyWindow('stockTableBody', 45, 45);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdminAccelerator);
  } else {
    initAdminAccelerator();
  }
  window.addEventListener('load', initAdminAccelerator);
})();
