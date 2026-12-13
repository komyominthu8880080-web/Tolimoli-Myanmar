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
