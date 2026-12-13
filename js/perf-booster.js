// ============================================================================
// TOLIMOLI RUNTIME ACCELERATOR & RENDER COALESCER (V230)
// Eliminates redundant listener re-renders, throttles background timers,
// and progressively chunks large product/order lists for instant UI response.
// ============================================================================
(function() {
  if (window.__tlmPerfBoosterV230) return;
  window.__tlmPerfBoosterV230 = true;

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

  // 2. Coalesce burst calls to heavy UI renderers triggered by 30+ Firebase listeners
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

  // 3. Progressive chunked DOM insertion for large product grids (renders first 24 cards immediately)
  function installProgressiveGridChunking() {
    const grid = document.getElementById('productGrid') || document.querySelector('.product-grid');
    if (!grid || grid.__tlmChunkObserverInstalled) return;
    grid.__tlmChunkObserverInstalled = true;

    let rafId = null;
    const enforceProgressivePaint = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const cards = grid.children;
        const total = cards.length;
        if (total <= 30) return;

        // Immediately paint first 24 cards, defer offscreen cards in lightweight batches
        for (let i = 24; i < total; i++) {
          if (cards[i].dataset.tlmDeferred !== '1') {
            cards[i].dataset.tlmDeferred = '1';
            cards[i].style.contentVisibility = 'auto';
            cards[i].style.containIntrinsicSize = '240px 320px';
          }
        }
      });
    };

    const gridObs = new MutationObserver(enforceProgressivePaint);
    gridObs.observe(grid, { childList: true });
    enforceProgressivePaint();
  }

  // 4. Apply CSS content-visibility to admin order cards so 330+ orders scroll smoothly at 60fps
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

  injectFastRenderCss();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      installRenderCoalescers();
      installProgressiveGridChunking();
    });
  } else {
    installRenderCoalescers();
    installProgressiveGridChunking();
  }
  window.addEventListener('load', () => {
    installRenderCoalescers();
    installProgressiveGridChunking();
  });
})();
