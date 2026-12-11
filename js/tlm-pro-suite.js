// ============================================================================
// TOLIMOLI MYANMAR - PRO STOREFRONT & ADMIN SUITE (V207)
// Includes:
// 1. VIP System & Cart Progress Bar Master ON/OFF Switches (Non-destructive)
// 2. 4-Digit App Privacy PIN Lock
// 3. Facebook / TikTok In-App Browser Guide Banner
// 4. Smart Cart Upsell Strip (+1 Click Add)
// 5. Client-Side Payment Slip Image Auto-Compression
// 6. COD Return-Risk Customer Badge in Admin Orders
// 7. 1-Click Waybill / Royal Express Copy Button in Admin Orders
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

  function saveSuiteToggles(next) {
    const merged = Object.assign(getSuiteToggles(), next || {});
    try { localStorage.setItem(SUITE_STATE_KEY, JSON.stringify(merged)); } catch (_) {}
    applyStorefrontToggleVisibility();
    if (typeof firebase !== 'undefined' && firebase.database) {
      firebase.database().ref('foc_campaign_settings/suiteToggles').set(merged).catch(() => {});
    }
    return merged;
  }

  // Sync toggles from Firebase if available
  function initSuiteToggleListener() {
    if (typeof firebase === 'undefined' || !firebase.database) {
      setTimeout(initSuiteToggleListener, 700);
      return;
    }
    firebase.database().ref('foc_campaign_settings/suiteToggles').on('value', snap => {
      const val = snap.val();
      if (val && typeof val === 'object') {
        try { localStorage.setItem(SUITE_STATE_KEY, JSON.stringify(Object.assign(getSuiteToggles(), val))); } catch (_) {}
        applyStorefrontToggleVisibility();
        renderMasterSwitchesInAdmin();
      }
    });
  }

  // --------------------------------------------------------------------------
  // 1. APPLY VIP & CART PROGRESS BAR ON/OFF VISIBILITY
  // --------------------------------------------------------------------------
  function applyStorefrontToggleVisibility() {
    const { vipEnabled, cartProgressBarEnabled } = getSuiteToggles();

    // Header VIP button
    document.querySelectorAll('header button, nav button, [id*="vip" i]').forEach(el => {
      const txt = (el.textContent || '').trim();
      if ((el.id === 'headerVipBtn' || txt === 'VIP' || /^\d+%$/.test(txt)) && el.closest('header, nav, div[style*="justify-content"]')) {
        if (!el.closest('#adminModal') && !el.closest('[id*="admin" i]')) {
          el.style.display = vipEnabled ? '' : 'none';
        }
      }
    });

    // Cart Modal controls
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (cartModal) {
      // Member Card / Invite Code block
      const memberInp = cartModal.querySelector('#vipCodeInput, #memberCodeInput, #inviteCodeInput, input[placeholder*="TLM-" i], input[placeholder*="INVITE" i]');
      if (memberInp) {
        const cardContainer = memberInp.closest('div[style*="border"], div[style*="background"], div[style*="margin"]') || memberInp.parentElement?.parentElement;
        if (cardContainer) {
          cardContainer.style.display = vipEnabled ? '' : 'none';
        }
      }
      if (!vipEnabled && typeof window.tlmClearMemberAndInviteCode === 'function') {
        window.tlmClearMemberAndInviteCode(true);
      }

      // Top Cart Progress Bar ("နောက်ထပ် ... ဝယ်ယူလျှင် Free Deli ရရှိပါမည်" / "100k Free Deli" / "100k Mystery Gift")
      const nodes = cartModal.querySelectorAll('div');
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (el.closest('#tlmCartFreeGiftHost') || el.closest('#tlmSmartUpsellHost')) continue;
        const txt = (el.textContent || '').trim();
        if ((txt.includes('100k Free Deli') || txt.includes('100k Mystery Gift')) && txt.length < 220) {
          el.style.display = cartProgressBarEnabled ? '' : 'none';
          break;
        }
      }
    }
  }

  function renderMasterSwitchesInAdmin() {
    const { vipEnabled, cartProgressBarEnabled } = getSuiteToggles();

    // 1. Mount VIP System Master Switch right above "Silver Member" inside VIP Members tab
    if (!document.getElementById('tlmVipMasterSwitchBar')) {
      const allEls = document.querySelectorAll('div, span, h3, h4, strong, b');
      for (let i = 0; i < allEls.length; i++) {
        const el = allEls[i];
        if (el.children.length > 1) continue;
        const txt = (el.textContent || '').trim();
        if (txt === 'Silver Member') {
          // Walk up to find the card wrapper that holds Silver Member, Gold VIP & Platinum VIP
          let card = el.parentElement;
          while (card && card !== document.body && !(card.textContent || '').includes('Platinum VIP')) {
            card = card.parentElement;
          }
          if (card && card !== document.body) {
            const bar = document.createElement('div');
            bar.id = 'tlmVipMasterSwitchBar';
            bar.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:11px 14px;margin-bottom:14px;border-radius:12px;background:rgba(251,191,36,0.1);border:1px solid rgba(251,191,36,0.4);';
            bar.innerHTML = `
              <div style="flex:1;min-width:220px;">
                <div style="font-size:0.84rem;font-weight:800;color:#fde047;">👑 VIP Member စနစ် တစ်ခုလုံး အဖွင့် / အပိတ် (Master Switch)</div>
                <div style="font-size:0.72rem;color:#cbd5e1;margin-top:2px;">ပိတ်ထားပါက သတ်မှတ်ထားသည့် % များ မပျက်စီးဘဲ ဝဘ်ဆိုက်ဘက်တွင် VIP နှင့် Member Card အကွက်ကို ခေတ္တဖျောက်ထားပါမည်။</div>
              </div>
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;background:rgba(15,23,42,0.9);padding:7px 14px;border-radius:999px;border:1px solid rgba(251,191,36,0.45);">
                <input type="checkbox" id="tlmMasterVipChk" ${vipEnabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:#fde047;" />
                <span id="tlmMasterVipLbl" style="font-size:0.78rem;font-weight:800;color:${vipEnabled ? '#34d399' : '#fb7185'};">${vipEnabled ? 'ဖွင့်ထားသည် (ON)' : 'ပိတ်ထားသည် (OFF)'}</span>
              </label>
            `;
            // Insert right before Silver Member's row container
            let silverRow = el;
            while (silverRow.parentElement && silverRow.parentElement !== card) {
              silverRow = silverRow.parentElement;
            }
            card.insertBefore(bar, silverRow);

            bar.querySelector('#tlmMasterVipChk').addEventListener('change', (e) => {
              const on = !!e.target.checked;
              saveSuiteToggles({ vipEnabled: on });
              const lbl = document.getElementById('tlmMasterVipLbl');
              if (lbl) {
                lbl.textContent = on ? 'ဖွင့်ထားသည် (ON)' : 'ပိတ်ထားသည် (OFF)';
                lbl.style.color = on ? '#34d399' : '#fb7185';
              }
            });
          }
          break;
        }
      }
    }

    // 2. Mount Cart Progress Bar Master Switch above Unified FOC card in Discounts & VIP tab
    const focHost = document.getElementById('tlmUnifiedFocBody');
    if (focHost && focHost.parentElement && !document.getElementById('tlmCartBarSwitchBox')) {
      const box = document.createElement('div');
      box.id = 'tlmCartBarSwitchBox';
      box.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;margin-top:14px;margin-bottom:10px;border-radius:14px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.4);';
      box.innerHTML = `
        <div style="flex:1;min-width:220px;">
          <div style="font-size:0.84rem;font-weight:800;color:#34d399;">🛒 ခြင်းတောင်းထိပ်ဆုံး Progress Bar (100k Free Deli / Mystery Gift) အဖွင့် / အပိတ်</div>
          <div style="font-size:0.72rem;color:#cbd5e1;margin-top:2px;">FOC & Customer Choice စနစ်နှင့် ၂ ထပ်မဖြစ်စေရန် ခြင်းတောင်းထိပ်ဆုံး Progress Bar အတန်းကို ဖွင့်/ပိတ် ထိန်းချုပ်နိုင်ပါသည်။</div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;background:rgba(15,23,42,0.9);padding:7px 14px;border-radius:999px;border:1px solid rgba(52,211,153,0.45);">
          <input type="checkbox" id="tlmMasterCartBarChk" ${cartProgressBarEnabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:#34d399;" />
          <span id="tlmMasterCartBarLbl" style="font-size:0.78rem;font-weight:800;color:${cartProgressBarEnabled ? '#34d399' : '#fb7185'};">${cartProgressBarEnabled ? 'ဖွင့်ထားသည် (ON)' : 'ပိတ်ထားသည် (OFF)'}</span>
        </label>
      `;
      focHost.parentElement.insertBefore(box, focHost);
      box.querySelector('#tlmMasterCartBarChk').addEventListener('change', (e) => {
        const on = !!e.target.checked;
        saveSuiteToggles({ cartProgressBarEnabled: on });
        const lbl = document.getElementById('tlmMasterCartBarLbl');
        if (lbl) {
          lbl.textContent = on ? 'ဖွင့်ထားသည် (ON)' : 'ပိတ်ထားသည် (OFF)';
          lbl.style.color = on ? '#34d399' : '#fb7185';
        }
      });
    }
  }

  // --------------------------------------------------------------------------
  // 2. 4-DIGIT APP PRIVACY PIN LOCK
  // --------------------------------------------------------------------------
  function showPinOverlay(mode) {
    if (document.getElementById('tlmPinLockOverlay')) return;
    const savedPin = localStorage.getItem(PIN_STORAGE_KEY) || '';
    const overlay = document.createElement('div');
    overlay.id = 'tlmPinLockOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(7,10,20,0.97);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;padding:20px;';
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
          overlay.remove();
        } else {
          overlay.querySelector('#tlmPinErr').textContent = 'PIN နံပါတ် မှားယွင်းနေပါသည်။';
          inp.value = '';
        }
      } else {
        localStorage.setItem(PIN_STORAGE_KEY, val);
        sessionStorage.setItem('tlm_pin_unlocked', '1');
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
        const ok = confirm('PIN နံပါတ် မေ့သွားသဖြင့် လက်ရှိ App Privacy PIN ကို ဖျက်ပြီး ပြန်ဝင်မည်လား?');
        if (!ok) return;
        localStorage.removeItem(PIN_STORAGE_KEY);
        sessionStorage.setItem('tlm_pin_unlocked', '1');
        updatePinButtonBadge();
        overlay.remove();
        alert('🔓 App Privacy PIN ကို Reset လုပ်ပြီးပါပြီ။ ထိပ်ဆုံးရှိ 🔓 ခလုတ်မှတစ်ဆင့် PIN အသစ် ပြန်ထားနိုင်ပါသည်။');
      };
    }
  }

  function updatePinButtonBadge() {
    const btn = document.getElementById('tlmHeaderPinBtn');
    if (!btn) return;
    const active = !!localStorage.getItem(PIN_STORAGE_KEY);
    btn.textContent = active ? '🔒' : '🔓';
    btn.style.borderColor = active ? 'rgba(52,211,153,0.6)' : 'rgba(255,255,255,0.18)';
  }

  function mountHeaderPinButton() {
    if (document.getElementById('tlmHeaderPinBtn')) return;
    const vipBtn = document.getElementById('headerVipBtn') ||
      Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').trim() === 'VIP' || /^\d+%$/.test((b.textContent || '').trim()));
    if (!vipBtn || !vipBtn.parentElement) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'tlmHeaderPinBtn';
    btn.title = 'App Privacy PIN Lock';
    btn.style.cssText = 'width:34px;height:34px;border-radius:999px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);color:#fff;font-size:0.9rem;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;margin-right:4px;';
    btn.onclick = () => showPinOverlay('setup');
    vipBtn.parentElement.insertBefore(btn, vipBtn);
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
    if (typeof window.updateCartTotal === 'function') window.updateCartTotal();
    if (typeof window.renderCart === 'function') window.renderCart();
  };

  function renderSmartCartUpsell() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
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
      .filter(p => p && !inCartIds.has(String(p.id)) && (Number(p.stock ?? p.qty ?? 0) > 0) && Number(p.price) > 0 && Number(p.price) <= 25000)
      .slice(0, 3);

    if (!candidates.length) {
      if (host) host.remove();
      return;
    }

    if (!host) {
      host = document.createElement('div');
      host.id = 'tlmSmartUpsellHost';
      const promoInp = cartModal.querySelector('input[placeholder*="PROMO" i], input[placeholder*="DISCOUNT" i]');
      const anchor = promoInp ? (promoInp.closest('div[style*="margin"], div') || promoInp.parentElement) : null;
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
      <div style="margin:10px 0;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.1);">
        <div style="font-size:0.76rem;font-weight:800;color:#fde047;margin-bottom:7px;">✨ တွဲဖက်ဝယ်ယူရန် အကြံပြုပစ္စည်းများ (တစ်ချက်နှိပ် ထပ်ထည့်နိုင်သည်)</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;">
          ${candidates.map(p => `
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:7px;text-align:center;">
              <img src="${p.image || 'logo.png'}" style="width:42px;height:42px;object-fit:cover;border-radius:7px;margin-bottom:4px;" />
              <div style="font-size:0.68rem;font-weight:700;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>
              <div style="font-size:0.68rem;color:#34d399;font-weight:800;margin:2px 0 5px;">${Number(p.price).toLocaleString()} Ks</div>
              <button type="button" onclick="window.tlmQuickAddUpsell('${String(p.id).replace(/'/g, "\\'")}')" style="width:100%;background:rgba(251,191,36,0.18);border:1px solid rgba(251,191,36,0.45);color:#fde047;border-radius:7px;padding:3px 0;font-size:0.68rem;font-weight:800;cursor:pointer;">+ ထည့်မည်</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 5. CLIENT-SIDE PAYMENT SLIP AUTO-COMPRESSION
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
  // 6 & 7. ADMIN COD RETURN RISK BADGE & 1-CLICK WAYBILL COPY
  // --------------------------------------------------------------------------
  window.tlmCopyWaybillText = function(btn, encodedText) {
    const txt = decodeURIComponent(encodedText);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    const orig = btn.textContent;
    btn.textContent = '✅ Copied!';
    setTimeout(() => { btn.textContent = orig; }, 1600);
  };

  function enhanceAdminOrderCards() {
    const adminRoot = document.getElementById('adminModal') || document.querySelector('[id*="admin" i]');
    if (!adminRoot) return;

    const allOrders = Array.isArray(window.orders) ? window.orders : (window.ordersMap ? Object.values(window.ordersMap) : []);
    const returnCounts = {};
    allOrders.forEach(o => {
      if (!o || !o.phone) return;
      const st = String(o.status || '').toLowerCase();
      if (st.includes('cancel') || st.includes('return')) {
        const ph = String(o.phone).replace(/\D/g, '');
        if (ph) returnCounts[ph] = (returnCounts[ph] || 0) + 1;
      }
    });

    const cards = adminRoot.querySelectorAll('div[style*="border"], div[style*="background"]');
    cards.forEach(card => {
      if (card.dataset.tlmOrderEnhanced === '1') return;
      const txt = card.textContent || '';
      if (!txt.includes('09') || (!txt.includes('MMK') && !txt.includes('Ks'))) return;
      if (card.querySelectorAll('div[style*="border"]').length > 4) return;

      const phoneMatch = txt.match(/(09\d{7,9})/);
      if (!phoneMatch) return;
      card.dataset.tlmOrderEnhanced = '1';
      const phone = phoneMatch[1];

      // Add Return Risk Badge if phone has previous cancelled/returned orders
      const badCnt = returnCounts[phone] || 0;
      if (badCnt > 0) {
        const badge = document.createElement('span');
        badge.style.cssText = 'display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:rgba(244,63,94,0.22);border:1px solid rgba(251,113,133,0.55);color:#fb7185;font-size:0.68rem;font-weight:800;';
        badge.textContent = `⚠️ Return Risk (${badCnt} ကြိမ်)`;
        card.insertBefore(badge, card.firstChild);
      }

      // Add 1-Click Waybill Copy button
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = '📋 Waybill Copy';
      copyBtn.style.cssText = 'margin-top:6px;margin-left:6px;padding:4px 10px;border-radius:8px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#38bdf8;font-size:0.72rem;font-weight:800;cursor:pointer;';
      const cleanLines = txt.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 8).join('\n');
      copyBtn.onclick = (e) => {
        e.stopPropagation();
        window.tlmCopyWaybillText(copyBtn, encodeURIComponent(cleanLines));
      };
      card.appendChild(copyBtn);
    });
  }

  // --------------------------------------------------------------------------
  // BOOT
  // --------------------------------------------------------------------------
  function bootProSuite() {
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
      renderMasterSwitchesInAdmin();
      renderSmartCartUpsell();
      enhanceAdminOrderCards();
    };

    runPass();
    if (document.body) {
      const obs = new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(runPass, 140);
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
