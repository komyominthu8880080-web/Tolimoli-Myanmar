// ============================================================================
// TOLIMOLI MYANMAR - PRO STOREFRONT & ADMIN SUITE (V210)
// Exact-ID integration with index.html, vip-member.js & free-gift-system.js
// ============================================================================
(function() {
  if (window.__tlmProSuiteInstalled) return;
  window.__tlmProSuiteInstalled = true;

  const SUITE_STATE_KEY = 'tlm_pro_suite_toggles_v1';
  const PIN_STORAGE_KEY = 'tlm_privacy_app_pin';

  function getSuiteToggles() {
    try {
      const saved = JSON.parse(localStorage.getItem(SUITE_STATE_KEY) || 'null');
      return Object.assign({
        vipEnabled: true,
        cartProgressBarEnabled: true
      }, saved || {});
    } catch (_) {
      return { vipEnabled: true, cartProgressBarEnabled: true };
    }
  }

  window.tlmIsVipSystemEnabled = function() {
    return getSuiteToggles().vipEnabled !== false;
  };
  window.tlmIsCartMilestoneEnabled = function() {
    return getSuiteToggles().cartProgressBarEnabled !== false;
  };

  function syncAdminSwitchUI() {
    const { vipEnabled, cartProgressBarEnabled } = getSuiteToggles();
    const vipChk = document.getElementById('tlmMasterVipChk');
    const vipLbl = document.getElementById('tlmMasterVipLbl');
    if (vipChk) vipChk.checked = !!vipEnabled;
    if (vipLbl) {
      vipLbl.textContent = vipEnabled ? 'ဖွင့်ထားသည် (ON)' : 'ပိတ်ထားသည် (OFF)';
      vipLbl.style.color = vipEnabled ? '#34d399' : '#fb7185';
    }

    const barChk = document.getElementById('tlmMasterCartBarChk');
    const barLbl = document.getElementById('tlmMasterCartBarLbl');
    if (barChk) barChk.checked = !!cartProgressBarEnabled;
    if (barLbl) {
      barLbl.textContent = cartProgressBarEnabled ? 'ဖွင့်ထားသည် (ON)' : 'ပိတ်ထားသည် (OFF)';
      barLbl.style.color = cartProgressBarEnabled ? '#34d399' : '#fb7185';
    }
  }

  function applyStorefrontToggleVisibility() {
    const { vipEnabled, cartProgressBarEnabled } = getSuiteToggles();
    syncAdminSwitchUI();

    document.documentElement.classList.toggle('tlm-hide-vip', !vipEnabled);
    // 1. Header VIP button (#btnVipMemberHeader)
    const hdrVip = document.getElementById('btnVipMemberHeader');
    if (hdrVip) hdrVip.style.display = vipEnabled ? 'inline-flex' : 'none';

    // 2. Checkout Member Card / Invite Code panel (#tlmCheckoutMemberPanel)
    const memberPanel = document.getElementById('tlmCheckoutMemberPanel');
    if (memberPanel) memberPanel.style.display = vipEnabled ? 'block' : 'none';
    const vipNotice = document.getElementById('custVipNotice');
    if (vipNotice && !vipEnabled) vipNotice.style.display = 'none';

    if (!vipEnabled) {
      document.querySelectorAll('.tlm-member-price-tag').forEach(el => el.remove());
      if (typeof window.tlmClearMemberAndInviteCode === 'function') {
        window.tlmClearMemberAndInviteCode(true);
      }
    }

    // 3. Top Cart Progress Bar permanently removed
  }

  function getRtdbInstance() {
    if (typeof fbDb !== 'undefined' && fbDb) return fbDb;
    if (typeof database !== 'undefined' && database) return database;
    if (typeof firebase !== 'undefined' && firebase.database) return firebase.database();
    return null;
  }

  window.tlmToggleSuiteSetting = function(key, checked) {
    const merged = Object.assign(getSuiteToggles(), { [key]: !!checked });
    try { localStorage.setItem(SUITE_STATE_KEY, JSON.stringify(merged)); } catch (_) {}
    applyStorefrontToggleVisibility();
    if (typeof window.renderCartUI === 'function') {
      try { window.renderCartUI(); } catch (_) {}
    }
    const rdb = getRtdbInstance();
    if (rdb) {
      rdb.ref('shop_settings/vipSystemEnabled').set(!!merged.vipEnabled).catch(() => {});
      rdb.ref('tlm_member_config/vipSystemEnabled').set(!!merged.vipEnabled).catch(() => {});
      rdb.ref('foc_campaign_settings/suiteToggles').set(merged).catch(() => {});
    }
  };

  function initSuiteToggleListener() {
    const rdb = getRtdbInstance();
    if (!rdb) {
      setTimeout(initSuiteToggleListener, 600);
      return;
    }
    const applyRemoteVipFlag = (flag) => {
      if (typeof flag !== 'boolean') return;
      const merged = Object.assign(getSuiteToggles(), { vipEnabled: flag });
      try { localStorage.setItem(SUITE_STATE_KEY, JSON.stringify(merged)); } catch (_) {}
      applyStorefrontToggleVisibility();
    };
    rdb.ref('shop_settings/vipSystemEnabled').on('value', snap => applyRemoteVipFlag(snap.val()));
    rdb.ref('tlm_member_config/vipSystemEnabled').on('value', snap => applyRemoteVipFlag(snap.val()));
    rdb.ref('foc_campaign_settings/suiteToggles').on('value', snap => {
      const val = snap.val();
      if (val && typeof val === 'object' && typeof val.vipEnabled === 'boolean') {
        applyRemoteVipFlag(val.vipEnabled);
      }
    });
  }

  // --------------------------------------------------------------------------
  // 2. 4-DIGIT APP PRIVACY PIN LOCK (WITH 1-TAP FORGOT PIN RESET)
  // --------------------------------------------------------------------------
  function showPinOverlay(mode) {
    if (document.getElementById('tlmPinLockOverlay')) return;
    const savedPin = localStorage.getItem(PIN_STORAGE_KEY) || '';
    const overlay = document.createElement('div');
    overlay.id = 'tlmPinLockOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999999;background:#070a14;display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.innerHTML = `
      <div style="width:100%;max-width:340px;background:#11172d;border:1px solid rgba(251,191,36,0.38);border-radius:20px;padding:22px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.75);">
        <div style="font-size:2rem;margin-bottom:6px;">🔒</div>
        <div style="font-size:0.98rem;font-weight:800;color:#fde047;">
          ${mode === 'unlock' ? 'App Privacy Lock ဖွင့်ရန်' : (savedPin ? 'App PIN ပြင်ဆင် / ပိတ်ရန်' : 'ဂဏန်း ၄ လုံး Privacy PIN သတ်မှတ်ရန်')}
        </div>
        <div style="font-size:0.75rem;color:#94a3b8;margin-top:4px;">
          ${mode === 'unlock' ? 'သင့်ဖုန်းထဲမှ ကိုယ်ရေးလုံခြုံမှုအတွက် PIN ၄ လုံး ရိုက်ထည့်ပါ' : 'အခြားသူ ဖုန်းယူသုံးမိလျှင် App ထဲ ဝင်မကြည့်နိုင်စေရန် PIN ထားနိုင်ပါသည်'}
        </div>
        <input type="password" inputmode="numeric" maxlength="4" id="tlmPinField" placeholder="••••"
          style="width:160px;margin:14px auto;display:block;text-align:center;letter-spacing:10px;font-size:1.4rem;font-weight:900;padding:10px;border-radius:12px;background:#090d1a;border:1px solid rgba(251,191,36,0.5);color:#fff;" />
        <div id="tlmPinErr" style="font-size:0.74rem;color:#fb7185;min-height:18px;margin-bottom:8px;"></div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button type="button" id="tlmPinConfirmBtn" style="flex:1;background:linear-gradient(135deg,#fde047,#f59e0b);color:#090d16;border:none;border-radius:10px;padding:10px;font-weight:800;font-size:0.82rem;cursor:pointer;">
            ${mode === 'unlock' ? 'ဖွင့်မည်' : 'PIN သိမ်းမည်'}
          </button>
          ${mode !== 'unlock' && savedPin ? `<button type="button" id="tlmPinDisableBtn" style="background:rgba(244,63,94,0.2);color:#fb7185;border:1px solid rgba(251,113,133,0.4);border-radius:10px;padding:10px 12px;font-weight:700;font-size:0.78rem;cursor:pointer;">PIN ပိတ်မည်</button>` : ''}
          ${mode !== 'unlock' ? `<button type="button" id="tlmPinCloseBtn" style="background:rgba(255,255,255,0.08);color:#cbd5e1;border:none;border-radius:10px;padding:10px 12px;font-size:0.78rem;cursor:pointer;">ပိတ်</button>` : ''}
        </div>
        ${mode === 'unlock' ? `
          <div style="margin-top:14px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
            <button type="button" id="tlmForgotPinResetBtn" style="background:none;border:none;color:#94a3b8;text-decoration:underline;font-size:0.74rem;cursor:pointer;padding:4px 8px;">
              🔑 PIN မေ့သွားပါသလား? (Reset PIN)
            </button>
          </div>
        ` : ''}
      </div>
    `;
    document.body.appendChild(overlay);
    const inp = overlay.querySelector('#tlmPinField');
    setTimeout(() => inp && inp.focus(), 50);

    overlay.querySelector('#tlmPinConfirmBtn').onclick = () => {
      const val = (inp.value || '').trim();
      if (!/^\d{4}$/.test(val)) {
        overlay.querySelector('#tlmPinErr').textContent = 'ဂဏန်း ၄ လုံး အတိအကျ ရိုက်ထည့်ပါ ခင်ဗျာ။';
        return;
      }
      if (mode === 'unlock') {
        if (val === savedPin) {
          sessionStorage.setItem('tlm_pin_unlocked', '1');
          document.documentElement.classList.remove('tlm-app-locked');
          overlay.remove();
        } else {
          overlay.querySelector('#tlmPinErr').textContent = 'PIN နံပါတ် မှားယွင်းနေပါသည်။';
          inp.value = '';
        }
      } else {
        localStorage.setItem(PIN_STORAGE_KEY, val);
        sessionStorage.setItem('tlm_pin_unlocked', '1');
        document.documentElement.classList.remove('tlm-app-locked');
        updatePinButtonBadge();
        overlay.remove();
        alert('🔒 ဂဏန်း ၄ လုံး Privacy PIN ကို ဖွင့်လိုက်ပါပြီ!');
      }
    };

    const disBtn = overlay.querySelector('#tlmPinDisableBtn');
    if (disBtn) {
      disBtn.onclick = () => {
        localStorage.removeItem(PIN_STORAGE_KEY);
        updatePinButtonBadge();
        overlay.remove();
        alert('🔓 App Privacy PIN ကို ပိတ်လိုက်ပါပြီ။');
      };
    }
    const clsBtn = overlay.querySelector('#tlmPinCloseBtn');
    if (clsBtn) clsBtn.onclick = () => overlay.remove();

    const forgotBtn = overlay.querySelector('#tlmForgotPinResetBtn');
    if (forgotBtn) {
      forgotBtn.onclick = () => {
        if (!confirm('PIN နံပါတ် မေ့သွားသဖြင့် လက်ရှိ App Privacy PIN ကို ဖျက်ပြီး ပြန်ဝင်မည်လား?')) return;
        localStorage.removeItem(PIN_STORAGE_KEY);
        sessionStorage.setItem('tlm_pin_unlocked', '1');
        document.documentElement.classList.remove('tlm-app-locked');
        updatePinButtonBadge();
        overlay.remove();
        alert('🔓 App Privacy PIN ကို Reset လုပ်ပြီးပါပြီ။');
      };
    }
  }

  function updatePinButtonBadge() {
    const btn = document.getElementById('tlmHeaderPinBtn');
    if (!btn) return;
    const active = !!localStorage.getItem(PIN_STORAGE_KEY);
    btn.textContent = active ? '🔒' : '🔓';
    btn.style.borderColor = active ? 'rgba(52,211,153,0.65)' : 'rgba(255,255,255,0.2)';
  }

  window.tlmOpenPinSetup = function() { showPinOverlay('setup'); };
  function mountHeaderPinButton() {
    if (document.getElementById('tlmHeaderPinBtn')) return;
    const maskBtn = document.getElementById('btnDiscreetMask') || document.getElementById('btnVipMemberHeader');
    if (!maskBtn || !maskBtn.parentElement) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'tlmHeaderPinBtn';
    btn.className = 'btn-header-action';
    btn.title = 'App Privacy PIN Lock';
    btn.style.cssText = 'width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.2);color:#fff;font-size:0.9rem;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;';
    btn.onclick = () => showPinOverlay('setup');
    maskBtn.parentElement.insertBefore(btn, maskBtn);
    updatePinButtonBadge();
  }

  // --------------------------------------------------------------------------
  // 3. FACEBOOK / TIKTOK IN-APP BROWSER GUIDE BANNER
  // --------------------------------------------------------------------------
  function checkInAppBrowserBanner() {
    const ua = navigator.userAgent || '';
    const isInApp = /FBAN|FBAV|FB_IAB|TikTok|BytedanceWebview|Instagram|Line/i.test(ua);
    if (!isInApp || sessionStorage.getItem('tlm_inapp_dismissed') === '1' || document.getElementById('tlmInAppGuideBanner')) return;

    const banner = document.createElement('div');
    banner.id = 'tlmInAppGuideBanner';
    banner.style.cssText = 'position:fixed;bottom:64px;left:12px;right:12px;z-index:99990;background:linear-gradient(135deg,#1e293b,#0f172a);border:1px solid rgba(251,191,36,0.55);border-radius:14px;padding:11px 14px;box-shadow:0 12px 30px rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:space-between;gap:10px;';
    banner.innerHTML = `
      <div style="font-size:0.75rem;color:#f8fafc;line-height:1.4;">
        <strong style="color:#fde047;">💡 Chrome / Safari ဖြင့် ဖွင့်သုံးရန် အကြံပြုပါသည်</strong><br/>
        ညာဘက်အပေါ်ထောင့် <strong>•••</strong> ကိုနှိပ်၍ <strong>Open in Browser</strong> ဖြင့်ဖွင့်ပါက ခြင်းတောင်းမှတ်ဉာဏ် မပျောက်ဘဲ App သွင်းနိုင်ပါမည်။
      </div>
      <button type="button" style="background:rgba(255,255,255,0.12);border:none;color:#fff;border-radius:999px;width:24px;height:24px;font-weight:800;cursor:pointer;flex-shrink:0;">×</button>
    `;
    banner.querySelector('button').onclick = () => {
      sessionStorage.setItem('tlm_inapp_dismissed', '1');
      banner.remove();
    };
    document.body.appendChild(banner);
  }

  // --------------------------------------------------------------------------
  // 4. SMART CART UPSELL STRIP (+1 CLICK ADD)
  // --------------------------------------------------------------------------
  window.tlmQuickAddUpsell = function(prodId) {
    if (typeof window.addToCart === 'function') {
      window.addToCart(prodId);
      return;
    }
    const prods = Array.isArray(window.products) ? window.products : [];
    const p = prods.find(x => String(x.id) === String(prodId));
    if (!p) return;
    window.cart = Array.isArray(window.cart) ? window.cart : [];
    const existing = window.cart.find(c => String(c.id) === String(p.id) && !c.isFreeGift);
    if (existing) {
      existing.qty = (Number(existing.qty || existing.quantity) || 1) + 1;
      existing.quantity = existing.qty;
    } else {
      window.cart.push({
        id: p.id,
        sku: p.sku || '',
        name: p.name,
        price: Number(p.price) || 0,
        image: p.image || 'logo.png',
        qty: 1,
        quantity: 1
      });
    }
    if (typeof window.renderCartUI === 'function') window.renderCartUI();
  };

  function renderSmartCartUpsell() {
    const cartModal = document.getElementById('cartModal');
    if (!cartModal) return;

    const cartArr = Array.isArray(window.cart) ? window.cart : [];
    const paidItems = cartArr.filter(i => i && !i.isFreeGift && !i.isFoc);
    let host = document.getElementById('tlmSmartUpsellHost');

    if (paidItems.length === 0) {
      if (host) host.remove();
      return;
    }

    const prods = Array.isArray(window.products) ? window.products : [];
    if (!prods.length) return;

    const inCartIds = new Set(paidItems.map(i => String(i.id)));
    const candidates = prods
      .filter(p => p && !p.isHidden && !inCartIds.has(String(p.id)) && (Number(p.stock ?? p.qty ?? 0) > 0) && Number(p.price) > 0 && Number(p.price) <= 25000)
      .slice(0, 3);

    if (!candidates.length) {
      if (host) host.remove();
      return;
    }

    if (!host) {
      host = document.createElement('div');
      host.id = 'tlmSmartUpsellHost';
      const couponInp = document.getElementById('couponCodeInput');
      const anchor = couponInp ? couponInp.parentElement : null;
      if (anchor && anchor.parentElement) {
        anchor.parentElement.insertBefore(host, anchor);
      } else {
        cartModal.appendChild(host);
      }
    }

    const sig = candidates.map(c => c.id).join(',');
    if (host.dataset.upsellSig === sig) return;
    host.dataset.upsellSig = sig;

    host.innerHTML = `
      <div style="margin:8px 0;padding:9px 10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.1);max-width:100%;box-sizing:border-box;overflow:hidden;">
        <div style="font-size:0.74rem;font-weight:800;color:#fde047;margin-bottom:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">✨ တွဲဖက်ဝယ်ယူရန် အကြံပြုပစ္စည်းများ</div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;width:100%;box-sizing:border-box;">
          ${candidates.map(p => `
            <div style="min-width:0;overflow:hidden;background:rgba(15,23,42,0.85);border:1px solid rgba(255,255,255,0.1);border-radius:9px;padding:6px;text-align:center;box-sizing:border-box;">
              <img src="${p.image || 'logo.png'}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;margin-bottom:3px;" />
              <div style="font-size:0.66rem;font-weight:700;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>
              <div style="font-size:0.66rem;color:#34d399;font-weight:800;margin:2px 0 4px;">${Number(p.price).toLocaleString()} Ks</div>
              <button type="button" onclick="window.tlmQuickAddUpsell('${String(p.id).replace(/'/g, "\\'")}')" style="width:100%;background:rgba(251,191,36,0.18);border:1px solid rgba(251,191,36,0.45);color:#fde047;border-radius:6px;padding:3px 0;font-size:0.66rem;font-weight:800;cursor:pointer;">+ ထည့်မည်</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 5. CLIENT-SIDE PAYMENT SLIP AUTO-COMPRESSION (#slipFileInput)
  // --------------------------------------------------------------------------
  function bindSlipImageCompressor() {
    document.addEventListener('change', async (e) => {
      const inp = e.target;
      if (!inp || inp.type !== 'file' || !inp.files || !inp.files[0]) return;
      if (inp.dataset.tlmCompressed === '1') {
        inp.dataset.tlmCompressed = '0';
        return;
      }
      const file = inp.files[0];
      if (!file.type.startsWith('image/') || file.size <= 450 * 1024) return;

      try {
        const img = new Image();
        const url = URL.createObjectURL(file);
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
        const maxDim = 1100;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
          else { w = Math.round(w * (maxDim / h)); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);

        const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.76));
        if (blob && blob.size < file.size) {
          const dt = new DataTransfer();
          dt.items.add(new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }));
          inp.files = dt.files;
          inp.dataset.tlmCompressed = '1';
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } catch (_) {}
    }, true);
  }

  // --------------------------------------------------------------------------
  // 6 & 7. ADMIN COD RETURN RISK BADGE & 1-CLICK WAYBILL COPY (#adminOrdersContainer)
  // --------------------------------------------------------------------------
  window.tlmCopyWaybillById = function(btn, orderId) {
    const allOrders = Array.isArray(window.orders) ? window.orders : [];
    const o = allOrders.find(x => String(x.id) === String(orderId));
    if (!o) return;
    const isCod = /cod|ပစ္စည်းရောက်/i.test(String(o.payment || ''));
    const itemsLine = (o.items || []).map(i => `${i.name} x${i.qty}`).join(', ');
    const giftLine = o.freeGift ? `\n🎁 Free Gift: ${o.freeGift.name}` : '';
    const txt = [
      `📦 ${o.id} | Tolimoli Myanmar`,
      `👤 ${o.customer || ''} | 📞 ${o.phone || ''}`,
      `📍 ${o.township || ''} — ${o.address || ''}`,
      `🛍️ ${itemsLine}${giftLine}`,
      `💰 ${isCod ? 'COD ကောက်ခံရန်: ' + Number(o.total || 0).toLocaleString() + ' Ks' : 'ငွေချေပြီး (Prepaid)'}`,
      o.specialNote ? `📝 မှတ်ချက်: ${o.specialNote}` : ''
    ].filter(Boolean).join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(() => {});
    }
    const orig = btn.innerHTML;
    btn.innerHTML = '✅ Copied!';
    setTimeout(() => { btn.innerHTML = orig; }, 1600);
  };

  function enhanceAdminOrderCards() {
    const box = document.getElementById('adminOrdersContainer');
    if (!box) return;

    const allOrders = Array.isArray(window.orders) ? window.orders : [];
    const returnCounts = {};
    allOrders.forEach(o => {
      if (!o || !o.phone) return;
      const st = String(o.status || '');
      if (st.includes('Returned') || st.includes('Cancelled') || st.includes('ပယ်ဖျက်')) {
        const ph = String(o.phone).replace(/\D/g, '');
        if (ph) returnCounts[ph] = (returnCounts[ph] || 0) + 1;
      }
    });

    box.querySelectorAll('button[onclick^="openOrderDetailModal"]').forEach(dtlBtn => {
      const m = dtlBtn.getAttribute('onclick').match(/'([^']+)'/);
      if (!m) return;
      const oId = m[1];
      const btnGroup = dtlBtn.parentElement;
      if (btnGroup && !btnGroup.querySelector('.tlm-waybill-copy-btn')) {
        const cpBtn = document.createElement('button');
        cpBtn.type = 'button';
        cpBtn.className = 'action-badge tlm-waybill-copy-btn';
        cpBtn.style.cssText = 'background:#0d9488; color:#fff;';
        cpBtn.innerHTML = '<i class="fas fa-copy"></i> Waybill';
        cpBtn.onclick = (e) => {
          e.stopPropagation();
          window.tlmCopyWaybillById(cpBtn, oId);
        };
        btnGroup.appendChild(cpBtn);
      }

      const card = dtlBtn.closest('div[style*="border-radius:8px"]');
      if (!card || card.dataset.tlmRiskChecked === '1') return;
      card.dataset.tlmRiskChecked = '1';
      const ord = allOrders.find(x => String(x.id) === String(oId));
      const ph = ord ? String(ord.phone || '').replace(/\D/g, '') : '';
      const badCnt = ph ? (returnCounts[ph] || 0) : 0;
      if (badCnt > 0 && !card.textContent.includes('Return Risk')) {
        const headerRow = card.firstElementChild?.firstElementChild;
        if (headerRow) {
          const badge = document.createElement('span');
          badge.style.cssText = 'background:rgba(244,63,94,0.22);border:1px solid #fb7185;color:#fda4af;font-size:0.62rem;font-weight:800;padding:1px 6px;border-radius:999px;';
          badge.textContent = `⚠️ Return Risk (${badCnt} ကြိမ်)`;
          headerRow.appendChild(badge);
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // BOOT
  // --------------------------------------------------------------------------
  function bootProSuite() {
  // Permanently keep cart-threshold Free Delivery OFF so selected township fee always applies
  try {
    const lc = JSON.parse(localStorage.getItem('tm_logistics_config') || 'null');
    if (lc && typeof lc === 'object') {
      lc.freeDelivery = false; lc.freeDeliveryEnabled = false; lc.enableFreeDelivery = false; lc.freeDeliveryMinAmount = 999999999;
      localStorage.setItem('tm_logistics_config', JSON.stringify(lc));
    }
  } catch (_) {}

    initSuiteToggleListener();
    bindSlipImageCompressor();
    checkInAppBrowserBanner();

    if ((localStorage.getItem(PIN_STORAGE_KEY) || '') && sessionStorage.getItem('tlm_pin_unlocked') !== '1') {
      showPinOverlay('unlock');
    }

    let timer = null;
    const runPass = () => {
      mountHeaderPinButton();
      applyStorefrontToggleVisibility();
      renderSmartCartUpsell();
      enhanceAdminOrderCards();
    };

    runPass();
    if (document.body) {
      const obs = new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(runPass, 150);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootProSuite);
  } else {
    bootProSuite();
  }
})();
