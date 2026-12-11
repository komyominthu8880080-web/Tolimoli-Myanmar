// === Extracted from script [17] ===
(function() {
  // === 1. BUILT-IN QR CODE GENERATOR (Version 4-M 33x33, Reed-Solomon GF(256)) ===
  const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x; GF_LOG[x] = i;
    x <<= 1; if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }
  function rsGenPoly(deg) {
    let p = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) {
        next[j] ^= p[j];
        next[j + 1] ^= gfMul(p[j], GF_EXP[i]);
      }
      p = next;
    }
    return p;
  }
  function rsEncode(data, ecLen) {
    const gen = rsGenPoly(ecLen);
    const res = new Array(ecLen).fill(0);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.shift(); res.push(0);
      for (let j = 0; j < ecLen; j++) res[j] ^= gfMul(gen[j + 1], factor);
    }
    return res;
  }
  window.drawTlmQrToCanvas = function(canvas, text) {
    if (!canvas) return;
    const size = 33; // Version 4 (33x33)
    const mod = Array.from({ length: size }, () => new Int8Array(size)); // 0=empty, 1=dark, -1=light
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    function setFunc(r, c, dark) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mod[r][c] = dark ? 1 : -1; isFunc[r][c] = 1;
      }
    }
    function drawFinder(r0, c0) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const dark = (r >= 0 && r <= 6 && c >= 0 && c <= 6) && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFunc(r0 + r, c0 + c, dark);
        }
      }
    }
    drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        setFunc(26 + r, 26 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
      }
    }
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0); setFunc(i, 6, i % 2 === 0);
    }
    setFunc(size - 8, 8, true);
    const fmt = 0x5412; // Level M, Mask 0
    for (let i = 0; i < 15; i++) {
      const bit = ((fmt >> i) & 1) === 1;
      if (i < 6) setFunc(8, i, bit);
      else if (i < 8) setFunc(8, i + 1, bit);
      else setFunc(14 - i, 8, bit);
      if (i < 8) setFunc(size - 1 - i, 8, bit);
      else setFunc(8, size - 15 + i, bit);
    }
    // Encode Byte stream (max 62 chars in 64 data codewords)
    const bytes = new TextEncoder().encode(String(text).slice(0, 62));
    const bits = [];
    function pushBits(val, len) { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); }
    pushBits(4, 4); pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    pushBits(0, 4);
    while (bits.length % 8 !== 0) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    const pads = [0xec, 0x11]; let pi = 0;
    while (codewords.length < 64) { codewords.push(pads[pi % 2]); pi++; }
    const b0 = codewords.slice(0, 32), b1 = codewords.slice(32, 64);
    const ec0 = rsEncode(b0, 18), ec1 = rsEncode(b1, 18);
    const finalBytes = [];
    for (let i = 0; i < 32; i++) { finalBytes.push(b0[i], b1[i]); }
    for (let i = 0; i < 18; i++) { finalBytes.push(ec0[i], ec1[i]); }
    const allBits = [];
    for (const b of finalBytes) pushBits(b, 8);
    while (allBits.length < 807) allBits.push(0);

    let bi = 0, up = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = up ? (size - 1 - i) : i;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!isFunc[r][c]) {
            const bit = allBits[bi++] || 0;
            const masked = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
            mod[r][c] = masked ? 1 : -1;
          }
        }
      }
      up = !up;
    }
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    const quiet = 2, total = size + quiet * 2, cell = w / total;
    ctx.fillStyle = '#000000';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (mod[r][c] === 1) {
          ctx.fillRect(Math.floor((c + quiet) * cell), Math.floor((r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  };

  // === 2. MEMBER SESSION STATE ===
  window.tlmActiveMember = null;
  window.tlmActiveReferral = localStorage.getItem('tlm_referral_code') || '';
  window.tlmStealthMode = localStorage.getItem('tlm_stealth_mode') === '1';
  window.tlmMemberConfig = {
    silverPct: 5, silverTarget: 50000, silverOrders: 2, silverFreeDeli: false,
    goldTarget: 250000, goldOrders: 5, goldPct: 8, goldFreeDeli: true,
    platinumTarget: 500000, platinumOrders: 10, platinumPct: 10, platinumFreeDeli: true, platinumGift: true,
    cartFreeDeliTarget: 50000, cartMysteryGiftTarget: 80000,
    pointsPerKs: 1000, pointRedeemKs: 10,
    referralFriendPct: 5, referrerCreditKs: 3000,
    restockBonusPct: 3, restockDays: 30,
    luckyWheelEnabled: true
  };
  try {
    const cachedCfg = localStorage.getItem('tlm_member_config');
    if (cachedCfg) window.tlmMemberConfig = { ...window.tlmMemberConfig, ...JSON.parse(cachedCfg) };
  } catch (_) {}

  window.renderDynamicMemberBenefitsInfo = function() {
    const box = document.getElementById('memberBenefitsDynamicList');
    if (!box) return;
    const c = window.tlmMemberConfig || {};
    const sPct = Number(c.silverPct ?? 5), sAmt = Number(c.silverTarget || 50000), sOrd = Number(c.silverOrders || 2);
    const gPct = Number(c.goldPct ?? 8), gAmt = Number(c.goldTarget || 250000), gOrd = Number(c.goldOrders || 5);
    const pPct = Number(c.platinumPct ?? 10), pAmt = Number(c.platinumTarget || 500000), pOrd = Number(c.platinumOrders || 10);
    const ptsPer = Number(c.pointsPerKs || 1000), ptsVal = Number(c.pointRedeemKs || 10);

    const sCond = [sAmt > 0 ? `${sAmt.toLocaleString()} ကျပ်အထက်` : '', sOrd > 0 ? `${sOrd} ကြိမ်မြောက်` : ''].filter(Boolean).join(' / ');
    const gCond = [gAmt > 0 ? `စုစုပေါင်း ${gAmt.toLocaleString()} ကျပ်` : '', gOrd > 0 ? `${gOrd} ကြိမ်မြောက်` : ''].filter(Boolean).join(' / ');
    const pCond = [pAmt > 0 ? `စုစုပေါင်း ${pAmt.toLocaleString()} ကျပ်` : '', pOrd > 0 ? `${pOrd} ကြိမ်မြောက်` : ''].filter(Boolean).join(' / ');

    box.innerHTML = `
      <b style="color:#fde047;">🪪 Member Card အကျိုးခံစားခွင့်များ:</b><br>
      • <b>Silver${sCond ? ` (${sCond})` : ''}:</b> ပုံမှန်ပစ္စည်းတိုင်း <b>${sPct}% OFF</b>${c.silverFreeDeli ? ' + <b>Free Deli</b>' : ''}<br>
      • <b>Gold VIP${gCond ? ` (${gCond})` : ''}:</b> <b>${gPct}% OFF</b>${c.goldFreeDeli !== false ? ' + ရန်ကုန်/မန္တလေး <b>Free Deli</b>' : ''}<br>
      • <b>Platinum VIP${pCond ? ` (${pCond})` : ''}:</b> <b>${pPct}% OFF</b>${c.platinumFreeDeli !== false ? ' + <b>Free Deli</b>' : ''}${c.platinumGift !== false ? ' + <b>အထူးလက်ဆောင်</b>' : ''}<br>
      • ဝယ်ယူမှု <b>${ptsPer.toLocaleString()} ကျပ်</b>တိုင်း <b>1 Point (${ptsVal.toLocaleString()} ကျပ်)</b> ပြန်ရရှိမည်။
    `;
  };

  async function loadLiveMemberConfig() {
    renderDynamicMemberBenefitsInfo();
    try {
      const res = await fetch('/api/members?config=1&_t=' + Date.now());
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.config) {
        window.tlmMemberConfig = { ...window.tlmMemberConfig, ...data.config };
        localStorage.setItem('tlm_member_config', JSON.stringify(window.tlmMemberConfig));
        if (typeof loyaltyConfig !== 'undefined' && loyaltyConfig) {
          loyaltyConfig.redeemRate = Number(window.tlmMemberConfig.pointRedeemKs || 10);
        }
        populateAdminMemberConfigForm();
        renderDynamicMemberBenefitsInfo();
        enhanceCatalogMemberPrices();
        updateMemberHeaderAndCheckoutUI();
        if (typeof renderCartUI === 'function') renderCartUI();
      }
    } catch (_) {}
  }
  window.addEventListener('DOMContentLoaded', loadLiveMemberConfig);

  function populateAdminMemberConfigForm() {
    const c = window.tlmMemberConfig;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = v; };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
    setVal('cfgSilverPct', c.silverPct);
    setVal('cfgSilverTarget', c.silverTarget);
    setVal('cfgSilverOrders', c.silverOrders);
    setChk('cfgSilverFreeDeli', c.silverFreeDeli);
    setVal('cfgGoldTarget', c.goldTarget);
    setVal('cfgGoldOrders', c.goldOrders);
    setVal('cfgGoldPct', c.goldPct);
    setChk('cfgGoldFreeDeli', c.goldFreeDeli);
    setVal('cfgPlatinumTarget', c.platinumTarget);
    setVal('cfgPlatinumOrders', c.platinumOrders);
    setVal('cfgPlatinumPct', c.platinumPct);
    setChk('cfgPlatinumFreeDeli', c.platinumFreeDeli);
    setChk('cfgPlatinumGift', c.platinumGift);
    setVal('cfgCartFreeDeli', c.cartFreeDeliTarget);
    setVal('cfgCartMysteryGift', c.cartMysteryGiftTarget);
    setVal('cfgPointsPerKs', c.pointsPerKs);
    setVal('cfgPointRedeemKs', c.pointRedeemKs);
    setVal('cfgRefFriendPct', c.referralFriendPct);
    setVal('cfgReferrerCredit', c.referrerCreditKs);
    setVal('cfgRestockPct', c.restockBonusPct);
    setVal('cfgRestockDays', c.restockDays);
    setChk('cfgLuckyWheelEnabled', c.luckyWheelEnabled);
  }

  window.saveAdminMemberConfig = async function() {
    const num = (id, def) => {
      const raw = document.getElementById(id)?.value;
      return (raw === '' || raw === undefined || raw === null) ? def : Number(raw);
    };
    window.renderCartUI.__tlmVipWrapped = true;
    const chk = (id) => Boolean(document.getElementById(id)?.checked);
    const cfg = {
      silverPct: num('cfgSilverPct', 5),
      silverTarget: num('cfgSilverTarget', 50000),
      silverOrders: num('cfgSilverOrders', 2),
      silverFreeDeli: chk('cfgSilverFreeDeli'),
      goldTarget: num('cfgGoldTarget', 250000),
      goldOrders: num('cfgGoldOrders', 5),
      goldPct: num('cfgGoldPct', 8),
      goldFreeDeli: chk('cfgGoldFreeDeli'),
      platinumTarget: num('cfgPlatinumTarget', 500000),
      platinumOrders: num('cfgPlatinumOrders', 10),
      platinumPct: num('cfgPlatinumPct', 10),
      platinumFreeDeli: chk('cfgPlatinumFreeDeli'),
      platinumGift: chk('cfgPlatinumGift'),
      cartFreeDeliTarget: num('cfgCartFreeDeli', 50000),
      cartMysteryGiftTarget: num('cfgCartMysteryGift', 80000),
      pointsPerKs: num('cfgPointsPerKs', 1000),
      pointRedeemKs: num('cfgPointRedeemKs', 10),
      referralFriendPct: num('cfgRefFriendPct', 5),
      referrerCreditKs: num('cfgReferrerCredit', 3000),
      restockBonusPct: num('cfgRestockPct', 3),
      restockDays: num('cfgRestockDays', 30),
      luckyWheelEnabled: chk('cfgLuckyWheelEnabled')
    };
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': getAdminPinHeader(true) },
      body: JSON.stringify({ action: 'saveConfig', config: cfg })
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error || 'Save Error');
    window.tlmMemberConfig = { ...window.tlmMemberConfig, ...data.config };
    localStorage.setItem('tlm_member_config', JSON.stringify(window.tlmMemberConfig));
    if (window.tlmActiveMember && window.tlmActiveMember.code) {
      await refreshMemberFromServer(window.tlmActiveMember.code, window.tlmActiveMember._enteredPhone || '');
    }
    renderDynamicMemberBenefitsInfo();
    enhanceCatalogMemberPrices();
    updateMemberHeaderAndCheckoutUI();
    if (typeof renderCartUI === 'function') renderCartUI();
    alert('✅ VIP & Promotion စည်းကမ်းချက်များ အားလုံး သိမ်းဆည်းပြီးပါပြီ! Website တစ်ခုလုံးတွင် ချက်ချင်း အသက်ဝင်ပါပြီ။');
  };

  window.editAdminMember = async function(code) {
    const m = window.adminMembersCache.find(x => x && x.code === code);
    if (!m) return;
    const newTier = prompt(`${code} ၏ VIP Tier ပြောင်းရန် (Silver / Gold / Platinum):`, m.manualTier || 'Silver');
    if (newTier === null) return;
    const newWallet = prompt(`${code} ၏ Wallet Credit (Ks) ပြင်ဆင်ရန်:`, String(m.walletCredit || 0));
    if (newWallet === null) return;
    const newPts = prompt(`${code} ၏ Loyalty Points ပြင်ဆင်ရန်:`, String(m.points || 0));
    if (newPts === null) return;
    const newPhone = prompt(`${code} ၏ ဖုန်းနံပါတ် ပြင်ဆင်ရန်:`, String(m.phone || ''));
    if (newPhone === null) return;
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': getAdminPinHeader(true) },
      body: JSON.stringify({
        action: 'updateMember',
        code,
        manualTier: newTier.trim() || 'Silver',
        walletCredit: Number(newWallet) || 0,
        points: Number(newPts) || 0,
        phone: newPhone.trim()
      })
    });
    if (res.ok) {
      await loadAdminMembers();
      alert(`✅ ${code} အချက်အလက်များ ပြင်ဆင်ပြီးပါပြီ!`);
    }
  };

  const CONSUMABLE_KEYWORDS = ['lube', 'delay', 'sleeve', 'ring', 'ချောဆီ', 'ကြာဆေး', 'အစွပ်'];
  function isConsumableProduct(p) {
    if (!p) return false;
    const hay = `${p.category || ''} ${(Array.isArray(p.categories) ? p.categories.join(' ') : '')} ${p.name || ''}`.toLowerCase();
    return CONSUMABLE_KEYWORDS.some(k => hay.includes(k));
  }
  function isProductOnPromo(p) {
    if (!p) return false;
    return Number(p.origPrice || p.originalPrice || 0) > Number(p.price || 0) || Number(p.discountPercent || 0) > 0 || Boolean(p.isPromo);
  }
  function hasRestockBonusForProduct(p) {
    const m = window.tlmActiveMember;
    if (!m || !m.consumablePurchases || !isConsumableProduct(p)) return false;
    const thirtyDays = Number(window.tlmMemberConfig?.restockDays || 30) * 24 * 60 * 60 * 1000;
    const now = Date.now();
    return Object.values(m.consumablePurchases).some(ts => (now - Number(ts || 0)) <= thirtyDays);
  }

  function saveMemberSession(m) {
    window.tlmActiveMember = m;
    if (m) localStorage.setItem('tlm_member_session', JSON.stringify(m));
    else localStorage.removeItem('tlm_member_session');
    updateMemberHeaderAndCheckoutUI();
    enhanceCatalogMemberPrices();
    if (typeof renderCartUI === 'function') renderCartUI();
  }

  async function refreshMemberFromServer(code, phone) {
    try {
      const q = code ? `code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone || '')}` : `phone=${encodeURIComponent(phone)}`;
      const res = await fetch(`/api/members?${q}`);
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.member) {
        if (phone && data.member.phoneVerified) data.member._enteredPhone = phone;
        else if (window.tlmActiveMember && window.tlmActiveMember._enteredPhone) data.member._enteredPhone = window.tlmActiveMember._enteredPhone;
        saveMemberSession(data.member);
        return data.member;
      }
    } catch (_) {}
    return null;
  }

  // Handle ?m=TLM1001 & ?ref=TLM1001 on load
  window.addEventListener('DOMContentLoaded', async () => {
    try {
      const saved = localStorage.getItem('tlm_member_session');
      if (saved) {
        window.tlmActiveMember = JSON.parse(saved);
        updateMemberHeaderAndCheckoutUI();
      }
    } catch (_) {}

    const params = new URLSearchParams(window.location.search);
    const mCode = params.get('m') || params.get('member');
    const rCode = params.get('ref');
    if (rCode) {
      const cleanRef = rCode.trim().toUpperCase();
      window.tlmActiveReferral = cleanRef;
      localStorage.setItem('tlm_referral_code', cleanRef);
      if (typeof showToast === 'function') showToast(`🎁 Invite Code (${cleanRef}) ရရှိထားပါသည် - ပထမဆုံးအော်ဒါ 5% OFF!`, 'success');
    }
    if (mCode) {
      const m = await refreshMemberFromServer(mCode, window.tlmActiveMember?._enteredPhone || '');
      if (m && typeof showToast === 'function') {
        showToast(`👑 VIP Member (${m.code} • ${m.discountPct}% OFF) အလိုအလျောက် ချိတ်ဆက်ပြီးပါပြီ`, 'success');
      }
    } else if (window.tlmActiveMember && window.tlmActiveMember.code) {
      refreshMemberFromServer(window.tlmActiveMember.code, window.tlmActiveMember._enteredPhone || '');
    }
    setTimeout(enhanceCatalogMemberPrices, 500);
  });

  // === 3. LIVE MEMBER PRICE & RESTOCK BONUS ON PRODUCT CARDS ===
  function enhanceCatalogMemberPrices() {
    if (window.tlmIsVipSystemEnabled && !window.tlmIsVipSystemEnabled()) {
      document.querySelectorAll('.tlm-member-price-tag').forEach(el => el.remove());
      return;
    }
    const m = window.tlmActiveMember;
    const cards = document.querySelectorAll('.product-card, .prod-card, [data-product-id]');
    cards.forEach(card => {
      const oldBadge = card.querySelector('.tlm-member-price-tag');
      if (oldBadge) oldBadge.remove();
      if (!m) return;

      const pid = card.getAttribute('data-product-id') || card.getAttribute('data-id') || '';
      let prod = null;
      if (typeof products !== 'undefined' && Array.isArray(products)) {
        if (pid) prod = products.find(x => x && String(x.id) === String(pid));
        if (!prod) {
          const titleEl = card.querySelector('h3, h4, .prod-title, .product-title');
          const t = titleEl ? titleEl.innerText.trim() : '';
          if (t) prod = products.find(x => x && String(x.name).trim() === t);
        }
      }
      if (!prod || !Number(prod.price)) return;

      const tag = document.createElement('div');
      tag.className = 'tlm-member-price-tag';
      tag.style.cssText = 'margin-top:4px; padding:3px 6px; border-radius:5px; font-size:0.68rem; font-weight:800; line-height:1.3;';
      if (isProductOnPromo(prod)) {
        tag.style.background = 'rgba(148,163,184,0.15)';
        tag.style.color = '#94a3b8';
        tag.innerText = 'Promo ဈေးနှုန်း (Member % ထပ်မလျှော့ပါ)';
      } else {
        const restockExtra = hasRestockBonusForProduct(prod) ? Number(window.tlmMemberConfig?.restockBonusPct || 3) : 0;
        const totalPct = Number(m.discountPct || 5) + restockExtra;
        const mPrice = Math.round(Number(prod.price) * (100 - totalPct) / 100);
        tag.style.background = 'rgba(245,158,11,0.18)';
        tag.style.border = '1px solid rgba(245,158,11,0.5)';
        tag.style.color = '#fde047';
        tag.innerHTML = `👑 VIP (${totalPct}% OFF): <span style="color:#34d399;">${mPrice.toLocaleString()} Ks</span>`;
      }
      const priceEl = card.querySelector('.prod-price, .product-price, .price');
      if (priceEl && priceEl.parentNode) priceEl.parentNode.insertBefore(tag, priceEl.nextSibling);
      else card.appendChild(tag);
    });
  }
  if (typeof window.renderCatalog === 'function') {
    const origRenderCatalog = window.renderCatalog;
    window.renderCatalog = function() {
      const r = origRenderCatalog.apply(this, arguments);
      setTimeout(enhanceCatalogMemberPrices, 30);
      return r;
    };
  }

  // === 4. HEADER, CHECKOUT & GAMIFIED CART MILESTONE UI ===
  function updateMemberHeaderAndCheckoutUI() {
    const m = window.tlmActiveMember;
    const badge = document.getElementById('headerVipBadgeText');
    const dot = document.getElementById('headerVipActiveDot');
    if (badge) badge.innerText = m ? `${m.discountPct}%` : 'VIP';
    if (dot) dot.style.display = m ? 'block' : 'none';

    const codeIn = document.getElementById('tlmMemberCodeInput');
    if (codeIn && m && !codeIn.value) codeIn.value = m.code;
    else if (codeIn && !m && window.tlmActiveReferral && !codeIn.value) codeIn.value = window.tlmActiveReferral;

    const statusEl = document.getElementById('tlmCheckoutMemberStatus');
    const walletRow = document.getElementById('tlmCheckoutWalletRow');
    const voucherRow = document.getElementById('tlmFreeDeliVoucherRow');
    const enteredPhone = (document.getElementById('custPhone')?.value || m?._enteredPhone || '').replace(/[^0-9]/g, '');

    if (statusEl) {
      if (m) {
        const phoneMismatch = m.hasBoundPhone && enteredPhone.length >= 8 && !m.phoneVerified && m.phoneMasked && (enteredPhone.slice(0,4) + '****' + enteredPhone.slice(-3) !== m.phoneMasked);
        if (phoneMismatch) {
          statusEl.innerHTML = `<span style="color:#f87171;">⚠️ ဤ Member Card (${m.code}) သည် အခြားဖုန်းနံပါတ် (${m.phoneMasked}) နှင့် ချိတ်ဆက်ထားပါသည်။</span>`;
        } else {
          statusEl.innerHTML = `<span style="color:#34d399;">✅ <b>${m.code}</b> (${m.tier} • <b>${m.discountPct}% OFF</b> ပုံမှန်ပစ္စည်းများ)</span>`;
        }
        if (walletRow) {
          const wCredit = Number(m.walletCredit || 0);
          const vCount = Number(m.freeDeliveryVouchers || 0);
          walletRow.style.display = (wCredit > 0 || vCount > 0) ? 'block' : 'none';
          const wSpan = document.getElementById('tlmAvailWalletText');
          if (wSpan) wSpan.innerText = wCredit.toLocaleString();
          if (voucherRow) {
            voucherRow.style.display = vCount > 0 ? 'flex' : 'none';
            const vSpan = document.getElementById('tlmAvailVoucherText');
            if (vSpan) vSpan.innerText = vCount;
          }
        }
      } else if (window.tlmActiveReferral) {
        statusEl.innerHTML = `<span style="color:#38bdf8;">🎁 Invite Code <b>${window.tlmActiveReferral}</b> အသုံးပြုထားပါသည် (ပထမဆုံးအော်ဒါ 5% OFF)</span>`;
        if (walletRow) walletRow.style.display = 'none';
      } else {
        statusEl.innerHTML = `<span style="color:#94a3b8;">Member Card နံပါတ် (သို့) ဖုန်းနံပါတ် ရိုက်ထည့်ပြီး ${Number(window.tlmMemberConfig?.silverPct ?? 5)}%–${Number(window.tlmMemberConfig?.platinumPct ?? 10)}% လျှော့ဈေးရယူပါ။</span>`;
        if (walletRow) walletRow.style.display = 'none';
      }
    }
  }

  window.applyMemberOrReferralCode = async function() {
    const raw = (document.getElementById('tlmMemberCodeInput')?.value || '').trim().toUpperCase();
    const phone = (document.getElementById('custPhone')?.value || '').replace(/[^0-9]/g, '');
    if (!raw && phone.length >= 8) {
      const m = await refreshMemberFromServer('', phone);
      if (!m) alert('ဤဖုန်းနံပါတ်ဖြင့် Member Card မတွေ့ပါခင်ဗျာ');
      return;
    }
    if (!raw) return alert('Member Code (သို့) Invite Code ရိုက်ထည့်ပါ');
    const m = await refreshMemberFromServer(raw, phone);
    if (!m) {
      window.tlmActiveReferral = raw;
      localStorage.setItem('tlm_referral_code', raw);
      updateMemberHeaderAndCheckoutUI();
      if (typeof renderCartUI === 'function') renderCartUI();
      alert(`🎁 Invite Code (${raw}) ချိတ်ဆက်ပြီးပါပြီ!`);
    }
  };

  function updateGamifiedMilestoneBar(subTotal) {
    const bar = document.getElementById('tlmGamifiedMilestoneBar');
    if (!bar) return;
    if (window.tlmIsCartMilestoneEnabled && !window.tlmIsCartMilestoneEnabled()) {
      bar.innerHTML = '';
      bar.style.display = 'none';
      return;
    }
    const freeDeliTarget = Number(window.tlmMemberConfig?.cartFreeDeliTarget || 50000);
    const mysteryGiftTarget = Number(window.tlmMemberConfig?.cartMysteryGiftTarget || 80000);
    const pct = Math.min(100, Math.round((subTotal / mysteryGiftTarget) * 100));
    let msg = '';
    if (subTotal < freeDeliTarget) {
      msg = `🚚 နောက်ထပ် <b style="color:#fde047;">${(freeDeliTarget - subTotal).toLocaleString()} Ks</b> ထပ်ဝယ်ရုံဖြင့် <b>Delivery အခမဲ့</b> ရရှိပါမည်!`;
    } else if (subTotal < mysteryGiftTarget) {
      msg = `✅ <b>Free Delivery ရရှိပြီး!</b> နောက်ထပ် <b style="color:#34d399;">${(mysteryGiftTarget - subTotal).toLocaleString()} Ks</b> ထပ်ဝယ်ရင် <b style="color:#f472b6;">🎁 Mystery Gift</b> အခမဲ့ ရပါမည်!`;
    } else {
      msg = `🎉 <b>ဂုဏ်ယူပါသည်! Free Delivery + 🎁 တန်ဖိုးကြီး Mystery Gift ၂ ခုလုံး အခမဲ့ ရရှိပါပြီ!</b>`;
    }
    bar.innerHTML = `
      <div style="font-size:0.72rem; color:#f8fafc; margin-bottom:5px;">${msg}</div>
      <div style="height:7px; background:rgba(255,255,255,0.12); border-radius:6px; overflow:hidden;">
        <div style="height:100%; width:${pct}%; background:linear-gradient(90deg,#f59e0b,#10b981); transition:width 0.3s;"></div>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.63rem; color:#94a3b8; margin-top:3px;">
        <span>0 Ks</span>
        <span style="color:${subTotal>=freeDeliTarget?'#34d399':'#cbd5e1'};">🚚 ${Math.round(freeDeliTarget/1000)}k Free Deli</span>
        <span style="color:${subTotal>=mysteryGiftTarget?'#f472b6':'#cbd5e1'};">🎁 ${Math.round(mysteryGiftTarget/1000)}k Mystery Gift</span>
      </div>
    `;
  }

  // Hook into renderCartUI & checkVipBenefitsOnPhoneInput so member discounts, wallet, restock & milestones apply automatically
  window.__initVipMemberHooks = function() {
    if (typeof window.renderCartUI === 'function' && window.renderCartUI.__tlmVipWrapped) return;
  if (typeof window.checkVipBenefitsOnPhoneInput === 'function') {
    const origPhoneCheck = window.checkVipBenefitsOnPhoneInput;
    window.checkVipBenefitsOnPhoneInput = async function() {
      await origPhoneCheck.apply(this, arguments);
      const rawPhone = (document.getElementById('custPhone')?.value || '').trim();
      const digits = rawPhone.replace(/[^0-9]/g, '');
      if (!window.tlmActiveMember && digits.length >= 8) {
        try {
          const res = await fetch('/api/vip-member?phone=' + encodeURIComponent(digits));
          if (res.ok) {
            const d = await res.json();
            if (d && d.member && d.member.code) {
              d.member._enteredPhone = rawPhone;
              saveMemberSession(d.member);
            }
          }
        } catch (_) {}
      }
      if (window.tlmActiveMember) {
        await refreshMemberFromServer(window.tlmActiveMember.code, rawPhone);
      }
      updateMemberHeaderAndCheckoutUI();
      if (typeof window.renderCartUI === 'function') window.renderCartUI();
    };
  }

  if (typeof window.renderCartUI === 'function') {
    const origRenderCart = window.renderCartUI;
    window.renderCartUI = function() {
    var totEl = document.getElementById('cartTotal') || document.getElementById('cart-total');
      origRenderCart.apply(this, arguments);
      const sub = Array.isArray(window.cart)
        ? window.cart.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0)
        : 0;
      const m = window.tlmActiveMember;
      const cfg = window.tlmMemberConfig || {};
      const freeDeliTarget = Number(cfg.cartFreeDeliTarget || 100000);

      // Compute Member Card / Referral discount if applicable
      let memberDiscount = 0;
      const enteredPhone = (document.getElementById('custPhone')?.value || '').trim();
      const phoneValid = !m || !m.phone || !enteredPhone ||
        String(m.phone).replace(/[^0-9]/g, '').endsWith(enteredPhone.replace(/[^0-9]/g, '').slice(-7));

      if (m && phoneValid && (!window.tlmIsVipSystemEnabled || window.tlmIsVipSystemEnabled())) {
        const tier = String(m.tier || '').toLowerCase();
        let pct = 0;
        if (tier.includes('plat')) pct = Number(cfg.platinumPct ?? 5);
        else if (tier.includes('gold')) pct = Number(cfg.goldPct ?? 3);
        else pct = Number(cfg.silverPct ?? 2);
        memberDiscount += Math.round((sub * pct) / 100);
      } else if (!m && window.tlmActiveReferral) {
        memberDiscount += Math.round((sub * (Number(cfg.referralFriendPct ?? 5))) / 100);
      }

      const useWallet = Boolean(document.getElementById('chkUseMemberWallet')?.checked);
      const walletAvail = Number(m?.wallet || 0);
      const walletDiscount = (useWallet && m && phoneValid && walletAvail > 0) ? Math.min(walletAvail, Math.max(0, sub - memberDiscount)) : 0;

      const legacyDisc = phoneValid ? (Number(typeof currentVipStatus !== 'undefined' && currentVipStatus?.discountAmount) || 0) : 0;
      const extraDisc = Math.max(memberDiscount, legacyDisc) + walletDiscount;

      const isFreeDeli = Boolean(
        (m && phoneValid && m.freeDelivery) ||
        (typeof currentVipStatus !== 'undefined' && currentVipStatus?.isFreeDelivery) ||
        ((!window.tlmIsCartMilestoneEnabled || window.tlmIsCartMilestoneEnabled()) && freeDeliTarget > 0 && sub >= freeDeliTarget)
      );

      const rawDeli = isFreeDeli ? 0 : (Number(window._rawSelectedDeliFee ?? currentDeliveryFee ?? 0) || 0);
      if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = rawDeli;
      if (isFreeDeli) { window._isCartMilestoneFreeDeli = true; }

      const finalTotal = Math.max(0, sub - extraDisc + rawDeli);
      window.currentCheckoutTotalAmount = finalTotal;

      const subEl = document.getElementById('cartSubTotal');
      if (subEl) subEl.innerText = sub.toLocaleString() + ' Ks';

      const discEl = document.getElementById('cartDiscountText');
      if (discEl) discEl.innerText = '- ' + extraDisc.toLocaleString() + ' Ks';

      if (typeof window.applyNaturalCheckoutLabels === 'function') window.applyNaturalCheckoutLabels(isFreeDeli, rawDeli, Boolean((document.getElementById('custTownshipInput')?.value || '').trim() || currentSelectedTownship), sub);

      if (typeof updateCartProgressBar === 'function') {
        updateCartProgressBar(sub, freeDeliTarget > 0, freeDeliTarget, isFreeDeli);
      }
      const exactStr = finalTotal.toLocaleString() + ' MMK';
    if (totEl) totEl.innerText = exactStr;
      const stTot = document.getElementById('stickyCartTotalPrice');
      if (stTot) stTot.innerText = exactStr;
      setTimeout(() => {
        const t1 = document.getElementById('cartTotalPrice');
        const t2 = document.getElementById('stickyCartTotalPrice');
        if (t1 && t1.innerText !== exactStr) t1.innerText = exactStr;
        if (t2 && t2.innerText !== exactStr) t2.innerText = exactStr;
      }, 30);
      if (typeof updateGamifiedMilestoneBar === 'function') {
        updateGamifiedMilestoneBar(sub);
      }
    };;
  }

  // Wrap fetch to inject Member Discount, Mystery Gift note & recordOrder update when /api/orders is called
  };
  window.__initVipMemberHooks();

  function getQualifyingVipTier(totalSpent, orderCount) {
    const c = window.tlmMemberConfig || {};
    const sAmt = Number(c.silverTarget || 50000), sOrd = Number(c.silverOrders || 2);
    const gAmt = Number(c.goldTarget || 250000), gOrd = Number(c.goldOrders || 5);
    const pAmt = Number(c.platinumTarget || 500000), pOrd = Number(c.platinumOrders || 10);

    if ((pAmt > 0 && totalSpent >= pAmt) || (pOrd > 0 && orderCount >= pOrd)) return 'Platinum';
    if ((gAmt > 0 && totalSpent >= gAmt) || (gOrd > 0 && orderCount >= gOrd)) return 'Gold';
    if ((sAmt > 0 && totalSpent >= sAmt) || (sOrd > 0 && orderCount >= sOrd)) return 'Silver';
    return null;
  }

  async function autoEnrollOrSyncCustomerVip(phoneRaw, custName, extraSubTotal, extraTotal, recordPayload) {
    const cleanPhone = String(phoneRaw || '').replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length < 7) return null;

    let pastSpent = 0;
    let pastCount = 0;
    if (typeof orders !== 'undefined' && Array.isArray(orders)) {
      orders.forEach(o => {
        if (!o || !o.phone) return;
        const op = String(o.phone).replace(/[^0-9]/g, '');
        if (!op) return;
        const samePhone = op === cleanPhone || op.endsWith(cleanPhone.slice(-8)) || cleanPhone.endsWith(op.slice(-8));
        const st = String(o.status || '');
        if (samePhone && !st.includes('Cancel') && !st.includes('Returned') && !st.includes('ပယ်ဖျက်')) {
          pastSpent += (Number(o.total) || 0);
          pastCount += 1;
        }
      });
    }

    const totalSpent = pastSpent + (Number(extraTotal) || 0);
    const totalCount = pastCount + ((Number(extraTotal) || 0) > 0 ? 1 : 0);
    const qualTier = getQualifyingVipTier(totalSpent, totalCount);

    let memberObj = window.tlmActiveMember;
    if (!memberObj || !memberObj.code) {
      memberObj = await refreshMemberFromServer('', cleanPhone);
    }

    if (!memberObj && qualTier) {
      try {
        const res = await origFetch('/api/members', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'issueCard',
            phone: cleanPhone,
            name: custName || 'VIP Member',
            manualTier: qualTier,
            walletCredit: 0
          })
        });
        const d = await res.json();
        if (d && d.member) {
          memberObj = d.member;
          memberObj._enteredPhone = cleanPhone;
          saveMemberSession(memberObj);
        }
      } catch (_) {}
    }

    if (memberObj && memberObj.code && recordPayload) {
      try {
        const r2 = await origFetch('/api/members', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...recordPayload,
            memberCode: memberObj.code,
            phone: cleanPhone,
            customerName: custName || memberObj.name || ''
          })
        });
        const d2 = await r2.json();
        if (d2 && d2.member) {
          d2.member._enteredPhone = cleanPhone;
          saveMemberSession(d2.member);
          return d2.member;
        }
      } catch (_) {}
    }
    return memberObj;
  }

  const origFetch = window.fetch;
  window.fetch = async function(resource, init) {
    const urlStr = typeof resource === 'string' ? resource : (resource && resource.url) || '';
    if (init && init.headers) { const hPin = init.headers['x-admin-pin'] || init.headers['X-Admin-Pin']; if (hPin && String(hPin).trim()) { window._tlmCapturedAdminPin = String(hPin).trim(); try { sessionStorage.setItem('tlm_verified_pin', window._tlmCapturedAdminPin); } catch (_) {} } }
    if (urlStr.includes('/api/orders') && init && init.method === 'POST' && init.body) {
      try {
        const payload = JSON.parse(init.body);
        const m = window.tlmActiveMember;
        if (window.tlmComputedTotalDiscount > 0) {
          payload.discount = window.tlmComputedTotalDiscount;
          payload.discountAmount = window.tlmComputedTotalDiscount;
        }
        const sub = Number(payload.subTotal || payload.subtotal || 0);
        const notes = [];
        if (m && m.code) {
          payload.memberCode = m.code;
          notes.push(`👑 VIP Card: ${m.code} (${m.tier})`);
        }
        if (window.tlmActiveReferral) {
          payload.referralCode = window.tlmActiveReferral;
          notes.push(`🎁 Invite Ref: ${window.tlmActiveReferral}`);
        }
        if (sub >= Number(window.tlmMemberConfig?.cartMysteryGiftTarget || 80000)) {
          notes.push('🎁 80k Mystery Gift Unlocked');
        }
        if (notes.length > 0) {
          payload.specialNote = [payload.specialNote, ...notes].filter(Boolean).join(' | ');
        }
        const finalTot = Math.max(0, sub - Number(payload.discountAmount || 0)) + Number(payload.deliveryFee || payload.deliFee || 0);
        payload.total = finalTot;
        init.body = JSON.stringify(payload);

        const response = await origFetch.call(this, resource, init);
        if (response.ok) {
          const consumableCats = [];
          (payload.items || []).forEach(it => {
            if (isConsumableProduct(it)) consumableCats.push(it.category || 'consumable');
          });
          autoEnrollOrSyncCustomerVip(payload.phone || '', payload.customer || '', sub, finalTot, {
            action: 'recordOrder',
            subTotal: sub,
            total: finalTot,
            walletUsed: window.tlmComputedWalletUsed || 0,
            pointsUsed: window.currentRedeemedPointsUsedCount || 0,
            usedFreeDeliVoucher: Boolean(document.getElementById('chkUseMemberFreeDeli')?.checked),
            referralCode: window.tlmActiveReferral || '',
            consumableCategories: consumableCats
          }).then(() => {
            if (window.tlmActiveReferral) {
              localStorage.removeItem('tlm_referral_code');
              window.tlmActiveReferral = '';
            }
          }).catch(() => {});
        }
        return response;
      } catch (_) {}
    }
    return origFetch.apply(this, arguments);
  };

  // Hook showOrderSuccessScreen to offer VIP Lucky Wheel
  if (typeof window.showOrderSuccessScreen === 'function') {
    const origSuccess = window.showOrderSuccessScreen;
    window.showOrderSuccessScreen = function(o) {
      const r = origSuccess.apply(this, arguments);
      setTimeout(() => {
        if (window.tlmMemberConfig?.luckyWheelEnabled !== false && window.tlmActiveMember && Number(window.tlmActiveMember.spinTokens || 0) > 0) {
          openLuckyWheelModal();
        }
      }, 900);
      return r;
    };
  }

  // === 5. DIGITAL STEALTH E-CARD MODAL CONTROLS ===
  window.openMemberCardModal = function() {
  var mcEl = document.getElementById('memberCardModal');
  if (mcEl) {
    document.body.appendChild(mcEl);
    mcEl.style.setProperty('z-index', '2147483647', 'important');
  }
    renderDynamicMemberBenefitsInfo();
    loadLiveMemberConfig();
    const m = window.tlmActiveMember;
    const loginView = document.getElementById('memberLoginView');
    const dashView = document.getElementById('memberDashboardView');
    const stealthBtn = document.getElementById('btnToggleStealthCard');
    if (m) {
      if (loginView) loginView.style.display = 'none';
      if (dashView) dashView.style.display = 'block';
      if (stealthBtn) stealthBtn.style.display = 'inline-block';
      renderDigitalCardVisual();
    } else {
      if (loginView) loginView.style.display = 'block';
      if (dashView) dashView.style.display = 'none';
      if (stealthBtn) stealthBtn.style.display = 'none';
    }
    if (typeof openModal === 'function') openModal('memberCardModal');
  var cartEl = document.getElementById('cartModal');
  if (cartEl) {
    cartEl.style.setProperty('z-index', '2147483640', 'important');
  }
  var mcTopEl = document.getElementById('memberCardModal');
  if (mcTopEl) {
    document.body.appendChild(mcTopEl);
    mcTopEl.classList.add('active');
    mcTopEl.style.setProperty('display', 'flex', 'important');
    mcTopEl.style.setProperty('opacity', '1', 'important');
    mcTopEl.style.setProperty('visibility', 'visible', 'important');
    mcTopEl.style.setProperty('z-index', '2147483647', 'important');
  }
  };

  window.loginMemberFromModal = async function() {
    const code = (document.getElementById('modalMemberCodeInput')?.value || '').trim();
    const phone = (document.getElementById('modalMemberPhoneInput')?.value || '').trim();
    if (!code && !phone) return alert('Member Code (သို့) ဖုန်းနံပါတ် ရိုက်ထည့်ပါ');
    const m = await refreshMemberFromServer(code, phone);
    if (!m) return alert('Member Card အချက်အလက် မတွေ့ပါခင်ဗျာ');
    if (phone) m._enteredPhone = phone.replace(/[^0-9]/g, '');
    saveMemberSession(m);
    openMemberCardModal();
  };

  window.logoutMemberSession = function() {
    saveMemberSession(null);
    openMemberCardModal();
  };

  window.toggleStealthCardMode = function() {
    window.tlmStealthMode = !window.tlmStealthMode;
    localStorage.setItem('tlm_stealth_mode', window.tlmStealthMode ? '1' : '0');
    renderDigitalCardVisual();
  };

  function renderDigitalCardVisual() {
    const m = window.tlmActiveMember;
    if (!m) return;
    const card = document.getElementById('digitalCardVisual');
    const brandEl = document.getElementById('cardBrandLabel');
    const tierEl = document.getElementById('cardTierLabel');
    const codeEl = document.getElementById('cardCodeLabel');
    const balEl = document.getElementById('cardBalanceLabel');
    const spentEl = document.getElementById('cardSpentLabel');
    const nextEl = document.getElementById('cardNextTierLabel');
    const fillEl = document.getElementById('cardTierProgressFill');
    const invInput = document.getElementById('memberInviteLinkInput');
    const spinSpan = document.getElementById('cardSpinCount');

    if (window.tlmStealthMode) {
      card.style.background = 'linear-gradient(135deg,#09090b,#18181b,#27272a)';
      card.style.borderColor = '#d4af37';
      brandEl.innerText = 'PRIVATE PRIVILEGE PASS';
      tierEl.innerText = `${m.tier.toUpperCase()} TIER • ${m.discountPct}%`;
    } else {
      card.style.background = 'linear-gradient(135deg,#1e1b4b,#311042,#0f172a)';
      card.style.borderColor = '#f59e0b';
      brandEl.innerText = 'TOLIMOLI MYANMAR VIP';
      tierEl.innerText = `${m.tier.toUpperCase()} VIP • ${m.discountPct}% OFF`;
    }
    codeEl.innerText = m.code;
    balEl.innerText = `${Number(m.walletCredit || 0).toLocaleString()} Ks • ${Number(m.points || 0)} Pts`;
    const spent = Number(m.totalSpent || 0);
    spentEl.innerText = `စုစုပေါင်းဝယ်ယူမှု: ${spent.toLocaleString()} Ks`;
    if (m.nextTier) {
      nextEl.innerText = `${m.nextTier} (${Number(m.nextTarget).toLocaleString()} Ks)`;
      fillEl.style.width = Math.min(100, Math.round((spent / Number(m.nextTarget)) * 100)) + '%';
    } else {
      nextEl.innerText = 'MAX PLATINUM TIER';
      fillEl.style.width = '100%';
    }
    if (invInput) invInput.value = `https://www.tolimolimyanmar.com/?ref=${encodeURIComponent(m.code)}`;
    if (spinSpan) spinSpan.innerText = Number(m.spinTokens || 0);

    const qrCanvas = document.getElementById('digitalCardQrCanvas');
    if (qrCanvas) window.drawTlmQrToCanvas(qrCanvas, `https://www.tolimolimyanmar.com/?m=${encodeURIComponent(m.code)}`);
  }

  window.copyMemberInviteLink = function() {
    const inp = document.getElementById('memberInviteLinkInput');
    if (!inp) return;
    navigator.clipboard?.writeText(inp.value);
    alert('✅ Invite Link ကို Copy ကူးပြီးပါပြီ! သူငယ်ချင်းထံ ပေးပို့နိုင်ပါပြီ။');
  };

  window.copyTelegramLinkCommand = function() {
    const m = window.tlmActiveMember;
    if (!m) return;
    const phone = m._enteredPhone || '09xxxxxxxxx';
    const cmd = `/member ${m.code} ${phone}`;
    navigator.clipboard?.writeText(cmd);
    alert(`✅ Telegram Command (${cmd}) ကို Copy ကူးပြီးပါပြီ!

ပွင့်လာမည့် Telegram Bot ထဲတွင် Paste ချပြီး ပေးပို့လိုက်ပါ။`);
    window.open('https://t.me/tolimolimyanmar_bot', '_blank');
  };

  // === 6. VIP LUCKY WHEEL ===
  const WHEEL_LABELS = ['2,000 Ks', 'Free Deli', '+50 Pts', '1,000 Ks', '2x Points', 'Lube Gift'];
  const WHEEL_COLORS = ['#f59e0b', '#0284c7', '#10b981', '#8b5cf6', '#ec4899', '#ef4444'];
  let currentWheelRotation = 0;

  window.openLuckyWheelModal = function() {
    const c = document.getElementById('vipWheelCanvas');
    if (c) {
      const ctx = c.getContext('2d');
      const arc = (2 * Math.PI) / WHEEL_LABELS.length;
      ctx.clearRect(0, 0, 220, 220);
      for (let i = 0; i < WHEEL_LABELS.length; i++) {
        const angle = i * arc - Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(110, 110);
        ctx.arc(110, 110, 106, angle, angle + arc);
        ctx.fillStyle = WHEEL_COLORS[i]; ctx.fill();
        ctx.save(); ctx.translate(110, 110); ctx.rotate(angle + arc / 2);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif';
        ctx.fillText(WHEEL_LABELS[i], 38, 4);
        ctx.restore();
      }
    }
    document.getElementById('luckyWheelResultText').innerText = '';
    if (typeof openModal === 'function') openModal('luckyWheelModal');
  };

  window.spinVipLuckyWheel = async function() {
    const m = window.tlmActiveMember;
    if (!m) return alert('Member Card အရင် ချိတ်ဆက်ပါ');
    const btn = document.getElementById('btnSpinVipWheel');
    btn.disabled = true;
    try {
      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'spin', code: m.code, phone: m._enteredPhone || '' })
      });
      const data = await res.json();
      if (!res.ok) {
        btn.disabled = false;
        return alert(data.error || 'ကံစမ်းမဲ လှည့်၍မရပါ');
      }
      const sliceDeg = 360 / WHEEL_LABELS.length;
      const targetDeg = 1800 + (360 - (data.prizeIndex * sliceDeg + sliceDeg / 2));
      currentWheelRotation += targetDeg;
      const wheel = document.getElementById('vipWheelCanvas');
      if (wheel) wheel.style.transform = `rotate(${currentWheelRotation}deg)`;
      setTimeout(() => {
        document.getElementById('luckyWheelResultText').innerText = `🎉 ဂုဏ်ယူပါသည်! "${data.prize}" ရရှိပါသည်!`;
        if (data.member) {
          data.member._enteredPhone = m._enteredPhone;
          saveMemberSession(data.member);
        }
        btn.disabled = false;
      }, 3600);
    } catch (e) {
      btn.disabled = false;
      alert(e.message);
    }
  };

  // === 7. ADMIN PANEL MEMBER MANAGER & APRINTER (30x20mm) STICKER GENERATOR ===
  window.adminMembersCache = [];
  function getAdminPinHeader(askIfMissing) {
    let pin = window._tlmCapturedAdminPin || sessionStorage.getItem('tlm_verified_pin') || (typeof adminPin !== 'undefined' ? adminPin : '') || (typeof verifiedAdminPin !== 'undefined' ? verifiedAdminPin : '') || localStorage.getItem('tolimoli_admin_pin') || sessionStorage.getItem('tolimoli_admin_pin') || window.currentAdminPin || '';
    if (!pin && askIfMissing) {
      const entered = prompt('Admin PIN ကုဒ် ရိုက်ထည့်ပါ:');
      if (entered && entered.trim()) {
        pin = entered.trim();
        window._tlmCapturedAdminPin = pin;
        try { sessionStorage.setItem('tlm_verified_pin', pin); } catch (_) {}
      }
    }
    return pin;
  }

  window.syncOrdersToVipMembers = async function(silent) {
    const pin = getAdminPinHeader(!silent);
    if (!pin) return;
    const allOrders = (typeof orders !== 'undefined' && Array.isArray(orders)) ? orders : [];
    const byPhone = {};
    allOrders.forEach(o => {
      if (!o || !o.phone) return;
      const cleanP = String(o.phone).replace(/[^0-9]/g, '');
      if (cleanP.length < 7) return;
      const st = String(o.status || '');
      if (st.includes('Cancel') || st.includes('Returned') || st.includes('ပယ်ဖျက်')) return;
      if (!byPhone[cleanP]) byPhone[cleanP] = { phone: cleanP, name: o.customer || 'VIP Member', spent: 0, count: 0 };
      byPhone[cleanP].spent += (Number(o.total) || 0);
      byPhone[cleanP].count += 1;
      if (o.customer) byPhone[cleanP].name = o.customer;
    });

    const ptsPer = Math.max(1, Number(window.tlmMemberConfig?.pointsPerKs || 1000));
    let addedCount = 0;

    for (const cust of Object.values(byPhone)) {
      const qualTier = getQualifyingVipTier(cust.spent, cust.count);
      if (!qualTier) continue;
      const existing = (window.adminMembersCache || []).find(m => {
        const mp = String(m.phone || '').replace(/[^0-9]/g, '');
        return mp && (mp === cust.phone || mp.endsWith(cust.phone.slice(-8)) || cust.phone.endsWith(mp.slice(-8)));
      });

      if (!existing) {
        try {
          const r1 = await origFetch('/api/members', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin },
            body: JSON.stringify({
              action: 'issueCard',
              phone: cust.phone,
              name: cust.name,
              manualTier: qualTier,
              walletCredit: 0
            })
          });
          const d1 = await r1.json();
          if (d1 && d1.member && d1.member.code) {
            await origFetch('/api/members', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin },
              body: JSON.stringify({
                action: 'recordOrder',
                memberCode: d1.member.code,
                phone: cust.phone,
                customerName: cust.name,
                subTotal: cust.spent,
                total: cust.spent
              })
            });
            addedCount += 1;
          }
        } catch (_) {}
      } else if (Number(existing.totalSpent || 0) < cust.spent) {
        const diff = cust.spent - Number(existing.totalSpent || 0);
        try {
          await origFetch('/api/members', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin },
            body: JSON.stringify({
              action: 'recordOrder',
              memberCode: existing.code,
              phone: cust.phone,
              customerName: cust.name,
              subTotal: diff,
              total: diff
            })
          });
          addedCount += 1;
        } catch (_) {}
      }
    }

    if (addedCount > 0) {
      const res2 = await origFetch('/api/members?all=1', { headers: { 'x-admin-pin': pin } });
      const data2 = await res2.json();
      window.adminMembersCache = data2.members || [];
      renderAdminMembersList();
    }
    if (!silent) {
      alert(addedCount > 0
        ? `✅ အော်ဒါစာရင်းမှ VIP Member ${addedCount} ဦး အလိုအလျောက် စာရင်းသွင်းပြီးပါပြီ!`
        : '✅ VIP Member စာရင်းများ အားလုံး ကိုက်ညီပြီးသား ဖြစ်ပါသည်။');
    }
  };

  window.loadAdminMembers = async function() {
    const container = document.getElementById('adminMembersListContainer');
    if (container) container.innerHTML = '<div style="text-align:center; padding:16px; color:#94a3b8;">Loading VIP Members...</div>';
    try {
      const res = await fetch('/api/members?all=1', { headers: { 'x-admin-pin': getAdminPinHeader(true) } });
      const data = await res.json();
      window.adminMembersCache = data.members || [];
      renderAdminMembersList();
      await window.syncOrdersToVipMembers(true);
    } catch (e) {
      if (container) container.innerHTML = `<div style="color:#f87171;">Error: ${e.message}</div>`;
    }
  };

  if (typeof window.switchAdminTab === 'function') {
    const origSwitchTab = window.switchAdminTab;
    window.switchAdminTab = function(tabId, btn) {
      const r = origSwitchTab.apply(this, arguments);
      if (tabId === 'membersTab') { populateAdminMemberConfigForm(); loadLiveMemberConfig(); loadAdminMembers(); }
      return r;
    };
  }

  function parseVipDateTs(val) {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    const d1 = Date.parse(val);
    if (!isNaN(d1)) return d1;
    const m = String(val).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:.*?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);
    if (m) {
      let day = parseInt(m[1], 10), mon = parseInt(m[2], 10) - 1, yr = parseInt(m[3], 10);
      let hr = m[4] ? parseInt(m[4], 10) : 0, min = m[5] ? parseInt(m[5], 10) : 0, sec = m[6] ? parseInt(m[6], 10) : 0;
      const ap = (m[7] ? m[7] : '').toUpperCase();
      if (ap === 'PM' && hr < 12) hr += 12;
      if (ap === 'AM' && hr === 12) hr = 0;
      return new Date(yr, mon, day, hr, min, sec).getTime();
    }
    return 0;
  }

  function getMemberLatestActivity(m) {
    const mp = String(m.phone ? m.phone : '').replace(/[^0-9]/g, '');
    let bestTs = Math.max(parseVipDateTs(m.lastOrderAt), parseVipDateTs(m.updatedAt), parseVipDateTs(m.createdAt));
    let bestDateStr = m.lastOrderDate ? m.lastOrderDate : '';
    if (mp && typeof orders !== 'undefined' && Array.isArray(orders)) {
      orders.forEach(o => {
        if (!o) return;
        if (!o.phone) return;
        const op = String(o.phone).replace(/[^0-9]/g, '');
        if (!op) return;
        if (op === mp || op.endsWith(mp.slice(-8)) || mp.endsWith(op.slice(-8))) {
          const ts = Math.max(parseVipDateTs(o.timestamp), parseVipDateTs(o.createdAt), parseVipDateTs(o.date));
          if (ts >= bestTs) {
            bestTs = ts;
            bestDateStr = o.createdAtFormatted ? o.createdAtFormatted : (typeof formatExactDateTime === 'function' ? formatExactDateTime(o.date ? o.date : ts) : (o.date ? o.date : ''));
          }
        }
      });
    }
    if (!bestDateStr && bestTs > 0 && typeof formatExactDateTime === 'function') {
      bestDateStr = formatExactDateTime(bestTs);
    }
    const codeNum = parseInt(String(m.code ? m.code : '').replace(/[^0-9]/g, ''), 10) || 0;
    return { ts: bestTs, dateStr: bestDateStr, codeNum };
  }

  window.renderAdminMembersList = function() {
    const container = document.getElementById('adminMembersListContainer');
    if (!container) return;
    const searchEl = document.getElementById('admMemSearch');
    const q = (searchEl ? searchEl.value : '').toLowerCase().trim();
    const cacheList = Array.isArray(window.adminMembersCache) ? window.adminMembersCache : [];
    const enriched = cacheList
      .filter(m => {
        if (!q) return true;
        const cMatch = String(m.code ? m.code : '').toLowerCase().includes(q);
        const pMatch = String(m.phone ? m.phone : '').includes(q);
        const nMatch = String(m.name ? m.name : '').toLowerCase().includes(q);
        return cMatch ? true : (pMatch ? true : nMatch);
      })
      .map(m => ({ m, meta: getMemberLatestActivity(m) }));

    enriched.sort((a, b) => {
      if (b.meta.ts !== a.meta.ts) return b.meta.ts - a.meta.ts;
      return b.meta.codeNum - a.meta.codeNum;
    });

    if (enriched.length === 0) {
      container.innerHTML = '<div style="text-align:center; padding:16px; color:#94a3b8;">Member Card စာရင်း မရှိသေးပါ</div>';
      return;
    }
    const totalVipCount = enriched.length;
    container.innerHTML = enriched.map(({ m, meta }, idx) => {
      const vipRowNum = totalVipCount - idx;
      const tierLabel = m.tier ? m.tier : (m.manualTier ? m.manualTier : 'Silver');
      const nameLabel = m.name ? m.name : 'VIP Member';
      const phoneLabel = m.phone ? m.phone : 'မချိတ်ဆက်ရသေး';
      const spentVal = Number(m.totalSpent ? m.totalSpent : 0).toLocaleString();
      const walletVal = Number(m.walletCredit ? m.walletCredit : 0).toLocaleString();
      const ptsVal = Number(m.points ? m.points : 0);
      const dateBadge = meta.dateStr ? `<span style="font-size:0.68rem; font-weight:600; color:#94a3b8;">📅 ${meta.dateStr}</span>` : '';
      return `
      <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:9px 10px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <div>
          <div style="font-size:0.84rem; font-weight:800; color:#fde047; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span style="background:rgba(212,175,55,0.16); border:1px solid rgba(212,175,55,0.45); color:#fde047; font-size:0.68rem; font-weight:800; padding:1px 6px; border-radius:5px;">#${vipRowNum}</span> <span>${m.code}</span>
            <span style="background:#312e81; color:#fff; padding:1px 6px; border-radius:4px; font-size:0.68rem;">${tierLabel}</span>
            ${dateBadge}
          </div>
          <div style="font-size:0.72rem; color:#cbd5e1;">👤 ${nameLabel} | 📞 ${phoneLabel}</div>
          <div style="font-size:0.7rem; color:#34d399;">Spent: ${spentVal} Ks | Wallet: ${walletVal} Ks | Pts: ${ptsVal}</div>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button type="button" onclick="editAdminMember('${m.code}')" style="background:#38bdf8; color:#000; border:none; border-radius:6px; padding:5px 8px; font-size:0.72rem; font-weight:800; cursor:pointer;"><i class="fas fa-edit"></i> Edit</button>
          <button type="button" onclick="printSingleMemberSticker('${m.code}')" style="background:#10b981; color:#000; border:none; border-radius:6px; padding:5px 9px; font-size:0.72rem; font-weight:800; cursor:pointer;"><i class="fas fa-print"></i> Aprinter 30×20mm</button>
          <button type="button" onclick="deleteAdminMember('${m.code}')" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:5px 8px; font-size:0.72rem; cursor:pointer;"><i class="fas fa-trash"></i></button>
        </div>
      </div>`;
    }).join('');
  };
  window.adminSaveMemberCard = async function() {
    const code = document.getElementById('admMemCode')?.value.trim();
    const phone = document.getElementById('admMemPhone')?.value.trim();
    const name = document.getElementById('admMemName')?.value.trim();
    const manualTier = document.getElementById('admMemTier')?.value || 'Silver';
    const walletCredit = Number(document.getElementById('admMemWallet')?.value || 0);
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': getAdminPinHeader(true) },
      body: JSON.stringify({ action: 'issueCard', code, phone, name, manualTier, walletCredit })
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error || 'Error');
    document.getElementById('admMemCode').value = '';
    document.getElementById('admMemPhone').value = '';
    document.getElementById('admMemName').value = '';
    document.getElementById('admMemWallet').value = '';
    await loadAdminMembers();
    if (confirm(`✅ Member Card (${data.member.code}) ထုတ်ပေးပြီးပါပြီ!

Aprinter (30×20mm) QR Sticker တစ်ခါတည်း ထုတ်မလား?`)) {
      printSingleMemberSticker(data.member.code);
    }
  };

  window.adminBulkGenerateMembers = async function() {
    const startStr = prompt('စတင်မည့် နံပါတ် ရိုက်ထည့်ပါ (ဥပမာ 1001):', '1001');
    if (!startStr) return;
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': getAdminPinHeader(true) },
      body: JSON.stringify({ action: 'bulkGenerate', startNum: parseInt(startStr, 10) || 1001, count: 20 })
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error || 'Error');
    await loadAdminMembers();
    alert(`✅ Member Card အသစ် ${(data.created || []).length} ကတ် ဖန်တီးပြီးပါပြီ!`);
  };

  window.deleteAdminMember = async function(code) {
    if (!confirm(`${code} ကို ဖျက်မှာ သေချာပါသလား?`)) return;
    await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': getAdminPinHeader(true) },
      body: JSON.stringify({ action: 'deleteMember', code })
    });
    loadAdminMembers();
  };

  // Aprinter 30x20mm Thermal Label & A4 Sticker Sheet Print Window
  function renderStickerDataUrl(code) {
    const c = document.createElement('canvas');
    c.width = 360; c.height = 240; // 30mm x 20mm @ 300 DPI ratio
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 360, 240);
    const qr = document.createElement('canvas');
    qr.width = 200; qr.height = 200;
    window.drawTlmQrToCanvas(qr, `https://www.tolimolimyanmar.com/?m=${encodeURIComponent(code)}`);
    ctx.drawImage(qr, 14, 20, 200, 200);
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(code, 222, 95);
    ctx.font = 'bold 20px sans-serif';
    const sPct = Number(window.tlmMemberConfig?.silverPct ?? 5);
    ctx.fillText(`VIP ${sPct}% OFF`, 222, 132);
    ctx.font = '15px sans-serif';
    ctx.fillText('Scan for Auto', 222, 165);
    ctx.fillText('Member Price', 222, 186);
    return c.toDataURL('image/png');
  }

  window.printSingleMemberSticker = function(code) {
    const imgUrl = renderStickerDataUrl(code);
    const w = window.open('', '_blank', 'width=420,height=340');
    w.document.write(`<!DOCTYPE html><html><head><title>Aprinter ${code}</title>
      <style>
        @page { size: 30mm 20mm; margin: 0; }
        body { margin: 0; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fff; font-family: sans-serif; }
        img { width: 30mm; height: 20mm; display: block; }
        .no-print { margin-top: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
      </style></head><body>
      <img src="${imgUrl}" alt="${code}">
      <div class="no-print">
        <button onclick="window.print()" style="padding:8px 16px; background:#10b981; border:none; border-radius:6px; font-weight:bold; cursor:pointer;">🖨️ Print (30×20mm)</button>
        <a href="${imgUrl}" download="${code}-30x20mm.png" style="margin-left:8px; padding:8px 14px; background:#0284c7; color:#fff; text-decoration:none; border-radius:6px; font-size:13px;">⬇️ PNG (OpenLabel)</a>
      </div></body></html>`);
    w.document.close();
  };

  window.printAllMemberStickers = function(mode) {
    const list = window.adminMembersCache.slice(0, 70);
    if (list.length === 0) return alert('Print ထုတ်ရန် Member Card မရှိသေးပါ');
    const imgs = list.map(m => `<div class="lbl"><img src="${renderStickerDataUrl(m.code)}"></div>`).join('');
    const w = window.open('', '_blank', 'width=800,height=600');
    const css = mode === 'a4'
      ? `@page { size: A4; margin: 6mm; } body { display: grid; grid-template-columns: repeat(6, 30mm); gap: 2mm; margin: 0; } .lbl img { width: 30mm; height: 20mm; border: 0.2mm dashed #ccc; }`
      : `@page { size: 30mm 20mm; margin: 0; } body { margin: 0; } .lbl { page-break-after: always; } .lbl img { width: 30mm; height: 20mm; display: block; }`;
    w.document.write(`<!DOCTYPE html><html><head><title>Member Stickers</title><style>${css}</style></head><body>${imgs}<script>window.onload=()=>window.print();<\/script></body></html>`);
    w.document.close();
  };

  // Inject one-click "Issue Card" button into Admin Orders list automatically
  if (typeof window.renderAdminOrders === 'function') {
    const origRenderOrders = window.renderAdminOrders;
    window.renderAdminOrders = function() {
      if (typeof orders !== 'undefined' && Array.isArray(orders)) {
        orders.sort((a, b) => {
          const ta = Math.max(parseVipDateTs(a && a.timestamp), parseVipDateTs(a && a.createdAt), parseVipDateTs(a && a.date));
          const tb = Math.max(parseVipDateTs(b && b.timestamp), parseVipDateTs(b && b.createdAt), parseVipDateTs(b && b.date));
          return tb - ta;
        });
      }
      const r = origRenderOrders.apply(this, arguments);
      setTimeout(() => {
        const container = document.getElementById('ordersTab');
        if (!container) return;
        container.querySelectorAll('button[onclick^="openOrderDetailModal"]').forEach(btn => {
          if (btn.parentNode.querySelector('.tlm-issue-card-btn')) return;
          const m = btn.getAttribute('onclick').match(/'([^']+)'/);
          if (!m) return;
          const oid = m[1];
          const ib = document.createElement('button');
          ib.className = 'action-badge tlm-issue-card-btn';
          ib.style.cssText = 'background:#f59e0b; color:#000; font-weight:800;';
          ib.innerHTML = '<i class="fas fa-id-card"></i> Card';
          ib.onclick = async () => {
            const ord = (typeof orders !== 'undefined' && Array.isArray(orders)) ? orders.find(x => x && String(x.id) === String(oid)) : null;
            if (!ord) return;
            const res = await fetch('/api/members', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-admin-pin': getAdminPinHeader(true) },
              body: JSON.stringify({ action: 'issueCard', phone: ord.phone || '', name: ord.customer || 'VIP Member', manualTier: 'Silver' })
            });
            const d = await res.json();
            if (d && d.member) {
              alert(`✅ ${ord.customer} (${ord.phone}) အတွက် Member Card "${d.member.code}" ထုတ်ပေးပြီးပါပြီ!`);
              printSingleMemberSticker(d.member.code);
            }
          };
          btn.parentNode.appendChild(ib);
        });
      }, 40);
      return r;
    };
  }

  window.tlmClearLinkedMember = function() {
    try {
      if (typeof linkedCard !== 'undefined') linkedCard = null;
      if (typeof activeCard !== 'undefined') activeCard = null;
      if (typeof linkedMember !== 'undefined') linkedMember = null;
      if (typeof currentMember !== 'undefined') currentMember = null;
      if (typeof vipMember !== 'undefined') vipMember = null;
      if (typeof appliedMember !== 'undefined') appliedMember = null;
      if (typeof selectedMember !== 'undefined') selectedMember = null;
      if (typeof memberData !== 'undefined') memberData = null;
      if (typeof activeVip !== 'undefined') activeVip = null;
      if (typeof vipState !== 'undefined' && vipState && typeof vipState === 'object') {
        vipState.card = null;
        vipState.member = null;
        vipState.code = '';
      }
      const inp = document.getElementById('tlmMemberCodeInput') || document.querySelector('input[placeholder*="TLM-1001"]');
      if (inp) inp.value = '';
      const statusBox = document.getElementById('tlmMemberStatusBox') || document.getElementById('tlmVipStatus');
      if (statusBox) statusBox.innerHTML = '';
    } catch (_) {}
  };

})();


// ============================================================================
// MEMBER CARD / INVITE CODE AUTO-CLEAR, PHONE-SYNC GUARD & CLEAR BUTTON (V205)
// ============================================================================
(function() {
  if (window.__tlmMemberCardCleanResetInstalled) return;
  window.__tlmMemberCardCleanResetInstalled = true;

  function findMemberCardElements() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return {};
    const inp = cartModal.querySelector(
      '#tlmMemberCodeInput, #vipCodeInput, #memberCodeInput, #inviteCodeInput, input[placeholder*="TLM-" i], input[placeholder*="INVITE" i]'
    );
    if (!inp) return { cartModal };

    // Locate the status line right below the Member Card input box (e.g. "✅ TLM-1045 (Gold • 3% OFF...)")
    const box = inp.closest('div[style*="border"], div[style*="background"]') || inp.parentElement?.parentElement || inp.parentElement;
    let statusEl = cartModal.querySelector('#vipStatusMsg, #vipAppliedStatus, #memberCardStatus, #inviteStatusMsg');
    if (!statusEl && box) {
      const candidates = box.querySelectorAll('div, span, p');
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        if (el.children.length > 1) continue;
        const t = (el.textContent || '').trim();
        if (t.startsWith('✅') || t.includes('TLM-') || t.includes('% OFF') || t.includes('ချိတ်ဆက်ပြီး')) {
          if (el !== inp) {
            statusEl = el;
            break;
          }
        }
      }
    }
    return { cartModal, inp, box, statusEl };
  }

  window.tlmClearMemberAndInviteCode = function(silent) {
    const { cartModal, inp, statusEl } = findMemberCardElements();

    // 1. Clear input field
    if (inp) inp.value = '';

    // 2. Clear status message below input
    if (statusEl) {
      statusEl.textContent = '';
      statusEl.innerHTML = '';
    }
    if (cartModal) {
      cartModal.querySelectorAll('div, span, p').forEach(el => {
        if (el.children.length > 1) return;
        const t = (el.textContent || '').trim();
        if ((t.startsWith('✅') || t.startsWith('⚠️') || t.startsWith('❌')) &&
            (t.includes('TLM-') || t.includes('% OFF') || t.includes('Member') || t.includes('Invite') || t.includes('ကုဒ်'))) {
          el.textContent = '';
        }
      });
    }

    // 3. Reset all VIP / Invite discount globals & cached storage
    window.vipDiscountPercent = 0;
    window.vipDiscountAmount = 0;
    window.appliedVipCode = '';
    window.appliedInviteCode = '';
    window.activeVipMember = null;
    window.currentVipCard = null;
    window.__tlmBoundVipPhone = '';

    try {
      [
        'tlm_vip_code', 'tlm_member_code', 'tlm_invite_code',
        'appliedVipCode', 'vipMemberData', 'tlmActiveVip'
      ].forEach(k => localStorage.removeItem(k));
    } catch (_) {}

    // 4. Call native unlink/reset function if defined in vip-member.js
    if (typeof window.unlinkVipMember === 'function') {
      try { window.unlinkVipMember(true); } catch (_) {}
    }

    // 5. Recompute cart totals & free gift eligibility cleanly
    if (typeof window.updateCartTotal === 'function') {
      try { window.updateCartTotal(); } catch (_) {}
    }
    if (typeof window.tlmStabilizeCheckoutNumbers === 'function') {
      setTimeout(window.tlmStabilizeCheckoutNumbers, 30);
    }
    updateClearBtnVisibility();
  };

  function updateClearBtnVisibility() {
    const { inp } = findMemberCardElements();
    const btn = document.getElementById('tlmMemberClearBtn');
    if (!inp || !btn) return;
    btn.style.display = inp.value.trim() ? 'flex' : 'none';
  }

  function ensureClearButtonMounted() {
    const { inp } = findMemberCardElements();
    if (!inp || document.getElementById('tlmMemberClearBtn')) {
      updateClearBtnVisibility();
      return;
    }

    const wrap = inp.parentElement;
    if (!wrap) return;
    if (getComputedStyle(wrap).position === 'static') {
      wrap.style.position = 'relative';
    }
    inp.style.paddingRight = '32px';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.id = 'tlmMemberClearBtn';
    clearBtn.title = 'Member Card / Code ဖြုတ်မည်';
    clearBtn.textContent = '×';
    clearBtn.style.cssText = [
      'position:absolute',
      'right:8px',
      'top:50%',
      'transform:translateY(-50%)',
      'width:20px',
      'height:20px',
      'border-radius:999px',
      'border:none',
      'background:rgba(255,255,255,0.14)',
      'color:#e2e8f0',
      'font-size:13px',
      'font-weight:800',
      'line-height:1',
      'cursor:pointer',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'padding:0',
      'z-index:5'
    ].join(';');

    clearBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.tlmClearMemberAndInviteCode(false);
    });

    wrap.appendChild(clearBtn);
    inp.addEventListener('input', updateClearBtnVisibility);
    updateClearBtnVisibility();
  }

  // Phone-Sync Guard: auto-unlink Member Card if phone is cleared or changed to a different customer
  function bindPhoneSyncGuard() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;
    const phoneInp = cartModal.querySelector('#custPhone, #customerPhone, input[placeholder*="09"]');
    if (!phoneInp || phoneInp.dataset.tlmPhoneGuard === '1') return;
    phoneInp.dataset.tlmPhoneGuard = '1';

    phoneInp.addEventListener('input', () => {
      const { inp } = findMemberCardElements();
      if (!inp || !inp.value.trim()) return;
      const digits = phoneInp.value.replace(/\D/g, '');
      // If phone field is emptied completely, clear lingering VIP card
      if (digits.length === 0) {
        window.tlmClearMemberAndInviteCode(true);
        return;
      }
      // If a VIP member phone was recorded and new 9+ digit phone differs, auto-clear previous customer's card
      if (window.__tlmBoundVipPhone && digits.length >= 9 && !digits.endsWith(window.__tlmBoundVipPhone.slice(-8))) {
        window.tlmClearMemberAndInviteCode(true);
      }
    });
  }

  // Record bound VIP phone when "ချိတ်ဆက်မည်" is clicked
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest('button');
    if (!btn) return;
    if ((btn.textContent || '').includes('ချိတ်ဆက်မည်')) {
      const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
      const phoneInp = cartModal && cartModal.querySelector('#custPhone, #customerPhone, input[placeholder*="09"]');
      if (phoneInp) {
        const d = phoneInp.value.replace(/\D/g, '');
        if (d.length >= 8) window.__tlmBoundVipPhone = d;
      }
      setTimeout(updateClearBtnVisibility, 120);
      setTimeout(updateClearBtnVisibility, 500);
    }
  }, true);

  // Hook into post-order reset flow
  const prevResetFn = window.tlmResetTownshipAndDelivery;
  window.tlmResetTownshipAndDelivery = function() {
    window.tlmClearMemberAndInviteCode(true);
    if (typeof prevResetFn === 'function') prevResetFn.apply(this, arguments);
  };

  // Also clear automatically right after an order is submitted to Firebase
  if (typeof firebase !== 'undefined' && firebase.database && !firebase.database.Database.prototype.ref.__tlmVipClearHooked) {
    const origRef = firebase.database.Database.prototype.ref;
    firebase.database.Database.prototype.ref = function(path) {
      const r = origRef.apply(this, arguments);
      if (typeof path === 'string' && /^\/?orders(\/|$)/.test(path)) {
        const origPush = r.push.bind(r);
        const origSet = r.set.bind(r);
        r.push = function(val, cb) {
          if (val && typeof val === 'object' && Array.isArray(val.items)) {
            setTimeout(() => window.tlmClearMemberAndInviteCode(true), 150);
          }
          return origPush(val, cb);
        };
        r.set = function(val, cb) {
          if (val && typeof val === 'object' && Array.isArray(val.items)) {
            setTimeout(() => window.tlmClearMemberAndInviteCode(true), 150);
          }
          return origSet(val, cb);
        };
      }
      return r;
    };
    firebase.database.Database.prototype.ref.__tlmVipClearHooked = true;
  }

  // Mount button when cart modal opens
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest('button, [role="button"], div');
    if (btn && (btn.textContent || '').includes('ခြင်း')) {
      setTimeout(() => {
        ensureClearButtonMounted();
        bindPhoneSyncGuard();
      }, 60);
    }
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      ensureClearButtonMounted();
      bindPhoneSyncGuard();
    });
  } else {
    ensureClearButtonMounted();
    bindPhoneSyncGuard();
  }
})();
