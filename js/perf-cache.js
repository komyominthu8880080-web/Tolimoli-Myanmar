// === Extracted from script [14] ===
(function initTolimoliPerformanceSuite() {
  if (window._tmPerfSuiteLoaded) return;
  window._tmPerfSuiteLoaded = true;

  // =========================================================
  // ၁။ SMART VERSION CACHE + VERCEL CDN + CHECKOUT STOCK ERROR
  // =========================================================
  const ORIG_FETCH = window.fetch.bind(window);
  const CACHE_KEY_DATA = 'tm_smart_products_cache_v1';
  const CACHE_KEY_VER = 'tm_smart_products_ver_v1';

  async function getRemoteCatalogVersion() {
    try {
      if (typeof fbDb !== 'undefined') {
        const snap = await fbDb.ref('shop_settings/catalogVersion').once('value');
        const v = snap.val();
        if (v) return String(v);
      }
    } catch (e) {}
    return null;
  }

  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    const method = ((init && init.method) || (typeof input === 'object' && input.method) || 'GET').toUpperCase();

    // (က) GET /api/products -> Smart Version Cache + Vercel CDN (?v=...)
    if (method === 'GET' && url.includes('/api/products') && !url.includes('bypassCache=1')) {
      try {
        const remoteVer = await getRemoteCatalogVersion();
        const localVer = localStorage.getItem(CACHE_KEY_VER);
        const localData = localStorage.getItem(CACHE_KEY_DATA);

        // Admin ဘာမှ မပြင်ထားရင် ဖုန်းထဲက Cache ကို 0ms ချက်ချင်းပြန်ပေးမည် (0 MB Bandwidth)
        if (remoteVer && localVer === remoteVer && localData) {
          return new Response(localData, {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'X-TM-Cache': 'HIT' }
          });
        }

        // ဗားရှင်းအသစ်ဖြစ်နေပါက Vercel CDN (?v=...) မှ ၁ စက္ကန့်အတွင်း ဆွဲယူမည်
        const sep = url.includes('?') ? '&' : '?';
        const versionedUrl = remoteVer ? `${url}${sep}v=${encodeURIComponent(remoteVer)}` : url;
        const res = await ORIG_FETCH(versionedUrl, init);

        if (res.ok) {
          const cloneText = await res.clone().text();
          try {
            localStorage.setItem(CACHE_KEY_DATA, cloneText);
            if (remoteVer) localStorage.setItem(CACHE_KEY_VER, remoteVer);
          } catch (storageErr) {
            // localStorage ပြည့်နေပါက ကျော်သွားမည်
          }
        }
        return res;
      } catch (err) {
        return ORIG_FETCH(input, init);
      }
    }

    // (ခ) PUT /api/products -> Admin ပြင်လိုက်တာနဲ့ 0ms ချက်ချင်း Cache Update
    if (method === 'PUT' && url.includes('/api/products')) {
      const res = await ORIG_FETCH(input, init);
      if (res.ok) {
        try {
          const cloned = await res.clone().json();
          if (init && typeof init.body === 'string') {
            localStorage.setItem(CACHE_KEY_DATA, init.body);
          }
          if (cloned && cloned.catalogVersion) {
            localStorage.setItem(CACHE_KEY_VER, String(cloned.catalogVersion));
          }
        } catch (e) {}
      }
      return res;
    }

    // (ဂ) POST /api/orders -> Server Stock စစ်ဆေးမှု 409 (လက်ကျန်မလောက်) ဖြစ်ပါက ရှင်းလင်းစွာ သတိပေးခြင်း
    if (method === 'POST' && url.includes('/api/orders')) {
      const res = await ORIG_FETCH(input, init);
      if (res.status === 409) {
        try {
          const errData = await res.clone().json();
          if (errData && errData.error) {
            if (typeof showToast === 'function') showToast('⚠️ ' + errData.error);
            else alert('⚠️ ' + errData.error);
          }
        } catch (e) {}
      }
      return res;
    }

    return ORIG_FETCH(input, init);
  };

  // =========================================================
  // ၂။ LIVE CHAT BANDWIDTH LIMIT (.limitToLast(30)) + LOAD OLDER
  // =========================================================
  window._tmChatLimit = 30;

  window.renderAdminChatSessionsList = function() {
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('support_chats').off('value');
      fbDb.ref('support_chats')
        .orderByChild('lastUpdate')
        .limitToLast(window._tmChatLimit)
        .on('value', snap => {
          const val = snap.val();
          if (val && typeof val === 'object') {
            window._tmSafeChatsCache = val;
            window._adminChatsCache = val;
            if (typeof _adminChatsCache !== 'undefined') _adminChatsCache = val;
            Object.entries(val).forEach(([sid, sdata]) => {
              if (sdata && sdata.messages && typeof _adminChatMsgsBySession === 'object') {
                _adminChatMsgsBySession[sid] = sdata.messages;
              }
            });
          }
          if (typeof window.fastRenderAdminChatList === 'function') {
            window.fastRenderAdminChatList();
            injectLoadMoreChatsButton();
          }
          if (typeof adminActiveSelectedSession !== 'undefined' && adminActiveSelectedSession && typeof window._renderActiveChatMsgs === 'function') {
            const activeData = (window._tmSafeChatsCache || {})[adminActiveSelectedSession] || {};
            window._renderActiveChatMsgs(activeData.messages || null);
          }
        });
    } else if (typeof window.fastRenderAdminChatList === 'function') {
      window.fastRenderAdminChatList();
    }
  };

  function injectLoadMoreChatsButton() {
    const container = document.getElementById('adminChatSessionsListContainer');
    if (!container || document.getElementById('tmLoadMoreChatsBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'tmLoadMoreChatsBtn';
    btn.type = 'button';
    btn.innerHTML = `<i class="fas fa-history"></i> အဟောင်းများ ထပ်ဆွဲမည် (လက်ရှိ ${window._tmChatLimit} ခု)`;
    btn.style.cssText = `
      width: 100%; margin-top: 8px; padding: 8px; border-radius: 10px;
      background: rgba(255,255,255,0.05); border: 1px dashed rgba(212,175,55,0.4);
      color: #fde047; font-size: 0.74rem; font-weight: 600; cursor: pointer;
    `;
    btn.onclick = () => {
      window._tmChatLimit += 30;
      window.renderAdminChatSessionsList();
      if (typeof showToast === 'function') showToast(`🔄 စကားဝိုင်း ${window._tmChatLimit} ခုအထိ တိုးဆွဲနေပါသည်...`);
    };
    container.appendChild(btn);
  }

  // =========================================================
  // ၃။ ONE-CLICK QUICK REPLIES (📦 မှာယူပုံ / 🚚 Deli / 🔒 လျှို့ဝှက်ထုပ်ပိုးမှု)
  // =========================================================
  const EXTRA_QUICK_REPLIES = [
    {
      label: '📦 မှာယူပုံ',
      text: 'မှာယူလိုပါက ဝယ်ယူမည့် ပစ္စည်းအမည်၊ အမည်၊ ဖုန်းနံပါတ် နှင့် ပို့ဆောင်ရမည့် လိပ်စာအပြည့်အစုံကို ပို့ပေးပါခင်ဗျာ။'
    },
    {
      label: '🚚 Deli နှုန်းထား',
      text: 'ရန်ကုန်မြို့တွင်း Delivery ခ 2,000 Ks မှ 3,000 Ks ဖြစ်ပြီး နယ်မြို့များအတွက် ကားဂိတ်/Royal Express ဖြင့် ပို့ဆောင်ပေးပါတယ်ခင်ဗျာ။'
    },
    {
      label: '🔒 လျှို့ဝှက်ထုပ်ပိုးမှု',
      text: 'ပစ္စည်းအားလုံးကို အပြင်မှ လုံးဝမမြင်နိုင်အောင် 100% လုံခြုံလျှို့ဝှက်စွာ (Discreet Packaging) ထုပ်ပိုးပေးပို့ပေးပါတယ်ခင်ဗျာ။'
    }
  ];

  function injectExtraQuickReplies() {
    const replyInput = document.getElementById('adminChatReplyInput');
    if (!replyInput) return;
    const replyBar = document.getElementById('adminChatReplyBar');
    if (!replyBar) return;

    // လက်ရှိ KBZPay QR ခလုတ်ရှိသော အတန်းကို ရှာခြင်း
    const existingBtn = Array.from(replyBar.parentElement.querySelectorAll('button'))
      .find(b => (b.textContent || '').includes('KBZPay'));
    const toolbar = existingBtn ? existingBtn.parentElement : null;
    if (!toolbar || toolbar.dataset.tmExtraQrAdded === '1') return;

    toolbar.dataset.tmExtraQrAdded = '1';
    toolbar.style.flexWrap = 'wrap';
    toolbar.style.gap = '6px';

    EXTRA_QUICK_REPLIES.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = item.label;
      btn.style.cssText = `
        padding: 4px 10px; border-radius: 999px;
        background: rgba(212, 175, 55, 0.12);
        border: 1px solid rgba(212, 175, 55, 0.35);
        color: #fef08a; font-size: 0.72rem; font-weight: 600; cursor: pointer;
      `;
      btn.onclick = () => {
        replyInput.value = item.text;
        replyInput.focus();
      };
      toolbar.appendChild(btn);
    });
  }

  // =========================================================
  // ၄။ IMAGE AUTO-COMPRESS (Chat နှင့် Admin ပစ္စည်းပုံ 150KB အောက် ချုံ့ခြင်း)
  // =========================================================
  window._tmCompressImageFile = function(file, maxWidth = 1000, quality = 0.72) {
    return new Promise((resolve) => {
      if (!file || !file.type || !file.type.startsWith('image/') || file.size < 160 * 1024) {
        return resolve(file);
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => {
            if (!blob || blob.size >= file.size) return resolve(file);
            const newName = file.name.replace(/\.[^.]+$/, '') + '.webp';
            resolve(new File([blob], newName, { type: 'image/webp', lastModified: Date.now() }));
          }, 'image/webp', quality);
        };
        img.onerror = () => resolve(file);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  };

  // Admin Chat ဓာတ်ပုံရွေးချယ်ချိန် အလိုအလျောက် Compress လုပ်ခြင်း
  const origHandleMedia = window.handleAdminChatMediaChosen;
  if (typeof origHandleMedia === 'function') {
    window.handleAdminChatMediaChosen = async function(e) {
      const file = e && e.target && e.target.files ? e.target.files[0] : null;
      if (file && file.type && file.type.startsWith('image/')) {
        const compressed = await window._tmCompressImageFile(file, 960, 0.72);
        const fakeEvent = { target: { files: [compressed] } };
        return origHandleMedia.call(this, fakeEvent);
      }
      return origHandleMedia.call(this, e);
    };
  }

  // =========================================================
  // ၅။ MOBILE-FRIENDLY ADMIN CHAT CSS + DOM OBSERVER
  // =========================================================
  const style = document.createElement('style');
  style.textContent = `
    @media (max-width: 768px) {
      #adminChatConversationPane {
        min-height: 68vh !important;
      }
      #adminActiveChatMessages {
        max-height: 52vh !important;
      }
    }
  `;
  document.head.appendChild(style);

  // Admin Modal ဖွင့်လာချိန် Quick Replies ခလုတ်များ ထည့်ပေးခြင်း
  const obs = new MutationObserver(() => injectExtraQuickReplies());
  obs.observe(document.body, { childList: true, subtree: true });
  setTimeout(injectExtraQuickReplies, 1500);
})();

// === Extracted from script [15] ===
(function initOrdersInstantCacheSuite() {
  if (window._tmOrdersCacheSuiteLoaded) return;
  window._tmOrdersCacheSuiteLoaded = true;

  const ORDERS_CACHE_KEY = 'tm_orders';
  const MAX_CACHED_ORDERS = 200;
  const PREV_FETCH = window.fetch.bind(window);
  let isSyncingOrders = false;

  // =========================================================
  // ၁။ SYNCING INDICATOR (🔄 အော်ဒါအသစ်များ စစ်ဆေးနေသည်...)
  // =========================================================
  function setOrdersSyncIndicator(show, doneText = '') {
    isSyncingOrders = show;
    let badge = document.getElementById('tmOrdersSyncBadge');

    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'tmOrdersSyncBadge';
      badge.style.cssText = `
        position: fixed; top: 14px; right: 18px; z-index: 999999;
        display: none; align-items: center; gap: 7px;
        padding: 6px 14px; border-radius: 999px;
        background: rgba(15, 23, 42, 0.92);
        border: 1px solid rgba(212, 175, 55, 0.5);
        color: #fde047; font-size: 0.75rem; font-weight: 600;
        box-shadow: 0 6px 20px rgba(0,0,0,0.45);
        backdrop-filter: blur(8px);
      `;
      document.body.appendChild(badge);
    }

    if (show) {
      badge.innerHTML = '🔄 အော်ဒါအသစ်များ စစ်ဆေးနေသည်...';
      badge.style.display = 'inline-flex';
      replaceEmptyTextWithLoading(true);
    } else if (doneText) {
      badge.innerHTML = doneText;
      badge.style.display = 'inline-flex';
      replaceEmptyTextWithLoading(false);
      setTimeout(() => {
        if (!isSyncingOrders) badge.style.display = 'none';
      }, 1800);
    } else {
      badge.style.display = 'none';
      replaceEmptyTextWithLoading(false);
    }
  }

  // Cache မရှိသေးချိန် "အော်ဒါ မရှိသေးပါ" အစား Loading စာသားပြခြင်း
  function replaceEmptyTextWithLoading(loading) {
    const targets = ['အော်ဒါ မရှိသေးပါ', 'ဝယ်ယူသူ မှတ်တမ်း မရှိသေးပါ'];
    const loadingMsg = '🔄 အော်ဒါစာရင်းများ ဆွဲယူနေပါသည်...';
    const nodes = document.querySelectorAll('div, p, td, span');

    nodes.forEach(el => {
      if (el.children.length > 0) return;
      const txt = (el.textContent || '').trim();
      if (loading && targets.includes(txt)) {
        el.dataset.tmOrigEmpty = txt;
        el.textContent = loadingMsg;
        el.style.color = '#fde047';
      } else if (!loading && txt === loadingMsg && el.dataset.tmOrigEmpty) {
        el.textContent = el.dataset.tmOrigEmpty;
        el.style.color = '';
      }
    });
  }

  // =========================================================
  // ၂။ LATEST 200 ORDERS CACHE HELPER (5MB Limit ကာကွယ်ရန်)
  // =========================================================
  function saveTrimmedOrdersCache(list) {
    if (!Array.isArray(list)) return;
    try {
      const trimmed = list.slice(0, MAX_CACHED_ORDERS);
      localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify(trimmed));
    } catch (e) {
      // Storage ပြည့်နေပါက ၁၀၀ ခုအထိ လျှော့သိမ်းမည်
      try {
        localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify(list.slice(0, 100)));
      } catch (e2) {}
    }
  }

  function renderAllOrderViews() {
    if (typeof renderOrdersList === 'function') renderOrdersList();
    if (typeof renderCustomerDirectory === 'function') renderCustomerDirectory();
    if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
    if (typeof renderAnalytics === 'function') renderAnalytics();
  }

  // =========================================================
  // ၃။ INSTANT 0ms HYDRATION + BACKGROUND REFRESH (/api/orders)
  // =========================================================
  function hydrateOrdersFromCache() {
    try {
      const raw = localStorage.getItem(ORDERS_CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        if (Array.isArray(cached) && cached.length > 0) {
          if (typeof orders === 'undefined' || !Array.isArray(orders) || orders.length === 0) {
            window.orders = cached;
            if (typeof orders !== 'undefined') orders = cached;
          }
          renderAllOrderViews();
          return true;
        }
      }
    } catch (e) {}
    return false;
  }

  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    const method = ((init && init.method) || (typeof input === 'object' && input.method) || 'GET').toUpperCase();

    // Admin အော်ဒါစာရင်းအားလုံး ဆွဲယူချိန် (GET /api/orders without ?id=)
    const isAdminOrdersList = method === 'GET' && url.includes('/api/orders') && !url.includes('id=');

    if (isAdminOrdersList) {
      hydrateOrdersFromCache();
      setOrdersSyncIndicator(true);
      try {
        const res = await PREV_FETCH(input, init);
        if (res.ok) {
          const data = await res.clone().json();
          if (Array.isArray(data)) {
            window.orders = data;
            if (typeof orders !== 'undefined') orders = data;
            saveTrimmedOrdersCache(data);
            renderAllOrderViews();
          }
          setOrdersSyncIndicator(false, '✅ အော်ဒါစာရင်း အပ်ဒိတ်ပြီးပါပြီ');
        } else {
          setOrdersSyncIndicator(false);
        }
        return res;
      } catch (err) {
        setOrdersSyncIndicator(false);
        throw err;
      }
    }

    return PREV_FETCH(input, init);
  };

  // Orders / Customers Tab နှိပ်လိုက်တာနဲ့ 0ms Cache ချက်ချင်းပြပေးခြင်း
  document.addEventListener('click', (e) => {
    const txt = (e.target && e.target.textContent ? e.target.textContent : '').trim();
    if (txt.includes('Orders & COD') || txt.includes('Customers')) {
      hydrateOrdersFromCache();
      if (isSyncingOrders) setTimeout(() => replaceEmptyTextWithLoading(true), 50);
    }
  }, true);

  // =========================================================
  // ၄။ ADMIN LOGOUT နှိပ်လိုက်တာနဲ့ tm_orders ကို အလိုအလျောက် ဖျက်ခြင်း
  // =========================================================
  const ORIG_REMOVE_ITEM = Storage.prototype.removeItem;
  Storage.prototype.removeItem = function(key) {
    if (key === 'tm_admin_pin') {
      ORIG_REMOVE_ITEM.call(this, ORDERS_CACHE_KEY);
      if (typeof orders !== 'undefined') orders = [];
    }
    return ORIG_REMOVE_ITEM.call(this, key);
  };

  // Page စဖွင့်ချိန် Admin PIN ရှိနေပါက 0ms Cache ကြိုတင်ဖတ်ထားခြင်း
  if (localStorage.getItem('tm_admin_pin')) {
    setTimeout(hydrateOrdersFromCache, 150);
  }
})();

// === Extracted from script [16] ===
(function ensureChatButtonsVisible() {
  const QUICK_REPLIES = [
    { label: '📦 မှာယူပုံ', text: 'မှာယူလိုပါက ပစ္စည်းအမည်၊ အမည်၊ ဖုန်းနံပါတ်နှင့် လိပ်စာ ပို့ပေးပါခင်ဗျာ။' },
    { label: '🚚 Deli နှုန်းထား', text: 'ရန်ကုန်မြို့တွင်း Deli ၃,၀၀၀ ကျပ် (အိမ်အရောက်ငွေချေရ)၊ နယ်မြို့များ ကားဂိတ်/Royal Express ဖြင့် ပို့ပေးပါတယ်ခင်ဗျာ။' },
    { label: '🔒 လျှို့ဝှက်ထုပ်ပိုးမှု', text: 'ပစ္စည်းအမည် လုံးဝမရေးဘဲ ၁၀၀% လျှို့ဝှက်သေသပ်စွာ ထုပ်ပိုးပို့ဆောင်ပေးပါတယ်ခင်ဗျာ။' }
  ];

  function injectButtons() {
    // ၁။ Quick Replies ခလုတ် ၃ ခု ထည့်ခြင်း (KBZPay QR ခလုတ်ဘေး)
    const allBtns = Array.from(document.querySelectorAll('button'));
    const kpayBtn = allBtns.find(b => (b.textContent || '').includes('KBZPay QR'));
    if (kpayBtn && kpayBtn.parentElement && !kpayBtn.parentElement.querySelector('.tm-extra-qr-btn')) {
      const toolbar = kpayBtn.parentElement;
      toolbar.style.flexWrap = 'wrap';
      QUICK_REPLIES.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = (kpayBtn.className || '') + ' tm-extra-qr-btn';
        btn.textContent = item.label;
        btn.style.cssText = 'background:rgba(212,175,55,0.14); color:#fde047; border:1px solid rgba(212,175,55,0.4); border-radius:999px; padding:4px 10px; font-size:0.72rem; cursor:pointer;';
        btn.onclick = () => {
          const inp = document.querySelector('input[placeholder*="အဖြေစာသား"], textarea[placeholder*="အဖြေစာသား"]');
          if (inp) {
            inp.value = item.text;
            inp.focus();
          }
        };
        toolbar.appendChild(btn);
      });
    }

    // ၂။ 🔄 အဟောင်းများ ထပ်ဆွဲမည် ခလုတ် ထည့်ခြင်း (Chat စာရင်းအောက်ဆုံး)
    const chatList = document.getElementById('adminChatSessionsList') ||
                     document.querySelector('[id*="ChatSessions"], [id*="chatSessions"]');
    if (chatList && !document.getElementById('tmLoadOlderChatsBtn')) {
      const loadBtn = document.createElement('button');
      loadBtn.id = 'tmLoadOlderChatsBtn';
      loadBtn.type = 'button';
      loadBtn.textContent = '🔄 အဟောင်းများ ထပ်ဆွဲမည် (+30)';
      loadBtn.style.cssText = 'width:100%; margin-top:8px; padding:8px; border-radius:10px; background:rgba(255,255,255,0.05); border:1px dashed rgba(212,175,55,0.45); color:#fde047; font-size:0.75rem; font-weight:600; cursor:pointer;';
      loadBtn.onclick = () => {
        window._tmChatLimit = (window._tmChatLimit || 30) + 30;
        if (typeof window.renderAdminChatSessionsList === 'function') {
          window.renderAdminChatSessionsList();
        }
      };
      chatList.appendChild(loadBtn);
    }
  }

  setInterval(injectButtons, 1200);
})();
