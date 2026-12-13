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
// UNIFIED SINGLE-PASS CHECKOUT & STICKY FOOTER ENGINE (V244)
// Eliminates all competing overwrites on #stickyCartTotalPrice and #cartTotalPrice.
// ============================================================================
(function() {
  if (window.__tlmUnifiedCheckoutV244) return;
  window.__tlmUnifiedCheckoutV244 = true;

  function normPhone(raw) {
    let d = String(raw || '').replace(/[^0-9]/g, '');
    if (d.startsWith('959')) d = '0' + d.slice(2);
    return d;
  }

  function isVipEnabled() {
    if (typeof window.tlmIsVipSystemEnabled === 'function') return window.tlmIsVipSystemEnabled();
    try {
      const cb = document.getElementById('tlmMasterVipChk') || document.getElementById('vipSystemEnabled');
      if (cb && typeof cb.checked === 'boolean') return cb.checked;
    } catch (_) {}
    return false;
  }

  function getTypedPhone() {
    const el = document.getElementById('custPhone');
    return el ? normPhone(el.value) : '';
  }

  function hasValidVipMember() {
    if (!isVipEnabled()) return false;
    const typed = getTypedPhone();
    if (!typed || typed.length < 7) return false;
    const m = window.tlmActiveMember || window.activeVipMember;
    if (!m || typeof m !== 'object') return false;
    const mp = normPhone(m.phone || m._enteredPhone || '');
    return Boolean(mp && (mp === typed || mp.endsWith(typed.slice(-8)) || typed.endsWith(mp.slice(-8))));
  }

  // Single authoritative calculation of subtotal, discount, deliveryFee, and grandTotal
  window.computeTrueCheckoutTotals = function() {
    const cartArr = Array.isArray(window.cart) ? window.cart : [];
    const subTotal = cartArr.reduce((sum, it) => sum + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);

    // Strip unauthorized VIP discount if VIP is OFF or phone is empty/unmatched
    if (!hasValidVipMember()) {
      window.activeVipMember = null;
      if (typeof currentVipStatus === 'object' && currentVipStatus) {
        currentVipStatus.discountAmount = 0;
        currentVipStatus.isFreeDelivery = false;
        currentVipStatus.isVip = false;
      }
      document.querySelectorAll('#vipTierProgressBanner, #checkoutVipBanner, .vip-tier-banner').forEach(el => {
        el.style.display = 'none';
      });
    }

    const promoDisc = Number(typeof currentAppliedDiscount !== 'undefined' ? currentAppliedDiscount : (window.currentAppliedDiscount || 0)) || 0;
    const vipDisc = hasValidVipMember() ? (Number(typeof currentVipStatus !== 'undefined' && currentVipStatus?.discountAmount) || 0) : 0;
    const ptsDisc = Number(typeof currentRedeemedPointsDiscount !== 'undefined' ? currentRedeemedPointsDiscount : 0) || 0;
    const totalDiscount = promoDisc + vipDisc + ptsDisc;

    // Determine exact delivery fee from active selection
    const isTaxi = Boolean(window._isTaxiDeliverySelected);
    const vipFreeDeli = Boolean(hasValidVipMember() && typeof currentVipStatus !== 'undefined' && currentVipStatus?.isFreeDelivery);
    const isDeliCoupon = (window.currentAppliedCouponCategory === 'deli') ||
      (typeof window.currentAppliedCouponCode === 'string' && /^(DE|FREEDELI)/i.test(window.currentAppliedCouponCode.trim()));

    let rawDeli = 0;
    if (!isTaxi) {
      const curFee = Number(typeof currentDeliveryFee !== 'undefined' ? currentDeliveryFee : 0) || 0;
      const rawStored = Number(window._rawSelectedDeliFee || 0) || 0;
      rawDeli = curFee > 0 ? curFee : rawStored;
    }

    const actualDeli = (subTotal <= 0 || isTaxi || vipFreeDeli || isDeliCoupon) ? 0 : rawDeli;
    const grandTotal = subTotal <= 0 ? 0 : Math.max(0, subTotal - totalDiscount) + actualDeli;

    // Synchronize all global fee/total variables so every module reads the exact same number
    if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = actualDeli;
    window.currentDeliveryFee = actualDeli;
    window.selectedDeliveryFee = actualDeli;
    window.deliFee = actualDeli;
    window.deliveryFee = actualDeli;
    window.currentCheckoutTotalAmount = grandTotal;

    return { subTotal, totalDiscount, actualDeli, grandTotal, isTaxi, vipFreeDeli, isDeliCoupon };
  };

  window.renderUnifiedCheckoutDisplays = function() {
    const { subTotal, totalDiscount, actualDeli, grandTotal, isTaxi, vipFreeDeli, isDeliCoupon } = window.computeTrueCheckoutTotals();
    const townVal = (document.getElementById('custTownshipInput')?.value || '').trim();

    const subEl = document.getElementById('cartSubTotal');
    if (subEl) subEl.innerText = subTotal.toLocaleString() + ' Ks';

    const discEl = document.getElementById('cartDiscountText');
    if (discEl) discEl.innerText = '- ' + totalDiscount.toLocaleString() + ' Ks';

    const feeEl = document.getElementById('cartDeliveryFeeText');
    if (feeEl) {
      if (isTaxi && townVal) {
        feeEl.innerHTML = '<span style="color:#38bdf8;font-weight:700;">Taxi ခ ကျသင့်ငွေအတိုင်း</span>';
      } else if ((vipFreeDeli || isDeliCoupon) && townVal) {
        feeEl.innerHTML = '<span style="color:#10b981;font-weight:700;">0 Ks (Free Deli)</span>';
      } else {
        feeEl.innerText = actualDeli.toLocaleString() + ' Ks';
      }
    }

    const exactMmk = grandTotal.toLocaleString() + ' MMK';
    const totalEl = document.getElementById('cartTotalPrice');
    if (totalEl && totalEl.innerText !== exactMmk) totalEl.innerText = exactMmk;

    const stickyTotEl = document.getElementById('stickyCartTotalPrice');
    if (stickyTotEl && stickyTotEl.innerText !== exactMmk) stickyTotEl.innerText = exactMmk;

    const stickyBadgeEl = document.getElementById('stickyDeliBadge');
    if (stickyBadgeEl) {
      if (!townVal) {
        stickyBadgeEl.innerText = '(မြို့နယ် ရွေးပါ)';
        stickyBadgeEl.style.color = '#f59e0b';
      } else if (isTaxi) {
        stickyBadgeEl.innerText = '(Taxi ခ သီးသန့်)';
        stickyBadgeEl.style.color = '#38bdf8';
      } else {
        stickyBadgeEl.innerText = '(Deli ပါပြီး)';
        stickyBadgeEl.style.color = '#10b981';
      }
    }
  };

  // Override all competing display sync functions to point cleanly to renderUnifiedCheckoutDisplays
  window.syncStickyCheckoutFooter = window.renderUnifiedCheckoutDisplays;
  window.syncAllCheckoutDisplays = window.renderUnifiedCheckoutDisplays;

  // Guard #stickyCartTotalPrice and #cartTotalPrice against any external script overwriting them with subtotal-only
  function attachStickyTotalLock() {
    ['stickyCartTotalPrice', 'cartTotalPrice'].forEach(id => {
      const el = document.getElementById(id);
      if (!el || el.__tlmLockedV244) return;
      el.__tlmLockedV244 = true;
      let locking = false;
      const obs = new MutationObserver(() => {
        if (locking) return;
        const { grandTotal } = window.computeTrueCheckoutTotals();
        const expected = grandTotal.toLocaleString() + ' MMK';
        if (el.innerText.trim() !== expected) {
          locking = true;
          el.innerText = expected;
          locking = false;
        }
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  // Wrap computeUnifiedCheckoutTotals so /api/orders payload uses the exact same grandTotal & deliveryFee
  function bindOrderTotalsHook() {
    const orig = window.computeUnifiedCheckoutTotals;
    if (typeof orig === 'function' && !orig.__tlmV244Bound) {
      const wrapped = function() {
        const res = orig.apply(this, arguments);
        const { subTotal, totalDiscount, actualDeli, grandTotal } = window.computeTrueCheckoutTotals();
        if (res && typeof res === 'object') {
          res.sub = subTotal;
          res.discount = totalDiscount;
          res.rawDeli = actualDeli;
          res.isFreeDeli = actualDeli === 0;
          res.freeDeliTarget = 0;
          res.grandTotal = grandTotal;
        }
        return res;
      };
      wrapped.__tlmV244Bound = true;
      window.computeUnifiedCheckoutTotals = wrapped;
    }
  }

  function initV244() {
    window.syncStickyCheckoutFooter = window.renderUnifiedCheckoutDisplays;
    window.syncAllCheckoutDisplays = window.renderUnifiedCheckoutDisplays;
    attachStickyTotalLock();
    bindOrderTotalsHook();
    window.renderUnifiedCheckoutDisplays();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initV244);
  } else {
    initV244();
  }
  window.addEventListener('load', initV244);
  setTimeout(initV244, 200);
})();
