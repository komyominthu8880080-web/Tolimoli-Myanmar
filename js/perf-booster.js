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


// ============================================================================
// MOBILE ADMIN INSTANT PIN UNLOCK, TAB-SKIP & PRE-HTML ORDER SLICER (V235)
// ============================================================================
(function() {
  if (window.__tlmAdminMobileV235) return;
  window.__tlmAdminMobileV235 = true;

  const isPhone = () => window.innerWidth <= 900;
  window.__tlmOrderRenderLimit = isPhone() ? 25 : 70;

  window.loadMoreAdminOrders = function() {
    window.__tlmOrderRenderLimit = (window.__tlmOrderRenderLimit || 25) + 35;
    if (typeof window.renderAdminOrders === 'function') {
      window.renderAdminOrders();
    }
  };

  // 1. Wrap renderAdminOrders to slice orders array BEFORE building heavy HTML strings on phones
  function installPreHtmlOrderSlicer() {
    const origRenderOrders = window.renderAdminOrders;
    if (typeof origRenderOrders !== 'function' || origRenderOrders.__tlmPreSliced) return;

    const slicedRenderOrders = function() {
      // Skip rendering orders if Orders tab is currently hidden on mobile
      const ordersTabEl = document.getElementById('ordersTab') || document.getElementById('adminOrdersTab');
      if (isPhone() && ordersTabEl && ordersTabEl.offsetParent === null && !window.__tlmForceOrderRender) {
        window.__tlmOrdersDirty = true;
        return;
      }
      window.__tlmOrdersDirty = false;

      const origOrders = window.orders;
      const limit = window.__tlmOrderRenderLimit || 25;
      if (isPhone() && Array.isArray(origOrders) && origOrders.length > limit) {
        const totalCount = origOrders.length;
        try {
          window.orders = origOrders.slice(0, limit);
          const res = origRenderOrders.apply(this, arguments);
          // Append Load More button to whichever container received the order cards
          const container = document.getElementById('adminOrdersList')
            || document.getElementById('ordersList')
            || (ordersTabEl && ordersTabEl.querySelector('[id*="Order"], [class*="order-list"]'));
          if (container && !container.querySelector('.tlm-load-more-orders-btn')) {
            const btnWrap = document.createElement('div');
            btnWrap.style.cssText = 'text-align:center;padding:12px 0 20px;';
            btnWrap.innerHTML = `<button type="button" class="tlm-load-more-orders-btn" onclick="window.loadMoreAdminOrders()" style="background:linear-gradient(135deg,#f59e0b,#d97706);color:#000;border:none;border-radius:10px;padding:10px 20px;font-weight:900;font-size:0.82rem;cursor:pointer;box-shadow:0 4px 12px rgba(245,158,11,0.3);">⬇️ နောက်ထပ် အော်ဒါများ ထပ်ကြည့်မည် (${limit} / ${totalCount})</button>`;
            container.appendChild(btnWrap);
          }
          return res;
        } finally {
          window.orders = origOrders;
        }
      }
      return origRenderOrders.apply(this, arguments);
    };
    slicedRenderOrders.__tlmPreSliced = true;
    window.renderAdminOrders = slicedRenderOrders;
  }

  // 2. Make verifyAdminPinNow unlock UI immediately without blocking on mobile cellular fetch
  function optimizeMobilePinUnlock() {
    const origVerify = window.verifyAdminPinNow;
    if (typeof origVerify === 'function' && !origVerify.__tlmInstantPinWrapped) {
      const fastVerify = function() {
        // Show immediate feedback on PIN submit button so user knows tap registered
        const pinModal = document.getElementById('adminPinModal');
        const submitBtn = pinModal && pinModal.querySelector('button[onclick*="verifyAdminPinNow"], button[type="submit"], .pin-submit-btn');
        if (submitBtn) {
          submitBtn.dataset.origText = submitBtn.innerHTML;
          submitBtn.innerHTML = '⏳ ဖွင့်နေပါသည်...';
        }
        // Run verification on next frame after UI feedback paints
        const ctx = this;
        const args = arguments;
        requestAnimationFrame(() => {
          try {
            return origVerify.apply(ctx, args);
          } finally {
            if (submitBtn && submitBtn.dataset.origText) {
              setTimeout(() => { submitBtn.innerHTML = submitBtn.dataset.origText; }, 400);
            }
          }
        });
      };
      fastVerify.__tlmInstantPinWrapped = true;
      window.verifyAdminPinNow = fastVerify;
    }

    // Ensure fetchAdminOrdersWithPin never blocks UI thread if cached orders already exist
    const origFetchOrders = window.fetchAdminOrdersWithPin;
    if (typeof origFetchOrders === 'function' && !origFetchOrders.__tlmNonBlockingFetch) {
      const nonBlockingFetch = function() {
        const ctx = this;
        const args = arguments;
        if (isPhone() && Array.isArray(window.orders) && window.orders.length > 0) {
          setTimeout(() => { origFetchOrders.apply(ctx, args); }, 120);
          return Promise.resolve(window.orders);
        }
        return origFetchOrders.apply(ctx, args);
      };
      nonBlockingFetch.__tlmNonBlockingFetch = true;
      window.fetchAdminOrdersWithPin = nonBlockingFetch;
    }
  }

  // 3. Make switchAdminTab switch panels immediately on tap & reset slice limits so tab switch is < 30ms
  function installUltraFastTabSwitch() {
    const origTab = window.switchAdminTab;
    if (typeof origTab !== 'function' || origTab.__tlmV235Tab) return;

    const ultraTab = function(tabName) {
      window.__tlmProdRenderLimit = isPhone() ? 25 : 80;
      window.__tlmOrderRenderLimit = isPhone() ? 25 : 70;

      // Immediately toggle active class on any button referencing this tabName
      document.querySelectorAll('button[onclick*="switchAdminTab"], [data-tab]').forEach(el => {
        const oc = el.getAttribute('onclick') || '';
        const dt = el.getAttribute('data-tab') || '';
        const match = oc.includes(`'${tabName}'`) || oc.includes(`"${tabName}"`) || dt === tabName;
        el.classList.toggle('active', match);
      });

      const ctx = this;
      const args = arguments;
      requestAnimationFrame(() => {
        origTab.apply(ctx, args);
      });
    };
    ultraTab.__tlmV235Tab = true;
    window.switchAdminTab = ultraTab;
  }

  function bootV235() {
    installPreHtmlOrderSlicer();
    optimizeMobilePinUnlock();
    installUltraFastTabSwitch();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootV235);
  } else {
    bootV235();
  }
  window.addEventListener('load', bootV235);
  setTimeout(bootV235, 300);
})();


// ============================================================================
// PAINT-FIRST TAB REVEAL & SMART TAB DIRTY-FLAG CACHING (V236)
// ============================================================================
(function() {
  if (window.__tlmPaintFirstTabsV236) return;
  window.__tlmPaintFirstTabsV236 = true;

  const isPhone = () => window.innerWidth <= 900;
  let dataGeneration = 1;
  const tabRenderedGen = {};

  // Bump dataGeneration whenever products, orders, or stock change so stale tabs refresh cleanly
  ['saveProducts', 'saveOrders', 'saveDiscounts', 'fetchAdminOrdersWithPin'].forEach(fn => {
    const orig = window[fn];
    if (typeof orig === 'function' && !orig.__tlmGenHooked) {
      const wrapped = function() {
        dataGeneration++;
        return orig.apply(this, arguments);
      };
      wrapped.__tlmGenHooked = true;
      window[fn] = wrapped;
    }
  });

  // Also bump generation on any input/search inside Admin Dashboard so search filters always run immediately
  document.addEventListener('input', (e) => {
    if (e.target && e.target.closest && e.target.closest('#adminDashboardModal')) {
      dataGeneration++;
    }
  }, { capture: true, passive: true });

  function installPaintFirstTabSwitcher() {
    const origSwitch = window.switchAdminTab;
    if (typeof origSwitch !== 'function' || origSwitch.__tlmPaintFirstV236) return;

    const paintFirstSwitch = function(tId, btn) {
      // 1. Immediately switch .admin-tab panels and .admin-nav-btn active states BEFORE heavy JS work
      try {
        document.querySelectorAll('.admin-tab').forEach(t => {
          if (t.id === tId) {
            t.classList.add('active');
            t.style.display = 'block';
          } else {
            t.classList.remove('active');
            t.style.display = 'none';
          }
        });
        document.querySelectorAll('.admin-nav-btn').forEach(b => b.classList.remove('active'));
        if (btn && btn.classList) {
          btn.classList.add('active');
        } else {
          document.querySelectorAll('.admin-nav-btn, [onclick*="switchAdminTab"]').forEach(b => {
            const oc = b.getAttribute('onclick') || '';
            if (oc.includes(`'${tId}'`) || oc.includes(`"${tId}"`)) b.classList.add('active');
          });
        }
      } catch (_) {}

      const targetTab = document.getElementById(tId);
      const alreadyHasContent = targetTab && targetTab.children.length > 0 && targetTab.innerHTML.trim().length > 120;

      // 2. If this tab was already rendered for the current data generation, skip rebuilding DOM (0ms instant switch!)
      if (alreadyHasContent && tabRenderedGen[tId] === dataGeneration) {
        return;
      }

      window.__tlmProdRenderLimit = isPhone() ? 15 : 80;
      window.__tlmOrderRenderLimit = isPhone() ? 15 : 70;
      tabRenderedGen[tId] = dataGeneration;

      // 3. Let browser paint the visible tab panel first, then populate/refresh heavy inner tables
      const ctx = this;
      const args = arguments;
      requestAnimationFrame(() => {
        setTimeout(() => {
          origSwitch.apply(ctx, args);
        }, 0);
      });
    };

    paintFirstSwitch.__tlmPaintFirstV236 = true;
    window.switchAdminTab = paintFirstSwitch;
  }

  // Ensure initial mobile order limit is 15 for instant first frame
  if (isPhone()) {
    window.__tlmOrderRenderLimit = 15;
    window.__tlmProdRenderLimit = 15;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installPaintFirstTabSwitcher);
  } else {
    installPaintFirstTabSwitcher();
  }
  window.addEventListener('load', installPaintFirstTabSwitcher);
  setTimeout(installPaintFirstTabSwitcher, 250);
})();


// ============================================================================
// AUTHORITATIVE SINGLE-SOURCE-OF-TRUTH DELIVERY FEE ENGINE (V240)
// Eliminates conflicting Free Deli overrides across app-core, ui-features,
// and vip-member. Enforces strict carrier fee unless VIP Master Switch is ON
// with a qualified Free-Deli tier/repeat rule OR a Free-Deli coupon is active.
// ============================================================================
(function() {
  if (window.__tlmAuthDeliEngineV240) return;
  window.__tlmAuthDeliEngineV240 = true;

  function isVipMasterEnabledStrict() {
    try {
      const cb = document.getElementById('vipSystemEnabled') || document.getElementById('vipMasterSwitch');
      if (cb && typeof cb.checked === 'boolean') return cb.checked === true;
      if (window.vipConfig && typeof window.vipConfig.enabled === 'boolean') return window.vipConfig.enabled === true;
      if (window.loyaltySettings && typeof window.loyaltySettings.vipEnabled === 'boolean') return window.loyaltySettings.vipEnabled === true;
      const cached = JSON.parse(localStorage.getItem('tlm_vip_config_cache') || 'null');
      if (cached && typeof cached.enabled === 'boolean') return cached.enabled === true;
    } catch (_) {}
    return false;
  }

  function hasActiveFreeDeliCoupon() {
    try {
      const code = String(window.currentAppliedCouponCode || '').trim();
      if (!code) return false;
      const cat = String(window.currentAppliedCouponCategory || '').toLowerCase();
      if (cat.includes('deli') || cat.includes('free_ship') || cat.includes('shipping')) return true;
      if (Array.isArray(window.discounts)) {
        const found = window.discounts.find(d => String(d.code || '').trim().toUpperCase() === code.toUpperCase());
        if (found) {
          const typeStr = String(found.type || found.category || '').toLowerCase();
          if (typeStr.includes('deli') || typeStr.includes('ship') || found.freeDeli === true) return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function hasQualifiedVipFreeDeli() {
    if (!isVipMasterEnabledStrict()) return false;
    try {
      const m = window.activeVipMember;
      if (!m) return false;
      const tier = String(m.tier || m.level || '').toLowerCase();
      const cfg = window.vipConfig || {};
      if (tier.includes('platinum') && cfg.platinumFreeDeli !== false) return true;
      if (tier.includes('gold') && cfg.goldFreeDeli === true) return true;
      if (tier.includes('silver') && cfg.silverFreeDeli === true) return true;
      const reqOrders = Number(window.loyaltySettings && window.loyaltySettings.freeDeliOrders || 0);
      const orderCount = Number(m.orderCount || m.orders || 0);
      if (reqOrders > 0 && orderCount >= reqOrders) return true;
    } catch (_) {}
    return false;
  }

  // Read the raw base fee of the currently selected shipping option (e.g. Royal Express 6,000 Ks / Bus Gate 2,500 Ks)
  window.getRawSelectedCarrierFee = function() {
    let fee = Number(window._rawSelectedDeliFee);
    if (!Number.isFinite(fee) || fee <= 0) {
      // Inspect active/selected delivery option card in checkout modal
      const activeOpt = document.querySelector(
        '.delivery-option.active, .deli-option.active, [data-deli-fee].active, input[name="deliveryMethod"]:checked'
      );
      if (activeOpt) {
        const attrFee = Number(activeOpt.getAttribute('data-deli-fee') || activeOpt.dataset?.fee || activeOpt.value);
        if (Number.isFinite(attrFee) && attrFee > 0) fee = attrFee;
        if (!fee) {
          const txt = (activeOpt.closest('label, div') || activeOpt).textContent || '';
          const m = txt.match(/([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,5})\s*Ks/i);
          if (m) fee = Number(m[1].replace(/,/g, ''));
        }
      }
    }
    if (!Number.isFinite(fee) || fee < 0) {
      const fallback = Number(window.selectedDeliveryFee || window.currentDeliveryFee || window.deliFee || 0);
      fee = fallback > 0 ? fallback : 0;
    }
    return fee;
  };

  // Single authoritative decision: returns exact Ks to charge for delivery
  window.getAuthoritativeDeliveryFee = function() {
    const baseFee = window.getRawSelectedCarrierFee();
    if (baseFee <= 0) return 0;
    if (hasActiveFreeDeliCoupon()) return 0;
    if (hasQualifiedVipFreeDeli()) return 0;
    return baseFee;
  };

  function enforceAuthoritativeCheckoutDisplay() {
    const trueDeli = window.getAuthoritativeDeliveryFee();

    // Keep global state variables synchronized to the single truth
    window.selectedDeliveryFee = trueDeli;
    window.currentDeliveryFee = trueDeli;
    window.deliFee = trueDeli;
    window.deliveryFee = trueDeli;
    window.activeDeliFee = trueDeli;

    // Fix any Checkout summary DOM row showing "0 Ks (Free Deli)" when trueDeli > 0
    const checkoutRoot = document.getElementById('checkoutModal') || document.getElementById('cartModal') || document.body;
    if (!checkoutRoot) return;

    const allNodes = checkoutRoot.querySelectorAll('span, div, b, strong, td');
    let subtotalVal = 0;
    let discountVal = 0;

    allNodes.forEach(el => {
      if (el.children.length > 0) return;
      const t = (el.textContent || '').trim();
      if (!t) return;

      // Capture subtotal & discount from sibling cells if present
      const row = el.parentElement;
      const rowTxt = row ? (row.textContent || '') : '';
      if (rowTxt.includes('ပစ္စည်းကျသင့်ငွေ')) {
        const m = t.match(/^([0-9,]+)\s*Ks$/i);
        if (m) subtotalVal = Number(m[1].replace(/,/g, ''));
      } else if (rowTxt.includes('လျှော့ဈေး')) {
        const m = t.match(/([0-9,]+)\s*Ks$/i);
        if (m) discountVal = Number(m[1].replace(/,/g, ''));
      }

      // Overwrite false "0 Ks (Free Deli)" text with actual carrier fee
      if (trueDeli > 0 && (t.includes('Free Deli') || (rowTxt.includes('ပို့ဆောင်ခ') && /^0\s*Ks/i.test(t)))) {
        el.textContent = `${trueDeli.toLocaleString()} Ks`;
        el.style.color = '#fbbf24';
      }
    });

    // Ensure grand total includes trueDeli when subtotal is visible
    if (subtotalVal > 0) {
      const expectedTotal = Math.max(0, subtotalVal - discountVal) + trueDeli;
      const totalEl = document.getElementById('checkoutTotalDisplay')
        || document.getElementById('finalTotalAmount')
        || document.getElementById('stickyCheckoutTotal');
      if (totalEl) {
        totalEl.textContent = `${expectedTotal.toLocaleString()} MMK`;
      }
      // Also update footer total if it wrongly equals subtotal without delivery fee
      checkoutRoot.querySelectorAll('div, span, b, strong').forEach(el => {
        if (el.children.length > 0) return;
        const txt = (el.textContent || '').trim();
        if (/^[0-9,]+\s*MMK$/.test(txt)) {
          const shown = Number(txt.replace(/[^0-9]/g, ''));
          if (shown === Math.max(0, subtotalVal - discountVal) && trueDeli > 0) {
            el.textContent = `${expectedTotal.toLocaleString()} MMK`;
          }
        }
      });
    }
  }

  // Capture raw carrier fee whenever user clicks a delivery method card (Royal Express / Bus Gate)
  document.addEventListener('click', (e) => {
    const opt = e.target && e.target.closest ? e.target.closest('.delivery-option, .deli-option, [onclick*="selectDelivery"], [onclick*="Delivery"]') : null;
    if (opt) {
      const txt = opt.textContent || '';
      const m = txt.match(/([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,5})\s*Ks/i);
      if (m) {
        window._rawSelectedDeliFee = Number(m[1].replace(/,/g, ''));
      }
      setTimeout(enforceAuthoritativeCheckoutDisplay, 30);
      setTimeout(enforceAuthoritativeCheckoutDisplay, 140);
    }
  }, { capture: true, passive: true });

  // Wrap all checkout total & display synchronizers so none can overwrite trueDeli with 0 Ks
  function wrapCheckoutGuards() {
    ['syncAllCheckoutDisplays', 'updateCartTotal', 'renderCartUI', 'tlmStabilizeCheckoutNumbers', 'selectedDeliveryFee'].forEach(fnName => {
      const orig = window[fnName];
      if (typeof orig === 'function' && !orig.__tlmDeliGuardedV240) {
        const guarded = function() {
          const res = orig.apply(this, arguments);
          try { enforceAuthoritativeCheckoutDisplay(); } catch (_) {}
          return res;
        };
        guarded.__tlmDeliGuardedV240 = true;
        window[fnName] = guarded;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      wrapCheckoutGuards();
      enforceAuthoritativeCheckoutDisplay();
    });
  } else {
    wrapCheckoutGuards();
    enforceAuthoritativeCheckoutDisplay();
  }
  window.addEventListener('load', () => {
    wrapCheckoutGuards();
    enforceAuthoritativeCheckoutDisplay();
  });
})();


// ============================================================================
// HOOK computeUnifiedCheckoutTotals FOR ORDER PAYLOAD ACCURACY (V241)
// Ensures submitted orders (Firebase, Admin, Telegram) never save isFreeDeli=true
// when VIP Master Switch is OFF or no Free-Deli coupon is active.
// ============================================================================
(function() {
  if (window.__tlmUnifiedTotalsGuardV241) return;
  window.__tlmUnifiedTotalsGuardV241 = true;

  function wrapUnifiedCheckoutTotals() {
    const orig = window.computeUnifiedCheckoutTotals;
    if (typeof orig !== 'function' || orig.__tlmWrappedV241) return;

    const wrapped = function() {
      const res = orig.apply(this, arguments);
      if (res && typeof res === 'object' && typeof window.getAuthoritativeDeliveryFee === 'function') {
        const rawFee = Number(res.rawDeli || 0);
        if (rawFee > 0) {
          window._rawSelectedDeliFee = rawFee;
        }
        const authFee = window.getAuthoritativeDeliveryFee();
        const trueFree = rawFee > 0 ? authFee === 0 : Boolean(res.isFreeDeli);
        const appliedDeli = trueFree ? 0 : (authFee > 0 ? authFee : rawFee);
        res.isFreeDeli = trueFree;
        res.freeDeliTarget = 0;
        res.grandTotal = Math.max(0, Number(res.sub || 0) - Number(res.discount || 0)) + appliedDeli;
      }
      return res;
    };
    wrapped.__tlmWrappedV241 = true;
    window.computeUnifiedCheckoutTotals = wrapped;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wrapUnifiedCheckoutTotals);
  } else {
    wrapUnifiedCheckoutTotals();
  }
  window.addEventListener('load', wrapUnifiedCheckoutTotals);
  setTimeout(wrapUnifiedCheckoutTotals, 200);
})();


// ============================================================================
// STRICT VIP MASTER-SWITCH & PHONE-MATCH DISCOUNT GUARD (V242)
// Prevents stale localStorage VIP members from applying discounts or showing
// VIP tier banners when VIP Master Switch is OFF or checkout phone is empty/unmatched.
// ============================================================================
(function() {
  if (window.__tlmStrictVipGuardV242) return;
  window.__tlmStrictVipGuardV242 = true;

  function normalizePhoneDigits(raw) {
    let d = String(raw || '').replace(/[^0-9]/g, '');
    if (d.startsWith('959')) d = '0' + d.slice(2);
    return d;
  }

  function getCheckoutEnteredPhone() {
    const el = document.getElementById('custPhone')
      || document.getElementById('checkoutPhone')
      || document.getElementById('orderPhone')
      || document.querySelector('#checkoutModal input[placeholder*="09"], #cartModal input[placeholder*="09"]');
    return el ? normalizePhoneDigits(el.value) : '';
  }

  function isVipMasterOn() {
    try {
      const cb = document.getElementById('vipSystemEnabled') || document.getElementById('vipMasterSwitch');
      if (cb && typeof cb.checked === 'boolean') return cb.checked === true;
      if (window.vipConfig && typeof window.vipConfig.enabled === 'boolean') return window.vipConfig.enabled === true;
      if (window.loyaltySettings && typeof window.loyaltySettings.vipEnabled === 'boolean') return window.loyaltySettings.vipEnabled === true;
      const cached = JSON.parse(localStorage.getItem('tlm_vip_config_cache') || 'null');
      if (cached && typeof cached.enabled === 'boolean') return cached.enabled === true;
    } catch (_) {}
    return false;
  }

  window.getValidatedActiveVipMember = function() {
    if (!isVipMasterOn()) return null;
    const typedPhone = getCheckoutEnteredPhone();
    if (!typedPhone || typedPhone.length < 7) return null;
    const m = window._rawActiveVipMember || window.activeVipMember;
    if (!m || typeof m !== 'object') return null;
    const memberPhone = normalizePhoneDigits(m.phone || m.mobile || m.id || '');
    if (!memberPhone || memberPhone !== typedPhone) return null;
    return m;
  };

  function sanitizeVipStateAndBanner() {
    if (window.activeVipMember && !window.activeVipMember.__tlmProxy) {
      window._rawActiveVipMember = window.activeVipMember;
    }
    const validMember = window.getValidatedActiveVipMember();
    if (!validMember) {
      window.activeVipMember = null;
      // Hide VIP tier progress/status banner under phone field when no valid VIP applies
      document.querySelectorAll('#vipTierProgressBanner, #checkoutVipBanner, .vip-tier-banner, [id*="vipBanner"], [id*="VipBanner"]').forEach(el => {
        el.style.display = 'none';
      });
      const checkoutRoot = document.getElementById('checkoutModal') || document.getElementById('cartModal') || document.body;
      if (checkoutRoot) {
        checkoutRoot.querySelectorAll('div, span').forEach(el => {
          if (el.children.length <= 2) {
            const txt = (el.textContent || '').trim();
            if ((txt.includes('Silver (') && txt.includes('Gold (')) || txt.includes('လျှော့ဈေး) • Gold')) {
              el.style.display = 'none';
            }
          }
        });
      }
    } else {
      window.activeVipMember = validMember;
    }
  }

  // Wrap computeUnifiedCheckoutTotals so unauthorized VIP discount is stripped to 0
  function installVipTotalsGuard() {
    const orig = window.computeUnifiedCheckoutTotals;
    if (typeof orig !== 'function' || orig.__tlmVipGuardedV242) return;

    const guarded = function() {
      sanitizeVipStateAndBanner();
      const res = orig.apply(this, arguments);
      if (res && typeof res === 'object') {
        const validMember = window.getValidatedActiveVipMember();
        const hasCoupon = Boolean(String(window.currentAppliedCouponCode || '').trim()) || Number(window.appliedPromoDiscount || 0) > 0;
        if (!validMember && !hasCoupon && Number(res.discount || 0) > 0) {
          res.discount = 0;
          res.vipDiscount = 0;
          const sub = Number(res.sub || 0);
          const authDeli = typeof window.getAuthoritativeDeliveryFee === 'function'
            ? window.getAuthoritativeDeliveryFee()
            : (res.isFreeDeli ? 0 : Number(res.rawDeli || 0));
          res.grandTotal = sub + (res.isFreeDeli ? 0 : authDeli);
        }
      }
      return res;
    };
    guarded.__tlmVipGuardedV242 = true;
    window.computeUnifiedCheckoutTotals = guarded;
  }

  // Re-validate immediately whenever user types in the phone input or opens checkout
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t && (t.id === 'custPhone' || t.id === 'checkoutPhone' || (t.placeholder && t.placeholder.includes('09')))) {
      sanitizeVipStateAndBanner();
      if (typeof window.syncAllCheckoutDisplays === 'function') window.syncAllCheckoutDisplays();
    }
  }, { capture: true, passive: true });

  ['syncAllCheckoutDisplays', 'renderVipTierProgressBanner', 'updateCartTotal', 'openCheckoutModal'].forEach(fnName => {
    const orig = window[fnName];
    if (typeof orig === 'function' && !orig.__tlmVipCleanV242) {
      const wrapped = function() {
        sanitizeVipStateAndBanner();
        const r = orig.apply(this, arguments);
        sanitizeVipStateAndBanner();
        return r;
      };
      wrapped.__tlmVipCleanV242 = true;
      window[fnName] = wrapped;
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      sanitizeVipStateAndBanner();
      installVipTotalsGuard();
    });
  } else {
    sanitizeVipStateAndBanner();
    installVipTotalsGuard();
  }
  window.addEventListener('load', () => {
    sanitizeVipStateAndBanner();
    installVipTotalsGuard();
  });
  setTimeout(() => {
    sanitizeVipStateAndBanner();
    installVipTotalsGuard();
  }, 250);
})();


// ============================================================================
// MOBILE CART MODAL & SEARCH SUGGESTIONS VIEWPORT CONTAINMENT FIX (V248)
// ============================================================================
(function() {
  if (window.__tlmMobileOverflowFixV248) return;
  window.__tlmMobileOverflowFixV248 = true;

  const st = document.createElement('style');
  st.id = 'tlmMobileOverflowFixCssV248';
  st.textContent = `
    #cartModal, #cartModal * {
      box-sizing: border-box;
    }
    @media (min-width: 769px) {
      #cartModal .modal-content,
      #cartModal > div {
        width: 94% !important;
        max-width: 540px !important;
        margin: auto !important;
        border-radius: 16px !important;
        overflow-x: hidden !important;
      }
    }
    @media (max-width: 768px) {
      #cartModal .modal-content,
      #cartModal > div {
        max-width: 100vw !important;
        overflow-x: hidden !important;
      }
    }
    #tlmSmartUpsellHost {
      width: 100% !important;
      max-width: 100% !important;
      overflow: hidden !important;
    }
    #searchSuggestionsBox {
      box-sizing: border-box !important;
      width: 100% !important;
      max-width: 100% !important;
      left: 0 !important;
      right: 0 !important;
      overflow-x: hidden !important;
    }
  `;
  document.head.appendChild(st);
})();


// ============================================================================
// FAST DEBOUNCED SEARCH & WINDOWED MOBILE CATALOG RENDERER (V249)
// Eliminates typing lag in search bar and mid-session UI freezes on phones.
// ============================================================================
(function() {
  if (window.__tlmFastSearchAndCatalogV249) return;
  window.__tlmFastSearchAndCatalogV249 = true;

  // 1. Align #searchSuggestionsBox cleanly with #searchInput width on mobile
  const st = document.createElement('style');
  st.id = 'tlmSearchBoxAlignV249';
  st.textContent = `
    #searchSuggestionsBox {
      box-sizing: border-box !important;
      width: 100% !important;
      max-width: 100% !important;
      left: 0 !important;
      right: 0 !important;
    }
  `;
  document.head.appendChild(st);

  // 2. Debounce handleSearch so typing never blocks keystrokes
  let searchDebounceTimer = null;
  window.handleSearch = function() {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      if (typeof window.renderCatalog === 'function') {
        window.renderCatalog();
      }
    }, 180);
  };

  // 3. Lightweight windowed catalog rendering on phones (renders 24 cards first, loads more on scroll)
  function installWindowedCatalog() {
    const origRender = window.renderCatalog;
    if (typeof origRender !== 'function' || origRender.__tlmWindowedV249) return;

    const isMobile = () => window.innerWidth <= 900;

    const windowedRender = function() {
      if (!isMobile() || !Array.isArray(window.products) || window.products.length <= 36) {
        return origRender.apply(this, arguments);
      }

      const fullProducts = window.products;
      const limit = window.__tlmStorefrontVisibleLimit || 24;

      // Only slice when viewing unfiltered 'All' catalog with empty search
      const searchVal = (document.getElementById('searchInput')?.value || '').trim();
      const catVal = typeof selectedCategory !== 'undefined' ? selectedCategory : 'All';
      const priceVal = window.currentPriceRangeFilter || 'all';

      if (!searchVal && catVal === 'All' && priceVal === 'all' && fullProducts.length > limit) {
        window.products = fullProducts.slice(0, limit);
        try {
          return origRender.apply(this, arguments);
        } finally {
          window.products = fullProducts;
        }
      }

      return origRender.apply(this, arguments);
    };

    windowedRender.__tlmWindowedV249 = true;
    window.renderCatalog = windowedRender;

    // Automatically expand visible limit smoothly when user scrolls near bottom
    let scrollTicking = false;
    window.addEventListener('scroll', () => {
      if (scrollTicking || !isMobile()) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        scrollTicking = false;
        const totalLen = Array.isArray(window.products) ? window.products.length : 0;
        const curLimit = window.__tlmStorefrontVisibleLimit || 24;
        if (curLimit < totalLen && (window.innerHeight + window.scrollY) >= (document.body.offsetHeight - 700)) {
          window.__tlmStorefrontVisibleLimit = curLimit + 24;
          window.renderCatalog();
        }
      });
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installWindowedCatalog);
  } else {
    installWindowedCatalog();
  }
  window.addEventListener('load', installWindowedCatalog);
})();
