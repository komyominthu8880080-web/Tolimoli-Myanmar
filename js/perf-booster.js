// ============================================================================
// TOLIMOLI RUNTIME ACCELERATOR & MOBILE-FIRST OPTIMIZER (V234)
// Eliminates main-thread JSON.stringify inside MutationObservers, disables
// heavy mobile GPU blur/shadows, enforces instant touch-action, and uses
// mobile-adaptive DOM batch sizes (16 cards / 20 admin rows on phones).
// ============================================================================
(function() {
  if (window.__tlmPerfBoosterV234) return;
  window.__tlmPerfBoosterV234 = true;

  const SNAPSHOT_KEY = 'tlm_fast_products_snapshot_v1';
  const isMobileDevice = () => window.innerWidth <= 900 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // 1. Throttle hyper-frequent background setIntervals (< 1500ms -> min 2500ms) & pause when tab hidden
  const _origSetInterval = window.setInterval;
  window.setInterval = function(fn, delay) {
    const safeDelay = Math.max(Number(delay) || 0, 2500);
    const args = Array.prototype.slice.call(arguments, 2);
    const wrappedFn = function() {
      if (document.hidden) return;
      if (typeof fn === 'function') return fn.apply(this, args);
    };
    return _origSetInterval.call(window, wrappedFn, safeDelay);
  };

  // 2. Make scroll & touch listeners passive by default for smooth 60fps mobile scrolling
  const _origAddEvent = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function(type, listener, options) {
    if ((type === 'scroll' || type === 'touchstart' || type === 'touchmove' || type === 'wheel') && options === undefined) {
      return _origAddEvent.call(this, type, listener, { passive: true });
    }
    return _origAddEvent.call(this, type, listener, options);
  };

  // 3. Coalesce burst calls to heavy UI renderers triggered by Firebase listeners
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
    const wait = isMobileDevice() ? 90 : 60;
    coalesceMethod(window, 'renderCartUI', wait);
    coalesceMethod(window, 'syncAllCheckoutDisplays', wait);
    coalesceMethod(window, 'updateCartTotal', wait);
    coalesceMethod(window, 'renderVipTierProgressBanner', 120);
  }

  // 4. Idle-scheduled Product Snapshot (never blocks mobile UI thread during DOM mutations)
  let snapshotTimer = null;
  function scheduleSnapshotSave() {
    if (snapshotTimer) clearTimeout(snapshotTimer);
    snapshotTimer = setTimeout(() => {
      const writeWork = () => {
        try {
          if (Array.isArray(window.products) && window.products.length > 0) {
            localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(window.products));
          }
        } catch (_) {}
      };
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(writeWork, { timeout: 2000 });
      } else {
        setTimeout(writeWork, 50);
      }
    }, 1200);
  }

  function hydrateInstantProductSnapshot() {
    try {
      if (Array.isArray(window.products) && window.products.length > 0) {
        scheduleSnapshotSave();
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
        scheduleSnapshotSave();
        return res;
      };
      wrapped.__tlmSnapHooked = true;
      window.saveProducts = wrapped;
    }
  }

  // 5. Mobile-Adaptive Scroll-Windowed DOM Batching
  function attachSmartContainerBatcher(containerId, desktopInit, mobileInit, stepCount) {
    const el = document.getElementById(containerId);
    if (!el || el.__tlmBatcherReady) return;
    el.__tlmBatcherReady = true;

    const getInitial = () => (isMobileDevice() ? mobileInit : desktopInit);
    let visibleLimit = getInitial();
    let isAdjusting = false;

    const applyBatchVisibility = () => {
      if (isAdjusting) return;
      isAdjusting = true;
      try {
        const kids = el.children;
        const total = kids.length;
        const effectiveLimit = total <= getInitial() + 6 ? total : visibleLimit;
        for (let i = 0; i < total; i++) {
          const node = kids[i];
          if (i < effectiveLimit) {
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
      visibleLimit = getInitial();
      applyBatchVisibility();
      if (containerId === 'productGrid') {
        scheduleSnapshotSave();
      }
    });
    obs.observe(el, { childList: true });

    const revealMoreIfNearBottom = () => {
      const total = el.children.length;
      if (visibleLimit >= total) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= window.innerHeight + 700) {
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

  // 6. Frame-first instant tab switch & deferred heavy analytics/stock renders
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

  function optimizeSwitchAdminTab() {
    const origSwitch = window.switchAdminTab;
    if (typeof origSwitch !== 'function' || origSwitch.__tlmFastTabWrapped) return;

    const fastSwitch = function(tabName) {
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

  // 7. Mobile GPU Lite CSS & Zero-Delay Touch Action
  function injectFastRenderCss() {
    if (document.getElementById('tlmPerfBoosterCss')) return;
    const st = document.createElement('style');
    st.id = 'tlmPerfBoosterCss';
    st.textContent = `
      button, a, input, select, textarea, [onclick], .action-badge, .cat-item {
        touch-action: manipulation;
      }
      #adminPinModal, #adminDashboardModal, .admin-modal-overlay, #tlmPrivacyPinOverlay {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      #adminPinModal { background: rgba(5, 8, 18, 0.95) !important; }
      #adminDashboardModal { background: rgba(5, 8, 18, 0.97) !important; }
      #productGrid > *, .product-grid > * {
        content-visibility: auto;
        contain-intrinsic-size: 200px 290px;
      }
      #adminOrdersList > *, .admin-order-card {
        content-visibility: auto;
        contain-intrinsic-size: 130px;
      }
      .tlm-prod-row, #stockTableBody tr, #adminProductTableBody tr {
        content-visibility: auto;
        contain-intrinsic-size: 52px;
      }
      @media (max-width: 900px) {
        *, *::before, *::after {
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        .product-card, .admin-order-card, .modal-content {
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35) !important;
        }
      }
    `;
    document.head.appendChild(st);
  }

  function bootAccelerator() {
    installRenderCoalescers();
    hookSaveProductsSnapshot();
    hydrateInstantProductSnapshot();
    optimizeSwitchAdminTab();
    const extraDelay = isMobileDevice() ? 50 : 25;
    wrapDeferredRenderer('renderSalesAnalyticsPro', extraDelay + 15);
    wrapDeferredRenderer('renderStockTable', extraDelay);
    wrapDeferredRenderer('renderSupplierSystemUI', extraDelay + 10);
    attachSmartContainerBatcher('productGrid', 30, 16, 20);
    attachSmartContainerBatcher('adminOrdersList', 45, 22, 25);
    attachSmartContainerBatcher('adminProductTableBody', 45, 22, 25);
    attachSmartContainerBatcher('stockTableBody', 45, 22, 25);
  }

  injectFastRenderCss();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAccelerator);
  } else {
    bootAccelerator();
  }
  window.addEventListener('load', bootAccelerator);
})();
