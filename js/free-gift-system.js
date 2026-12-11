// ============================================================================
// TOLIMOLI MYANMAR - CUSTOMER CHOICE FREE GIFT, INVENTORY & ANALYTICS SYSTEM (V192)
// ============================================================================
(function() {
  if (window.__tlmFreeGiftSystemInstalled) return;
  window.__tlmFreeGiftSystemInstalled = true;

  const DEFAULT_GIFT_CONFIG = {
    enabled: false,
    minSpend: 50000,
    allowWithPromo: false,
    title: '🎁 အထူးလက်ဆောင် ရွေးချယ်ခွင့် (FREE GIFT)',
    gifts: [] // [{ productId, sku, name, variant, image, costPrice }]
  };

  window.tlmFreeGiftConfig = Object.assign({}, DEFAULT_GIFT_CONFIG);
  window.tlmSelectedFreeGift = null; // { productId, sku, name, variant, image, costPrice, qty: 1, price: 0, isFreeGift: true }

  // --------------------------------------------------------------------------
  // 1. STYLES
  // --------------------------------------------------------------------------
  if (!document.getElementById('tlmFreeGiftStyles')) {
    const st = document.createElement('style');
    st.id = 'tlmFreeGiftStyles';
    st.textContent = `
      .tlm-gift-box {
        margin: 12px 0;
        padding: 13px 14px;
        border-radius: 16px;
        background: linear-gradient(145deg, rgba(24, 28, 52, 0.96), rgba(13, 16, 32, 0.98));
        border: 1px solid rgba(251, 191, 36, 0.35);
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.38);
        font-family: 'Pyidaungsu', 'Noto Sans Myanmar', sans-serif;
        letter-spacing: normal !important;
      }
      .tlm-gift-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
        gap: 9px;
        margin-top: 10px;
      }
      .tlm-gift-card {
        background: rgba(255, 255, 255, 0.04);
        border: 1.5px solid rgba(255, 255, 255, 0.12);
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
        background: linear-gradient(145deg, rgba(16, 185, 129, 0.18), rgba(212, 175, 55, 0.14));
        border-color: #34d399;
        box-shadow: 0 0 0 1px rgba(52, 211, 153, 0.4), 0 8px 20px rgba(16, 185, 129, 0.2);
      }
      .tlm-gift-badge {
        position: absolute;
        top: 6px;
        right: 6px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: #fff;
        font-size: 0.64rem;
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
        border: 1px solid rgba(255,255,255,0.12);
      }
      .tlm-admin-gift-panel {
        background: linear-gradient(145deg, rgba(20, 24, 46, 0.96), rgba(11, 14, 28, 0.98));
        border: 1px solid rgba(212, 175, 55, 0.35);
        border-radius: 18px;
        padding: 18px;
        margin: 14px 0;
        color: #f8fafc;
      }
    `;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // 2. HELPERS: PRODUCTS, STOCK & NET SUBTOTAL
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

  function getNetPaidSubtotal() {
    // Compute paid items subtotal AFTER VIP & Promo discounts, EXCLUDING Delivery Fee and Free Gift
    const cartArr = Array.isArray(window.cart) ? window.cart : [];
    let gross = 0;
    cartArr.forEach(item => {
      if (item && !item.isFreeGift) {
        gross += (Number(item.price) || 0) * (Number(item.qty || item.quantity) || 1);
      }
    });

    // Try reading computed discount from DOM or global variables
    let discount = 0;
    if (typeof window.promoDiscount === 'number' && window.promoDiscount > 0) {
      discount += window.promoDiscount;
    }
    if (typeof window.vipDiscountAmount === 'number' && window.vipDiscountAmount > 0) {
      discount += window.vipDiscountAmount;
    } else if (typeof window.vipDiscountPercent === 'number' && window.vipDiscountPercent > 0) {
      discount += Math.round((gross - discount) * (window.vipDiscountPercent / 100));
    }

    // Also parse visible Promo/VIP discount row in checkout summary if available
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

  function getEligibleGiftChoices() {
    const cfg = window.tlmFreeGiftConfig || DEFAULT_GIFT_CONFIG;
    if (!cfg.enabled || !Array.isArray(cfg.gifts)) return [];
    return cfg.gifts.map(g => {
      const liveProd = findProductByIdOrSku(g.productId || g.sku);
      const stock = liveProd ? getProductAvailableStock(liveProd, g.variant) : 0;
      return Object.assign({}, g, {
        name: (liveProd && liveProd.name) || g.name || g.sku,
        image: (liveProd && (liveProd.image || (Array.isArray(liveProd.images) && liveProd.images[0]))) || g.image || 'logo.png',
        costPrice: Number((liveProd && (liveProd.costPrice ?? liveProd.cost ?? liveProd.buyPrice)) ?? g.costPrice ?? 0) || 0,
        liveStock: stock
      });
    }).filter(g => g.liveStock > 0);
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
    db.ref('promoGiftConfig').on('value', snap => {
      const val = snap.val();
      if (val && typeof val === 'object') {
        window.tlmFreeGiftConfig = Object.assign({}, DEFAULT_GIFT_CONFIG, val, {
          gifts: Array.isArray(val.gifts) ? val.gifts : (val.gifts ? Object.values(val.gifts) : [])
        });
      } else {
        window.tlmFreeGiftConfig = Object.assign({}, DEFAULT_GIFT_CONFIG);
      }
      evaluateAndRenderCartGiftUI();
      if (document.getElementById('tlmAdminGiftContainer')) renderAdminGiftManager();
    });
  }

  // --------------------------------------------------------------------------
  // 4. CART CUSTOMER CHOICE GIFT SELECTOR & AUTO-REVOKE
  // --------------------------------------------------------------------------
  window.tlmSelectFreeGift = function(skuOrId) {
    const choices = getEligibleGiftChoices();
    const picked = choices.find(c => String(c.sku) === String(skuOrId) || String(c.productId) === String(skuOrId));
    if (!picked) return;

    window.tlmSelectedFreeGift = {
      id: picked.productId || picked.sku,
      productId: picked.productId || picked.sku,
      sku: picked.sku || picked.productId,
      name: picked.name,
      variant: picked.variant || '',
      image: picked.image,
      price: 0,
      costPrice: picked.costPrice || 0,
      qty: 1,
      quantity: 1,
      isFreeGift: true
    };
    evaluateAndRenderCartGiftUI();
  };

  function evaluateAndRenderCartGiftUI() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;

    const cfg = window.tlmFreeGiftConfig || DEFAULT_GIFT_CONFIG;
    let host = document.getElementById('tlmCartFreeGiftHost');

    if (!cfg.enabled) {
      window.tlmSelectedFreeGift = null;
      if (host) host.remove();
      return;
    }

    const choices = getEligibleGiftChoices();
    if (choices.length === 0) {
      window.tlmSelectedFreeGift = null;
      if (host) host.remove();
      return;
    }

    const cartArr = Array.isArray(window.cart) ? window.cart : [];
    const paidItemCount = cartArr.filter(i => i && !i.isFreeGift).length;
    if (paidItemCount === 0) {
      window.tlmSelectedFreeGift = null;
      if (host) host.remove();
      return;
    }

    const minSpend = Number(cfg.minSpend) || 50000;
    const netSubtotal = getNetPaidSubtotal();
    const blockedByPromo = !cfg.allowWithPromo && hasActivePromoCode();
    const isUnlocked = !blockedByPromo && netSubtotal >= minSpend;

    // Auto-revoke if net subtotal drops below minSpend, promo stacking disallowed, or chosen gift ran out of stock
    if (!isUnlocked) {
      window.tlmSelectedFreeGift = null;
    } else if (window.tlmSelectedFreeGift) {
      const stillValid = choices.find(
        c => String(c.sku) === String(window.tlmSelectedFreeGift.sku) || String(c.productId) === String(window.tlmSelectedFreeGift.productId)
      );
      if (!stillValid) {
        window.tlmSelectedFreeGift = null;
      } else {
        // Auto-select first if none selected yet? Keep user choice explicit, or pre-highlight
      }
    }

    if (!host) {
      host = document.createElement('div');
      host.id = 'tlmCartFreeGiftHost';
      // Insert right above the Promo Code input or Customer Details section inside cartModal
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
      host.innerHTML = `
        <div class="tlm-gift-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.8rem;color:#fde047;font-weight:700;">
            <span>🎁 နောက်ထပ် <span style="color:#fff;font-size:0.88rem;">${remain.toLocaleString()} Ks</span> ထပ်ဝယ်လျှင် အခမဲ့လက်ဆောင် (${choices.length} မျိုးထဲမှ ၁ မျိုး) ရွေးခွင့်ရပါမည်!</span>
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

    // Unlocked: Render Customer Choice Gift Selector (Max 1 gift per order)
    const selectedSku = window.tlmSelectedFreeGift ? String(window.tlmSelectedFreeGift.sku) : '';
    const cardsHtml = choices.map(g => {
      const isSel = selectedSku && (String(g.sku) === selectedSku || String(g.productId) === selectedSku);
      return `
        <div class="tlm-gift-card ${isSel ? 'selected' : ''}" onclick="window.tlmSelectFreeGift('${String(g.sku || g.productId).replace(/'/g, "\\'")}')">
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

    host.innerHTML = `
      <div class="tlm-gift-box" style="border-color:rgba(52,211,153,0.5);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="font-size:0.84rem;font-weight:800;color:#34d399;">🎉 ဂုဏ်ယူပါတယ်! အခမဲ့လက်ဆောင် ၁ မျိုး စိတ်ကြိုက်ရွေးချယ်ပါ</div>
          <span style="font-size:0.7rem;background:rgba(16,185,129,0.18);color:#34d399;padding:2px 8px;border-radius:999px;font-weight:700;">FREE GIFT</span>
        </div>
        ${!selectedSku ? `<div style="font-size:0.74rem;color:#fde047;margin-top:4px;">⚠️ အောက်ပါ လက်ဆောင်များထဲမှ နှစ်သက်ရာ ၁ မျိုးကို နှိပ်ရွေးပေးပါခင်ဗျာ —</div>` : ''}
        <div class="tlm-gift-grid">${cardsHtml}</div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 5. ORDER PAYLOAD INJECTION, INVENTORY STOCK DEDUCT & CANCEL RESTORE
  // --------------------------------------------------------------------------
  window.tlmAttachFreeGiftToOrder = function(orderObj) {
    if (!orderObj || typeof orderObj !== 'object') return orderObj;
    const gift = window.tlmSelectedFreeGift;
    if (!gift) return orderObj;

    const items = Array.isArray(orderObj.items) ? orderObj.items.slice() : [];
    const alreadyHasGift = items.some(i => i && i.isFreeGift);
    if (!alreadyHasGift) {
      items.push({
        id: gift.productId || gift.sku,
        productId: gift.productId || gift.sku,
        sku: gift.sku,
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
      productId: gift.productId || gift.sku,
      sku: gift.sku,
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
    const skuText = gift.sku ? ` [SKU: ${gift.sku}]` : '';
    return `\n🎁 FREE GIFT (အခမဲ့လက်ဆောင် - 0 Ks): ${gift.name}${vText}${skuText} x1`;
  };

  window.tlmAdjustFreeGiftStock = async function(giftItem, delta) {
    if (!giftItem || typeof firebase === 'undefined' || !firebase.database) return;
    const prod = findProductByIdOrSku(giftItem.productId || giftItem.sku);
    if (!prod || !prod.id) return;
    const db = firebase.database();
    const prodRef = db.ref('products/' + prod.id);
    await prodRef.transaction(curr => {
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

  // Intercept Firebase orders push/set to attach Free Gift, deduct stock & format Telegram
  function hookFirebaseOrderWrites() {
    if (typeof firebase === 'undefined' || !firebase.database) {
      setTimeout(hookFirebaseOrderWrites, 600);
      return;
    }
    const origRef = firebase.database.Database.prototype.ref;
    if (origRef.__tlmGiftHooked) return;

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

        // Restore free gift stock if Admin cancels or returns an order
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
    firebase.database.Database.prototype.ref.__tlmGiftHooked = true;
  }

  // Intercept fetch('/api/telegram...' or similar webhook) to inject FREE GIFT line in Telegram message
  const origFetch = window.fetch;
  if (origFetch && !origFetch.__tlmGiftTelegramHooked) {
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
    window.fetch.__tlmGiftTelegramHooked = true;
  }

  // --------------------------------------------------------------------------
  // 6. ADMIN PANEL FREE GIFT MANAGER UI
  // --------------------------------------------------------------------------
  window.renderAdminGiftManager = function() {
    const container = document.getElementById('tlmAdminGiftContainer');
    if (!container) return;

    const cfg = window.tlmFreeGiftConfig || DEFAULT_GIFT_CONFIG;
    const prods = getAllProductsList();
    const optionsHtml = prods.map(p => {
      const stk = getProductAvailableStock(p);
      return `<option value="${p.id}">${p.sku ? '[' + p.sku + '] ' : ''}${p.name} (Stock: ${stk})</option>`;
    }).join('');

    const currentGiftsHtml = (cfg.gifts || []).map((g, idx) => {
      const liveP = findProductByIdOrSku(g.productId || g.sku);
      const stk = liveP ? getProductAvailableStock(liveP, g.variant) : 0;
      const cost = liveP ? (liveP.costPrice ?? liveP.cost ?? g.costPrice ?? 0) : (g.costPrice || 0);
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:12px;margin-top:8px;">
          <div>
            <div style="font-weight:700;font-size:0.84rem;color:#fff;">🎁 ${g.name} ${g.variant ? `<span style="color:#fbbf24;">(${g.variant})</span>` : ''}</div>
            <div style="font-size:0.73rem;color:#94a3b8;">SKU: ${g.sku || '-'} • လက်ကျန် Stock: <strong style="color:${stk > 0 ? '#34d399' : '#fb7185'};">${stk}</strong> • အရင်းဈေး: ${Number(cost).toLocaleString()} Ks</div>
          </div>
          <button type="button" onclick="window.tlmAdminRemoveGiftItem(${idx})" style="background:rgba(244,63,94,0.18);border:1px solid rgba(251,113,133,0.45);color:#fb7185;border-radius:999px;padding:5px 12px;font-size:0.74rem;font-weight:700;cursor:pointer;">ဖယ်ရှားမည်</button>
        </div>
      `;
    }).join('') || `<div style="font-size:0.78rem;color:#94a3b8;margin-top:8px;">လက်ဆောင်ပစ္စည်း မထည့်ရသေးပါ (၂–၃ မျိုး ထည့်သွင်းနိုင်ပါသည်)။</div>`;

    container.innerHTML = `
      <div class="tlm-admin-gift-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <div style="font-size:1rem;font-weight:800;color:#fde047;">🎁 Customer Choice Free Gift အစီအစဉ် ထိန်းချုပ်ခန်း</div>
            <div style="font-size:0.76rem;color:#94a3b8;">သတ်မှတ်ငွေပြည့်ပါက ဝယ်သူစိတ်ကြိုက် ၁ မျိုး ရွေးချယ်ခွင့်ပေးမည့် လက်ဆောင်စနစ်</div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;background:rgba(255,255,255,0.06);padding:7px 14px;border-radius:999px;border:1px solid rgba(255,255,255,0.14);">
            <input type="checkbox" id="tlmAdminGiftEnabled" ${cfg.enabled ? 'checked' : ''} />
            <span style="font-size:0.82rem;font-weight:700;color:${cfg.enabled ? '#34d399' : '#cbd5e1'};">${cfg.enabled ? 'ဖွင့်ထားသည် (Active)' : 'ပိတ်ထားသည် (Off)'}</span>
          </label>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:14px;">
          <div>
            <label style="display:block;font-size:0.76rem;color:#cbd5e1;margin-bottom:4px;">အနည်းဆုံး ဝယ်ယူရမည့် အသားတင်ငွေပမာဏ (Ks)</label>
            <input type="number" id="tlmAdminGiftMinSpend" value="${Number(cfg.minSpend) || 50000}" style="width:100%;padding:9px 12px;border-radius:10px;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.16);color:#fff;font-size:0.85rem;" />
          </div>
          <div style="display:flex;align-items:flex-end;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);width:100%;">
              <input type="checkbox" id="tlmAdminGiftAllowPromo" ${cfg.allowWithPromo ? 'checked' : ''} />
              <span style="font-size:0.78rem;color:#e2e8f0;">Promo Code သုံးထားလျှင်လည်း Free Gift ပေးမည်</span>
            </label>
          </div>
        </div>

        <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:12px;margin-top:8px;">
          <div style="font-size:0.82rem;font-weight:700;color:#fde047;margin-bottom:8px;">➕ လက်ဆောင်ပစ္စည်း ထပ်ထည့်ရန် (အများဆုံး ၃–၄ မျိုး)</div>
          <div style="display:grid;grid-template-columns:2fr 1fr auto;gap:8px;">
            <select id="tlmAdminGiftProdSelect" style="padding:9px 10px;border-radius:10px;background:rgba(15,23,42,0.95);border:1px solid rgba(255,255,255,0.16);color:#fff;font-size:0.8rem;">
              <option value="">-- ပစ္စည်းရွေးချယ်ပါ --</option>
              ${optionsHtml}
            </select>
            <input type="text" id="tlmAdminGiftVariantInput" placeholder="အရောင်/Variant (ဥပမာ- ပန်းရောင်)" style="padding:9px 10px;border-radius:10px;background:rgba(15,23,42,0.95);border:1px solid rgba(255,255,255,0.16);color:#fff;font-size:0.8rem;" />
            <button type="button" onclick="window.tlmAdminAddGiftItem()" style="background:linear-gradient(135deg,#fde047,#f59e0b);color:#090d16;border:none;border-radius:10px;padding:9px 14px;font-size:0.8rem;font-weight:800;cursor:pointer;">ထည့်မည်</button>
          </div>
          <div style="margin-top:10px;">${currentGiftsHtml}</div>
        </div>

        <div style="margin-top:16px;display:flex;justify-content:flex-end;">
          <button type="button" onclick="window.tlmAdminSaveGiftConfig()" style="background:linear-gradient(135deg,#10b981,#059669);color:#fff;border:none;border-radius:999px;padding:10px 22px;font-size:0.84rem;font-weight:800;cursor:pointer;box-shadow:0 8px 20px rgba(16,185,129,0.3);">💾 လက်ဆောင်အစီအစဉ် သိမ်းဆည်းမည်</button>
        </div>
      </div>
    `;
  };

  window.tlmAdminAddGiftItem = function() {
    const sel = document.getElementById('tlmAdminGiftProdSelect');
    const varInp = document.getElementById('tlmAdminGiftVariantInput');
    if (!sel || !sel.value) {
      alert('လက်ဆောင်ပေးမည့် ပစ္စည်းကို အရင်ရွေးချယ်ပေးပါ ခင်ဗျာ။');
      return;
    }
    const prod = findProductByIdOrSku(sel.value);
    if (!prod) return;
    const cfg = window.tlmFreeGiftConfig || DEFAULT_GIFT_CONFIG;
    cfg.gifts = Array.isArray(cfg.gifts) ? cfg.gifts : [];
    cfg.gifts.push({
      productId: prod.id,
      sku: prod.sku || prod.id,
      name: prod.name,
      variant: (varInp && varInp.value.trim()) || '',
      image: prod.image || (Array.isArray(prod.images) && prod.images[0]) || '',
      costPrice: Number(prod.costPrice ?? prod.cost ?? prod.buyPrice ?? 0) || 0
    });
    renderAdminGiftManager();
  };

  window.tlmAdminRemoveGiftItem = function(idx) {
    const cfg = window.tlmFreeGiftConfig || DEFAULT_GIFT_CONFIG;
    if (Array.isArray(cfg.gifts)) {
      cfg.gifts.splice(idx, 1);
      renderAdminGiftManager();
    }
  };

  window.tlmAdminSaveGiftConfig = function() {
    if (typeof firebase === 'undefined' || !firebase.database) return;
    const enabled = !!document.getElementById('tlmAdminGiftEnabled')?.checked;
    const minSpend = Number(document.getElementById('tlmAdminGiftMinSpend')?.value) || 50000;
    const allowWithPromo = !!document.getElementById('tlmAdminGiftAllowPromo')?.checked;
    const gifts = (window.tlmFreeGiftConfig && window.tlmFreeGiftConfig.gifts) || [];

    const payload = { enabled, minSpend, allowWithPromo, gifts, updatedAt: Date.now() };
    firebase.database().ref('promoGiftConfig').set(payload).then(() => {
      alert('✅ Free Gift အစီအစဉ်ကို သိမ်းဆည်းပြီးပါပြီ!');
    });
  };

  function mountAdminGiftPanelIfVisible() {
    const adminRoot = document.getElementById('adminDiscountsSection') ||
      document.getElementById('discountsTab') ||
      document.querySelector('[id*="discount" i], [id*="promo" i]');
    if (adminRoot && !document.getElementById('tlmAdminGiftContainer')) {
      const div = document.createElement('div');
      div.id = 'tlmAdminGiftContainer';
      adminRoot.prepend(div);
      renderAdminGiftManager();
    }
  }

  // --------------------------------------------------------------------------
  // 7. HOOK POST-ORDER RESET & REALTIME CART OBSERVER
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
    if (document.body) {
      const obs = new MutationObserver(() => {
        evaluateAndRenderCartGiftUI();
        mountAdminGiftPanelIfVisible();
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
