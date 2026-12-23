// ============================================================================
// TOLIMOLI MYANMAR - UNIFIED FOC & CUSTOMER CHOICE FREE GIFT SYSTEM (V194)
// ============================================================================
(function() {
  // Dedicated QA uses server-backed inventory gifts; never install legacy direct writers.
  if (window.location.origin === 'https://tolimoli-stock-test-20261222.pages.dev') return;
  if (window.__tlmUnifiedFocSystemInstalled) return;
  window.__tlmUnifiedFocSystemInstalled = true;

  const DEFAULT_FOC_CONFIG = {
    enabled: false,
    mode: 'choice', // 'choice' | 'auto'
    minSpend: 50000,
    tier2MinSpend: 0,
    allowWithPromo: false,
    title: '🎁 အထူးလက်ဆောင် ရွေးချယ်ခွင့် (FREE GIFT)',
    gifts: []
  };

  window.tlmFreeGiftConfig = (function() {
    try {
      const saved = JSON.parse(localStorage.getItem('tlm_unified_foc_cfg') || 'null');
      if (saved && typeof saved === 'object') {
        return Object.assign({}, DEFAULT_FOC_CONFIG, saved, {
          gifts: Array.isArray(saved.gifts) ? saved.gifts : []
        });
      }
    } catch (_) {}
    return Object.assign({}, DEFAULT_FOC_CONFIG);
  })();
  window.tlmSelectedFreeGift = null;
  window.__tlmSelectedSearchProdId = '';

  // --------------------------------------------------------------------------
  // 1. STYLES
  // --------------------------------------------------------------------------
  if (!document.getElementById('tlmUnifiedFocStyles')) {
    const st = document.createElement('style');
    st.id = 'tlmUnifiedFocStyles';
    st.textContent = `
      .tlm-gift-box {
        margin: 12px 0;
        padding: 13px 14px;
        border-radius: 16px;
        background: linear-gradient(145deg, rgba(24, 28, 52, 0.96), rgba(13, 16, 32, 0.98));
        border: 1px solid rgba(251, 191, 36, 0.38);
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.38);
        font-family: "Poppins", "TLM Myanmar", sans-serif;
        letter-spacing: normal !important;
      }
      .tlm-gift-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(122px, 1fr));
        gap: 9px;
        margin-top: 10px;
      }
      .tlm-gift-card {
        background: rgba(255, 255, 255, 0.04);
        border: 1.5px solid rgba(255, 255, 255, 0.13);
        border-radius: 13px;
        padding: 9px;
        cursor: pointer;
        transition: all 0.18s ease;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        position: relative;
      }
      .tlm-gift-card:hover {
        border-color: rgba(251, 191, 36, 0.55);
        transform: translateY(-1px);
      }
      .tlm-gift-card.selected {
        background: linear-gradient(145deg, rgba(16, 185, 129, 0.19), rgba(212, 175, 55, 0.14));
        border-color: #34d399;
        box-shadow: 0 0 0 1px rgba(52, 211, 153, 0.4), 0 8px 20px rgba(16, 185, 129, 0.22);
      }
      .tlm-gift-badge {
        position: absolute;
        top: 6px;
        right: 6px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: #fff;
        font-size: 0.63rem;
        font-weight: 800;
        padding: 2px 7px;
        border-radius: 999px;
      }
      .tlm-gift-card img {
        width: 58px;
        height: 58px;
        object-fit: cover;
        border-radius: 10px;
        margin-bottom: 6px;
        border: 1px solid rgba(255, 255, 255, 0.14);
      }
      .tlm-foc-input {
        width: 100%;
        padding: 9px 11px;
        border-radius: 10px;
        background: rgba(12, 16, 32, 0.92);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #fff;
        font-size: 0.82rem;
        box-sizing: border-box;
      }
      .tlm-foc-input:focus {
        outline: none;
        border-color: #fbbf24;
        box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.2);
      }
      .tlm-foc-search-dropdown {
        position: absolute;
        left: 0;
        right: 0;
        top: calc(100% + 4px);
        max-height: 250px;
        overflow-y: auto;
        background: #0d1224;
        border: 1px solid rgba(251, 191, 36, 0.45);
        border-radius: 12px;
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.75);
        z-index: 99999;
      }
      .tlm-foc-search-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 9px 12px;
        cursor: pointer;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        transition: background 0.14s ease;
      }
      .tlm-foc-search-item:hover {
        background: rgba(251, 191, 36, 0.14);
      }
      .tlm-foc-var-chip {
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #e2e8f0;
        cursor: pointer;
      }
      .tlm-foc-var-chip.active {
        background: rgba(251, 191, 36, 0.22);
        border-color: #fbbf24;
        color: #fde047;
      }
    `;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // 2. HELPERS: INVENTORY, STOCK & NET SUBTOTAL
  // --------------------------------------------------------------------------
  function getAllProductsList() {
    if (Array.isArray(window.products) && window.products.length) return window.products;
    if (Array.isArray(window.allProducts) && window.allProducts.length) return window.allProducts;
    if (window.productsMap && typeof window.productsMap === 'object') return Object.values(window.productsMap);
    return [];
  }

  function findProductByIdOrSku(idOrSku) {
    if (!idOrSku) return null;
    const list = getAllProductsList();
    return list.find(p => String(p.id) === String(idOrSku) || String(p.sku) === String(idOrSku)) || null;
  }

  function getProductAvailableStock(prod, variant) {
    if (!prod) return 0;
    if (variant && prod.variants && typeof prod.variants === 'object') {
      const vObj = Array.isArray(prod.variants)
        ? prod.variants.find(v => (v.name || v.color || v.label) === variant)
        : prod.variants[variant];
      if (vObj && typeof vObj.stock !== 'undefined') return Number(vObj.stock) || 0;
    }
    return Number(prod.stock ?? prod.qty ?? prod.quantity ?? 0) || 0;
  }

  function getProductVariantNames(prod) {
    if (!prod || !prod.variants) return [];
    if (Array.isArray(prod.variants)) {
      return prod.variants.map(v => (typeof v === 'string' ? v : (v.name || v.color || v.label || ''))).filter(Boolean);
    }
    if (typeof prod.variants === 'object') {
      return Object.keys(prod.variants).filter(Boolean);
    }
    return [];
  }

  function getNetPaidSubtotal() {
    const cartArr = Array.isArray(window.cart) ? window.cart : [];
    let gross = 0;
    cartArr.forEach(item => {
      if (item && !item.isFreeGift && !item.isFoc) {
        gross += (Number(item.price) || 0) * (Number(item.qty || item.quantity) || 1);
      }
    });

    let discount = 0;
    if (typeof window.promoDiscount === 'number' && window.promoDiscount > 0) {
      discount += window.promoDiscount;
    }
    if (typeof window.vipDiscountAmount === 'number' && window.vipDiscountAmount > 0) {
      discount += window.vipDiscountAmount;
    } else if (typeof window.vipDiscountPercent === 'number' && window.vipDiscountPercent > 0) {
      discount += Math.round((gross - discount) * (window.vipDiscountPercent / 100));
    }

    const summaryRows = document.querySelectorAll('#cartModal div, #cartModal span');
    for (let i = 0; i < summaryRows.length; i++) {
      const txt = (summaryRows[i].textContent || '').trim();
      if (txt.startsWith('-') && txt.includes('Ks') && txt.length < 25) {
        const parsed = parseInt(txt.replace(/[^\d]/g, ''), 10);
        if (parsed > discount && parsed <= gross) {
          discount = parsed;
        }
      }
    }
    return Math.max(0, gross - discount);
  }

  function hasActivePromoCode() {
    if (window.appliedPromo || (window.appliedPromoCode && String(window.appliedPromoCode).trim() !== '')) return true;
    const promoBadge = document.getElementById('promoAppliedStatus');
    if (promoBadge && promoBadge.style.display !== 'none' && promoBadge.textContent.trim()) return true;
    return false;
  }

  function getEligibleGiftChoicesForTier(activeTier) {
    const cfg = window.tlmFreeGiftConfig || DEFAULT_FOC_CONFIG;
    if (!cfg.enabled || !Array.isArray(cfg.gifts)) return [];
    return cfg.gifts
      .filter(g => {
        const gTier = Number(g.tier) || 1;
        return activeTier === 2 ? (gTier === 2 || gTier === 1) : gTier === 1;
      })
      .map(g => {
        if (g.type === 'custom') {
          return Object.assign({}, g, {
            id: g.id || ('CUSTOM-' + (g.name || 'GIFT')),
            sku: g.sku || 'CUSTOM-GIFT',
            image: g.image || 'logo.png',
            costPrice: Number(g.costPrice) || 0,
            liveStock: 999999
          });
        }
        const liveProd = findProductByIdOrSku(g.productId || g.sku);
        const stock = liveProd ? getProductAvailableStock(liveProd, g.variant) : 0;
        return Object.assign({}, g, {
          id: g.id || g.productId || g.sku,
          name: (liveProd && liveProd.name) || g.name || g.sku,
          image: (liveProd && (liveProd.image || (Array.isArray(liveProd.images) && liveProd.images[0]))) || g.image || 'logo.png',
          costPrice: Number((liveProd && (liveProd.costPrice ?? liveProd.cost ?? liveProd.buyPrice)) ?? g.costPrice ?? 0) || 0,
          liveStock: stock
        });
      })
      .filter(g => g.liveStock > 0);
  }

  // --------------------------------------------------------------------------
  // 3. FIREBASE REALTIME DB SYNC
  // --------------------------------------------------------------------------
  function initFirebaseGiftListener() {
    if (typeof firebase === 'undefined' || !firebase.database) {
      setTimeout(initFirebaseGiftListener, 600);
      return;
    }
    const db = firebase.database();
    const syncPaths = ['foc_campaign_settings'];
    const primaryPath = 'foc_campaign_settings';

    // Load cached config immediately if available
    try {
      const cached = JSON.parse(localStorage.getItem('tlm_unified_foc_cfg') || 'null');
      if (cached && typeof cached === 'object') {
        window.tlmFreeGiftConfig = Object.assign({}, DEFAULT_FOC_CONFIG, cached, {
          gifts: Array.isArray(cached.gifts) ? cached.gifts : []
        });
      }
    } catch (_) {}

    db.ref(primaryPath).on('value', snap => {
      const val = snap.val();
      if (val && typeof val === 'object' && ('minSpend' in val || 'gifts' in val || 'mode' in val)) {
        window.tlmFreeGiftConfig = Object.assign({}, DEFAULT_FOC_CONFIG, val, {
          gifts: Array.isArray(val.gifts) ? val.gifts : (val.gifts ? Object.values(val.gifts) : [])
        });
        try { localStorage.setItem('tlm_unified_foc_cfg', JSON.stringify(window.tlmFreeGiftConfig)); } catch (_) {}
        evaluateAndRenderCartGiftUI();
        if (document.getElementById('tlmUnifiedFocBody')) renderUnifiedFocAdminForm();
      }
    });
  }

  // --------------------------------------------------------------------------
  // 4. CART CUSTOMER CHOICE / AUTO GIFT ENGINE
  // --------------------------------------------------------------------------
  window.tlmSelectFreeGift = function(giftKey) {
    const cfg = window.tlmFreeGiftConfig || DEFAULT_FOC_CONFIG;
    const netSubtotal = getNetPaidSubtotal();
    const tier2Min = Number(cfg.tier2MinSpend) || 0;
    const activeTier = (tier2Min > 0 && netSubtotal >= tier2Min) ? 2 : 1;
    const choices = getEligibleGiftChoicesForTier(activeTier);

    const picked = choices.find(
      c => String(c.id) === String(giftKey) || String(c.sku) === String(giftKey) || String(c.productId) === String(giftKey)
    );
    if (!picked) return;

    window.tlmSelectedFreeGift = {
      id: picked.productId || picked.sku || picked.id,
      productId: picked.productId || '',
      sku: picked.sku || 'CUSTOM-GIFT',
      type: picked.type || 'inventory',
      name: picked.name,
      variant: picked.variant || '',
      tier: picked.tier || activeTier,
      image: picked.image,
      price: 0,
      costPrice: Number(picked.costPrice) || 0,
      qty: 1,
      quantity: 1,
      isFreeGift: true
    };
    evaluateAndRenderCartGiftUI();
  };

  function hideLegacyFocCartBanners(cartModal) {
    cartModal.querySelectorAll('[id*="foc" i], [class*="foc" i]').forEach(el => {
      if (!el.closest('#tlmCartFreeGiftHost') && !el.closest('#tlmUnifiedFocBody')) {
        el.style.display = 'none';
      }
    });
  }

  let __tlmLastGiftRenderSig = '';
  function evaluateAndRenderCartGiftUI(forceRender) {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;
    const _cfg = window.tlmFreeGiftConfig || DEFAULT_FOC_CONFIG;
    const _sig = JSON.stringify({
      en: !!_cfg.enabled,
      mode: _cfg.mode,
      min: _cfg.minSpend,
      t2: _cfg.tier2MinSpend,
      awp: !!_cfg.allowWithPromo,
      net: getNetPaidSubtotal(),
      promo: hasActivePromoCode(),
      sel: window.tlmSelectedFreeGift ? (window.tlmSelectedFreeGift.sku + '|' + window.tlmSelectedFreeGift.name) : '',
      gLen: Array.isArray(_cfg.gifts) ? _cfg.gifts.length : 0
    });
    if (!forceRender && _sig === __tlmLastGiftRenderSig && document.getElementById('tlmCartFreeGiftHost')) return;
    __tlmLastGiftRenderSig = _sig;
    const cfg = _cfg;
    let host = document.getElementById('tlmCartFreeGiftHost');

    if (!cfg.enabled) {
      window.tlmSelectedFreeGift = null;
      if (host) host.remove();
      return;
    }

    hideLegacyFocCartBanners(cartModal);

    const cartArr = Array.isArray(window.cart) ? window.cart : [];
    const paidItemCount = cartArr.filter(i => i && !i.isFreeGift && !i.isFoc).length;
    if (paidItemCount === 0) {
      window.tlmSelectedFreeGift = null;
      if (host) host.remove();
      return;
    }

    const minSpend = Number(cfg.minSpend) || 50000;
    const tier2Min = Number(cfg.tier2MinSpend) || 0;
    const netSubtotal = getNetPaidSubtotal();
    const blockedByPromo = !cfg.allowWithPromo && hasActivePromoCode();
    const activeTier = (tier2Min > 0 && netSubtotal >= tier2Min) ? 2 : 1;
    const isUnlocked = !blockedByPromo && netSubtotal >= minSpend;
    const choices = getEligibleGiftChoicesForTier(activeTier);

    if (choices.length === 0) {
      window.tlmSelectedFreeGift = null;
      if (host) host.remove();
      return;
    }

    if (!isUnlocked) {
      window.tlmSelectedFreeGift = null;
    } else if (window.tlmSelectedFreeGift) {
      const stillValid = choices.find(
        c => String(c.sku) === String(window.tlmSelectedFreeGift.sku) && String(c.name) === String(window.tlmSelectedFreeGift.name)
      );
      if (!stillValid) {
        window.tlmSelectedFreeGift = null;
      }
    }

    if (isUnlocked && cfg.mode === 'auto' && !window.tlmSelectedFreeGift && choices[0]) {
      const first = choices[0];
      window.tlmSelectedFreeGift = {
        id: first.productId || first.sku || first.id,
        productId: first.productId || '',
        sku: first.sku || 'CUSTOM-GIFT',
        type: first.type || 'inventory',
        name: first.name,
        variant: first.variant || '',
        tier: first.tier || activeTier,
        image: first.image,
        price: 0,
        costPrice: Number(first.costPrice) || 0,
        qty: 1,
        quantity: 1,
        isFreeGift: true
      };
    }

    if (!host) {
      host = document.createElement('div');
      host.id = 'tlmCartFreeGiftHost';
      const promoInp = cartModal.querySelector('input[placeholder*="PROMO" i], input[placeholder*="DISCOUNT" i]');
      const anchor = promoInp ? (promoInp.closest('div[style*="margin"], div') || promoInp.parentElement) : null;
      if (anchor && anchor.parentElement) {
        anchor.parentElement.insertBefore(host, anchor);
      } else {
        cartModal.appendChild(host);
      }
    }

    if (blockedByPromo) {
      host.innerHTML = `
        <div class="tlm-gift-box" style="border-color:rgba(148,163,184,0.3);">
          <div style="font-size:0.8rem;color:#cbd5e1;display:flex;align-items:center;gap:8px;">
            <span>🎁</span>
            <span>Promo Code အသုံးပြုထားသဖြင့် အခမဲ့လက်ဆောင် အစီအစဉ်နှင့် တွဲဖက်အသုံးမပြုနိုင်ပါ။</span>
          </div>
        </div>
      `;
      return;
    }

    if (!isUnlocked) {
      const remain = Math.max(0, minSpend - netSubtotal);
      const pct = Math.min(100, Math.round((netSubtotal / minSpend) * 100));
      const modeDesc = cfg.mode === 'choice'
        ? `အခမဲ့လက်ဆောင် (${choices.length} မျိုးထဲမှ စိတ်ကြိုက် ၁ မျိုး) ရွေးခွင့်ရပါမည်!`
        : `အခမဲ့လက်ဆောင် (${choices[0].name}) ရရှိပါမည်!`;
      host.innerHTML = `
        <div class="tlm-gift-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.8rem;color:#fde047;font-weight:700;">
            <span>🎁 နောက်ထပ် <span style="color:#fff;font-size:0.88rem;">${remain.toLocaleString()} Ks</span> ထပ်ဝယ်လျှင် ${modeDesc}</span>
            <span style="color:#34d399;">${pct}%</span>
          </div>
          <div style="height:6px;background:rgba(255,255,255,0.08);border-radius:999px;overflow:hidden;margin-top:8px;">
            <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#fbbf24,#34d399);border-radius:999px;transition:width 0.3s ease;"></div>
          </div>
          <div style="font-size:0.7rem;color:#94a3b8;margin-top:5px;">* VIP / Promo လျှော့ဈေး နုတ်ပြီး အသားတင် ပစ္စည်းတန်ဖိုး ${minSpend.toLocaleString()} Ks ပြည့်ရန် လိုအပ်ပါသည်။</div>
        </div>
      `;
      return;
    }

    let tier2Hint = '';
    if (tier2Min > 0 && netSubtotal < tier2Min) {
      const rem2 = tier2Min - netSubtotal;
      tier2Hint = `<div style="font-size:0.72rem;color:#fbbf24;margin-top:6px;">✨ နောက်ထပ် ${rem2.toLocaleString()} Ks ထပ်ဝယ်လျှင် အဆင့် (၂) အထူးလက်ဆောင်များပါ ရွေးချယ်နိုင်ပါမည်။</div>`;
    }

    const selectedKey = window.tlmSelectedFreeGift ? String(window.tlmSelectedFreeGift.sku + '|' + window.tlmSelectedFreeGift.name) : '';
    const cardsHtml = choices.map(g => {
      const key = String(g.sku + '|' + g.name);
      const isSel = selectedKey === key;
      const arg = String(g.id || g.sku).replace(/'/g, "\\'");
      return `
        <div class="tlm-gift-card ${isSel ? 'selected' : ''}" onclick="window.tlmSelectFreeGift('${arg}')">
          <span class="tlm-gift-badge">0 Ks</span>
          <img src="${g.image}" alt="${(g.name || '').replace(/"/g, '&quot;')}" />
          <div style="font-size:0.75rem;font-weight:700;color:#fff;line-height:1.35;">${g.name}</div>
          ${g.variant ? `<div style="font-size:0.68rem;color:#fbbf24;margin-top:2px;">${g.variant}</div>` : ''}
          <div style="margin-top:6px;font-size:0.7rem;font-weight:800;color:${isSel ? '#34d399' : '#cbd5e1'};">
            ${isSel ? '✅ ရွေးချယ်ထားသည်' : '👆 နှိပ်၍ရွေးပါ'}
          </div>
        </div>
      `;
    }).join('');

    const headerTitle = cfg.mode === 'choice'
      ? (cfg.title || '🎉 ဂုဏ်ယူပါတယ်! အခမဲ့လက်ဆောင် ၁ မျိုး စိတ်ကြိုက်ရွေးချယ်ပါ')
      : '🎉 ဂုဏ်ယူပါတယ်! အခမဲ့လက်ဆောင် (Auto Gift) ရရှိပါပြီ';

    host.innerHTML = `
      <div class="tlm-gift-box" style="border-color:rgba(52,211,153,0.5);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="font-size:0.84rem;font-weight:800;color:#34d399;">${headerTitle}</div>
          <span style="font-size:0.7rem;background:rgba(16,185,129,0.18);color:#34d399;padding:2px 8px;border-radius:999px;font-weight:700;">FREE GIFT (0 Ks)</span>
        </div>
        ${cfg.mode === 'choice' && !window.tlmSelectedFreeGift ? `<div style="font-size:0.74rem;color:#fde047;margin-top:4px;">⚠️ အောက်ပါ လက်ဆောင်များထဲမှ နှစ်သက်ရာ ၁ မျိုးကို နှိပ်ရွေးပေးပါခင်ဗျာ —</div>` : ''}
        <div class="tlm-gift-grid">${cardsHtml}</div>
        ${tier2Hint}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 5. ORDER PAYLOAD, INVENTORY DEDUCT/RESTORE & TELEGRAM LINE
  // --------------------------------------------------------------------------
  window.tlmAttachFreeGiftToOrder = function(orderObj) {
    if (!orderObj || typeof orderObj !== 'object') return orderObj;
    const gift = window.tlmSelectedFreeGift;
    if (!gift) return orderObj;

    const items = Array.isArray(orderObj.items) ? orderObj.items.slice() : [];
    if (!items.some(i => i && i.isFreeGift)) {
      items.push({
        id: gift.productId || gift.sku || gift.id,
        productId: gift.productId || '',
        sku: gift.sku || 'CUSTOM-GIFT',
        type: gift.type || 'inventory',
        name: gift.name,
        variant: gift.variant || '',
        image: gift.image || '',
        price: 0,
        costPrice: Number(gift.costPrice) || 0,
        qty: 1,
        quantity: 1,
        isFreeGift: true
      });
    }
    orderObj.items = items;
    orderObj.freeGift = {
      productId: gift.productId || '',
      sku: gift.sku || 'CUSTOM-GIFT',
      type: gift.type || 'inventory',
      name: gift.name,
      variant: gift.variant || '',
      costPrice: Number(gift.costPrice) || 0,
      qty: 1
    };
    return orderObj;
  };

  window.tlmFormatFreeGiftTelegramLine = function(orderObj) {
    const gift = (orderObj && orderObj.freeGift) ||
      (orderObj && Array.isArray(orderObj.items) && orderObj.items.find(i => i && i.isFreeGift));
    if (!gift) return '';
    const vText = gift.variant ? ` (${gift.variant})` : '';
    const skuText = gift.sku && gift.sku !== 'CUSTOM-GIFT' ? ` [SKU: ${gift.sku}]` : '';
    return `\n🎁 FREE GIFT (အခမဲ့လက်ဆောင် - 0 Ks): ${gift.name}${vText}${skuText} x1`;
  };

  window.tlmAdjustFreeGiftStock = async function(giftItem, delta) {
    if(window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'gift_stock_handled_by_atomic_checkout'};
    if (!giftItem || giftItem.type === 'custom' || typeof firebase === 'undefined' || !firebase.database) return;
    const prod = findProductByIdOrSku(giftItem.productId || giftItem.sku);
    if (!prod || !prod.id) return;
    const db = firebase.database();
    for (const rootNode of ['shop_products', 'products']) {
      db.ref(rootNode + '/' + prod.id + '/stock').transaction(cur => Math.max(0, (Number(cur) || 0) + delta)).catch(() => {});
    }
    if (false) await db.ref('products/' + prod.id).transaction(curr => {
      if (!curr) return curr;
      const curStock = Number(curr.stock ?? curr.qty ?? 0) || 0;
      curr.stock = Math.max(0, curStock + delta);
      if (giftItem.variant && curr.variants && typeof curr.variants === 'object' && !Array.isArray(curr.variants)) {
        if (curr.variants[giftItem.variant] && typeof curr.variants[giftItem.variant].stock !== 'undefined') {
          const vStock = Number(curr.variants[giftItem.variant].stock) || 0;
          curr.variants[giftItem.variant].stock = Math.max(0, vStock + delta);
        }
      }
      return curr;
    });
  };

  function hookFirebaseOrderWrites() {
    if (typeof firebase === 'undefined' || !firebase.database) {
      setTimeout(hookFirebaseOrderWrites, 600);
      return;
    }
    const origRef = firebase.database.Database.prototype.ref;
    if (origRef.__tlmUnifiedFocHooked) return;

    firebase.database.Database.prototype.ref = function(path) {
      const refObj = origRef.apply(this, arguments);
      if (typeof path === 'string' && /^\/?orders(\/|$)/.test(path)) {
        const origSet = refObj.set.bind(refObj);
        const origPush = refObj.push.bind(refObj);
        const origUpdate = refObj.update.bind(refObj);

        refObj.set = function(val, onComplete) {
          if (val && typeof val === 'object' && Array.isArray(val.items) && window.tlmSelectedFreeGift) {
            window.tlmAttachFreeGiftToOrder(val);
            const giftCopy = Object.assign({}, window.tlmSelectedFreeGift);
            window.tlmAdjustFreeGiftStock(giftCopy, -1);
            window.tlmSelectedFreeGift = null;
          }
          return origSet(val, onComplete);
        };

        refObj.push = function(val, onComplete) {
          if (val && typeof val === 'object' && Array.isArray(val.items) && window.tlmSelectedFreeGift) {
            window.tlmAttachFreeGiftToOrder(val);
            const giftCopy = Object.assign({}, window.tlmSelectedFreeGift);
            window.tlmAdjustFreeGiftStock(giftCopy, -1);
            window.tlmSelectedFreeGift = null;
          }
          return origPush(val, onComplete);
        };

        refObj.update = function(updates, onComplete) {
          if (updates && typeof updates === 'object' && updates.status) {
            const newSt = String(updates.status).toLowerCase();
            if (newSt.includes('cancel') || newSt.includes('return')) {
              refObj.once('value').then(snap => {
                const ord = snap.val();
                if (ord && !ord.freeGiftStockRestored) {
                  const gItem = ord.freeGift || (Array.isArray(ord.items) && ord.items.find(i => i && i.isFreeGift));
                  if (gItem) {
                    window.tlmAdjustFreeGiftStock(gItem, +1);
                    origUpdate({ freeGiftStockRestored: true });
                  }
                }
              }).catch(() => {});
            }
          }
          return origUpdate(updates, onComplete);
        };
      }
      return refObj;
    };
    firebase.database.Database.prototype.ref.__tlmUnifiedFocHooked = true;
  }

  const origFetch = window.fetch;
  if (origFetch && !origFetch.__tlmUnifiedFocFetchHooked) {
    window.fetch = function(input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (init && typeof init.body === 'string' && /telegram|order|webhook/i.test(url)) {
          const parsed = JSON.parse(init.body);
          if (parsed && typeof parsed.text === 'string' && !parsed.text.includes('FREE GIFT')) {
            const giftLine = window.tlmFormatFreeGiftTelegramLine(parsed.order || { freeGift: window.tlmSelectedFreeGift });
            if (giftLine) {
              parsed.text = parsed.text + giftLine;
              init = Object.assign({}, init, { body: JSON.stringify(parsed) });
            }
          }
        }
      } catch (_) {}
      return origFetch.apply(this, [input, init]);
    };
    window.fetch.__tlmUnifiedFocFetchHooked = true;
  }

  // --------------------------------------------------------------------------
  // 6. INSTANT SEARCH-TO-ADD INVENTORY PRODUCT PICKER IN ADMIN FOC MANAGER
  // --------------------------------------------------------------------------
  window.tlmFocFilterProducts = function(query) {
    const box = document.getElementById('tlmFocSearchResults');
    if (!box) return;
    const q = String(query || '').trim().toLowerCase();
    const prods = getAllProductsList();
    if (!prods.length) {
      box.style.display = 'none';
      return;
    }

    const matches = q
      ? prods.filter(p =>
          String(p.name || '').toLowerCase().includes(q) ||
          String(p.sku || '').toLowerCase().includes(q)
        ).slice(0, 25)
      : prods.slice(0, 15);

    if (!matches.length) {
      box.innerHTML = `<div style="padding:10px 12px;font-size:0.78rem;color:#94a3b8;">"${query.replace(/</g, '&lt;')}" နှင့်ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။</div>`;
      box.style.display = 'block';
      return;
    }

    box.innerHTML = matches.map(p => {
      const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
      const stk = getProductAvailableStock(p);
      const img = p.image || (Array.isArray(p.images) && p.images[0]) || 'logo.png';
      const pid = String(p.id).replace(/'/g, "\\'");
      return `
        <div class="tlm-foc-search-item" onmousedown="window.tlmFocPickSearchedProduct('${pid}')">
          <img src="${esc(img)}" style="width:38px;height:38px;border-radius:8px;object-fit:cover;flex-shrink:0;border:1px solid rgba(255,255,255,0.12);" />
          <div style="flex:1;min-width:0;">
            <div style="font-size:0.8rem;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${p.sku ? `<span style="color:#fbbf24;">[${esc(p.sku)}]</span> ` : ''}${esc(p.name)}
            </div>
            <div style="font-size:0.71rem;color:#94a3b8;">
              ရောင်းဈေး: ${Number(p.price || 0).toLocaleString()} Ks • လက်ကျန် Stock: <strong style="color:${stk > 0 ? '#34d399' : '#fb7185'};">${stk}</strong>
            </div>
          </div>
        </div>
      `;
    }).join('');
    box.style.display = 'block';
  };

  window.tlmFocPickSearchedProduct = function(prodId) {
    const prod = findProductByIdOrSku(prodId);
    if (!prod) return;
    window.__tlmSelectedSearchProdId = String(prod.id);

    const inp = document.getElementById('tlmFocSearchInp');
    const box = document.getElementById('tlmFocSearchResults');
    const varWrap = document.getElementById('tlmFocVariantChipsWrap');
    const varInp = document.getElementById('tlmFocInvVarInp');

    if (inp) {
      inp.value = `${prod.sku ? '[' + prod.sku + '] ' : ''}${prod.name}`;
    }
    if (box) box.style.display = 'none';
    if (varInp) varInp.value = '';

    // Show clickable variant chips if product has variants
    if (varWrap) {
      const vars = getProductVariantNames(prod);
      if (vars.length > 0) {
        varWrap.innerHTML = `<span style="font-size:0.72rem;color:#94a3b8;margin-right:4px;">အရောင်/Variant ရွေးရန်:</span>` +
          vars.map(v => `<button type="button" class="tlm-foc-var-chip" onclick="window.tlmFocSelectVariantChip(this, '${v.replace(/'/g, "\\'")}')">${v}</button>`).join(' ');
        varWrap.style.display = 'flex';
      } else {
        varWrap.innerHTML = '';
        varWrap.style.display = 'none';
      }
    }
  };

  window.tlmFocSelectVariantChip = function(btn, variantName) {
    const varInp = document.getElementById('tlmFocInvVarInp');
    if (varInp) varInp.value = variantName;
    document.querySelectorAll('.tlm-foc-var-chip').forEach(c => c.classList.remove('active'));
    if (btn) btn.classList.add('active');
  };

  window.renderUnifiedFocAdminForm = function() {
    const body = document.getElementById('tlmUnifiedFocBody');
    if (!body) return;

    const cfg = window.tlmFreeGiftConfig || DEFAULT_FOC_CONFIG;

    const giftsListHtml = (cfg.gifts || []).map((g, idx) => {
      const isCustom = g.type === 'custom';
      const liveP = !isCustom ? findProductByIdOrSku(g.productId || g.sku) : null;
      const stk = isCustom ? 'Custom' : (liveP ? getProductAvailableStock(liveP, g.variant) : 0);
      const cost = isCustom ? (g.costPrice || 0) : (liveP ? (liveP.costPrice ?? liveP.cost ?? g.costPrice ?? 0) : (g.costPrice || 0));
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);border-radius:12px;margin-top:8px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <img src="${g.image || (liveP && liveP.image) || 'logo.png'}" style="width:42px;height:42px;border-radius:8px;object-fit:cover;border:1px solid rgba(255,255,255,0.14);" />
            <div>
              <div style="font-weight:700;font-size:0.84rem;color:#fff;">
                🎁 ${g.name} ${g.variant ? `<span style="color:#fbbf24;">(${g.variant})</span>` : ''}
                <span style="font-size:0.68rem;background:rgba(251,191,36,0.15);color:#fde047;padding:2px 7px;border-radius:999px;margin-left:4px;">အဆင့် ${g.tier || 1}</span>
              </div>
              <div style="font-size:0.73rem;color:#94a3b8;">
                ${isCustom ? 'Custom လက်ဆောင်' : `SKU: ${g.sku || '-'} • Stock: <strong style="color:${stk > 0 ? '#34d399' : '#fb7185'};">${stk}</strong>`} • အရင်းစရိတ်: ${Number(cost).toLocaleString()} Ks
              </div>
            </div>
          </div>
          <button type="button" onclick="window.tlmFocRemoveGift(${idx})" style="background:rgba(244,63,94,0.18);border:1px solid rgba(251,113,133,0.45);color:#fb7185;border-radius:999px;padding:5px 12px;font-size:0.74rem;font-weight:700;cursor:pointer;">ဖယ်ရှားမည်</button>
        </div>
      `;
    }).join('') || `<div style="font-size:0.78rem;color:#94a3b8;margin-top:6px;">လက်ဆောင်ပစ္စည်း မရွေးရသေးပါ (ဆိုင်တွင်းပစ္စည်း ၂–၃ မျိုး သို့မဟုတ် Custom လက်ဆောင် ထည့်သွင်းနိုင်ပါသည်)။</div>`;

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.1);">
        <div style="font-size:0.9rem;font-weight:800;color:#fde047;">🎁 FOC & လက်ဆောင်ပစ္စည်း စနစ် စီမံခန့်ခွဲမှု (Customer Choice & Tiered)</div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;background:rgba(255,255,255,0.06);padding:6px 14px;border-radius:999px;border:1px solid rgba(255,255,255,0.15);">
          <input type="checkbox" id="tlmFocEnabledChk" ${cfg.enabled ? 'checked' : ''} />
          <span style="font-size:0.8rem;font-weight:700;color:${cfg.enabled ? '#34d399' : '#cbd5e1'};">${cfg.enabled ? 'ဖွင့်ထားသည် (Active)' : 'ပိတ်ထားသည် (OFF)'}</span>
        </label>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:12px;">
        <div>
          <label style="display:block;font-size:0.75rem;color:#cbd5e1;margin-bottom:4px;">FOC ပေးမည့် ပုံစံ</label>
          <select id="tlmFocModeSel" class="tlm-foc-input">
            <option value="choice" ${cfg.mode === 'choice' ? 'selected' : ''}>🎯 Customer Choice (ဝယ်သူကိုယ်တိုင် ၁ မျိုးရွေးမည်)</option>
            <option value="auto" ${cfg.mode === 'auto' ? 'selected' : ''}>🎁 Auto Gift (အလိုအလျောက် ပေးမည်)</option>
          </select>
        </div>
        <div>
          <label style="display:block;font-size:0.75rem;color:#cbd5e1;margin-bottom:4px;">အနည်းဆုံး ဝယ်ယူငွေ (Min Spend အဆင့် ၁ - Ks)</label>
          <input type="number" id="tlmFocMinSpendInp" class="tlm-foc-input" value="${Number(cfg.minSpend) || 50000}" />
        </div>
        <div>
          <label style="display:block;font-size:0.75rem;color:#cbd5e1;margin-bottom:4px;">အဆင့် ၂ ဝယ်ယူငွေ (Tier 2 Min Spend - Optional)</label>
          <input type="number" id="tlmFocTier2MinInp" class="tlm-foc-input" value="${Number(cfg.tier2MinSpend) || 0}" placeholder="0 = မသုံးပါ" />
        </div>
        <div>
          <label style="display:block;font-size:0.75rem;color:#cbd5e1;margin-bottom:4px;">ပရိုမိုးရှင်း ခေါင်းစဉ်</label>
          <input type="text" id="tlmFocTitleInp" class="tlm-foc-input" value="${(cfg.title || '').replace(/"/g, '&quot;')}" />
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);">
          <input type="checkbox" id="tlmFocAllowPromoChk" ${cfg.allowWithPromo ? 'checked' : ''} />
          <span style="font-size:0.78rem;color:#e2e8f0;">Promo Code သုံးထားလျှင်လည်း Free Gift ပေးမည် (မခြစ်ထားပါက Promo Code သုံးလျှင် Gift ပိတ်ထားမည်)</span>
        </label>
      </div>

      <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:12px;margin-bottom:12px;">
        <div style="font-size:0.8rem;font-weight:700;color:#fde047;margin-bottom:8px;">၁။ ဆိုင်တွင်း အရောင်းစာရင်းမှ လက်ဆောင်ပစ္စည်း ရိုက်ရှာထည့်သွင်းရန်:</div>
        <div style="display:grid;grid-template-columns:2fr 1fr 110px auto;gap:8px;align-items:start;">
          <div style="position:relative;">
            <input
              type="text"
              id="tlmFocSearchInp"
              class="tlm-foc-input"
              autocomplete="off"
              placeholder="🔍 SKU သို့မဟုတ် ပစ္စည်းအမည် ရိုက်ရှာပါ..."
              onfocus="window.tlmFocFilterProducts(this.value)"
              oninput="window.__tlmSelectedSearchProdId=''; window.tlmFocFilterProducts(this.value);"
              onblur="setTimeout(()=>{const b=document.getElementById('tlmFocSearchResults'); if(b) b.style.display='none';}, 180)"
            />
            <div id="tlmFocSearchResults" class="tlm-foc-search-dropdown" style="display:none;"></div>
          </div>
          <input type="text" id="tlmFocInvVarInp" class="tlm-foc-input" placeholder="အရောင်/Variant (Optional)" />
          <select id="tlmFocInvTierSel" class="tlm-foc-input">
            <option value="1">အဆင့် ၁</option>
            <option value="2">အဆင့် ၂</option>
          </select>
          <button type="button" onclick="window.tlmFocAddInventoryGift()" style="background:linear-gradient(135deg,#fde047,#f59e0b);color:#090d16;border:none;border-radius:10px;padding:9px 15px;font-size:0.8rem;font-weight:800;cursor:pointer;white-space:nowrap;">+ ထည့်မည်</button>
        </div>
        <div id="tlmFocVariantChipsWrap" style="display:none;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;"></div>
      </div>

      <div style="background:rgba(56,189,248,0.05);border:1px solid rgba(56,189,248,0.22);border-radius:14px;padding:12px;margin-bottom:12px;">
        <div style="font-size:0.8rem;font-weight:700;color:#38bdf8;margin-bottom:8px;">၂။ အရောင်းထဲမရှိသော သီးသန့်လက်ဆောင် ထည့်သွင်းရန် (Custom Gift With Photo):</div>
        <div style="display:grid;grid-template-columns:1.5fr 1fr 1fr 110px;gap:8px;margin-bottom:8px;">
          <input type="text" id="tlmFocCustNameInp" class="tlm-foc-input" placeholder="လက်ဆောင်အမည် (ဥပမာ- သီလီကွန်လက်ဆောင်ထုပ်)..." />
          <input type="text" id="tlmFocCustImgInp" class="tlm-foc-input" placeholder="ပုံ Link (https://...)" />
          <input type="number" id="tlmFocCustCostInp" class="tlm-foc-input" placeholder="အရင်းစရိတ် (Ks)" />
          <select id="tlmFocCustTierSel" class="tlm-foc-input">
            <option value="1">အဆင့် ၁ လက်ဆောင်</option>
            <option value="2">အဆင့် ၂ လက်ဆောင်</option>
          </select>
        </div>
        <button type="button" onclick="window.tlmFocAddCustomGift()" style="width:100%;background:linear-gradient(135deg,#0ea5e9,#0284c7);color:#fff;border:none;border-radius:10px;padding:9px;font-size:0.8rem;font-weight:800;cursor:pointer;">🎁 သီးသန့်လက်ဆောင်ပစ္စည်း ထည့်သွင်းမည်</button>
      </div>

      <div style="margin-top:10px;">
        <div style="font-size:0.8rem;font-weight:700;color:#fde047;">လက်ရှိ ရွေးချယ်ထားသော လက်ဆောင်များ စာရင်း:</div>
        ${giftsListHtml}
      </div>

      <div style="margin-top:14px;">
        <button type="button" id="tlmFocSaveBtn" onclick="window.tlmFocSaveUnifiedConfig(this)" style="width:100%;background:linear-gradient(135deg,#fde047,#f59e0b);color:#090d16;border:none;border-radius:12px;padding:11px;font-size:0.88rem;font-weight:900;cursor:pointer;box-shadow:0 8px 20px rgba(245,158,11,0.3);">💾 FOC အချက်အလက်များ သိမ်းဆည်းမည် (Cloud Sync)</button>
      </div>
    `;
  };

  window.tlmFocAddInventoryGift = function() {
    let prod = findProductByIdOrSku(window.__tlmSelectedSearchProdId);
    if (!prod) {
      const q = (document.getElementById('tlmFocSearchInp')?.value || '').trim().toLowerCase();
      if (q) {
        prod = getAllProductsList().find(
          p => String(p.sku || '').toLowerCase() === q || String(p.name || '').toLowerCase().includes(q)
        ) || null;
      }
    }
    if (!prod) {
      alert('လက်ဆောင်ပေးမည့် ပစ္စည်းကို အရင်ရိုက်ရှာပြီး စာရင်းထဲမှ ရွေးချယ်ပေးပါ ခင်ဗျာ။');
      return;
    }

    const variant = (document.getElementById('tlmFocInvVarInp')?.value || '').trim();
    const tier = Number(document.getElementById('tlmFocInvTierSel')?.value) || 1;
    const cfg = window.tlmFreeGiftConfig || DEFAULT_FOC_CONFIG;
    cfg.gifts = Array.isArray(cfg.gifts) ? cfg.gifts : [];
    cfg.gifts.push({
      id: 'INV-' + prod.id + '-' + Date.now(),
      type: 'inventory',
      productId: prod.id,
      sku: prod.sku || prod.id,
      name: prod.name,
      variant,
      tier,
      image: prod.image || (Array.isArray(prod.images) && prod.images[0]) || 'logo.png',
      costPrice: Number(prod.costPrice ?? prod.cost ?? prod.buyPrice ?? 0) || 0
    });
    window.__tlmSelectedSearchProdId = '';
    renderUnifiedFocAdminForm();
  };

  window.tlmFocAddCustomGift = function() {
    const name = (document.getElementById('tlmFocCustNameInp')?.value || '').trim();
    if (!name) {
      alert('သီးသန့်လက်ဆောင်အမည်ကို ထည့်သွင်းပေးပါ ခင်ဗျာ။');
      return;
    }
    const image = (document.getElementById('tlmFocCustImgInp')?.value || '').trim() || 'logo.png';
    const costPrice = Number(document.getElementById('tlmFocCustCostInp')?.value) || 0;
    const tier = Number(document.getElementById('tlmFocCustTierSel')?.value) || 1;
    const cfg = window.tlmFreeGiftConfig || DEFAULT_FOC_CONFIG;
    cfg.gifts = Array.isArray(cfg.gifts) ? cfg.gifts : [];
    cfg.gifts.push({
      id: 'CUSTOM-' + Date.now(),
      type: 'custom',
      productId: '',
      sku: 'CUSTOM-GIFT',
      name,
      variant: '',
      tier,
      image,
      costPrice
    });
    renderUnifiedFocAdminForm();
  };

  window.tlmFocRemoveGift = function(idx) {
    const cfg = window.tlmFreeGiftConfig || DEFAULT_FOC_CONFIG;
    if (Array.isArray(cfg.gifts)) {
      cfg.gifts.splice(idx, 1);
      renderUnifiedFocAdminForm();
    }
  };

  window.tlmFocSaveUnifiedConfig = async function(btnEl) {
    const btn = btnEl || document.getElementById('tlmFocSaveBtn');
    const origLabel = btn ? btn.innerHTML : '💾 FOC အချက်အလက်များ သိမ်းဆည်းမည် (Cloud Sync)';

    // Auto-add any pending searched product if user didn't click "+ ထည့်မည်"
    const pendingSearch = (document.getElementById('tlmFocSearchInp')?.value || '').trim();
    if (window.__tlmSelectedSearchProdId || pendingSearch) {
      const pendingProd = findProductByIdOrSku(window.__tlmSelectedSearchProdId) ||
        getAllProductsList().find(p => String(p.sku || '').toLowerCase() === pendingSearch.toLowerCase());
      if (pendingProd) {
        window.tlmFocAddInventoryGift();
      }
    }

    const payload = {
      enabled: !!document.getElementById('tlmFocEnabledChk')?.checked,
      mode: document.getElementById('tlmFocModeSel')?.value || 'choice',
      minSpend: Number(document.getElementById('tlmFocMinSpendInp')?.value) || 50000,
      tier2MinSpend: Number(document.getElementById('tlmFocTier2MinInp')?.value) || 0,
      title: (document.getElementById('tlmFocTitleInp')?.value || '').trim() || '🎉 ဂုဏ်ယူပါတယ်! အခမဲ့လက်ဆောင် ၁ မျိုး စိတ်ကြိုက်ရွေးချယ်ပါ',
      allowWithPromo: !!document.getElementById('tlmFocAllowPromoChk')?.checked,
      gifts: (window.tlmFreeGiftConfig && Array.isArray(window.tlmFreeGiftConfig.gifts)) ? window.tlmFreeGiftConfig.gifts : [],
      updatedAt: Date.now()
    };

    window.tlmFreeGiftConfig = Object.assign({}, DEFAULT_FOC_CONFIG, payload);
    try { localStorage.setItem('tlm_unified_foc_cfg', JSON.stringify(payload)); } catch (_) {}

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ Cloud သို့ သိမ်းဆည်းနေပါသည်...';
    }

    try {
      let cloudVerified = false;
      let lastErrMsg = '';

      // Collect any stored admin PIN / session token from localStorage or sessionStorage
      let adminPin = '';
      for (const store of [localStorage, sessionStorage]) {
        for (let i = 0; i < store.length; i++) {
          const k = store.key(i);
          if (/pin|admin|auth|token/i.test(k)) {
            const v = store.getItem(k);
            if (v && v.length >= 4 && v.length <= 64 && !v.startsWith('{')) {
              adminPin = v;
              break;
            }
          }
        }
        if (adminPin) break;
      }

      // 1) Try native Admin write helpers from js/admin.js if available
      for (const fnName of ['adminDbSet', 'saveAdminSetting', 'writeAdminData', 'fbAdminSet', 'adminSaveToFirebase', 'saveFocSettings']) {
        if (typeof window[fnName] === 'function' && window[fnName] !== window.tlmFocSaveUnifiedConfig) {
          try {
            await window[fnName]('foc_campaign_settings', payload);
            cloudVerified = true;
            break;
          } catch (e) {
            lastErrMsg = e && e.message ? e.message : String(e);
          }
        }
      }

      // 2) Call real serverless Admin API endpoints discovered in functions/api/
      if (!cloudVerified) {
        const routes = ['/api/admin-auth', '/api/orders', '/api/products', '/api/members', '/api/upload', '/api/admin-db', '/api/sms', '/api/telegram-webhook', '/api/share'];
        for (const ep of routes) {
          if (/telegram|webhook|upload|image/i.test(ep)) continue;
          try {
            const resp = await fetch(ep, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(adminPin ? { 'x-admin-pin': adminPin, 'Authorization': 'Bearer ' + adminPin } : {})
              },
              body: JSON.stringify({
                action: 'set',
                op: 'set',
                path: 'foc_campaign_settings',
                node: 'foc_campaign_settings',
                key: 'foc_campaign_settings',
                data: payload,
                value: payload,
                pin: adminPin,
                adminPin: adminPin
              })
            });
            const ct = resp.headers.get('content-type') || '';
            if (resp.ok && ct.includes('application/json')) {
              const rj = await resp.json();
              if (rj && (rj.ok === true || rj.success === true || rj.saved === true) && !rj.error) {
                cloudVerified = true;
                break;
              } else if (rj && rj.error) {
                lastErrMsg = rj.error;
              }
            }
          } catch (e) {
            lastErrMsg = e && e.message ? e.message : String(e);
          }
        }
      }

      // 3) Direct Firebase RTDB write (works if Admin signed in via Firebase Auth)
      if (!cloudVerified && typeof firebase !== 'undefined' && firebase.database) {
        try {
          await firebase.database().ref('foc_campaign_settings').set(payload);
          cloudVerified = true;
        } catch (e) {
          lastErrMsg = e && e.message ? e.message : String(e);
        }
      }

      evaluateAndRenderCartGiftUI();
      renderUnifiedFocAdminForm();

      if (cloudVerified) {
        alert('✅ FOC & Customer Choice လက်ဆောင်စနစ်ကို Cloud သို့ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ!');
      } else {
        alert('⚠️ ယခု Browser ထဲတွင် ယာယီသိမ်းထားပြီးပါပြီ (Cloud Sync မအောင်မြင်ပါ: ' + (lastErrMsg || 'Admin API route မတွေ့ပါ') + ')');
      }
    } finally {
      const freshBtn = document.getElementById('tlmFocSaveBtn');
      if (freshBtn) {
        freshBtn.disabled = false;
        freshBtn.innerHTML = origLabel;
      }
    }
  };

  function hijackExistingFocCardInAdmin() {
    if (document.getElementById('tlmUnifiedFocBody')) return;
    const nodes = document.querySelectorAll('h1, h2, h3, h4, div, span, label');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.children.length > 3) continue;
      const txt = (el.textContent || '').trim();
      if (txt.includes('FOC & လက်ဆောင်ပစ္စည်း စနစ် စီမံခန့်ခွဲမှု')) {
        // Walk up to find the outer bordered card container
        let card = el.parentElement;
        while (card && card !== document.body) {
          const cardTxt = card.textContent || '';
          if (cardTxt.includes('FOC အချက်အလက်များ သိမ်းဆည်းမည်') || cardTxt.includes('သီးသန့်လက်ဆောင်ပစ္စည်း ထည့်သွင်းမည်')) {
            break;
          }
          card = card.parentElement;
        }
        if (card && card !== document.body && !card.querySelector('#tlmUnifiedFocBody')) {
          card.innerHTML = '<div id="tlmUnifiedFocBody"></div>';
          renderUnifiedFocAdminForm();
        }
        break;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 7. HOOK POST-ORDER RESET & REALTIME DOM OBSERVER
  // --------------------------------------------------------------------------
  const origReset = window.tlmResetTownshipAndDelivery;
  window.tlmResetTownshipAndDelivery = function() {
    window.tlmSelectedFreeGift = null;
    if (typeof origReset === 'function') origReset.apply(this, arguments);
    evaluateAndRenderCartGiftUI();
  };

  function boot() {
    initFirebaseGiftListener();
    hookFirebaseOrderWrites();
    let _debTimer = null;
    if (document.body) {
      const obs = new MutationObserver((mutations) => {
        // Ignore pure text/input typing mutations outside cart items
        let relevant = false;
        for (let i = 0; i < mutations.length; i++) {
          const t = mutations[i].target;
          if (t && t.id && (t.id.includes('cart') || t.id.includes('discount') || t.id.includes('admin'))) {
            relevant = true;
            break;
          }
        }
        if (!relevant) return;
        clearTimeout(_debTimer);
        _debTimer = setTimeout(() => {
          evaluateAndRenderCartGiftUI(false);
          hijackExistingFocCardInAdmin();
        }, 120);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }


  // Direct mount & periodic check so #tlmUnifiedFocBody always renders immediately
  setInterval(() => {
    const body = document.getElementById('tlmUnifiedFocBody');
    if (body && !body.innerHTML.trim() && typeof window.renderUnifiedFocAdminForm === 'function') {
      window.renderUnifiedFocAdminForm();
    }
    hijackExistingFocCardInAdmin();
  }, 500);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
