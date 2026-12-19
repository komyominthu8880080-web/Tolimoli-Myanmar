// === TLM UNIFIED BACK STACK GUARD (20261219v11) ===
(function () {
  function isShown(el) {
    if (!el) return false;
    const st = getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
  }

  function closeModalSafe(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (typeof window.closeModal === 'function') {
      try { window.closeModal(id); } catch (e) {}
    }
    el.classList.remove('active', 'open');
    el.style.display = 'none';
  }

  // Run BEFORE every other popstate listener (capture: true at top of ui-shell.js)
  window.addEventListener('popstate', function (e) {
    // customer-nav.js closes exactly one screen per Back. This older ladder
    // closed the product detail whenever it was visible and jumped to Main Menu.
    if (window.__tlmStepNav) return;
    // 1. Custom fullscreen video lightbox
    const vlb = document.getElementById('tlmVideoLightbox');
    if (vlb && vlb.style.display === 'flex') {
      vlb.style.display = 'none';
      const body = document.getElementById('tlmVideoLbBody');
      if (body) body.innerHTML = '';
      e.stopImmediatePropagation();
      return;
    }

    // 2. Gallery 1688 lightbox
    const lb = document.getElementById('tlmLuxLightbox');
    if (lb && (lb.classList.contains('open') || (Date.now() - (window.__tlmLbOpenAt || 0) < 350))) {
      lb.classList.remove('open');
      const box = lb.querySelector('#tlmLbContent');
      if (box) box.innerHTML = '';
      window.__tlmLastLbClose = Date.now();
      e.stopImmediatePropagation();
      return;
    }

    // 3. Discreet Live Support Chat modal
    const chat = document.getElementById('liveChatModal');
    if (isShown(chat)) {
      closeModalSafe('liveChatModal');
      e.stopImmediatePropagation();
      return;
    }

    // 4. "ဆိုင်ရှင်ထံ မေးမြန်းရန်" inquiry choice modal
    const inq = document.getElementById('tlmChatInquiryModal');
    if (isShown(inq)) {
      if (typeof window.tlmCloseChatInquiry === 'function') {
        try { window.tlmCloseChatInquiry(); } catch (err) {}
      }
      inq.classList.remove('active', 'open');
      inq.style.setProperty('display', 'none', 'important');
      e.stopImmediatePropagation();
      return;
    }

    // 5. Product Detail modal (closes last, returning to Main Menu)
    const pd = document.getElementById('productDetailModal');
    if (isShown(pd)) {
      if (typeof window.tlmStopAllVideos === 'function') window.tlmStopAllVideos(pd);
      closeModalSafe('productDetailModal');
      e.stopImmediatePropagation();
      return;
    }
  }, true);

  // Push history layer when opening Inquiry modal, Live Chat, or Fullscreen Video
  document.addEventListener('click', function (e) {
    if (window.__tlmStepNav) return;
    // Do not push a history entry for the product chat chooser. That extra
    // entry was popped by the very next close and shut Live Chat immediately.
    if (e.target.closest('.tlm-zoom-hint, .tlm-video-expand-btn, [onclick*="openLightbox"]')) {
      try { history.pushState({ tlmLayer: 'lightbox' }, ''); } catch (err) {}
    }
  }, true);
})();

window.__tlmLbOpenAt = 0;
document.addEventListener('click', (e) => {
  if (e.target.closest('#detailMediaContainer img, .tlm-zoom-hint')) {
    window.__tlmLbOpenAt = Date.now();
  }
}, true);
(function () {
  const stateStack = [];
  let toastTimer = null;

  // Toast helper
  window.tlmShowToast = function (msg) {
    let el = document.getElementById('tlmToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tlmToast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  };

  // Stop & mute all videos completely
  window.tlmStopAllVideos = function (root) {
    const scope = root || document;
    scope.querySelectorAll('video').forEach((v) => {
      try {
        v.pause();
        v.muted = true;
        v.currentTime = 0;
      } catch (_) {}
    });
  };

  // History-aware Back Navigation
  window.tlmPushOverlay = function (name, closeFn) {
    if (window.__tlmStepNav && typeof window.__tlmNavSync === 'function') {
      window.__tlmNavSync();
      return;
    }
    stateStack.push({ name, closeFn });
    try {
      history.pushState({ tlmOverlay: name, depth: stateStack.length }, '');
    } catch (_) {}
  };

  window.tlmCloseTopOverlay = function () {
    const top = stateStack.pop();
    if (top && typeof top.closeFn === 'function') {
      top.closeFn(true);
    }
    window.tlmStopAllVideos();
  };

  window.addEventListener('popstate', (e) => {
    if (window.__tlmStepNav) return;
    const lb = document.getElementById('tlmLuxLightbox');
    if (lb && (lb.classList.contains('open') || (Date.now() - (window.__tlmLbOpenAt || 0) < 350))) {
      lb.classList.remove('open');
      const box = lb.querySelector('#tlmLbContent');
      if (box) box.innerHTML = '';
      window.__tlmLastLbClose = Date.now();
      e.stopImmediatePropagation();
      return;
    }
    if (Date.now() - (window.__tlmLastLbClose || 0) < 400) {
      e.stopImmediatePropagation();
      return;
    }
    if (stateStack.length > 0) {
      e.stopImmediatePropagation();
      window.tlmCloseTopOverlay();
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stateStack.length > 0) {
      history.back();
    }
  });

  // Search Overlay
  window.tlmOpenSearchOverlay = function () {
    const ov = document.getElementById('tlmSearchOverlay');
    const bd = document.getElementById('tlmSearchBackdrop');
    if (!ov || !bd) return;
    if (ov.classList.contains('open')) {
      window.tlmCloseSearchOverlay();
      return;
    }
    ov.classList.add('open');
    bd.classList.add('open');
    const input = document.getElementById('tlmOverlaySearchInput');
    if (input) {
      clearTimeout(window.__tlmSearchFocusTimer);
      window.__tlmSearchFocusTimer = setTimeout(() => {
        if (ov.classList.contains('open')) input.focus();
      }, 80);
    }
    window.tlmPushOverlay('search', window.tlmCloseSearchOverlay);
  };

  window.tlmOpenArticlesFromSearch = function () {
    clearTimeout(window.__tlmSearchFocusTimer);
    const input = document.getElementById('tlmOverlaySearchInput');
    if (input) input.blur();
    const list = document.getElementById('knowledgeListModal');
    if (list && typeof window.__tlmNavSwapLayer === 'function' && window.__tlmNavSwapLayer('tlmSearchOverlay', list)) {
      if (typeof openKnowledgeBaseModal === 'function') openKnowledgeBaseModal();
      return;
    }
    window.tlmCloseSearchOverlay();
    if (typeof openKnowledgeBaseModal === 'function') openKnowledgeBaseModal();
  };

  window.tlmCloseSearchOverlay = function (fromPop) {
    clearTimeout(window.__tlmSearchFocusTimer);
    const ov = document.getElementById('tlmSearchOverlay');
    const bd = document.getElementById('tlmSearchBackdrop');
    if (ov) ov.classList.remove('open');
    if (bd) bd.classList.remove('open');
    const input = document.getElementById('tlmOverlaySearchInput');
    if (input) input.blur();
    if (!fromPop && stateStack[stateStack.length - 1]?.name === 'search') {
      stateStack.pop();
    }
  };

  // Menu Drawer
  window.tlmOpenMenuDrawer = function () {
    const dr = document.getElementById('tlmMenuDrawer');
    const bd = document.getElementById('tlmDrawerBackdrop');
    if (!dr || !bd) return;
    dr.classList.add('open');
    bd.classList.add('open');
    window.tlmPushOverlay('drawer', window.tlmCloseMenuDrawer);
  };

  window.tlmCloseMenuDrawer = function (fromPop) {
    const dr = document.getElementById('tlmMenuDrawer');
    const bd = document.getElementById('tlmDrawerBackdrop');
    if (dr) dr.classList.remove('open');
    if (bd) bd.classList.remove('open');
    if (!fromPop && stateStack[stateStack.length - 1]?.name === 'drawer') {
      stateStack.pop();
    }
  };

  // Privacy Blur Toggle — tab title and favicon stay neutral while it is on.
  const TLM_PRIVACY_TITLE = 'PS Online';
  const TLM_PRIVACY_KEY = 'tlm_privacy_blur';
  const TLM_NEUTRAL_FAVICON = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#334155"/><circle cx="16" cy="16" r="5.5" fill="#e2e8f0"/></svg>'
  );

  function tlmIconLinks() {
    return Array.from(document.querySelectorAll('link[rel*="icon"]'));
  }

  window.__tlmApplyPrivacyBrand = function (on) {
    if (!window.__tlmOriginalTitle) window.__tlmOriginalTitle = document.title;
    if (on) {
      document.title = TLM_PRIVACY_TITLE;
      tlmIconLinks().forEach((link) => {
        if (!link.dataset.tlmOrigHref) link.dataset.tlmOrigHref = link.getAttribute('href') || '';
        link.setAttribute('href', TLM_NEUTRAL_FAVICON);
        link.setAttribute('type', 'image/svg+xml');
      });
      return;
    }
    document.title = window.__tlmOriginalTitle;
    tlmIconLinks().forEach((link) => {
      if (link.dataset.tlmOrigHref) {
        link.setAttribute('href', link.dataset.tlmOrigHref);
        if (/\.png($|\?)/i.test(link.dataset.tlmOrigHref)) link.setAttribute('type', 'image/png');
      }
    });
  };

  function tlmRestorePrivacyFromStorage() {
    let on = false;
    try { on = localStorage.getItem(TLM_PRIVACY_KEY) === '1'; } catch (err) {}
    if (!on || !document.body) return;
    document.body.classList.add('tlm-privacy-blur');
    const btn = document.getElementById('tlmBtnPrivacy');
    if (btn) btn.classList.add('active');
    window.__tlmApplyPrivacyBrand(true);
  }

  window.tlmTogglePrivacy = function () {
    const active = document.body.classList.toggle('tlm-privacy-blur');
    const btn = document.getElementById('tlmBtnPrivacy');
    if (btn) btn.classList.toggle('active', active);
    try { localStorage.setItem(TLM_PRIVACY_KEY, active ? '1' : '0'); } catch (err) {}
    window.__tlmApplyPrivacyBrand(active);
    window.tlmShowToast(active ? 'Privacy Mode ဖွင့်လိုက်ပါပြီ' : 'Privacy Mode ပိတ်လိုက်ပါပြီ');
  };

  tlmRestorePrivacyFromStorage();

  // Quick Exit (replaces history so Back cannot return)
  window.tlmQuickExit = function () {
    window.tlmStopAllVideos();
    window.location.replace('https://www.google.com');
  };

  // Cart Badge Bounce
  window.tlmBumpCartBadge = function () {
    const b = document.getElementById('tlmCartBadge');
    if (!b) return;
    b.classList.remove('bump');
    void b.offsetWidth;
    b.classList.add('bump');
  };

  // Scroll To Top + Offline Banner
  document.addEventListener('DOMContentLoaded', () => {
    const topBtn = document.getElementById('tlmScrollTopBtn');
    if (topBtn) {
      window.addEventListener('scroll', () => {
        topBtn.classList.toggle('show', window.scrollY > 360);
      }, { passive: true });
      topBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    const offlineBar = document.getElementById('tlmOfflineBar');
    if (offlineBar) {
      const syncNet = () => offlineBar.classList.toggle('show', !navigator.onLine);
      window.addEventListener('online', syncNet);
      window.addEventListener('offline', syncNet);
      syncNet();
    }
  });
})();

// === TLM DETAIL TABS & CHAT INQUIRY ===
(function () {
  window.__tlmLastLbClose = 0;

  document.addEventListener('click', (e) => {
    if (e.target.closest('#tlmLbClose') || e.target.id === 'tlmLuxLightbox') {
      window.__tlmLastLbClose = Date.now();
    }
  }, true);

  window.tlmOpenChatInquiry = function () {
    const _inqEl = document.getElementById('tlmChatInquiryModal');
    if (_inqEl) { _inqEl.style.removeProperty('display'); }
    const titleEl = document.getElementById('detailTitle');
    const skuEl = document.getElementById('detailSku');
    const priceEl = document.getElementById('detailPrice');
    const tTitle = titleEl ? titleEl.textContent.trim() : 'Tolimoli Myanmar';
    const tSku = skuEl ? skuEl.textContent.trim() : '';
    const tPrice = priceEl ? priceEl.textContent.trim() : '';
    const m = document.getElementById('tlmChatInquiryModal');
    if (!m) return;
    document.getElementById('tlmInqTitle').textContent = tTitle + (tSku ? ' • ' + tSku : '');
    document.getElementById('tlmInqPrice').textContent = tPrice;
    m.dataset.copyText = tTitle + (tSku ? ' (' + tSku + ')' : '') + (tPrice ? ' - ' + tPrice : '');
    m.classList.add('open', 'active');
    m.style.setProperty('display', 'flex', 'important');
    if (typeof window.tlmPushOverlay === 'function') {
      window.tlmPushOverlay('chatInquiry', () => m.classList.remove('open'));
    }
  };

  window.tlmCloseChatInquiry = function () {
    const m = document.getElementById('tlmChatInquiryModal');
    if (m) {
      m.classList.remove('open', 'active');
      m.style.setProperty('display', 'none', 'important');
    }
  };

  window.tlmInquiryLiveChat = function () {
    const live = document.getElementById('liveChatModal');
    const swapped = live && typeof window.__tlmNavSwapLayer === 'function'
      && window.__tlmNavSwapLayer('tlmChatInquiryModal', live);
    if (swapped) {
      if (typeof inquireProductInLiveChat === 'function') inquireProductInLiveChat();
      else if (typeof openModal === 'function') openModal('liveChatModal');
      return;
    }
    // No chooser step to reuse. Let that close finish before opening chat,
    // so its history.back() cannot pop the chat entry.
    window.tlmCloseChatInquiry();
    setTimeout(function () {
      if (typeof inquireProductInLiveChat === 'function') inquireProductInLiveChat();
      else if (typeof openModal === 'function') openModal('liveChatModal');
    }, 60);
  };

  window.tlmInquiryTelegram = function () {
    const m = document.getElementById('tlmChatInquiryModal');
    const txt = (m && m.dataset.copyText) ? m.dataset.copyText : '';
    if (txt && navigator.clipboard) {
      navigator.clipboard.writeText(txt).catch(() => {});
    }
    if (typeof window.tlmShowToast === 'function') {
      window.tlmShowToast('ပစ္စည်းအချက်အလက် Copy ကူးပြီးပါပြီ');
    }
    window.open('https://t.me/tolimolimyanmar', '_blank', 'noopener,noreferrer');
  };

  window.tlmInquiryViber = function () {
    const m = document.getElementById('tlmChatInquiryModal');
    const txt = encodeURIComponent((m && m.dataset.copyText) ? m.dataset.copyText : 'Tolimoli Myanmar');
    window.location.href = 'viber://chat?number=%2B959768124433&draft=' + txt;
  };

  window.tlmSwitchDetailTab = function (tab) {
    document.querySelectorAll('.tlm-detail-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    const descPane = document.getElementById('tlmPaneInfo');
    const revPane = document.getElementById('tlmPaneReviews');
    const relPane = document.getElementById('tlmPaneRelated');
    if (descPane) descPane.style.display = tab === 'info' ? 'block' : 'none';
    if (revPane) revPane.style.display = tab === 'reviews' ? 'block' : 'none';
    if (relPane) relPane.style.display = tab === 'related' ? 'block' : 'none';
  };

  document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('productDetailModal');
    const body = modal ? modal.querySelector('.detail-scrollable-body') : null;
    if (!body || document.getElementById('tlmDetailTabs')) return;

    const tabs = document.createElement('div');
    tabs.id = 'tlmDetailTabs';
    tabs.className = 'tlm-detail-tabs';
    tabs.innerHTML =
      '<button type="button" class="tlm-detail-tab-btn active" data-tab="info" onclick="tlmSwitchDetailTab(\'info\')">အသေးစိတ်</button>' +
      '<button type="button" class="tlm-detail-tab-btn" data-tab="reviews" onclick="tlmSwitchDetailTab(\'reviews\')">Reviews</button>' +
      '<button type="button" class="tlm-detail-tab-btn" data-tab="related" onclick="tlmSwitchDetailTab(\'related\')">ဆက်စပ်ပစ္စည်း</button>';

    const paneInfo = document.createElement('div');
    paneInfo.id = 'tlmPaneInfo';
    paneInfo.innerHTML =
      '<div class="tlm-detail-info-card">🛡️ <b>100% လျှို့ဝှက်ထုပ်ပိုးမှု:</b> အပြင်မှ ကြည့်ရင် ပစ္စည်းအမည်နှင့် ဆိုင်အမည် လုံးဝ မပါဝင်ပါ။</div>' +
      '<div class="tlm-detail-info-card">🚚 <b>အမြန်ပို့ဆောင်ရေး (COD):</b> ရန်ကုန်နှင့် မန္တလေး အိမ်အရောက် ငွေချေစနစ်ဖြင့် မှာယူနိုင်ပါသည်။</div>';

    const paneReviews = document.createElement('div');
    paneReviews.id = 'tlmPaneReviews';
    paneReviews.style.display = 'none';

    const paneRelated = document.createElement('div');
    paneRelated.id = 'tlmPaneRelated';
    paneRelated.style.display = 'none';

    const desc = document.getElementById('detailDescription');
    const descHead = desc && desc.previousElementSibling && desc.previousElementSibling.tagName === 'H4'
      ? desc.previousElementSibling
      : null;
    if (descHead && !descHead.id) descHead.id = 'detailDescriptionHeading';
    const vid = document.getElementById('detailVideoSection');
    const fbt = document.getElementById('detailFbtBox');
    const cross = document.getElementById('detailCrossSellBox');
    const recommended = document.getElementById('detailRecommendedContainer');
    const revWrap = document.getElementById('detailReviewsContainer')?.closest('div[style]') || document.getElementById('detailReviewsContainer')?.parentElement;

    const socialLinks = document.getElementById('detailSocialLinks');
    if (socialLinks && socialLinks.parentElement === body) {
      socialLinks.after(tabs);
    } else {
      body.appendChild(tabs);
    }
    tabs.after(paneInfo, paneReviews, paneRelated);

    if (descHead) paneInfo.appendChild(descHead);
    if (desc) paneInfo.appendChild(desc);
    const linkedArticles = document.getElementById('detailLinkedArticles');
    if (linkedArticles) paneInfo.appendChild(linkedArticles);
    if (vid) paneInfo.appendChild(vid);
    if (revWrap && revWrap !== body) paneReviews.appendChild(revWrap);
    // One related list lives on the ဆက်စပ်ပစ္စည်း tab, not also under the description.
    if (recommended) paneRelated.appendChild(recommended);
    if (fbt) paneRelated.appendChild(fbt);
    if (cross) paneRelated.appendChild(cross);

    const oldAddBtn = document.getElementById('detailAddToCartBtn');
    const oldAskBtn = body.querySelector('button[onclick*="inquireProductInLiveChat"]');
    if (oldAddBtn) oldAddBtn.style.display = 'none';
    if (oldAskBtn) oldAskBtn.style.display = 'none';

    const content = modal.querySelector('.modal-content');
    if (content && !content.querySelector('.tlm-detail-close-bar')) {
      const bar = document.createElement('div');
      bar.className = 'tlm-detail-close-bar';
      const closeBtn = content.querySelector('.modal-close');
      if (closeBtn) bar.appendChild(closeBtn);
      content.insertBefore(bar, content.firstChild);
    }
    const stickyTop = content ? content.querySelector('.detail-sticky-top') : null;
    if (content && stickyTop && body && !content.querySelector('.tlm-detail-scroller')) {
      const scroller = document.createElement('div');
      scroller.className = 'tlm-detail-scroller';
      content.insertBefore(scroller, stickyTop);
      scroller.appendChild(stickyTop);
      scroller.appendChild(body);
    }
    if (content && !document.getElementById('tlmDetailStickyFooter')) {
      const footer = document.createElement('div');
      footer.id = 'tlmDetailStickyFooter';
      footer.className = 'tlm-detail-sticky-footer';
            footer.innerHTML =
        '<button type="button" class="tlm-sticky-chat-btn" onclick="tlmOpenChatInquiry()"><i class="fas fa-comments"></i> Chat</button>' +
        '<button type="button" class="tlm-sticky-cart-btn" onclick="const b=document.getElementById(\'detailAddToCartBtn\'); if(b && !b.disabled) b.click();"><i class="fas fa-cart-plus"></i> ခြင်းတောင်းထဲထည့်မည်</button>';
      content.appendChild(footer);
    }
  });
})();

(function () {
  function tlmCleanDetailEmptyFields() {
    const ids = ['specLengthBox', 'specWidthBox', 'specGirthBox', 'specWeightBox', 'specExpiryBox'];
    let visibleSpecs = 0;
    ids.forEach((id) => {
      const box = document.getElementById(id);
      if (!box) return;
      const b = box.querySelector('b');
      const txt = b ? b.textContent.trim() : '';
      const empty = !txt || txt === '-' || txt === '0' || txt === '0 cm' || txt === '0 g' || txt === '0g' || txt === 'N/A';
      if (empty) {
        box.style.display = 'none';
      } else {
        box.style.display = '';
        visibleSpecs++;
      }
    });
    const grid = document.getElementById('detailSpecsGrid');
    if (grid) grid.style.display = visibleSpecs > 0 ? '' : 'none';

    const social = document.getElementById('detailSocialLinks');
    if (social) {
      const hasLinks = social.querySelectorAll('a, button').length > 0;
      social.style.display = hasLinks ? 'flex' : 'none';
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('.product-card, [onclick*="openProductDetail"]')) {
      setTimeout(tlmCleanDetailEmptyFields, 180);
      setTimeout(tlmCleanDetailEmptyFields, 500);
    }
  });
})();

// === TLM LIGHTBOX CLOSE GUARD ===
(function () {
  window.addEventListener('load', () => {
    const prevClose = window.closeModal;
    if (typeof prevClose === 'function' && !prevClose.__tlmLbGuarded) {
      const wrapped = function (id) {
        if (window.__tlmStepNav) return prevClose.apply(this, arguments);
        if (id === 'productDetailModal') {
          const lb = document.getElementById('tlmLuxLightbox');
          const lbOpen = lb && lb.classList.contains('open');
          const justClosed = Date.now() - (window.__tlmLastLbClose || 0) < 500;
          if (lbOpen || justClosed) {
            return;
          }
        }
        return prevClose.apply(this, arguments);
      };
      wrapped.__tlmLbGuarded = true;
      window.closeModal = wrapped;
    }
  });
})();

// === TLM PAYMENT COPY + CHECKOUT AUTOSAVE ===
(function () {
  function attachPaymentCopyButtons() {
    const num = '09768124433';
    document.querySelectorAll('#checkoutModal *, #cartModal *').forEach((el) => {
      if (el.children.length === 0 && el.textContent.trim() === num && !el.dataset.tlmCopyAdded) {
        el.dataset.tlmCopyAdded = '1';
        el.style.color = '#f2cc7a';
        el.style.fontWeight = '700';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tlm-copy-pay-btn';
        btn.textContent = 'Copy';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (navigator.clipboard) navigator.clipboard.writeText(num).catch(() => {});
          if (typeof window.tlmShowToast === 'function') window.tlmShowToast('ဖုန်းနံပါတ် Copy ကူးပြီးပါပြီ');
          btn.textContent = 'Copied ✓';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
        });
        if (el.parentElement) el.parentElement.appendChild(btn);
      }
    });
  }

  function initCheckoutAutoSave() {
    const fields = ['custName', 'custPhone', 'custAddress', 'orderName', 'orderPhone', 'orderAddress', 'orderNote'];
    fields.forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.dataset.tlmSavedBound) return;
      el.dataset.tlmSavedBound = '1';
      const saved = localStorage.getItem('tlm_co_' + id);
      if (saved && !el.value) el.value = saved;
      el.addEventListener('input', () => {
        try { localStorage.setItem('tlm_co_' + id, el.value); } catch (e) {}
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    attachPaymentCopyButtons();
    initCheckoutAutoSave();
    setTimeout(attachPaymentCopyButtons, 800);
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[onclick*="cart"], [onclick*="checkout"], .tlm-nav-item, .tlm-sticky-cart-btn')) {
      setTimeout(attachPaymentCopyButtons, 250);
      setTimeout(initCheckoutAutoSave, 250);
    }
  });
})();

// === TLM AUTO-HIDE EMPTY SPECS / SOCIAL / ZERO STOCK (20261219q) ===
(function () {
  function isRealUrl(href) {
    if (!href) return false;
    const h = href.trim();
    if (!h || h === '#' || h.startsWith('javascript:')) return false;
    // Ignore bare homepage placeholders
    if (/^https?:\/\/(www\.)?(facebook|tiktok|youtube|instagram)\.com\/?$/i.test(h)) return false;
    return true;
  }

  function tlmSyncDetailVisibility() {
    // A. Auto-hide empty spec boxes & whole grid
    const specIds = ['specLengthBox', 'specWidthBox', 'specGirthBox', 'specWeightBox', 'specExpiryBox'];
    let visibleSpecs = 0;
    specIds.forEach((id) => {
      const box = document.getElementById(id);
      if (!box) return;
      const b = box.querySelector('b');
      const txt = b ? b.textContent.trim() : '';
      const isEmpty = !txt || /^(-|0|0\s*cm|0\s*g|0\s*mm|n\/a|null|undefined)$/i.test(txt);
      box.style.display = isEmpty ? 'none' : '';
      if (!isEmpty) visibleSpecs++;
    });
    const grid = document.getElementById('detailSpecsGrid');
    if (grid) grid.style.display = visibleSpecs > 0 ? '' : 'none';

    // B. Auto-hide Social Media links without real URL & hide whole section if empty
    const social = document.getElementById('detailSocialLinks');
    if (social) {
      let visibleLinks = 0;
      social.querySelectorAll('a, button').forEach((el) => {
        if (el.tagName === 'A') {
          const ok = isRealUrl(el.getAttribute('href'));
          el.style.display = ok ? '' : 'none';
          if (ok) visibleLinks++;
        } else {
          const oc = el.getAttribute('onclick') || '';
          const matchUrl = oc.match(/https?:\/\/[^'"\s)]+/);
          const ok = matchUrl ? isRealUrl(matchUrl[0]) : true;
          el.style.display = ok ? '' : 'none';
          if (ok) visibleLinks++;
        }
      });
      social.style.display = visibleLinks > 0 ? 'flex' : 'none';
    }

    // C. Auto-hide variant/color rows explicitly marked stock 0 / out of stock
    const colorBox = document.getElementById('detailColorContainer');
    if (colorBox) {
      Array.from(colorBox.children).forEach((row) => {
        const stockAttr = row.getAttribute('data-stock');
        const txt = row.textContent || '';
        const isZeroStock =
          stockAttr === '0' ||
          row.classList.contains('out-of-stock') ||
          /stock\s*[:：]?\s*0\b|ကုန်နေ|ပစ္စည်းကုန်/i.test(txt);
        if (isZeroStock) {
          row.style.display = 'none';
        }
      });
    }
  }

  // Move sticky total footer inside cart/checkout modal as a direct flex child
  function tlmFixCheckoutStickyFooter() {
    ['checkoutModal', 'cartModal'].forEach((mid) => {
      const modal = document.getElementById(mid);
      if (!modal) return;
      const content = modal.querySelector('.modal-content');
      if (!content) return;
      const footer = Array.from(content.querySelectorAll('div, section')).find((el) => {
        const txt = el.textContent || '';
        return txt.includes('အော်ဒါ တင်လိုက်မည်') && el.children.length <= 4;
      });
      if (footer && footer.parentElement !== content) {
        content.appendChild(footer);
        footer.style.position = 'relative';
        footer.style.bottom = 'auto';
        footer.style.flexShrink = '0';
        footer.style.marginTop = 'auto';
        footer.style.background = '#06122c';
        footer.style.borderTop = '1px solid rgba(242, 204, 122, 0.35)';
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('.product-card, [onclick*="openProductDetail"]')) {
      setTimeout(tlmSyncDetailVisibility, 120);
      setTimeout(tlmSyncDetailVisibility, 420);
    }
    if (e.target.closest('[onclick*="cart"], [onclick*="checkout"], .tlm-nav-item, .tlm-sticky-cart-btn')) {
      setTimeout(tlmFixCheckoutStickyFooter, 150);
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(tlmFixCheckoutStickyFooter, 300);
  });
})();

// === TLM RECEIPT + SLIP PREVIEW + NETWORK TOAST (20261219r) ===
(function () {
  // 1. Offline / Online Toast
  function showNetToast(msg, bg) {
    let el = document.getElementById('tlmNetToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tlmNetToast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.background = bg;
    el.style.display = 'block';
    clearTimeout(window.__tlmNetT);
    window.__tlmNetT = setTimeout(() => { el.style.display = 'none'; }, 3200);
  }
  window.addEventListener('offline', () => showNetToast('⚠️ အင်တာနက်လိုင်း မမိပါ', '#b91c1c'));
  window.addEventListener('online', () => showNetToast('✅ အင်တာနက်လိုင်း ပြန်ရပါပြီ', '#059669'));

  // 2. Payment Slip Thumbnail Preview
  function bindSlipPreview() { return;
    document.querySelectorAll('#cartModal input[type="file"], #checkoutModal input[type="file"]').forEach((inp) => {
      if (inp.dataset.tlmSlipBound) return;
      inp.dataset.tlmSlipBound = '1';
      inp.addEventListener('change', () => {
        const file = inp.files && inp.files[0];
        return; let wrap = document.getElementById('tlmSlipPreviewWrap');
        if (!wrap) {
          wrap = document.createElement('div');
          wrap.id = 'tlmSlipPreviewWrap';
          wrap.innerHTML = '<img id="tlmSlipPreviewImg" alt="Slip"><div style="flex:1;font-size:11.5px;color:#e8e0ce;" id="tlmSlipPreviewName"></div><button type="button" id="tlmSlipRemoveBtn" style="background:rgba(239,68,68,0.2);color:#fca5a5;border:1px solid rgba(239,68,68,0.4);border-radius:6px;padding:4px 8px;cursor:pointer;">×</button>';
          inp.parentElement.appendChild(wrap);
        }
        if (!file) { wrap.style.display = 'none'; return; }
        const url = URL.createObjectURL(file);
        document.getElementById('tlmSlipPreviewImg').src = url;
        document.getElementById('tlmSlipPreviewName').textContent = file.name;
        wrap.style.display = 'flex';
        document.getElementById('tlmSlipRemoveBtn').onclick = () => {
          inp.value = '';
          wrap.style.display = 'none';
        };
      });
    });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[onclick*="cart"], [onclick*="checkout"], .tlm-nav-item, .tlm-sticky-cart-btn')) {
      setTimeout(bindSlipPreview, 250);
    }
  });
  document.addEventListener('DOMContentLoaded', bindSlipPreview);

  // 3. Order Receipt / Voucher Preview + Save PNG + Copy Order ID
  function downloadReceiptPng(data) {
    const c = document.createElement('canvas');
    c.width = 720;
    const lines = data.items || [];
    c.height = 380 + lines.length * 42;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#071229';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#f2cc7a';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, c.width - 40, c.height - 40);

    ctx.fillStyle = '#f2cc7a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Tolimoli Myanmar — Order Voucher', 46, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('Order ID: ' + (data.orderId || '-'), 46, 120);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px sans-serif';
    ctx.fillText('Date: ' + new Date().toLocaleString(), 46, 152);

    let y = 205;
    ctx.fillStyle = '#f2cc7a';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('Items:', 46, y);
    y += 32;
    ctx.fillStyle = '#f8f5ec';
    ctx.font = '18px sans-serif';
    lines.forEach((it) => {
      ctx.fillText('- ' + it, 46, y);
      y += 36;
    });

    y += 18;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Delivery Fee: ' + (data.delivery || '0 Ks'), 46, y);
    y += 38;
    ctx.fillStyle = '#f2cc7a';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Total: ' + (data.total || '0 MMK'), 46, y);

    y += 44;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px sans-serif';
    ctx.fillText('100% Discreet Packaging • PS Online / Cosmetics', 46, y);

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'Tolimoli-Order-' + (data.orderId || 'receipt') + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  window.tlmShowOrderReceipt = function (order) {
    const m = document.getElementById('tlmReceiptModal');
    if (!m) return;
    const data = order || {};
    const oid = data.orderId || ('TLM-' + Math.floor(100000 + Math.random() * 900000));
    data.orderId = oid;
    window.__tlmLastReceipt = data;

    document.getElementById('tlmRcptId').textContent = oid;
    document.getElementById('tlmRcptDeli').textContent = data.delivery || '0 Ks';
    document.getElementById('tlmRcptTotal').textContent = data.total || '0 MMK';
    const itemsBox = document.getElementById('tlmRcptItems');
    itemsBox.innerHTML = '';
    (data.items || ['Tolimoli Myanmar Order']).forEach((it) => {
      const r = document.createElement('div');
      r.className = 'tlm-rcpt-row';
      r.textContent = it;
      itemsBox.appendChild(r);
    });
    m.classList.add('open');
    // Attempt auto-save PNG (browser may allow or user can tap Save button)
    try { downloadReceiptPng(data); } catch (e) {}
  };

  window.tlmCopyOrderId = function () {
    const oid = (window.__tlmLastReceipt && window.__tlmLastReceipt.orderId) || document.getElementById('tlmRcptId')?.textContent || '';
    if (oid && navigator.clipboard) navigator.clipboard.writeText(oid).catch(() => {});
    if (typeof window.tlmShowToast === 'function') window.tlmShowToast('Order ID Copy ကူးပြီးပါပြီ');
  };

  window.tlmSaveReceiptNow = function () {
    if (window.__tlmLastReceipt) downloadReceiptPng(window.__tlmLastReceipt);
  };
})();

// === TLM FULL FIXES: SLIP DELEGATION + CART PIN + FULL RECEIPT (20261219s) ===
(function () {
  // A. Delegated Payment Slip Preview (always works regardless of modal timing)
  document.addEventListener('change', (e) => {
    const inp = e.target;
    if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return;
    if (!inp.closest('#cartModal, #checkoutModal')) return;
    const file = inp.files && inp.files[0];
    return; let wrap = document.getElementById('tlmSlipPreviewWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'tlmSlipPreviewWrap';
      wrap.innerHTML =
        '<img id="tlmSlipPreviewImg" alt="Slip">' +
        '<div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;color:#e8e0ce;" id="tlmSlipPreviewName"></div>' +
        '<button type="button" id="tlmSlipRemoveBtn" style="background:rgba(239,68,68,0.22);color:#fca5a5;border:1px solid rgba(239,68,68,0.45);border-radius:6px;padding:4px 9px;cursor:pointer;font-weight:bold;">×</button>';
      inp.parentElement.appendChild(wrap);
    }
    if (!file) {
      wrap.style.display = 'none';
      return;
    }
    const url = URL.createObjectURL(file);
    document.getElementById('tlmSlipPreviewImg').src = url;
    document.getElementById('tlmSlipPreviewName').textContent = file.name;
    wrap.style.display = 'flex';
    document.getElementById('tlmSlipRemoveBtn').onclick = () => {
      inp.value = '';
      wrap.style.display = 'none';
    };
  }, true);

  // B. Pin Cart/Checkout total bar cleanly at bottom without breaking scroll
  function tlmApplyCartEmptyState() {
    const modal = document.getElementById('cartModal');
    const list = document.getElementById('cartItemsList');
    if (!modal || !list) return;
    const empty = !list.querySelector('.cart-item');
    modal.classList.toggle('tlm-cart-is-empty', empty);
    const submit = document.getElementById('btnSubmitOrder');
    if (submit) submit.disabled = empty;
    if (!empty || list.querySelector('.tlm-cart-empty')) return;
    list.innerHTML =
      '<div class="tlm-cart-empty">' +
        '<div class="ico" aria-hidden="true">🛒</div>' +
        '<p>ခြင်းတောင်းထဲတွင် ပစ္စည်းမရှိသေးပါ</p>' +
        '<button type="button" class="btn-gold" onclick="closeModal(\'cartModal\')">ဈေးဝယ်ဆက်မည်</button>' +
      '</div>';
  }

  if (typeof window.renderCartUI === 'function' && !window.renderCartUI.__tlmEmptyWrapped) {
    const origRenderCart = window.renderCartUI;
    const wrappedRenderCart = function () {
      const result = origRenderCart.apply(this, arguments);
      try { tlmApplyCartEmptyState(); } catch (err) {}
      return result;
    };
    wrappedRenderCart.__tlmEmptyWrapped = true;
    if (origRenderCart.__alwaysSyncWrapped) wrappedRenderCart.__alwaysSyncWrapped = true;
    window.renderCartUI = wrappedRenderCart;
  }

  function setupPinnedCartFooter(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    const content = modal.querySelector('.modal-content');
    if (!content) return;

    if (!content.classList.contains('tlm-cart-flex-ready')) {
      const orderBtn = Array.from(content.querySelectorAll('button')).find((b) => {
        const label = b.textContent || '';
        return label.includes('အော်ဒါ တင်လိုက်မည်') || label.includes('ငွေပေးချေရန် ဆက်သွားမည်');
      });
      if (!orderBtn) return;

      let footerBar = orderBtn.parentElement;
      if (footerBar && footerBar.parentElement !== content) {
        // Climb one level if button is nested inside a wrapper row
        if ((footerBar.textContent || '').includes('စုစုပေါင်း') === false && footerBar.parentElement) {
          footerBar = footerBar.parentElement;
        }
      }
      if (!footerBar || footerBar === content) return;

      const scrollBody = document.createElement('div');
      scrollBody.className = 'tlm-cart-scroll-body';

      Array.from(content.childNodes).forEach((node) => {
        if (node === footerBar) return;
        if (node.nodeType === 1 && node.classList && node.classList.contains('modal-close')) return;
        if (node.nodeType === 1 && (node.id === 'tlmCheckoutBackBtn' || node.id === 'checkoutStepIndicator')) return;
        scrollBody.appendChild(node);
      });

      footerBar.classList.add('tlm-cart-pinned-footer');
      footerBar.style.position = 'relative';
      footerBar.style.bottom = 'auto';
      footerBar.style.margin = '0';
      content.appendChild(scrollBody);
      content.appendChild(footerBar);
      content.classList.add('tlm-cart-flex-ready');
    }

    if (!content.querySelector('.tlm-cart-modal-head')) {
      const scrollBody = content.querySelector('.tlm-cart-scroll-body');
      const closeBtn = content.querySelector(':scope > .modal-close') || content.querySelector('.modal-close');
      const title = scrollBody ? scrollBody.querySelector('h3') : null;
      if (scrollBody && (closeBtn || title)) {
        const head = document.createElement('div');
        head.className = 'tlm-cart-modal-head';
        if (title) head.appendChild(title);
        if (closeBtn) head.appendChild(closeBtn);
        content.insertBefore(head, scrollBody);
      }
    }

    const head = content.querySelector('.tlm-cart-modal-head');
    if (head) {
      const back = document.getElementById('tlmCheckoutBackBtn');
      const steps = document.getElementById('checkoutStepIndicator');
      if (back && back.parentElement !== head) head.insertBefore(back, head.firstChild);
      if (steps && steps.parentElement !== head) head.appendChild(steps);
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[onclick*="cart"], [onclick*="checkout"], .tlm-nav-item, .tlm-sticky-cart-btn')) {
      setTimeout(() => {
        setupPinnedCartFooter('cartModal');
        setupPinnedCartFooter('checkoutModal');
      }, 120);
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      setupPinnedCartFooter('cartModal');
      setupPinnedCartFooter('checkoutModal');
      tlmApplyCartEmptyState();
    }, 350);
  });

  // C. Full detailed thermal-style white Voucher PNG matching Tolimoli Myanmar format
  function drawFullVoucherPng(data) {
    const items = Array.isArray(data.items) && data.items.length ? data.items : [{ name: 'Tolimoli Myanmar Order', qty: 1, price: data.subtotal || data.total || '0 Ks' }];
    const rowH = 56;
    const W = 720;
    const H = 610 + items.length * rowH;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('Tolimoli Myanmar', W / 2, 62);
    ctx.fillStyle = '#374151';
    ctx.font = '20px sans-serif';
    ctx.fillText('ဖုန်း: 09-768124433', W / 2, 98);

    const drawDash = (y) => {
      ctx.save();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(36, y);
      ctx.lineTo(W - 36, y);
      ctx.stroke();
      ctx.restore();
    };

    drawDash(124);

    // Meta info
    ctx.textAlign = 'left';
    let y = 162;
    const writeMeta = (label, val) => {
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText(label, 38, y);
      const lw = ctx.measureText(label).width;
      ctx.font = '21px sans-serif';
      ctx.fillStyle = '#1f2937';
      ctx.fillText(' ' + (val || '-'), 38 + lw, y);
      y += 36;
    };
    writeMeta('အော်ဒါအမှတ်:', data.orderId || '-');
    writeMeta('ရက်စွဲ/အချိန်:', data.date || new Date().toLocaleString());
    writeMeta('ဝယ်သူ:', (data.customerName || 'Customer') + (data.customerPhone ? ' (' + data.customerPhone + ')' : ''));
    writeMeta('လိပ်စာ:', data.address || '-');
    writeMeta('ငွေပေးချေမှု:', data.paymentMethod || 'COD');

    drawDash(y - 6);
    y += 32;

    // Table header
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ပစ္စည်း', 38, y);
    ctx.textAlign = 'center';
    ctx.fillText('အရေအတွက်', 500, y);
    ctx.textAlign = 'right';
    ctx.fillText('သင့်ငွေ', W - 38, y);
    y += 14;
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(36, y);
    ctx.lineTo(W - 36, y);
    ctx.stroke();
    y += 34;

    items.forEach((it) => {
      const obj = typeof it === 'string' ? { name: it, qty: '', price: '' } : it;
      ctx.fillStyle = '#111827';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(obj.name || '').slice(0, 38), 38, y);
      ctx.textAlign = 'center';
      ctx.fillText(String(obj.qty ?? ''), 500, y);
      ctx.textAlign = 'right';
      ctx.fillText(String(obj.price ?? ''), W - 38, y);
      y += rowH;
    });

    y -= 10;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#111827';
    ctx.font = '21px sans-serif';
    ctx.fillText('ပစ္စည်းကျသင့်ငွေ: ' + (data.subtotal || data.total || '0 Ks'), W - 38, y);
    y += 34;
    ctx.fillText('ပို့ဆောင်ခ' + (data.deliName ? ' (' + data.deliName + ')' : '') + ': ' + (data.delivery || '0 Ks'), W - 38, y);
    y += 18;
    drawDash(y);
    y += 42;
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('စုစုပေါင်း: ' + (data.total || '0 MMK'), W - 38, y);
    y += 48;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4b5563';
    ctx.font = '19px sans-serif';
    ctx.fillText('Tolimoli Myanmar ကို အားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်', W / 2, y);

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'Tolimoli-Order-' + (data.orderId || 'receipt') + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  window.tlmShowOrderReceipt = function (order) {
    const m = document.getElementById('tlmReceiptModal');
    if (!m) return;
    const data = Object.assign({
      orderId: 'ORD-' + Date.now().toString().slice(-8),
      date: new Date().toLocaleString(),
      customerName: document.getElementById('custName')?.value || document.getElementById('orderName')?.value || '-',
      customerPhone: document.getElementById('custPhone')?.value || document.getElementById('orderPhone')?.value || '',
      address: document.getElementById('custAddress')?.value || document.getElementById('orderAddress')?.value || '-',
      paymentMethod: 'COD',
      subtotal: '0 Ks',
      delivery: '0 Ks',
      total: '0 MMK',
      items: []
    }, order || {});
    window.__tlmLastReceipt = data;

    const card = m.querySelector('.tlm-rcpt-card');
    if (card) {
      card.classList.add('tlm-rcpt-white');
      const itemsHtml = (data.items || []).map((it) => {
        const obj = typeof it === 'string' ? { name: it, qty: '', price: '' } : it;
        return '<div class="tlm-rcpt-row"><span style="flex:1">' + (obj.name || '') + '</span><span style="width:40px;text-align:center">' + (obj.qty ?? '') + '</span><span style="text-align:right;white-space:nowrap">' + (obj.price ?? '') + '</span></div>';
      }).join('');
      card.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
          '<div style="font-size:17px;font-weight:800;color:#000;">Tolimoli Myanmar</div>' +
          '<button type="button" onclick="document.getElementById(\'tlmReceiptModal\').classList.remove(\'open\')" style="background:#f3f4f6;border:none;border-radius:50%;width:28px;height:28px;font-size:16px;cursor:pointer;color:#111;">×</button>' +
        '</div>' +
        '<div style="font-size:11.5px;color:#4b5563;text-align:center;margin-bottom:8px;">ဖုန်း: 09-768124433</div>' +
        '<div class="tlm-rcpt-dashed"></div>' +
        '<div style="font-size:12px;line-height:1.65;color:#111827;">' +
          '<div><b>အော်ဒါအမှတ်:</b> ' + data.orderId + '</div>' +
          '<div><b>ရက်စွဲ/အချိန်:</b> ' + data.date + '</div>' +
          '<div><b>ဝယ်သူ:</b> ' + data.customerName + (data.customerPhone ? ' (' + data.customerPhone + ')' : '') + '</div>' +
          '<div><b>လိပ်စာ:</b> ' + data.address + '</div>' +
          '<div><b>ငွေပေးချေမှု:</b> ' + data.paymentMethod + '</div>' +
        '</div>' +
        '<div class="tlm-rcpt-dashed"></div>' +
        '<div class="tlm-rcpt-row" style="font-weight:700;"><span>ပစ္စည်း</span><span>အရေအတွက်</span><span>သင့်ငွေ</span></div>' +
        itemsHtml +
        '<div style="text-align:right;font-size:12px;margin-top:8px;line-height:1.6;">' +
          '<div>ပစ္စည်းကျသင့်ငွေ: ' + data.subtotal + '</div>' +
          '<div>ပို့ဆောင်ခ: ' + data.delivery + '</div>' +
        '</div>' +
        '<div class="tlm-rcpt-dashed"></div>' +
        '<div style="text-align:right;font-size:16px;font-weight:800;color:#000;">စုစုပေါင်း: ' + data.total + '</div>' +
        '<div style="text-align:center;font-size:11px;color:#6b7280;margin-top:8px;">Tolimoli Myanmar ကို အားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်</div>' +
        '<div class="tlm-rcpt-actions">' +
          '<button type="button" onclick="tlmCopyOrderId()" style="padding:10px;border-radius:10px;border:1px solid #d1d5db;background:#f3f4f6;color:#111;font-weight:700;cursor:pointer;">Copy Order ID</button>' +
          '<button type="button" onclick="tlmSaveReceiptNow()" style="padding:10px;border-radius:10px;border:none;background:#111827;color:#f2cc7a;font-weight:700;cursor:pointer;">Save Voucher</button>' +
        '</div>';
    }
    m.classList.add('open');
    try { drawFullVoucherPng(data); } catch (e) {}
  };

  window.tlmSaveReceiptNow = function () {
    if (window.__tlmLastReceipt) drawFullVoucherPng(window.__tlmLastReceipt);
  };
})();

// === TLM PATCH 20261219t: NAVY VOUCHER + RELIABLE SLIP PREVIEW ===
(function () {
  // A. Universal Payment Slip Thumbnail Preview + × Remove button
  function renderSlipPreview(inp) {
    if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return;
    if (!inp.closest('#cartModal, #checkoutModal, .modal-content')) return;
    const file = inp.files && inp.files[0];
    const parent = inp.parentElement;
    if (!parent) return;

    let wrap = parent.querySelector('.tlm-slip-preview-box');
    if (!file) {
      if (wrap) wrap.remove();
      return;
    }
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'tlm-slip-preview-box';
      wrap.innerHTML =
        '<img class="tlm-slip-thumb" alt="Payment Slip">' +
        '<div class="tlm-slip-fname" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:#f8f5ec;"></div>' +
        '<button type="button" class="tlm-slip-del" aria-label="Remove" style="background:rgba(239,68,68,0.22);color:#fca5a5;border:1px solid rgba(239,68,68,0.5);border-radius:6px;width:28px;height:28px;font-size:16px;line-height:1;cursor:pointer;flex-shrink:0;">×</button>';
      inp.insertAdjacentElement('afterend', wrap);
    }

    const imgEl = wrap.querySelector('.tlm-slip-thumb');
    const nameEl = wrap.querySelector('.tlm-slip-fname');
    const delBtn = wrap.querySelector('.tlm-slip-del');
    nameEl.textContent = file.name;

    if (file.type && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => { imgEl.src = ev.target.result; };
      reader.readAsDataURL(file);
    } else {
      imgEl.style.display = 'none';
    }

    delBtn.onclick = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      inp.value = '';
      wrap.remove();
    };

    setTimeout(() => {
      try { wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }, 80);
  }

  document.addEventListener('change', (e) => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'file') {
      renderSlipPreview(e.target);
    }
  }, true);

  // B. Luxury Navy & Gold full detailed Voucher PNG
  function drawLuxuryVoucherPng(data) {
    const items = Array.isArray(data.items) && data.items.length
      ? data.items
      : [{ name: 'Tolimoli Myanmar Order', qty: 1, price: data.subtotal || data.total || '0 Ks' }];
    const rowH = 54;
    const W = 720;
    const H = 560 + items.length * rowH;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    // Dark navy background + gold double frame
    ctx.fillStyle = '#071229';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#f2cc7a';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    // Header
    ctx.fillStyle = '#f2cc7a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('Tolimoli Myanmar', W / 2, 70);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '20px sans-serif';
    ctx.fillText('ဖုန်း: 09-768124433', W / 2, 106);

    const drawDash = (y) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 204, 122, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(42, y);
      ctx.lineTo(W - 42, y);
      ctx.stroke();
      ctx.restore();
    };

    drawDash(132);

    ctx.textAlign = 'left';
    let y = 170;
    const writeMeta = (label, val) => {
      ctx.fillStyle = '#f2cc7a';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(label, 44, y);
      const lw = ctx.measureText(label).width;
      ctx.fillStyle = '#f8f5ec';
      ctx.font = '20px sans-serif';
      ctx.fillText(' ' + (val || '-'), 44 + lw, y);
      y += 36;
    };
    writeMeta('အော်ဒါအမှတ်:', data.orderId || '-');
    writeMeta('ရက်စွဲ/အချိန်:', data.date || new Date().toLocaleString());
    writeMeta('ဝယ်သူ:', (data.customerName || 'Customer') + (data.customerPhone ? ' (' + data.customerPhone + ')' : ''));
    writeMeta('လိပ်စာ:', data.address || '-');
    writeMeta('ငွေပေးချေမှု:', data.paymentMethod || 'COD');

    drawDash(y - 6);
    y += 32;

    // Table header
    ctx.fillStyle = '#f2cc7a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ပစ္စည်း', 44, y);
    ctx.textAlign = 'center';
    ctx.fillText('အရေအတွက်', 495, y);
    ctx.textAlign = 'right';
    ctx.fillText('သင့်ငွေ', W - 44, y);
    y += 14;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.lineTo(W - 42, y);
    ctx.stroke();
    y += 34;

    items.forEach((it) => {
      const obj = typeof it === 'string' ? { name: it, qty: '', price: '' } : it;
      ctx.fillStyle = '#f8f5ec';
      ctx.font = '19px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(obj.name || '').slice(0, 36), 44, y);
      ctx.textAlign = 'center';
      ctx.fillText(String(obj.qty ?? ''), 495, y);
      ctx.textAlign = 'right';
      ctx.fillText(String(obj.price ?? ''), W - 44, y);
      y += rowH;
    });

    y -= 10;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '20px sans-serif';
    ctx.fillText('ပစ္စည်းကျသင့်ငွေ: ' + (data.subtotal || data.total || '0 Ks'), W - 44, y);
    y += 34;
    ctx.fillText('ပို့ဆောင်ခ' + (data.deliName ? ' (' + data.deliName + ')' : '') + ': ' + (data.delivery || '0 Ks'), W - 44, y);
    y += 18;
    drawDash(y);
    y += 42;
    ctx.fillStyle = '#f2cc7a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('စုစုပေါင်း: ' + (data.total || '0 MMK'), W - 44, y);
    y += 46;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText('Tolimoli Myanmar ကို အားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်', W / 2, y);

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'Tolimoli-Order-' + (data.orderId || 'receipt') + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  window.tlmShowOrderReceipt = function (order) {
    const m = document.getElementById('tlmReceiptModal');
    if (!m) return;
    const data = Object.assign({
      orderId: 'ORD-' + Date.now().toString().slice(-8),
      date: new Date().toLocaleString(),
      customerName: document.getElementById('custName')?.value || document.getElementById('orderName')?.value || '-',
      customerPhone: document.getElementById('custPhone')?.value || document.getElementById('orderPhone')?.value || '',
      address: document.getElementById('custAddress')?.value || document.getElementById('orderAddress')?.value || '-',
      paymentMethod: 'COD',
      subtotal: '0 Ks',
      delivery: '0 Ks',
      total: '0 MMK',
      items: []
    }, order || {});
    window.__tlmLastReceipt = data;

    const card = m.querySelector('.tlm-rcpt-card');
    if (card) {
      card.classList.remove('tlm-rcpt-white');
      card.classList.add('tlm-rcpt-luxury');
      const itemsHtml = (data.items || []).map((it) => {
        const obj = typeof it === 'string' ? { name: it, qty: '', price: '' } : it;
        return '<div class="tlm-rcpt-row"><span style="flex:1">' + (obj.name || '') + '</span><span style="width:40px;text-align:center">' + (obj.qty ?? '') + '</span><span style="text-align:right;white-space:nowrap">' + (obj.price ?? '') + '</span></div>';
      }).join('');
      card.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
          '<div style="font-size:18px;font-weight:800;color:#f2cc7a;">Tolimoli Myanmar</div>' +
          '<button type="button" onclick="document.getElementById(\'tlmReceiptModal\').classList.remove(\'open\')" style="background:rgba(255,255,255,0.1);border:1px solid rgba(242,204,122,0.35);border-radius:50%;width:28px;height:28px;font-size:16px;cursor:pointer;color:#f2cc7a;">×</button>' +
        '</div>' +
        '<div style="font-size:12px;color:#cbd5e1;text-align:center;margin-bottom:6px;">ဖုန်း: 09-768124433</div>' +
        '<div class="tlm-rcpt-dashed"></div>' +
        '<div style="font-size:12.5px;line-height:1.7;color:#f8f5ec;">' +
          '<div><b style="color:#f2cc7a;">အော်ဒါအမှတ်:</b> ' + data.orderId + '</div>' +
          '<div><b style="color:#f2cc7a;">ရက်စွဲ/အချိန်:</b> ' + data.date + '</div>' +
          '<div><b style="color:#f2cc7a;">ဝယ်သူ:</b> ' + data.customerName + (data.customerPhone ? ' (' + data.customerPhone + ')' : '') + '</div>' +
          '<div><b style="color:#f2cc7a;">လိပ်စာ:</b> ' + data.address + '</div>' +
          '<div><b style="color:#f2cc7a;">ငွေပေးချေမှု:</b> ' + data.paymentMethod + '</div>' +
        '</div>' +
        '<div class="tlm-rcpt-dashed"></div>' +
        '<div class="tlm-rcpt-row" style="font-weight:700;color:#f2cc7a;"><span>ပစ္စည်း</span><span>အရေအတွက်</span><span>သင့်ငွေ</span></div>' +
        itemsHtml +
        '<div style="text-align:right;font-size:12.5px;margin-top:8px;line-height:1.6;color:#cbd5e1;">' +
          '<div>ပစ္စည်းကျသင့်ငွေ: ' + data.subtotal + '</div>' +
          '<div>ပို့ဆောင်ခ' + (data.deliName ? ' (' + data.deliName + ')' : '') + ': ' + data.delivery + '</div>' +
        '</div>' +
        '<div class="tlm-rcpt-dashed"></div>' +
        '<div style="text-align:right;font-size:17px;font-weight:800;color:#f2cc7a;">စုစုပေါင်း: ' + data.total + '</div>' +
        '<div style="text-align:center;font-size:11px;color:#94a3b8;margin-top:8px;">Tolimoli Myanmar ကို အားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်</div>' +
        '<div class="tlm-rcpt-actions">' +
          '<button type="button" class="tlm-sticky-chat-btn" onclick="tlmCopyOrderId()">Copy Order ID</button>' +
          '<button type="button" class="tlm-sticky-cart-btn" onclick="tlmSaveReceiptNow()">Save Voucher</button>' +
        '</div>';
    }
    m.classList.add('open');
    try { drawLuxuryVoucherPng(data); } catch (e) {}
  };

  window.tlmSaveReceiptNow = function () {
    if (window.__tlmLastReceipt) drawLuxuryVoucherPng(window.__tlmLastReceipt);
  };
})();

// === TLM LAUNCH POLISH: SLIP COMPRESS + PROMO COLLAPSE + EMPTY STATE (20261219v) ===
(function () {
  // A. Compress Payment Slip images (>250KB) via Canvas before upload
  async function compressSlipFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/') || file.size < 250 * 1024) return file;
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const maxW = 1280;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((blob) => {
            URL.revokeObjectURL(url);
            if (!blob || blob.size >= file.size) return resolve(file);
            const outName = (file.name || 'slip').replace(/\.[^.]+$/, '') + '.jpg';
            resolve(new File([blob], outName, { type: 'image/jpeg', lastModified: Date.now() }));
          }, 'image/jpeg', 0.78);
        } catch (e) {
          URL.revokeObjectURL(url);
          resolve(file);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  document.addEventListener('change', async (e) => {
    const inp = e.target;
    if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file' || inp.dataset.tlmCompressing) return;
    if (!inp.closest('#cartModal, #checkoutModal')) return;
    const f = inp.files && inp.files[0];
    if (!f || !f.type.startsWith('image/') || f.size < 250 * 1024) return;
    try {
      inp.dataset.tlmCompressing = '1';
      const compressed = await compressSlipFile(f);
      if (compressed && compressed !== f && typeof DataTransfer !== 'undefined') {
        const dt = new DataTransfer();
        dt.items.add(compressed);
        inp.files = dt.files;
        if (typeof window.tlmShowToast === 'function') {
          window.tlmShowToast('ပုံအရွယ် ချုံ့ပြီးပါပြီ (' + Math.round(compressed.size / 1024) + ' KB)');
        }
      }
    } finally {
      setTimeout(() => { delete inp.dataset.tlmCompressing; }, 120);
    }
  }, true);

  // B. Collapsible Promo / Coupon Code box
  function setupCollapsiblePromo() {
    const inp = document.getElementById('couponCodeInput');
    if (!inp || inp.dataset.tlmPromoWrapped) return;
    inp.dataset.tlmPromoWrapped = '1';
    const row = inp.parentElement;
    if (!row || row.dataset.tlmPromoRow) return;
    row.dataset.tlmPromoRow = '1';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'tlmPromoToggleBtn';
    toggle.innerHTML = '🎟️ Promo Code ရှိပါသလား? <span style="opacity:0.7;">(နှိပ်ဖွင့်ရန်)</span>';
    toggle.style.cssText = 'background:none;border:none;color:#f2cc7a;font-size:12px;font-weight:700;padding:4px 0;margin-bottom:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;';
    row.parentElement.insertBefore(toggle, row);
    row.style.display = 'none';

    toggle.addEventListener('click', () => {
      const open = row.style.display !== 'none';
      row.style.display = open ? 'none' : 'flex';
      toggle.innerHTML = open
        ? '🎟️ Promo Code ရှိပါသလား? <span style="opacity:0.7;">(နှိပ်ဖွင့်ရန်)</span>'
        : '🎟️ Promo Code ပိတ်ရန် ▲';
      if (!open) setTimeout(() => inp.focus(), 60);
    });
  }

  // C. Empty State Card for #productGrid
  function syncEmptyGridState() {
    const grid = document.getElementById('productGrid');
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll('.product-card')).filter(
      (c) => c.style.display !== 'none'
    );
    let empty = document.getElementById('tlmEmptyGridCard');
    if (cards.length === 0) {
      if (!empty) {
        empty = document.createElement('div');
        empty.id = 'tlmEmptyGridCard';
        empty.style.cssText = 'grid-column:1/-1;text-align:center;padding:38px 18px;border-radius:14px;background:rgba(15,29,60,0.65);border:1px dashed rgba(242,204,122,0.35);color:#cbd5e1;';
        empty.innerHTML = '<div style="font-size:28px;margin-bottom:6px;">🛍️</div><div style="font-size:14px;font-weight:700;color:#f2cc7a;">ပစ္စည်း မရှိသေးပါ</div><div style="font-size:12px;margin-top:4px;opacity:0.8;">အခြား အမျိုးအစား သို့မဟုတ် ရှာဖွေမှုကို ပြောင်းကြည့်ပါ</div>';
        grid.appendChild(empty);
      }
      empty.style.display = 'block';
    } else if (empty) {
      empty.style.display = 'none';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupCollapsiblePromo();
    setTimeout(setupCollapsiblePromo, 500);
    setTimeout(syncEmptyGridState, 900);
    const grid = document.getElementById('productGrid');
    if (grid && typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => {
        clearTimeout(window.__tlmEmptyT);
        window.__tlmEmptyT = setTimeout(syncEmptyGridState, 180);
      }).observe(grid, { childList: true, subtree: false });
    }
  });
})();

// === TLM LAUNCH HARDENING (20261219w) ===
(function () {
  // 1. Submit Lock on 'အော်ဒါ တင်လိုက်မည်' to prevent duplicate orders
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const txt = (btn.textContent || '').trim();
    if (!txt.includes('အော်ဒါ တင်လိုက်မည်')) return;
    if (btn.dataset.tlmSubmitting === '1') {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    btn.dataset.tlmSubmitting = '1';
    const origHtml = btn.innerHTML;
    btn.style.opacity = '0.7';
    btn.style.pointerEvents = 'none';
    btn.innerHTML = '⏳ တင်နေပါသည်...';
    setTimeout(() => {
      btn.dataset.tlmSubmitting = '';
      btn.style.opacity = '';
      btn.style.pointerEvents = '';
      btn.innerHTML = origHtml;
    }, 6000);
  }, true);

  // 2. Inject Telegram & Viber quick-send buttons inside Receipt Voucher Modal
  const origShowReceipt = window.tlmShowOrderReceipt;
  if (typeof origShowReceipt === 'function') {
    window.tlmShowOrderReceipt = function (order) {
      origShowReceipt.apply(this, arguments);
      const modal = document.getElementById('tlmReceiptModal');
      if (!modal) return;
      const card = modal.querySelector('.tlm-rcpt-card');
      if (!card || card.querySelector('.tlm-rcpt-admin-send')) return;
      const oid = (window.__tlmLastReceipt && window.__tlmLastReceipt.orderId) || '';
      const msg = encodeURIComponent('မင်္ဂလာပါ Tolimoli Myanmar\nOrder ID: ' + oid + '\nငွေလွှဲပြေစာ/ဘောင်ချာ ပို့ပေးပါတယ်ခင်ဗျာ။');
      const wrap = document.createElement('div');
      wrap.className = 'tlm-rcpt-admin-send';
      wrap.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;';
      wrap.innerHTML =
        '<a href="https://t.me/tolimolimyanmar?text=' + msg + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:5px;padding:9px;border-radius:10px;background:#0ea5e9;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">✈️ Telegram ပို့ရန်</a>' +
        '<a href="viber://chat?number=%2B959768124433" style="display:flex;align-items:center;justify-content:center;gap:5px;padding:9px;border-radius:10px;background:#7c3aed;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">💬 Viber ပို့ရန်</a>';
      card.appendChild(wrap);
    };
  }

  // 3. Lightweight localStorage product cache helper (reduces repeated downloads)
  window.tlmGetCachedProducts = function () {
    try {
      const raw = localStorage.getItem('tlm_products_cache_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.data) && Date.now() - parsed.ts < 30 * 60 * 1000) {
        return parsed.data;
      }
    } catch (e) {}
    return null;
  };
  window.tlmSetCachedProducts = function (list) {
    try {
      if (Array.isArray(list) && list.length > 0) {
        localStorage.setItem('tlm_products_cache_v1', JSON.stringify({ ts: Date.now(), data: list }));
      }
    } catch (e) {}
  };

  // 4. Graceful Fallback Banner with Retry button if products fail to load / offline
  function checkLoadFallback() {
    const grid = document.getElementById('productGrid');
    if (!grid) return;
    const cards = grid.querySelectorAll('.product-card').length;
    if (cards > 0 || navigator.onLine) return;
    if (document.getElementById('tlmOfflineRetryBox')) return;
    const box = document.createElement('div');
    box.id = 'tlmOfflineRetryBox';
    box.style.cssText = 'grid-column:1/-1;text-align:center;padding:34px 18px;border-radius:14px;background:rgba(15,29,60,0.85);border:1px solid rgba(242,204,122,0.4);color:#f8f5ec;';
    box.innerHTML =
      '<div style="font-size:26px;margin-bottom:6px;">📡</div>' +
      '<div style="font-size:14px;font-weight:700;color:#f2cc7a;">အင်တာနက်လိုင်း မမိသဖြင့် ပစ္စည်းများ မဖွင့်နိုင်သေးပါ</div>' +
      '<button type="button" onclick="location.reload()" style="margin-top:12px;padding:9px 20px;border-radius:999px;border:none;background:#f2cc7a;color:#0b1329;font-weight:700;cursor:pointer;">🔄 ပြန်လည်ကြိုးစားမည်</button>';
    grid.appendChild(box);
  }
  window.addEventListener('DOMContentLoaded', () => setTimeout(checkLoadFallback, 3500));
})();

// === TLM HYBRID VIDEO + LIGHTBOX + ADMIN TRIGGER + SHARE BAR (20261219h) ===
(function () {
  // A. Keep triple-click / logo click Admin Dashboard trigger working
  function bindAdminLogoTrigger() {
    const brandEl =
      document.getElementById('brandLogoTrigger') ||
      document.querySelector('.tlm-brand, .tlm-header-brand, .brand-wrap, #tlmHeader a, .tlm-header img');
    if (!brandEl || brandEl.dataset.tlmAdminBound === '1') return;
    brandEl.dataset.tlmAdminBound = '1';
    brandEl.style.cursor = 'pointer';
    brandEl.setAttribute('title', 'Admin ဝင်ရန် ၃ ချက်နှိပ်ပါ');

    let tapCount = 0;
    let tapTimer = null;
    brandEl.addEventListener('click', (e) => {
      if (typeof window.openAdminPrompt === 'function') {
        e.preventDefault();
        window.openAdminPrompt();
        return;
      }
      tapCount++;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => { tapCount = 0; }, 1200);
      if (tapCount >= 3) {
        tapCount = 0;
        e.preventDefault();
        if (typeof window.openModal === 'function') {
          window.openModal('adminModal');
        } else {
          const m = document.getElementById('adminModal');
          if (m) { m.classList.add('active'); m.style.display = 'flex'; }
        }
      }
    });
  }

  // B. In-site Hybrid Video (Bunny Stream / YouTube iframe / MP4) + Fullscreen Lightbox
  function ensureVideoLightbox() {
    let lb = document.getElementById('tlmVideoLightbox');
    if (lb) return lb;
    lb = document.createElement('div');
    lb.id = 'tlmVideoLightbox';
    lb.style.cssText = 'display:none;position:fixed;inset:0;z-index:99998;background:rgba(2,8,22,0.92);backdrop-filter:blur(6px);align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';
    lb.innerHTML =
      '<div style="position:relative;width:100%;max-width:920px;max-height:88vh;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;border:1px solid rgba(242,204,122,0.45);box-shadow:0 20px 60px rgba(0,0,0,0.75);">' +
        '<div id="tlmVideoLbBody" style="width:100%;height:100%;"></div>' +
        '<button type="button" id="tlmVideoLbClose" aria-label="Close" style="position:absolute;top:10px;right:10px;z-index:5;width:34px;height:34px;border-radius:50%;border:1px solid rgba(242,204,122,0.5);background:rgba(6,18,44,0.88);color:#f2cc7a;font-size:20px;line-height:1;cursor:pointer;">×</button>' +
      '</div>';
    document.body.appendChild(lb);

    const closeLb = () => {
      lb.style.display = 'none';
      const body = document.getElementById('tlmVideoLbBody');
      if (body) body.innerHTML = '';
    };
    lb.addEventListener('click', (e) => {
      if (e.target === lb || e.target.id === 'tlmVideoLbClose') closeLb();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lb.style.display === 'flex') closeLb();
    });
    return lb;
  }

  function openVideoLightbox(src, isDirectVideo) {
    if (!src) return;
    const lb = ensureVideoLightbox();
    const body = document.getElementById('tlmVideoLbBody');
    if (!body) return;
    body.innerHTML = '';
    if (isDirectVideo) {
      const v = document.createElement('video');
      v.src = src;
      v.controls = true;
      v.autoplay = true;
      v.playsInline = true;
      v.style.cssText = 'width:100%;height:100%;object-fit:contain;background:#000;';
      body.appendChild(v);
    } else {
      const ifr = document.createElement('iframe');
      let lbSrc = src;
      if (/youtube\.com\/embed\//i.test(lbSrc) && !/autoplay=/i.test(lbSrc)) {
        lbSrc += (lbSrc.includes('?') ? '&' : '?') + 'autoplay=1&rel=0';
      }
      ifr.src = lbSrc;
      ifr.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
      ifr.allowFullscreen = true;
      ifr.style.cssText = 'width:100%;height:100%;border:none;background:#000;';
      body.appendChild(ifr);
    }
    lb.style.display = 'flex';
  }

  function stopAllDetailMedia() {
    const modal = document.getElementById('productDetailModal');
    if (!modal) return;
    modal.querySelectorAll('video').forEach((v) => {
      try { v.pause(); v.muted = true; v.currentTime = 0; } catch (e) {}
    });
    modal.querySelectorAll('iframe').forEach((ifr) => {
      try {
        const cur = ifr.getAttribute('src') || '';
        if (cur && cur !== 'about:blank') {
          ifr.dataset.tlmLastSrc = cur;
          ifr.setAttribute('src', 'about:blank');
        }
      } catch (e) {}
    });
  }

  function enhanceDetailVideos() {
    const modal = document.getElementById('productDetailModal');
    if (!modal) return;
    const isOpen = modal.classList.contains('active') || modal.style.display === 'flex' || modal.style.display === 'block';
    if (!isOpen) return;

    modal.querySelectorAll('iframe, video').forEach((media) => {
      if (media.closest('#tlmVideoLightbox')) return;
      const isVideoTag = media.tagName === 'VIDEO';
      const parent = media.parentElement;
      if (!parent) return;

      // Ensure container positioning for expand button
      if (getComputedStyle(parent).position === 'static') {
        parent.style.position = 'relative';
      }

      // Autoplay-safe attributes (muted start helps browsers allow autoplay)
      if (isVideoTag) {
        media.playsInline = true;
        media.controls = true;
      } else {
        let src = media.getAttribute('src') || '';
        if (src && src !== 'about:blank') {
          if (/youtube\.com\/embed\//i.test(src) && !/mute=/i.test(src)) {
            src += (src.includes('?') ? '&' : '?') + 'autoplay=1&mute=1&playsinline=1&rel=0';
            media.setAttribute('src', src);
          }
          if (!media.getAttribute('allow')) {
            media.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; picture-in-picture');
          }
          media.dataset.tlmLastSrc = src;
        }
      }

      // Inject sleek "⤢ အကြီးချဲ့" button once per video container
      if (!parent.querySelector('.tlm-video-expand-btn')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tlm-video-expand-btn';
        btn.innerHTML = '⤢ အကြီးချဲ့';
        btn.style.cssText = 'position:absolute;bottom:14px;right:14px;z-index:30;padding:6px 13px;border-radius:999px;border:1px solid rgba(242,204,122,0.55);background:rgba(6,18,44,0.82);color:#f2cc7a;font-size:11px;font-weight:700;cursor:pointer;backdrop-filter:blur(4px);';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const liveSrc = isVideoTag
            ? (media.currentSrc || media.getAttribute('src') || '')
            : (media.dataset.tlmLastSrc || media.getAttribute('src') || '');
          // Pause inline video before opening fullscreen lightbox
          if (isVideoTag) {
            try { media.pause(); } catch (err) {}
          }
          openVideoLightbox(liveSrc, isVideoTag);
        });
        parent.appendChild(btn);
      }
    });
  }

  function watchDetailModal() {
    const modal = document.getElementById('productDetailModal');
    if (!modal || typeof MutationObserver === 'undefined') return;
    new MutationObserver(() => {
      const isOpen = modal.classList.contains('active') || modal.style.display === 'flex' || modal.style.display === 'block';
      if (isOpen) {
        setTimeout(enhanceDetailVideos, 80);
      } else {
        stopAllDetailMedia();
      }
    }).observe(modal, { attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true });
  }

  // C. Clean Share Button ("↗ မျှဝေမည်") with dynamic Category name toast
  function getActiveCategoryName() {
    const active = document.querySelector('.story-cat-item.active, .story-cat-item.selected, .cat-pill.active, [aria-selected="true"]');
    if (active) {
      const label = active.querySelector('.story-cat-name, .story-cat-label, span');
      const raw = (label ? label.textContent : active.textContent || '').replace(/\d+/g, '').trim();
      if (raw && raw.length <= 32) return raw;
    }
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('cat');
    if (!cat || cat === 'all') return 'အားလုံး';
    return cat;
  }

  function copySafe(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  function setupCategoryShareBar() {
    if (document.getElementById('tlmCopyCatLinkBtn')) return true;

    let heading = null;
    const all = document.querySelectorAll('h1,h2,h3,h4,h5,div,span,label,p,b,strong');
    for (const el of all) {
      if (el.closest('#adminModal, #tlmDrawer, .modal-content')) continue;
      const t = (el.textContent || '').trim();
      if (t.length > 0 && t.length <= 28 && (t.includes('အမျိုးအစားများ') || t.includes('Categories'))) {
        const hasChildMatch = Array.from(el.children).some((ch) => {
          const ct = (ch.textContent || '').trim();
          return ct.includes('အမျိုးအစားများ') || ct.includes('Categories');
        });
        if (!hasChildMatch) {
          heading = el;
          break;
        }
      }
    }
    if (!heading || !heading.parentElement) return false;

    const bar = document.createElement('div');
    bar.className = 'tlm-cat-header-bar';
    bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:0 4px 8px;box-sizing:border-box;';

    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.id = 'tlmCopyCatLinkBtn';
    shareBtn.innerHTML = '↗ မျှဝေမည်';
    shareBtn.title = 'လက်ရှိ အမျိုးအစား လင့်ခ်ကို မျှဝေရန် / Copy ကူးရန်';
    shareBtn.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:4px 12px;border-radius:999px;border:1px solid rgba(242,204,122,0.45);background:rgba(15,29,60,0.88);color:#f2cc7a;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;line-height:1.3;';

    shareBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const url = window.location.href;
      const catName = getActiveCategoryName();
      const toastMsg = '"' + catName + '" အမျိုးအစား လင့်ခ် ကူးပြီးပါပြီ';

      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Tolimoli Myanmar — ' + catName,
            text: '"' + catName + '" အမျိုးအစား ပစ္စည်းများ ကြည့်ရှုရန်',
            url: url
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      copySafe(url);
      if (typeof window.tlmShowToast === 'function') {
        window.tlmShowToast(toastMsg);
      }
      shareBtn.innerHTML = '✓ ကူးပြီး';
      setTimeout(() => { shareBtn.innerHTML = '↗ မျှဝေမည်'; }, 1700);
    });

    heading.parentElement.insertBefore(bar, heading);
    bar.appendChild(heading);
    bar.appendChild(shareBtn);
    heading.style.margin = '0';
    return true;
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('.product-card, [onclick*="openProductDetail"], #detailMediaThumbs *')) {
      setTimeout(enhanceDetailVideos, 120);
      setTimeout(enhanceDetailVideos, 420);
    }
    if (e.target.closest('#productDetailModal .modal-close, #productDetailModal [onclick*="closeModal"]')) {
      stopAllDetailMedia();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    bindAdminLogoTrigger();
    watchDetailModal();
    setupCategoryShareBar();
    setTimeout(bindAdminLogoTrigger, 450);
    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      if (setupCategoryShareBar() || tries > 20) clearInterval(iv);
    }, 250);
  });
})();
