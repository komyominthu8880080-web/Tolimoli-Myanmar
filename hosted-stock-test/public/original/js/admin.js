window.__tlmFreeGiftAdminHook = true;

function __tlmParseOrderTs(o) {
  if (!o) return 0;
  if (o.timestamp && !isNaN(Number(o.timestamp))) return Number(o.timestamp);
  if (o.createdAt && !isNaN(Number(o.createdAt))) return Number(o.createdAt);
  if (o.date) {
    const d1 = Date.parse(o.date);
    if (!isNaN(d1)) return d1;
    const m = String(o.date).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:.*?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);
    if (m) {
      let day = parseInt(m[1], 10), mon = parseInt(m[2], 10) - 1, yr = parseInt(m[3], 10);
      let hr = m[4] ? parseInt(m[4], 10) : 0, min = m[5] ? parseInt(m[5], 10) : 0, sec = m[6] ? parseInt(m[6], 10) : 0;
      const ap = (m[7] || '').toUpperCase();
      if (ap === 'PM' && hr < 12) hr += 12;
      if (ap === 'AM' && hr === 12) hr = 0;
      return new Date(yr, mon, day, hr, min, sec).getTime();
    }
  }
  return 0;
}


async function syncSingleOrderToCloudApi(orderObj) {
  if (!orderObj || !orderObj.id) return false;
  let pin = (typeof window.getAdminPinHeader === 'function' ? window.getAdminPinHeader() : '')
    || window._tlmCapturedAdminPin
    || sessionStorage.getItem('tlm_verified_pin')
    || (typeof adminPin !== 'undefined' ? adminPin : '')
    || (typeof verifiedAdminPin !== 'undefined' ? verifiedAdminPin : '')
    || localStorage.getItem('tm_admin_pin')
    || localStorage.getItem('tolimoli_admin_pin')
    || sessionStorage.getItem('tolimoli_admin_pin')
    || window.currentAdminPin
    || '';

  const sendPut = async (p) => {
    const authHeaders = (typeof window.getAdminAuthHeader === 'function') ? window.getAdminAuthHeader() : {};
    if (p && !authHeaders['x-admin-pin']) authHeaders['x-admin-pin'] = String(p).trim();
    const res = await fetch('/api/orders', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders
      },
      body: JSON.stringify(orderObj)
    });
    return res;
  };

  try {
    let res = await sendPut(pin);
    if (res.status === 401) {
      const entered = prompt('Cloud ပေါ် အော်ဒါအခြေအနေ အတည်ပြုသိမ်းရန် Admin PIN ရိုက်ထည့်ပါ:');
      if (entered && entered.trim()) {
        pin = entered.trim();
        window._tlmCapturedAdminPin = pin;
        try { sessionStorage.setItem('tlm_verified_pin', pin); } catch (_) {}
        res = await sendPut(pin);
      }
    }
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      console.warn('PUT /api/orders failed:', res.status, errData);
      return false;
    }
    return true;
  } catch (e) {
    console.warn('syncSingleOrderToCloudApi error:', e);
    return false;
  }
}
window.syncSingleOrderToCloudApi = syncSingleOrderToCloudApi;

// Tolimoli Myanmar - Lazy-Loaded Admin Dashboard Controller
window.__adminScriptLoaded = true;

// === ADMIN MODULE: Stock & Orders Management ===
var currentAdjProductId = null;

    // EXPIRED DATE CALCULATION & TRACKING UTILITY (ADMIN ONLY)
    function getProductExpiryStatus(p) {
      if (!p || !p.expiryDate) {
        return { status: 'none', label: 'သက်တမ်းရက် မသတ်မှတ်ရသေးပါ', color: '#94a3b8', daysLeft: null, isExpiring6m: false, isExpired: false };
      }
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      // DD/MM/YYYY နှင့် YYYY-MM-DD နှစ်မျိုးလုံးကို မှန်ကန်စွာ ဖတ်ယူခြင်း
      let exp = null;
      const cleanStr = String(p.expiryDate).trim();
      const parts = cleanStr.split(/[-/]/);
      if (parts.length === 3) {
        if (parts[2].length === 4) {
          exp = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
        } else if (parts[0].length === 4) {
          exp = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        }
      }
      if (!exp || isNaN(exp.getTime())) {
        exp = new Date(cleanStr);
      }

      if (isNaN(exp.getTime())) {
        return { status: 'none', label: 'ရက်စွဲမှားယွင်း', color: '#94a3b8', daysLeft: null, isExpiring6m: false, isExpired: false };
      }
      exp.setHours(0, 0, 0, 0);

      const diffMs = exp.getTime() - now.getTime();
      const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      const formattedDate = `${String(exp.getDate()).padStart(2, '0')}/${String(exp.getMonth() + 1).padStart(2, '0')}/${exp.getFullYear()}`;

      if (daysLeft < 0) {
        return { status: 'expired', label: `❌ သက်တမ်းကုန်ပြီး (${Math.abs(daysLeft)} ရက်ကျော်လွန်) • ${formattedDate}`, color: '#ef4444', daysLeft, isExpiring6m: false, isExpired: true };
      } else if (daysLeft <= 180) {
        const months = Math.ceil(daysLeft / 30);
        return { status: 'expiring_6m', label: `⚠️ ၆ လအတွင်း ကုန်မည် (ကျန် ${daysLeft} ရက် / ခန့်မှန်း ${months} လ) • ${formattedDate}`, color: '#f59e0b', daysLeft, isExpiring6m: true, isExpired: false };
      } else {
        return { status: 'good', label: `✅ သက်တမ်း ကောင်းမွန်ဆဲ (ကျန် ${daysLeft} ရက်) • ${formattedDate}`, color: '#10b981', daysLeft, isExpiring6m: false, isExpired: false };
      }
    }

    function checkAndRenderExpiryAlerts() {
      let countWarning = 0;
      let countExpired = 0;
      let countGood = 0;

      products.forEach(p => {
        const info = getProductExpiryStatus(p);
        if (info.isExpired) countExpired++;
        else if (info.isExpiring6m) countWarning++;
        else if (info.status === 'good') countGood++;
      });

      const alertBanner = document.getElementById('adminExpiryAlertBanner');
      const alertText = document.getElementById('adminExpiryAlertText');
      if (alertBanner && alertText) {
        if (countExpired > 0 || countWarning > 0) {
          alertBanner.style.display = 'flex';
          let msg = '⚠️ သတိပေးချက်: ';
          if (countWarning > 0) msg += `၆ လအတွင်း သက်တမ်းကုန်တော့မည့် ပစ္စည်း (${countWarning}) မျိုး `;
          if (countExpired > 0) msg += `${countWarning > 0 ? 'နှင့် ' : ''}သက်တမ်းကုန်ပြီးသော ပစ္စည်း (${countExpired}) မျိုး `;
          msg += 'ရှိနေပါသည်!';
          alertText.innerText = msg;
        } else {
          alertBanner.style.display = 'none';
        }
      }

      const sGood = document.getElementById('summaryExpiryGood');
      const sWarn = document.getElementById('summaryExpiryWarning');
      const sExp = document.getElementById('summaryExpiryExpired');
      if (sGood) sGood.innerText = countGood + ' မျိုး';
      if (sWarn) sWarn.innerText = countWarning + ' မျိုး';
      if (sExp) sExp.innerText = countExpired + ' မျိုး';
    }

    function filterExpiringStockClick() {
      switchAdminTab('stockTab', document.querySelectorAll('.admin-nav-btn')[1]);
      setExpiryFilterQuick('expiring_6m');
    }

    function setExpiryFilterQuick(val) {
      const sel = document.getElementById('adminStockExpiryFilterSelect');
      if (sel) sel.value = val;
      renderStockTable();
    }

    function resetStockExpiryFilters() {
      const sInp = document.getElementById('adminStockSearchInput');
      const sel = document.getElementById('adminStockExpiryFilterSelect');
      const cDate = document.getElementById('adminStockCustomExpiryDate');
      if (sInp) sInp.value = '';
      if (sel) sel.value = 'all';
      if (cDate) cDate.value = '';
      window.currentStockSummaryFilter = 'all';
      renderStockTable();
    }

    function renderStockTable() {
      checkAndRenderExpiryAlerts();

      const box = document.getElementById('adminStockTableContainer');
      if (!box) return;

      const searchVal = (document.getElementById('adminStockSearchInput')?.value || '').toLowerCase().trim();
      const expiryFilter = document.getElementById('adminStockExpiryFilterSelect')?.value || 'all';
      const customDateVal = document.getElementById('adminStockCustomExpiryDate')?.value || '';

      let totalIn = 0, totalSold = 0, totalDamaged = 0, totalLeft = 0;
      let totalLowStock = 0;

      const filteredProducts = products.filter(p => {
        const matchSearch = (p.name || '').toLowerCase().includes(searchVal) || (p.sku || '').toLowerCase().includes(searchVal);
        if (!matchSearch) return false;

        const activeSupStk = window.tlmActiveSupplierFilter || 'ALL';
        if (activeSupStk !== 'ALL' && typeof window.getProductSuppliers === 'function') {
          const pSupsStk = window.getProductSuppliers(p);
          if (activeSupStk === 'UNASSIGNED' && pSupsStk.length > 0) return false;
          if (activeSupStk !== 'UNASSIGNED' && !pSupsStk.includes(activeSupStk)) return false;
        }

        const expInfo = getProductExpiryStatus(p);

        // Expiry Status Filter
        if (expiryFilter === 'expiring_6m' && !expInfo.isExpiring6m) return false;
        if (expiryFilter === 'expired' && !expInfo.isExpired) return false;
        if (expiryFilter === 'good' && expInfo.status !== 'good') return false;

        // Custom Target Expiry Date filter (show products expiring on or before custom date)
        if (customDateVal) {
          if (!p.expiryDate) return false;
          if (new Date(p.expiryDate) > new Date(customDateVal)) return false;
        }

        return true;
      });

      // Sort by closest expiry date first when filtering by expiry
      if (expiryFilter !== 'all' || customDateVal) {
        filteredProducts.sort((a, b) => {
          if (!a.expiryDate) return 1;
          if (!b.expiryDate) return -1;
          return new Date(a.expiryDate) - new Date(b.expiryDate);
        });
      }

      const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'));
      const rowsHtml = filteredProducts.map((p, __sIdx) => {
        let soldCount = 0;
        orders.forEach(o => {
          if (!String(o.status).includes('Returned') && !String(o.status).includes('Cancelled')) {
            (o.items || []).forEach(it => {
              if (it.id === p.id || it.sku === p.sku) soldCount += Number(it.qty || 1);
            });
          }
        });

        const damagedCount = Number(p.damaged || 0);
        const leftCount = Number(p.stock || 0);
        const inCount = leftCount + soldCount + damagedCount;

        totalIn += inCount; totalSold += soldCount; totalDamaged += damagedCount; totalLeft += leftCount;
        if (leftCount <= 5) totalLowStock++;
        const sMode = window.currentStockSummaryFilter || 'all';
    if (sMode === 'in' && inCount <= 0) return '';
    if (sMode === 'sold' && soldCount <= 0) return '';
    if (sMode === 'damaged' && damagedCount <= 0) return '';
    if (sMode === 'left' && leftCount <= 0) return '';
    if (sMode === 'low' && leftCount > 5) return '';
        const expInfo = getProductExpiryStatus(p);

        return `
          <div style="background: rgba(255,255,255,0.03); border: 1px solid ${expInfo.isExpired ? '#ef4444' : expInfo.isExpiring6m ? '#f59e0b' : 'rgba(255,255,255,0.08)'}; border-radius: 10px; padding: 10px; margin-bottom: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
              <div>
                <span style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid #0284c7; padding: 1px 5px; border-radius: 4px; font-size: 10.5px; font-family: monospace;"><span style="background:rgba(212,175,55,0.18); border:1px solid rgba(212,175,55,0.5); color:#fde047; font-weight:800; padding:1px 6px; border-radius:4px; margin-right:5px;">#${filteredProducts.length - __sIdx}</span>SKU: ${p.sku || '-'}</span>
                <h4 style="margin: 4px 0 2px 0; color: #fff; font-size: 13px; font-weight: 600;">${esc(p.name)}</h4>
                <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:3px;">
                  <span style="background: rgba(255,255,255,0.06); color: var(--text-muted); padding: 2px 6px; border-radius: 8px; font-size: 10.5px;">🏷 ${Array.isArray(p.categories) && p.categories.length > 0 ? p.categories.join(', ') : (p.category || '-')}</span>
                  ${(typeof window.getProductSuppliers === 'function' ? window.getProductSuppliers(p) : []).map(s => `<span onclick="event.stopPropagation(); window.setSupplierFilter('${s.replace(/'/g, "\'")}')" style="background:rgba(56,189,248,0.18); border:1px solid rgba(56,189,248,0.5); color:#7dd3fc; padding:2px 6px; border-radius:8px; font-size:10.5px; font-weight:800; cursor:pointer;">🏪 ${esc(s)}</span>`).join('')}
                  <button type="button" onclick="event.stopPropagation(); window.openQuickSupplierAssign('${String(p.id).replace(/'/g, "\'")}')" style="background:rgba(245,158,11,0.18); border:1px dashed rgba(245,158,11,0.55); color:#fde047; padding:2px 6px; border-radius:8px; font-size:10px; font-weight:800; cursor:pointer;">+ ဆိုင်တပ်မည်</button>
                  <!-- EXPIRED DATE ADMIN ONLY BADGE -->
                  <span style="background: rgba(0,0,0,0.5); border: 1px solid ${expInfo.color}; color: ${expInfo.color}; padding: 2px 7px; border-radius: 8px; font-size: 10.5px; font-weight: 600;">
                    <i class="fas fa-hourglass-half"></i> ${expInfo.label}
                  </span>
                </div>
              </div>
              <div style="text-align: right;">
                <span style="font-size: 10.5px; color: var(--text-muted); display: block;">လက်ကျန်</span>
                <span style="font-size: 15px; font-weight: bold; color: ${leftCount <= 0 ? '#ef4444' : leftCount < 5 ? '#f59e0b' : '#00ff88'};">${leftCount} ခု</span>
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; margin: 8px 0;">
              <div style="background: rgba(16, 185, 129, 0.1); border: 1px solid #10b981; border-radius: 6px; padding: 5px; text-align: center;">
                <div style="font-size: 9.5px; color: #a7f3d0;">📦 ထပ်သွင်း</div>
                <b style="font-size: 12px; color: #10b981;">${inCount}</b>
              </div>
              <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid #f59e0b; border-radius: 6px; padding: 5px; text-align: center;">
                <div style="font-size: 9.5px; color: #fde68a;">🛍 ရောင်းထွက်</div>
                <b style="font-size: 12px; color: #f59e0b;">${soldCount}</b>
              </div>
              <div style="background: rgba(239, 68, 68, 0.1); border: 1px solid #ef4444; border-radius: 6px; padding: 5px; text-align: center;">
                <div style="font-size: 9.5px; color: #fecaca;">⚠️ ပျက်စီး</div>
                <b style="font-size: 12px; color: #ef4444;">${damagedCount}</b>
              </div>
            </div>

            <button onclick="openStockAdjustmentModal('${p.id}')" class="btn-secondary" style="width:100%; padding:6px; background:#0f172a; border-color:#38bdf8; color:#38bdf8; font-size:11.5px;">
              <i class="fas fa-cogs"></i> Stock ချိန်ညှိရန် (Pop-up ဖြင့် မှတ်တမ်းတင်မည်)
            </button>
          </div>
        `;
      }).join('');

      box.innerHTML = rowsHtml.length > 0 ? rowsHtml : '<div style="text-align:center; padding:25px; color:var(--text-muted); font-size:0.8rem;">သတ်မှတ်ချက်နှင့် ကိုက်ညီသော Stock ပစ္စည်း မတွေ့ရှိပါ</div>';

      document.getElementById('summaryStockIn').innerText = totalIn + ' ခု';
      document.getElementById('summaryStockSold').innerText = totalSold + ' ခု';
      document.getElementById('summaryStockDamaged').innerText = totalDamaged + ' ခု';
      document.getElementById('summaryStockLeft').innerText = totalLeft + ' ခု';
      const lowEl = document.getElementById('summaryStockLow');
      if (lowEl) lowEl.innerText = totalLowStock + ' မျိုး';

      // ကဒ် ၅ ခု (ထပ်သွင်း / ရောင်းထွက် / ပျက်စီး / လက်ကျန် / ၅ ခုအောက်) ကို နှိပ်ကြည့်နိုင်ရန် ချိတ်ဆက်ခြင်း
      const cardFilters = [
        { id: 'summaryStockIn', mode: 'in', label: '📥 ထပ်သွင်းစာရင်း ရှိသော ပစ္စည်းများ' },
        { id: 'summaryStockSold', mode: 'sold', label: '🛍️ ရောင်းထွက်ထားသော ပစ္စည်းများ' },
        { id: 'summaryStockDamaged', mode: 'damaged', label: '⚠️ ပျက်စီးစာရင်း ရှိသော ပစ္စည်းများ' },
        { id: 'summaryStockLeft', mode: 'left', label: '📊 လက်ကျန် Stock ရှိသော ပစ္စည်းများ' },
        { id: 'summaryStockLow', mode: 'low', label: '⚠️ ၅ ခုနှင့်အောက် ပစ္စည်းများ' }
      ];
      cardFilters.forEach(cf => {
        const valEl = document.getElementById(cf.id);
        const cardEl = valEl ? valEl.parentElement : null;
        if (cardEl && !cardEl.dataset.clickBound) {
          cardEl.dataset.clickBound = '1';
          cardEl.style.cursor = 'pointer';
          cardEl.title = 'နှိပ်၍ စာရင်းစစ်ထုတ်ကြည့်ရန်';
          cardEl.onclick = () => {
            window.currentStockSummaryFilter = (window.currentStockSummaryFilter === cf.mode) ? 'all' : cf.mode;
            renderStockTable();
          };
        }
        if (cardEl) {
          cardEl.style.outline = (window.currentStockSummaryFilter === cf.mode) ? '2px solid #d4af37' : 'none';
        }
      });
    }
    function ensureProductColorVariants(p) {
  if (!p) return [];
  if (Array.isArray(p.colorVariants) && p.colorVariants.length > 0) {
    return p.colorVariants;
  }
  if (Array.isArray(p.colors) && p.colors.length > 0) {
    const cleanColors = p.colors.map(c => String(c || '').trim()).filter(Boolean);
    if (cleanColors.length > 0) {
      // အရောင်ရှိပြီး colorVariants မရှိသေးပါက လက်ရှိ stock ကို အချိုးကျခွဲထည့်ပေးမည်
      const total = Number(p.stock) || 0;
      const base = Math.floor(total / cleanColors.length);
      let rem = total % cleanColors.length;
      p.colorVariants = cleanColors.map(c => {
        const q = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
        return { color: c, qty: q };
      });
      return p.colorVariants;
    }
  }
  return [];
}

function openStockAdjustmentModal(pId) {
  if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
    const bridge=window.tlmLegacyAdminUi;
    return bridge?.openStockAdjustment?bridge.openStockAdjustment({productId:pId,doc:document}):{ok:false,reason:'test_bridge_missing'};
  }
  const p = products.find(x => x.id === pId);
  if (!p) return;
  currentAdjProductId = pId;

  const variants = ensureProductColorVariants(p);
  document.getElementById('adjProductInfo').innerText = `${p.name} (SKU: ${p.sku || '-'} | စုစုပေါင်းလက်ကျန်: ${p.stock || 0} ခု)`;
  document.getElementById('adjActionQty').value = '1';
  document.getElementById('adjActionReason').value = '';

  const colorGroup = document.getElementById('adjColorSelectGroup');
  const colorSel = document.getElementById('adjColorSelect');
  const badgesBox = document.getElementById('adjColorSummaryBadges');

  if (variants.length > 0) {
    if (colorGroup) colorGroup.style.display = 'block';
    if (colorSel) {
      colorSel.innerHTML = variants.map((v, idx) =>
        `<option value="${idx}">🎨 ${v.color} (လက်ရှိလက်ကျန်: ${Number(v.qty) || 0} ခု)</option>`
      ).join('');
    }
    if (badgesBox) {
      badgesBox.style.display = 'flex';
      badgesBox.innerHTML = variants.map(v => {
        const q = Number(v.qty) || 0;
        const c = q <= 0 ? '#ef4444' : q <= 2 ? '#f59e0b' : '#10b981';
        return `<span style="background:rgba(255,255,255,0.06); border:1px solid ${c}; color:#fff; font-size:0.7rem; padding:2px 8px; border-radius:12px;">🎨 ${v.color}: <b style="color:${c};">${q}</b></span>`;
      }).join('');
    }
  } else {
    if (colorGroup) colorGroup.style.display = 'none';
    if (badgesBox) badgesBox.style.display = 'none';
  }

  // နောက်ဆုံး ချိန်ညှိမှတ်တမ်း ၃ ခု ပြသခြင်း
  const logsBox = document.getElementById('adjRecentLogsBox');
  if (logsBox) {
    const logs = Array.isArray(p.adjustmentLogs) ? p.adjustmentLogs.slice(-3).reverse() : [];
    if (logs.length > 0) {
      logsBox.style.display = 'block';
      logsBox.innerHTML = '<div style="color:var(--gold); font-weight:600; margin-bottom:4px;">📋 လတ်တလော မှတ်တမ်းများ:</div>' +
        logs.map(l => {
          const badge = l.action === 'in' ? '➕' : l.action === 'out' ? '➖' : '⚠️';
          const colTag = l.color ? `[${l.color}] ` : '';
          return `<div style="color:#cbd5e1; margin-bottom:2px;">${badge} ${colTag}<b>${l.qty} ခု</b> — ${l.reason || ''} <span style="color:#64748b;">(${l.date || ''})</span></div>`;
        }).join('');
    } else {
      logsBox.style.display = 'none';
    }
  }

  const adminM = document.getElementById('adminModal');
  if (adminM) {
    adminM.classList.remove('active');
    adminM.style.setProperty('display', 'none', 'important');
  }
  openModal('stockAdjustmentModal');
}

function confirmStockAdjustment() {
  if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
    const bridge=window.tlmLegacyAdminUi;
    return bridge?.confirmStockAdjustment?bridge.confirmStockAdjustment({doc:document}):{ok:false,reason:'test_bridge_missing'};
  }
  const p = products.find(x => x.id === currentAdjProductId);
  if (!p) return;

  const act = document.getElementById('adjActionType').value;
  const rawQty = Number(document.getElementById('adjActionQty').value);
  const qty = Math.floor(rawQty);
  const reason = document.getElementById('adjActionReason').value.trim() || 'ပုံမှန် ချိန်ညှိချက်';
  if (!Number.isFinite(rawQty) || qty <= 0 || rawQty !== qty) return alert('အရေအတွက်ကို အနည်းဆုံး ၁ ခု အကိန်းပြည့် ရိုက်ထည့်ပါ');
  if (!['in', 'out', 'damage', 'return'].includes(act)) return alert('မှန်ကန်သော လုပ်ဆောင်ချက် (in/out/damage/return) ကို ရွေးချယ်ပါ');

  const variants = ensureProductColorVariants(p);
  let chosenColorName = '';

  if (variants.length > 0) {
    const vIdx = Number(document.getElementById('adjColorSelect')?.value);
    const targetVar = variants[vIdx];
    if (!targetVar) return alert('ချိန်ညှိမည့် အရောင်ကို ရွေးချယ်ပေးပါ');

    chosenColorName = targetVar.color;
    const curVarQty = Number(targetVar.qty) || 0;

    if (act === 'damage' || act === 'out') {
      if (curVarQty < qty) {
        return alert(`🎨 "${chosenColorName}" အရောင်၏ လက်ကျန် (${curVarQty} ခု) ထက် ပို၍ မလျှော့နိုင်ပါ`);
      }
      targetVar.qty = curVarQty - qty;
      if (act === 'damage') p.damaged = (Number(p.damaged) || 0) + qty;
    } else {
      targetVar.qty = curVarQty + qty;
    }

    // အရောင်အားလုံးပေါင်းပြီး စုစုပေါင်း p.stock ကို Auto-Sync လုပ်ခြင်း
    p.stock = variants.reduce((sum, v) => sum + (Number(v.qty) || 0), 0);
  } else {
    if (act === 'damage' || act === 'out') {
      if ((Number(p.stock) || 0) < qty) return alert('လက်ကျန်ထက် ပို၍ မလျှော့နိုင်ပါ');
      p.stock = Math.max(0, (Number(p.stock) || 0) - qty);
      if (act === 'damage') p.damaged = (Number(p.damaged) || 0) + qty;
    } else {
      p.stock = (Number(p.stock) || 0) + qty;
    }
  }

  if (!p.adjustmentLogs) p.adjustmentLogs = [];
  p.adjustmentLogs.push({
    action: act,
    color: chosenColorName,
    qty: qty,
    reason: reason,
    date: formatExactDateTime(new Date())
  });
  if (p.adjustmentLogs.length > 50) p.adjustmentLogs = p.adjustmentLogs.slice(-50);

  if (typeof window.recordAdminAuditLog === 'function') window.recordAdminAuditLog('STOCK', `${p.name}${chosenColorName ? ' ('+chosenColorName+')' : ''} ${act.toUpperCase()} ${qty} — ${reason}`);
  saveProducts();
  renderStockTable();
  renderAdminProducts();
  renderCatalog();
  closeModal('stockAdjustmentModal');

  const adminM = document.getElementById('adminModal');
  if (adminM) {
    adminM.classList.add('active');
    adminM.style.setProperty('display', 'flex', 'important');
  }

  const colText = chosenColorName ? ` (${chosenColorName})` : '';
  alert(`✅ ${p.name}${colText} ၏ Stock ကို အောင်မြင်စွာ ချိန်ညှိပြီးပါပြီ!`);
}
    var currentActiveOrderForDetail = null;

    function parseAdminOrderMonthKey(o) {
      let ts = 0;
      if (o.timestamp && !isNaN(Number(o.timestamp))) ts = Number(o.timestamp);
      else if (o.createdAt && !isNaN(Number(o.createdAt))) ts = Number(o.createdAt);
      else if (o.date) {
        const parsed = Date.parse(o.date);
        if (!isNaN(parsed)) ts = parsed;
        else {
          const m = String(o.date).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
          if (m) ts = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10)).getTime();
        }
      }
      if (!ts) return '';
      const d = new Date(ts);
      if (isNaN(d.getTime())) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }

    function formatAdminMonthText(ym) {
      if (!ym || !ym.includes('-')) return ym;
      const [y, m] = ym.split('-');
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[parseInt(m, 10) - 1] || m} ${y}`;
    }

    function openDailyPackingListModal() {
      const pendingOrders = (window._latestFilteredAdminOrders || orders || []).filter(o => {
        const st = String(o.status || '');
        return !st.includes('Returned') && !st.includes('Cancelled') && !st.includes('ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး') && !st.includes('COD Settled') && !st.includes('ငွေစာရင်းရှင်းပြီး');
      });

      const itemTotals = {};
      pendingOrders.forEach(o => {
        (o.items || []).forEach(it => {
          const key = `${it.name || 'ပစ္စည်း'}${it.color ? ' (' + it.color + ')' : ''}`;
          if (!itemTotals[key]) {
            itemTotals[key] = { name: key, sku: it.sku || '', qty: 0 };
          }
          itemTotals[key].qty += (Number(it.qty) || 1);
        });
      });

      const rows = Object.values(itemTotals).sort((a, b) => b.qty - a.qty);
      const totalPieces = rows.reduce((s, r) => s + r.qty, 0);

      let modal = document.getElementById('dailyPackingListModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'dailyPackingListModal';
        modal.style.cssText = 'position:fixed; inset:0; z-index:2147483647; background:rgba(2,6,23,0.82); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:14px;';
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
        document.body.appendChild(modal);
      }

      modal.innerHTML = `
        <div style="width:100%; max-width:460px; max-height:84vh; background:#0f172a; border:1.5px solid var(--gold); border-radius:14px; padding:16px; display:flex; flex-direction:column; color:#fff;">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #334155; padding-bottom:8px; margin-bottom:10px;">
            <div>
              <h4 style="margin:0; color:var(--gold); font-size:0.95rem;"><i class="fas fa-box-open"></i> ပစ္စည်းထုပ်ပိုးရန် စုစည်းစာရင်း (Packing List)</h4>
              <span style="font-size:0.72rem; color:#94a3b8;">ပို့ဆောင်ရန်ကျန် အော်ဒါ ${pendingOrders.length} ခု • စုစုပေါင်း ${totalPieces} ခု</span>
            </div>
            <button type="button" onclick="document.getElementById('dailyPackingListModal')?.remove()" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 9px; font-weight:bold; cursor:pointer;">✕</button>
          </div>

          <div style="overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:6px;">
            ${rows.length === 0 ? '<div style="text-align:center; padding:20px; color:#94a3b8; font-size:0.8rem;">ထုပ်ပိုးရန် ကျန်ရှိသော ပစ္စည်း မရှိပါ</div>' :
              rows.map((r, i) => `
                <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.04); border:1px solid #1e293b; border-radius:8px; padding:8px 10px;">
                  <div>
                    <span style="color:#fde047; font-weight:700; font-size:0.74rem; margin-right:6px;">#${i + 1}</span>
                    <b style="font-size:0.8rem; color:#f8fafc;">${r.name}</b>
                    ${r.sku ? `<span style="font-size:0.68rem; color:#38bdf8; margin-left:6px;">[${r.sku}]</span>` : ''}
                  </div>
                  <span style="background:#10b981; color:#000; font-weight:800; font-size:0.78rem; padding:2px 9px; border-radius:999px;">${r.qty} ခု</span>
                </div>
              `).join('')}
          </div>
        </div>
      `;
    }
    window.openDailyPackingListModal = openDailyPackingListModal;

    function renderAdminOrders() {
  if (typeof orders !== 'undefined' && Array.isArray(orders)) {
    orders.sort((a, b) => __tlmParseOrderTs(b) - __tlmParseOrderTs(a));
  }

      const container = document.getElementById('adminOrdersContainer');
      if (!container) return;
      if (orders.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding:12px; font-size:0.8rem;">အော်ဒါ မရှိသေးပါ</p>';
        return;
      }

      const searchInputEl = document.getElementById('adminOrderSearchInput');
      const searchVal = (searchInputEl?.value || '').toLowerCase().trim();

      // Inject Month + Status + Delivery Batch Filter Bar right below Order Search
      let ordFilterBar = document.getElementById('tmOrdersSmartFilterBar');
      if (!ordFilterBar && searchInputEl) {
        ordFilterBar = document.createElement('div');
        ordFilterBar.id = 'tmOrdersSmartFilterBar';
        ordFilterBar.style.cssText = 'margin: 8px 0 10px 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 6px;';
        searchInputEl.insertAdjacentElement('afterend', ordFilterBar);
      }

      const monthsSet = new Set();
      orders.forEach(o => {
        if (!o) return;
        const ym = parseAdminOrderMonthKey(o);
        if (ym) monthsSet.add(ym);
      });
      const sortedMonths = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
      const selMonth = window._ordFilterMonth || 'all';
      const selStatus = window._ordFilterStatus || 'all';
      const selDeli = window._ordFilterDeli || 'all';

      if (ordFilterBar) {
        const mOpts = `<option value="all" ${selMonth === 'all' ? 'selected' : ''}>📅 လအားလုံး (All)</option>` +
          sortedMonths.map(ym => `<option value="${ym}" ${selMonth === ym ? 'selected' : ''}>🗓️ ${formatAdminMonthText(ym)}</option>`).join('');

        ordFilterBar.innerHTML = `
          <select onchange="window._ordFilterMonth = this.value; renderAdminOrders();" style="padding:7px 8px; background:#0f172a; border:1.5px solid #38bdf8; color:#e0f2fe; border-radius:8px; font-size:0.74rem; font-weight:700; outline:none; cursor:pointer;">
            ${mOpts}
          </select>
          <select onchange="window._ordFilterStatus = this.value; renderAdminOrders();" style="padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#fde047; border-radius:8px; font-size:0.74rem; font-weight:600; outline:none; cursor:pointer;">
            <option value="all" ${selStatus === 'all' ? 'selected' : ''}>📋 အခြေအနေ အားလုံး</option>
            <option value="pending" ${selStatus === 'pending' ? 'selected' : ''}>🟡 Pending / ပို့ရန်ကျန်</option>
            <option value="cod_pending" ${selStatus === 'cod_pending' ? 'selected' : ''}>💵 COD ရရန်ကျန်</option>
            <option value="settled" ${selStatus === 'settled' ? 'selected' : ''}>🟢 ငွေရှင်းပြီး (Settled)</option>
            <option value="cancel" ${selStatus === 'cancel' ? 'selected' : ''}>🔴 Cancel / Returned</option>
          </select>
          <select onchange="window._ordFilterDeli = this.value; renderAdminOrders();" style="padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#a7f3d0; border-radius:8px; font-size:0.74rem; font-weight:600; outline:none; cursor:pointer;">
            <option value="all" ${selDeli === 'all' ? 'selected' : ''}>🚚 ပို့ဆောင်ရေး အားလုံး</option>
            <option value="yangon" ${selDeli === 'yangon' ? 'selected' : ''}>🏙️ ရန်ကုန်မြို့တွင်း Deli</option>
            <option value="royal" ${selDeli === 'royal' ? 'selected' : ''}>📦 Royal Express</option>
            <option value="bus" ${selDeli === 'bus' ? 'selected' : ''}>🚌 ကားဂိတ်ချ</option>
          </select>
          <button type="button" onclick="openDailyPackingListModal()" style="background:linear-gradient(135deg,#0284c7,#2563eb); color:#fff; border:none; border-radius:8px; padding:7px 10px; font-size:0.74rem; font-weight:700; cursor:pointer;">
            <i class="fas fa-boxes"></i> Packing List
          </button>
        `;
      }

      let codPendingTot = 0, codSettledTot = 0, codReturnedTot = 0;
      const testReturnSummary=typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev';
      let returnReviewCount=0, historicalReviewCount=0, unshippedCodCount=0;

      const filteredOrders = orders.filter(o => {
        if (!o) return false;
        const ym = parseAdminOrderMonthKey(o);
        if (selMonth !== 'all' && ym !== selMonth) return false;

        const st = String(o.status || '');
        const isCancel = st.includes('Returned') || st.includes('Cancelled') || st.includes('ပယ်ဖျက်');
        const isSettled = st.includes('COD Settled') || st.includes('ငွေစာရင်းရှင်းပြီး');
        if (selStatus === 'pending' && (isCancel || isSettled || st.includes('ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး'))) return false;
        if (selStatus === 'cod_pending' && (isCancel || isSettled)) return false;
        if (selStatus === 'settled' && !isSettled) return false;
        if (selStatus === 'cancel' && !isCancel) return false;

        const deliStr = `${o.deliveryService || ''} ${o.deliveryType || ''} ${o.township || ''} ${o.busGate || ''}`.toLowerCase();
        if (selDeli === 'yangon' && !deliStr.includes('ရန်ကုန်') && !deliStr.includes('yangon')) return false;
        if (selDeli === 'royal' && !deliStr.includes('royal')) return false;
        if (selDeli === 'bus' && !deliStr.includes('ကားဂိတ်') && !deliStr.includes('ဂိတ်') && !deliStr.includes('bus')) return false;

        const matchId = String(o.id || '').toLowerCase().includes(searchVal);
        const matchName = String(o.customer || '').toLowerCase().includes(searchVal);
        const matchPhone = String(o.phone || '').includes(searchVal);
        const matchTown = String(o.township || '').toLowerCase().includes(searchVal);
        return matchId || matchName || matchPhone || matchTown;
      });

      window._latestFilteredAdminOrders = filteredOrders;

      let adminCustNotesMap = {};
      try { adminCustNotesMap = JSON.parse(localStorage.getItem('tm_admin_cust_notes') || '{}'); } catch (_) {}

      const bulkToolbarHtml = `
        <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:8px 10px; margin-bottom:10px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:12px; color:#f8fafc; font-weight:600; margin:0;">
              <input type="checkbox" id="adminBulkSelectAll" onchange="toggleSelectAllAdminOrders(this)" style="transform:scale(1.15); cursor:pointer;">
              အားလုံးရွေးမည် (${filteredOrders.length} ခု)
            </label>
            <span id="adminSelectedCountBadge" style="background:#3b82f6; color:#fff; font-size:11px; padding:2px 8px; border-radius:12px; font-weight:bold; display:none;">0 ခုရွေးထားသည်</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <select id="adminBulkStatusSelect" style="padding:4px 8px; border-radius:6px; background:#0f172a; color:#fff; border:1px solid #475569; font-size:11px;">
              <option value="">အခြေအနေ ရွေးချယ်ရန်</option>
              <option value="အော်ဒါလက်ခံရရှိ (Pending)">အော်ဒါလက်ခံရရှိ (Pending)</option>
              <option value="ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး">📦 ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး</option>
              <option value="ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး">✅ ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး</option>
              <option value="ငွေစာရင်းရှင်းပြီး (COD Settled)">💰 ငွေစာရင်းရှင်းပြီး (COD Settled)</option>
              <option value="ပစ္စည်းငြင်းပယ်/Cancel (Returned)">❌ ပစ္စည်းငြင်းပယ် (Returned)</option>
            </select>
            <button type="button" onclick="executeAdminBulkStatusUpdate()" style="background:#10b981; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-size:11px; cursor:pointer; font-weight:600;">
              <i class="fas fa-sync-alt"></i> ပြောင်းမည်
            </button>
            <button type="button" onclick="exportOrdersCSV()" style="background:#f59e0b; color:#000; border:none; border-radius:6px; padding:4px 10px; font-size:11px; cursor:pointer; font-weight:bold;">
              <i class="fas fa-file-excel"></i> Export CSV
            </button>
          </div>
        </div>
      `;

      const ordersCardsHtml = filteredOrders.length === 0
        ? '<div style="text-align:center; padding:20px; color:#94a3b8; font-size:0.8rem;">ရွေးချယ်ထားသော စစ်ထုတ်မှုနှင့် ကိုက်ညီသည့် အော်ဒါ မရှိပါ</div>'
        : filteredOrders.map((o, idx) => {
            const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
            const rowNum = filteredOrders.length - idx;
            const oId = o.id || 'ORD-' + idx;
            const tot = Number(o.total || 0);
            const phoneDigits = String(o.phone || '').replace(/[^0-9]/g, '');
            const custNoteObj = adminCustNotesMap[phoneDigits] || {};

            if(testReturnSummary&&o.legacyReviewPending===true){
              historicalReviewCount++;
              // Unreviewed historical amounts are neither verified cash due nor new revenue.
            }else if(testReturnSummary && o.returnFinancialReview===true){
              returnReviewCount++;
              // Actual COD cash already collected remains recorded; an
              // unresolved return is not a verified new amount to collect.
              if(o.payment==='COD'&&o.paymentState==='cod_settled'&&Number.isSafeInteger(o.codCollected)&&o.codCollected>=0)codSettledTot+=o.codCollected;
            }else if(testReturnSummary&&o.payment!=='COD'){
              // Prepaid transactions are never COD receivables.
            }else if (String(o.status).includes('Returned') || String(o.status).includes('Cancelled')) {
              codReturnedTot += tot;
            } else if (String(o.status).includes('COD Settled') || String(o.status).includes('ငွေစာရင်းရှင်းပြီး')) {
              codSettledTot += tot;
            } else if(testReturnSummary&&!/ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး|ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး|dispatched|delivered/iu.test(String(o.status||''))){
              unshippedCodCount++;
            } else {
              codPendingTot += tot;
            }

            const itemsTxt = (o.items || []).map(i => `${i.name} (x${i.qty})`).join(', ');
            const deliBadgeTxt = o.deliveryService || o.deliveryType || '';

            return `
              <div style="background:rgba(255,255,255,0.04); border-radius:8px; padding:10px; margin-bottom:8px; border:1px solid ${custNoteObj.isRisk ? 'rgba(239,68,68,0.55)' : 'rgba(255,255,255,0.08)'}; position:relative;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <input type="checkbox" class="admin-order-chk" value="${oId}" onchange="updateAdminSelectedOrdersCount()" style="transform:scale(1.15); cursor:pointer;">
                    <span style="background:rgba(212,175,55,0.16); border:1px solid rgba(212,175,55,0.45); color:#fde047; font-size:0.68rem; font-weight:800; padding:1px 6px; border-radius:5px;">#${rowNum}</span>
                    <b style="color:var(--gold); font-size:0.84rem;">${esc(oId)} - ${esc(o.customer || '')}</b>
                    ${custNoteObj.isRisk ? '<span style="background:rgba(239,68,68,0.22); border:1px solid #ef4444; color:#fca5a5; font-size:0.62rem; font-weight:700; padding:1px 6px; border-radius:999px;">⚠️ COD သတိ</span>' : ''}
                  </div>
                  <span style="font-size:0.72rem; color:#94a3b8;">${formatExactDateTime(o.date)}</span>
                </div>
                <div style="font-size:0.75rem; margin:4px 0 2px 24px; color:#cbd5e1;">
                  📞 ဖုန်း: ${esc(o.phone || '')} | 🏠 လိပ်စာ: ${esc(o.address || '')} ${o.township ? `(${esc(o.township)})` : ''}
                  ${deliBadgeTxt ? `<span style="background:rgba(56,189,248,0.14); color:#7dd3fc; font-size:0.66rem; padding:1px 6px; border-radius:4px; margin-left:4px;">🚚 ${deliBadgeTxt}</span>` : ''}
                </div>
                ${custNoteObj.note ? `<div style="font-size:0.72rem; color:#fde68a; margin:2px 0 2px 24px;">📝 Admin မှတ်ချက်: ${esc(custNoteObj.note)}</div>` : ''}
                ${o.specialNote ? `<div style="font-size:0.75rem; color:#f59e0b; margin:2px 0 2px 24px;">🚩 မှတ်ချက်: ${esc(o.specialNote)}</div>` : ''}
                ${testReturnSummary&&o.legacyReviewPending?'<div style="font-size:0.75rem;color:#f59e0b;margin:2px 0 2px 24px;">အရောင်းဟောင်း · ပိုင်ရှင်စစ်ရန် (Pending မပြောင်းပါ)</div>':''}
                ${testReturnSummary&&o.returnStatus?`<div style="font-size:0.75rem;color:#f59e0b;margin:2px 0 2px 24px;">Return: အကောင်း ${Number(o.returnSellable||0)} ခု၊ ပျက်စီး ${Number(o.returnDamaged||0)} ခု ${o.returnFinancialReview?' · ငွေစာရင်း သီးခြားစစ်ရန်':''}</div>`:''}
                ${o.cancelRemark ? `<div style="font-size:0.75rem; color:#ef4444; margin:2px 0 2px 24px;">⚠️ Cancel အကြောင်းရင်း: ${esc(o.cancelRemark)}</div>` : ''}
                <div style="font-size:0.75rem; color:#ddd; margin:2px 0 4px 24px;">📦 ${esc(itemsTxt)}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:5px; flex-wrap:wrap; gap:6px;">
                  <span style="color:#38bdf8; font-weight:bold; font-size:0.8rem; margin-left:24px;">${tot.toLocaleString()} Ks (${esc(o.payment || '')})</span>
                  <span style="font-size:0.72rem; padding:2px 6px; border-radius:4px; background:rgba(255,255,255,0.08);">${esc(o.status || 'အော်ဒါလက်ခံရရှိ')}</span>
                  <div style="display:flex; gap:4px;">
                    <button class="action-badge" style="background:#0284c7; color:#fff;" onclick="openOrderEditModal('${oId}')">
                      <i class="fas fa-edit"></i> ပြင်
                    </button>
                    <button class="action-badge" style="background:#2563eb; color:#fff;" onclick="openOrderDetailModal('${oId}')">
                      <i class="fas fa-file-invoice"></i> ဘောင်ချာ ပြင်/ထုတ်
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('');

      container.innerHTML = bulkToolbarHtml + ordersCardsHtml;

      document.getElementById('summaryCodPending').innerText = codPendingTot.toLocaleString() + ' Ks';
      document.getElementById('summaryCodSettled').innerText = codSettledTot.toLocaleString() + ' Ks';
      document.getElementById('summaryCodReturned').innerText = codReturnedTot.toLocaleString() + ' Ks';
      if(testReturnSummary){
        const el=document.getElementById('summaryCodPending');
        if(el)el.title=returnReviewCount+' Return အော်ဒါ ငွေစာရင်း သီးခြားစစ်ရန်';
        if(returnReviewCount)el.innerText+=' · Return စစ်ရန် '+returnReviewCount+' ခု';
        if(historicalReviewCount)el.innerText+=' · အဟောင်းစစ်ရန် '+historicalReviewCount+' ခု';
        if(unshippedCodCount)el.innerText+=' · မပို့ရသေး '+unshippedCodCount+' ခု';
      }
    }

    function openOrderDetailModal(orderId) {
      const o = orders.find(x => x.id === orderId);
      if (!o) return;
      currentActiveOrderForDetail = o;
      if (typeof window.tlmDailyM810Order === 'function') window.tlmDailyM810Order(o.id);

      document.getElementById('dtlOrderStatusSelect').value = o.status || 'အော်ဒါလက်ခံရရှိ (Pending)';
      handleOrderStatusChangePreview(o.status || 'အော်ဒါလက်ခံရရှိ (Pending)');
      if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
        window.tlmLegacyAdminStatusUi?.renderReturn?.({doc:document,orderId:o.id}).catch(()=>{});
        window.tlmLegacyAdminStatusUi?.renderPayment?.({doc:document,orderId:o.id}).catch(()=>{});
      }

      document.getElementById('dtlBusLine').value = o.busLineName || '';
      if (document.getElementById('dtlStationPhone')) document.getElementById('dtlStationPhone').value = o.stationPhone || '';
      if (document.getElementById('dtlStationAddress')) document.getElementById('dtlStationAddress').value = o.stationAddress || '';
      document.getElementById('dtlVoucherNo').value = o.voucherNo || '';
      document.getElementById('dtlVoucherFile').value = '';
      populateStationSelectOptions();

      const rBox = document.getElementById('cancelRemarkBox');
      const rInp = document.getElementById('dtlCancelRemark');
      if (rBox && rInp) {
        if (String(o.status).includes('Returned') || String(o.status).includes('Cancel')) {
          rBox.style.display = 'block';
          rInp.value = o.cancelRemark || '';
        } else {
          rBox.style.display = 'none';
          rInp.value = '';
        }
      }

      const prevBox = document.getElementById('dtlVoucherPreviewArea');
      if (prevBox) {
        const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
        prevBox.innerHTML = o.voucherImgUrl ? `
          <div style="font-size:10.5px; color:#38bdf8; margin-bottom:3px;">လက်ရှိ ဘောင်ချာပုံ:</div>
          <a href="${esc(o.voucherImgUrl)}" target="_blank"><img src="${esc(o.voucherImgUrl)}" style="max-height:100px; border-radius:4px; border:1px solid #475569;"></a>
        ` : '<span style="font-size:10.5px; color:#94a3b8;">ဘောင်ချာပုံ မတင်ရသေးပါ</span>';
      }

      document.getElementById('invOrderId').innerText = o.id;
      document.getElementById('invDateTime').innerText = formatExactDateTime(o.date);
      document.getElementById('invCustName').innerText = o.customer;
      document.getElementById('invCustPhone').innerText = o.phone;
      document.getElementById('invCustAddress').innerText = o.address;
      document.getElementById('invPaymentMethod').innerText = o.payment;
      document.getElementById('invDeliName').innerText = o.deliveryService || 'Deli';
      document.getElementById('invDeliFee').innerText = (o.deliveryFee || 0).toLocaleString();
      document.getElementById('invDiscount').innerText = (o.discountAmount || 0).toLocaleString();
      document.getElementById('invSubTotal').innerText = (o.subTotal || o.total).toLocaleString();
      document.getElementById('invGrandTotal').innerText = Number(o.total).toLocaleString();

      const noteRow = document.getElementById('invSpecialNoteRow');
      if (noteRow) noteRow.innerHTML = o.specialNote ? `အထူးမှာကြားချက်: ${(typeof window.escapeHtml==='function'?window.escapeHtml(o.specialNote):String(o.specialNote).replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>'))}` : '';

      const tbody = document.getElementById('invItemsBody');
      tbody.innerHTML = (o.items || []).map(i => {
          const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
          return `
        <tr style="border-bottom:1px solid #ddd;">
          <td style="padding:2px 0;">${esc(i.name)} ${i.sku ? '('+esc(i.sku)+')' : ''}</td>
          <td style="text-align:center;">${i.qty}</td>
          <td style="text-align:right;">${(i.price * i.qty).toLocaleString()} Ks</td>
        </tr>
      `;
      }).join('');

      // Keep adminModal open underneath so Back/X returns step-by-step to Orders list

    openModal('adminOrderDetailModal');
    const dtlM = document.getElementById('adminOrderDetailModal');
    if (dtlM) {
      dtlM.classList.add('active');
      dtlM.style.setProperty('display', 'flex', 'important');
      dtlM.style.setProperty('z-index', '2147483647', 'important');
    }
  }
    var currentEditingOrder = null;
    var tempEditingItems = [];

    function openOrderEditModal(orderId) {
      if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyOrderEditUi?.open?.({orderId,populate:populateOrderEditor})??{ok:false,reason:'test_bridge_missing'};
      const o = orders.find(x => x.id === orderId);
      if (!o) return;
      return populateOrderEditor(o);
    }
    function populateOrderEditor(o) {
      currentEditingOrder = o;
      tempEditingItems = JSON.parse(JSON.stringify(o.items || []));

      document.getElementById('editOrderSubHeader').innerText = `အော်ဒါနံပါတ်: ${o.id}`;
      document.getElementById('editOrderCustName').value = o.customer || '';
      document.getElementById('editOrderCustPhone').value = o.phone || '';
      document.getElementById('editOrderCustAddress').value = o.address || '';

      renderOrderEditItemsUI();
      
      // Admin Modal ကို အလွှာပိတ်ပေးပြီး အော်ဒါပြင် Modal ကို ရှေ့ဆုံး တန်းတင်ခြင်း
    const adminM = document.getElementById('adminModal');
    if (adminM) {
      adminM.classList.remove('active');
      adminM.style.setProperty('display', 'none', 'important');
    }

    openModal('orderEditModal');
    const editM = document.getElementById('orderEditModal');
    if (editM) {
      editM.classList.add('active');
      editM.style.setProperty('display', 'flex', 'important');
      editM.style.setProperty('z-index', '2147483647', 'important');
    }
    }

    function renderOrderEditItemsUI() {
      const container = document.getElementById('editOrderItemsList');
      if (tempEditingItems.length === 0) {
        container.innerHTML = '<p style="color:#ef4444; font-size:0.75rem; text-align:center; padding:8px;">ပစ္စည်းအားလုံး ဖျက်ပြီးပါပြီ</p>';
        calculateOrderEditTotal();
        return;
      }

      container.innerHTML = tempEditingItems.map((it, idx) => `
        <div style="display:flex; justify-content:space-between; align-items:center; background:#131522; padding:6px 8px; border-radius:6px; margin-bottom:4px; font-size:0.75rem; border:1px solid #334155;">
          <div style="flex:1;">
            <b>${it.name}</b><br>
            <span style="color:#38bdf8;">${Number(it.price).toLocaleString()} Ks x ${it.qty}</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button class="qty-btn" onclick="changeOrderEditQty(${idx}, -1)">-</button>
            <span style="font-weight:bold; min-width:18px; text-align:center;">${it.qty}</span>
            <button class="qty-btn" onclick="changeOrderEditQty(${idx}, 1)">+</button>
            <button class="qty-btn" onclick="removeOrderEditItem(${idx})" style="background:#ef4444;"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      `).join('');

      calculateOrderEditTotal();
    }

    function changeOrderEditQty(idx, delta) {
      tempEditingItems[idx].qty += delta;
      if (tempEditingItems[idx].qty <= 0) {
        tempEditingItems.splice(idx, 1);
      }
      renderOrderEditItemsUI();
    }

    function removeOrderEditItem(idx) {
      tempEditingItems.splice(idx, 1);
      renderOrderEditItemsUI();
    }

    function calculateOrderEditTotal() {
      const sub = tempEditingItems.reduce((acc, it) => acc + (it.price * it.qty), 0);
      const delivery = currentEditingOrder ? (currentEditingOrder.deliveryFee || 0) : 0;
      const discount = currentEditingOrder ? (currentEditingOrder.discountAmount || 0) : 0;
      const grand = Math.max(0, sub - discount + delivery);
      document.getElementById('editOrderTotalDisp').innerText = `${grand.toLocaleString()} Ks (Deli: ${delivery.toLocaleString()} Ks)`;
      return { sub, grand };
    }

    function saveOrderEdits() {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyOrderEditUi?.save?.({doc:document,orderId:currentEditingOrder?.id,items:tempEditingItems,expectedTotal:calculateOrderEditTotal().grand})??{ok:false,reason:'test_bridge_missing'};
      if (!currentEditingOrder) return;
      const newName = document.getElementById('editOrderCustName').value.trim();
      const newPhone = document.getElementById('editOrderCustPhone').value.trim();
      const newAddress = document.getElementById('editOrderCustAddress').value.trim();

      if (!newName || !newPhone || !newAddress) {
        alert('ဝယ်သူ အချက်အလက်များ အားလုံး ဖြည့်သွင်းပါ');
        return;
      }

      const { sub, grand } = calculateOrderEditTotal();

      currentEditingOrder.customer = newName;
      currentEditingOrder.phone = newPhone;
      currentEditingOrder.address = newAddress;
      currentEditingOrder.items = tempEditingItems;
      currentEditingOrder.subTotal = sub;
      currentEditingOrder.total = grand;

      syncSingleOrderToCloudApi(currentEditingOrder);
      saveOrders();
      renderAdminOrders();
      renderAdminCustomers();
      renderAnalytics();

      if (document.getElementById('adminOrderDetailModal').classList.contains('active')) {
        openOrderDetailModal(currentEditingOrder.id);
      }

      closeModal('orderEditModal');
      alert('အော်ဒါနှင့် ပစ္စည်းအချက်အလက်များကို အောင်မြင်စွာ ပြင်ဆင်ပြီးပါပြီ!');
    }

    function handleOrderStatusChangePreview(newStatus) {
      if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
        const n=document.getElementById('statusChangeNotice');if(n)n.textContent=newStatus.includes('Returned')?'Test: ပို့ပြီးသား Return ကို ပစ္စည်းပြန်ရောက်မှ သီးသန့်စစ်ပြီး Stock ပြန်ပေါင်းနိုင်ပါသည်။':newStatus;
        return;
      }
      const notice = document.getElementById('statusChangeNotice');
      const rBox = document.getElementById('cancelRemarkBox');
      if (!notice) return;
      if (newStatus.includes('Returned') || newStatus.includes('Cancel')) {
        notice.innerHTML = `<span style="color:#ef4444; font-weight:bold;">⚠️ အတည်ပြုပါက ဤအော်ဒါရှိ ပစ္စည်းများကို Stock လက်ကျန်ထဲသို့ Auto Restock ပြန်ပေါင်းပေးပြီး Customer Directory တွင် Cancel မှတ်တမ်းတင်ပါမည်</span>`;
        if (rBox) rBox.style.display = 'block';
      } else if (newStatus.includes('COD Settled')) {
        notice.innerHTML = `<span style="color:#00ff88; font-weight:bold;">✅ အတည်ပြုပါက COD ရရန်ကျန်ထဲမှ နုတ်ပြီး Net Sales / Net Profit စာရင်းထဲ အပြီးသတ် ထည့်သွင်းပါမည်</span>`;
        if (rBox) rBox.style.display = 'none';
      } else {
        notice.innerHTML = `<span style="color:#38bdf8;">အခြေအနေ: ${newStatus}</span>`;
        if (rBox) rBox.style.display = 'none';
      }
    }

    async function submitDetailVoucher() {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      const bridge=window.tlmLegacyAdminStatusUi;
      return bridge?.orderStatus?bridge.orderStatus({doc:document,orderId:currentActiveOrderForDetail?.id}):{ok:false,reason:'test_bridge_missing'};
    }
      if (!currentActiveOrderForDetail) return;
      const prevStatus = currentActiveOrderForDetail.status || '';
      const newStatus = document.getElementById('dtlOrderStatusSelect').value;
      const bus = document.getElementById('dtlBusLine').value.trim();
      const sPhone = (document.getElementById('dtlStationPhone')?.value || '').trim();
      const sAddress = (document.getElementById('dtlStationAddress')?.value || '').trim();
      const vNo = document.getElementById('dtlVoucherNo').value.trim();
      const file = document.getElementById('dtlVoucherFile')?.files[0];
      const cancelRemark = (document.getElementById('dtlCancelRemark')?.value || '').trim();
      const btn = document.getElementById('btnSaveDetailVoucher');

      btn.disabled = true; btn.innerText = 'သိမ်းဆည်းနေပါသည်...';

      let upUrl = currentActiveOrderForDetail.voucherImgUrl || '';
      if (file) {
        const resUrl = await uploadToImgBB(file);
        if (resUrl) upUrl = resUrl;
      }

      const isNowRestock = newStatus.includes('Returned') || newStatus.includes('Cancelled') || newStatus.includes('ပယ်ဖျက်');
      const wasRestock = prevStatus.includes('Returned') || prevStatus.includes('Cancelled') || prevStatus.includes('ပယ်ဖျက်');
      if (isNowRestock && !wasRestock) {
        (currentActiveOrderForDetail.items || []).forEach(it => {
          const p = products.find(prod => prod.id === it.id || prod.sku === it.sku);
          if (p) {
            const addQty = Number(it.qty || 1);
            if (it.color && Array.isArray(p.variants) && p.variants.length > 0) {
              const v = p.variants.find(vr => String(vr.color || '').trim() === String(it.color).trim());
              if (v) {
                v.qty = (Number(v.qty) || 0) + addQty;
                p.stock = p.variants.reduce((sum, vr) => sum + (Number(vr.qty) || 0), 0);
              } else {
                p.stock = (Number(p.stock) || 0) + addQty;
              }
            } else {
              p.stock = (Number(p.stock) || 0) + addQty;
            }
          }
        });
        saveProducts();
        renderStockTable();
        renderCatalog();
        alert('ပစ္စည်းငြင်းပယ်သဖြင့် ကုန်ပစ္စည်းများကို Stock လက်ကျန်ထဲသို့ အလိုအလျောက် ပြန်လည်ပေါင်းထည့် (Auto Restock) ပြီးပါပြီ!');
      }

      currentActiveOrderForDetail.busLineName = bus;
      currentActiveOrderForDetail.stationPhone = sPhone;
      currentActiveOrderForDetail.stationAddress = sAddress;
      currentActiveOrderForDetail.voucherNo = vNo;
      currentActiveOrderForDetail.voucherImgUrl = upUrl;
      currentActiveOrderForDetail.status = newStatus;
      if (newStatus.includes('Returned') || newStatus.includes('Cancel')) {
        currentActiveOrderForDetail.cancelRemark = cancelRemark;
      }

      // Server API (/api/orders PUT) မှတစ်ဆင့် Cloud Database ပေါ်သို့ အတည်ပြု သိမ်းဆည်းခြင်း
      const cloudSaved = await syncSingleOrderToCloudApi(currentActiveOrderForDetail);
      if (!cloudSaved) {
        alert('⚠️ Cloud Database ပေါ်သို့ သိမ်းဆည်းမှု မအောင်မြင်ပါ (Admin PIN စစ်ဆေးပါ)');
      }

      saveOrders();
      btn.disabled = false; btn.innerText = 'ဘောင်ချာနှင့် အဆင့်များ သိမ်းဆည်းမည်';
      closeModal('adminOrderDetailModal');
      renderAdminOrders();
      renderAdminCustomers();
      renderAnalytics();
      
      // NOTIFY CUSTOMER REALTIME ON STATUS CHANGE
      notifyCustomerOrderStatusChange(currentActiveOrderForDetail);
    }
    // ==========================================
// ONE-CLICK DISCREET WAYBILL / SHIPPING LABEL PRINT
// ==========================================
function printOrderWaybill(orderId) {
  const o = (typeof orders !== 'undefined') ? orders.find(x => x.id === orderId) : null;
  if (!o) return alert('အော်ဒါဒေတာ ရှာမတွေ့ပါခင်ဗျာ');

  const printDate = o.createdAtFormatted || (typeof formatExactDateTime === 'function' ? formatExactDateTime(o.date) : o.date);
  const isCod = (o.payment && o.payment.toLowerCase().includes('cod')) || (o.payment && o.payment.includes('ပစ္စည်းရောက်ငွေချေ'));
  const codBadge = isCod ? `<div style="border: 2px solid #000; padding: 6px; margin-top: 6px; font-weight: bold; font-size: 16px; text-align: center;">💰 COD ကောက်ခံရန်ငွေ: ${Number(o.total).toLocaleString()} MMK</div>` : `<div style="border: 1px dashed #666; padding: 4px; margin-top: 6px; font-size: 12px; text-align: center;">✅ ငွေချေပြီး (Prepaid - Do Not Collect)</div>`;

  const waybillHtml = `
    <html>
      <head>
        <title>Waybill - ${o.id}</title>
        <style>
          @page { size: 80mm auto; margin: 3mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; width: 74mm; margin: 0 auto; padding: 4px; color: #000; }
          .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 8px; }
          .title { font-size: 16px; font-weight: 800; letter-spacing: 1px; }
          .sec { margin-bottom: 8px; font-size: 12px; line-height: 1.4; }
          .lbl { font-weight: bold; }
          .box { border: 1.5px solid #000; border-radius: 6px; padding: 6px; margin: 6px 0; }
          .footer { font-size: 10px; text-align: center; border-top: 1px dashed #888; padding-top: 5px; margin-top: 8px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">TOLIMOLI MYANMAR</div>
          <div style="font-size: 10px;">DELIVERY WAYBILL / SHIPPING LABEL</div>
        </div>

        <div class="sec">
          <div><span class="lbl">ORDER ID:</span> <b>${o.id}</b></div>
          <div><span class="lbl">ရက်စွဲ:</span> ${printDate}</div>
        </div>

        <div class="box">
          <div style="font-size: 11px; color: #333; margin-bottom: 2px;">ပို့ဆောင်ရမည့်လိပ်စာ (RECIPIENT)</div>
          <div style="font-size: 14px; font-weight: bold; margin-bottom: 2px;">👤 ${o.customer}</div>
          <div style="font-size: 15px; font-weight: bold; margin-bottom: 3px;">📞 ${o.phone}</div>
          <div style="font-size: 12.5px;">📍 ${o.address}</div>
          <div style="font-size: 13px; font-weight: bold; color: #000; margin-top: 2px;">🚩 မြို့နယ်/ဂိတ်: ${o.township}</div>
          ${o.specialNote ? `<div style="font-size: 11px; margin-top: 4px; background: #eee; padding: 2px 4px;">📝 မှတ်ချက်: ${o.specialNote}</div>` : ''}
        </div>

        <div class="sec" style="font-size: 11.5px;">
          <div><span class="lbl">🚚 Delivery:</span> ${o.deliveryService || 'Standard Delivery'}</div>
          <div><span class="lbl">📦 ပစ္စည်းအမျိုးအစား:</span> <b>အထွေထွေ အလှကုန် (Cosmetics & Personal Care)</b></div>
        </div>

        ${codBadge}

        <div class="footer">
          ကျေးဇူးတင်ပါသည် • Tolimoli Myanmar<br>
          အရေးပေါ်ဖုန်း: 09000000000
        </div>
      <footer id="seoBrandDirectory" style="max-width:1100px; margin:24px auto 90px; padding:16px 14px; border-top:1px solid rgba(212,175,55,0.2); color:#94a3b8; font-size:12px; line-height:1.7;">
        </body>
    </html>
  `;

  const w = window.open('', '_blank', 'height=650,width=440');
  w.document.write(waybillHtml);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); w.close(); }, 350);
}
    function printThermalInvoice() {
      const printContents = document.getElementById('printableInvoiceCard').innerHTML;
      const win = window.open('', '', 'height=600,width=400');
      win.document.write('<html><head><title>Print Voucher</title>');
      win.document.write('<style>body{font-family:"Courier New", monospace; margin:0; padding:8px; width:80mm; font-size:11px;}</style>');
      win.document.write('</head><body>' + printContents + '</body></html>');
      win.document.close();
      win.focus();
      setTimeout(() => { win.print(); win.close(); }, 250);
    }

    function downloadInvoiceAsPNG() {
      const card = document.getElementById('printableInvoiceCard');
      if (!card || typeof html2canvas === 'undefined') return alert('ခဏစောင့်ပေးပါ...');
      html2canvas(card, { scale: 2, useCORS: true, allowTaint: true }).then(canvas => {
        const link = document.createElement('a');
        link.download = `Voucher-${currentActiveOrderForDetail ? currentActiveOrderForDetail.id : 'order'}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      });
    }

    // Bulk Select All ဖွင့်/ပိတ်
function toggleSelectAllAdminOrders(master) {
  const checkboxes = document.querySelectorAll('.admin-order-chk');
  checkboxes.forEach(cb => cb.checked = master.checked);
  updateAdminSelectedOrdersCount();
}

// ရွေးထားသည့် အရေအတွက် Badge ပြသခြင်း
function updateAdminSelectedOrdersCount() {
  const selected = document.querySelectorAll('.admin-order-chk:checked');
  const badge = document.getElementById('adminSelectedCountBadge');
  if (!badge) return;
  if (selected.length > 0) {
    badge.innerText = selected.length + ' ခုရွေးထားသည်';
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
    const master = document.getElementById('adminBulkSelectAll');
    if (master) master.checked = false;
  }
}

// Bulk Status အစုလိုက် ပြောင်းလဲခြင်း
async function executeAdminBulkStatusUpdate() {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      const bridge=window.tlmLegacyAdminStatusUi;
      return bridge?.bulkStatus?bridge.bulkStatus({doc:document}):{ok:false,reason:'test_bridge_missing'};
    }
  // Keep Test status updates away from legacy Firebase writers.
  if (window.location.origin === 'https://tolimoli-release.test.invalid') {
    const qa = window.tlmReleaseTestUi;
    if (!qa?.bulkCancel) return {ok:false,reason:'test_bridge_missing'};
    const ids = Array.from(document.querySelectorAll('.admin-order-chk:checked'), cb => String(cb.value));
    return qa.bulkCancel(ids, document.getElementById('adminBulkStatusSelect')?.value, window.tlmReleaseTestBatchId);
  }
  const selectedCbs = document.querySelectorAll('.admin-order-chk:checked');
  if (selectedCbs.length === 0) {
    alert('⚠️ အခြေအနေပြောင်းလဲရန် အော်ဒါများ၏ ဘယ်ဘက်အကွက် (သို့) "အားလုံးရွေးမည်" ကို အရင် အမှန်ခြစ် ရွေးချယ်ပေးပါခင်ဗျာ');
    return;
  }
  const newStatus = document.getElementById('adminBulkStatusSelect')?.value;
  if (!newStatus) {
    alert('⚠️ ပြောင်းလဲလိုသည့် အခြေအနေ (Status) ကို အရင် ရွေးချယ်ပေးပါခင်ဗျာ');
    return;
  }

  if (!confirm(`ရွေးချယ်ထားသော အော်ဒါ (${selectedCbs.length}) ခုကို "${newStatus}" အဖြစ် တစ်ပြိုင်နက် ပြောင်းလဲမှာ သေချာပါသလားခင်ဗျာ?`)) {
    return;
  }

  const updateBtn = document.querySelector('button[onclick="executeAdminBulkStatusUpdate()"]');
  const origBtnHtml = updateBtn ? updateBtn.innerHTML : '';
  if (updateBtn) {
    updateBtn.disabled = true;
    updateBtn.innerHTML = '⏳ ပြောင်းနေပါသည်...';
  }

  try {
    const idsSet = new Set(Array.from(selectedCbs).map(cb => String(cb.value)));
    const targets = [];
    let restockedAny = false;

    orders.forEach((o, idx) => {
      const oId = String(o.id || ('ORD-' + idx));
      if (idsSet.has(oId)) {
        if (!o.id) o.id = oId;
        const prevStatus = String(o.status || '');
        o.status = newStatus;

        const isNowRestockB = newStatus.includes('Returned') || newStatus.includes('Cancelled') || newStatus.includes('ပယ်ဖျက်');
        const wasRestockB = prevStatus.includes('Returned') || prevStatus.includes('Cancelled') || prevStatus.includes('ပယ်ဖျက်');
        if (isNowRestockB && !wasRestockB && Array.isArray(products)) {
          (o.items || []).forEach(it => {
            const p = products.find(prod => prod.id === it.id || prod.sku === it.sku);
            if (p) {
              const addQty = Number(it.qty || 1);
              if (it.color && Array.isArray(p.variants) && p.variants.length > 0) {
                const v = p.variants.find(vr => String(vr.color || '').trim() === String(it.color).trim());
                if (v) {
                  v.qty = (Number(v.qty) || 0) + addQty;
                  p.stock = p.variants.reduce((sum, vr) => sum + (Number(vr.qty) || 0), 0);
                } else {
                  p.stock = (Number(p.stock) || 0) + addQty;
                }
              } else {
                p.stock = (Number(p.stock) || 0) + addQty;
              }
              restockedAny = true;
            }
          });
        }
        targets.push(o);
      }
    });

    if (restockedAny && typeof saveProducts === 'function') {
      saveProducts();
      if (typeof renderStockTable === 'function') renderStockTable();
      if (typeof renderCatalog === 'function') renderCatalog();
    }

    // Verify PIN once before parallel batch sync so user is never prompted multiple times
    if (targets.length > 0) {
      await syncSingleOrderToCloudApi(targets[0]);
    }

    let updatedCount = targets.length > 0 ? 1 : 0;
    const rest = targets.slice(1);
    const BATCH_SIZE = 15;
    for (let i = 0; i < rest.length; i += BATCH_SIZE) {
      const chunk = rest.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(chunk.map(o => syncSingleOrderToCloudApi(o)));
      results.forEach(ok => { if (ok) updatedCount++; });
    }

    if (typeof saveOrders === 'function') saveOrders();
    renderAdminOrders();
    if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
    if (typeof renderAnalytics === 'function') renderAnalytics();

    alert(`✅ အော်ဒါ (${updatedCount} / ${targets.length}) ခု၏ အခြေအနေကို "${newStatus}" သို့ အောင်မြင်စွာ ပြောင်းလဲပြီးပါပြီခင်ဗျာ`);
  } finally {
    if (updateBtn) {
      updateBtn.disabled = false;
      updateBtn.innerHTML = origBtnHtml;
    }
  }
}

// Smart CSV/Excel Export (ရွေးထားသည် သို့မဟုတ် အားလုံးကို ဒေါင်းလုဒ်ဆွဲခြင်း)
function exportOrdersCSV() {
  if (!Array.isArray(orders) || orders.length === 0) {
    return alert('Export ပြုလုပ်ရန် အော်ဒါဒေတာ မရှိပါ');
  }

  const selectedCbs = document.querySelectorAll('.admin-order-chk:checked');
  let targetOrders = Array.isArray(window._latestFilteredAdminOrders) ? window._latestFilteredAdminOrders : orders;

  if (selectedCbs.length > 0) {
    const ids = Array.from(selectedCbs).map(cb => cb.value);
    targetOrders = orders.filter(o => ids.includes(String(o.id)));
  }

  let csv = "Order ID,Date,Customer Name,Phone,Address,Items,Total Amount,Payment,Status,Delivery/Bus,Voucher No\n";

  targetOrders.forEach(o => {
    const itemsSummary = (o.items || []).map(i => `${i.name} (x${i.qty})`).join('; ').replace(/"/g, '""');
    const row = [
      `"${o.id || ''}"`,
      `"${o.date || ''}"`,
      `"${(o.customer || '').replace(/"/g, '""')}"`,
      `"${o.phone || ''}"`,
      `"${(o.address || '').replace(/"/g, '""')}"`,
      `"${itemsSummary}"`,
      `"${o.total || 0}"`,
      `"${o.payment || ''}"`,
      `"${(o.status || 'Pending').replace(/"/g, '""')}"`,
      `"${(o.busLineName || o.deliveryService || '').replace(/"/g, '""')}"`,
      `"${(o.voucherNo || '').replace(/"/g, '""')}"`
    ];
    csv += row.join(",") + "\n";
  });

  const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `Orders_Export_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
}

// === ADMIN MODULE: Product Variants, Images & Delivery Towns CRUD ===
// --- DYNAMIC ADMIN COLORS MANAGEMENT ---
    // --- DYNAMIC ADMIN COLORS & VARIANT STOCK MANAGEMENT ---
    var adminProductVariants = [];

function renderAdminColorInputs() {
  const box = document.getElementById('adminColorsListContainer');
  if (!box) return;

  if (!adminProductVariants || adminProductVariants.length === 0) {
    box.innerHTML = '<div style="font-size:12px; color:#888; padding:6px 0;">အရောင်ခွဲ မရှိပါ (လိုအပ်ပါက "+ အရောင်ထပ်တိုးမည်" ကို နှိပ်ပါ)</div>';
    return;
  }

  box.innerHTML = adminProductVariants.map((item, idx) => `
    <div class="dynamic-color-row" style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:6px; padding:5px 8px; margin-bottom:6px;">
      <span style="font-size:0.75rem; color:var(--gold);">${idx + 1}</span>
      <input type="text" value="${(item.color || '').replace(/"/g, '&quot;')}" placeholder="အရောင် အမည် (ဥပမာ- အနက်၊ အနီ)..." oninput="adminProductVariants[${idx}].color = this.value; calculateTotalStockFromVariants();" style="flex:2; padding:6px 8px; background:#121620; border:1px solid rgba(255,255,255,0.12); color:#fff; border-radius:4px; font-size:12px;">
      <input type="number" min="0" value="${item.qty !== undefined ? item.qty : 0}" placeholder="အရေအတွက်" oninput="adminProductVariants[${idx}].qty = Number(this.value) || 0; calculateTotalStockFromVariants();" style="flex:1; padding:6px 8px; background:#121620; border:1px solid rgba(255,255,255,0.12); color:#fff; border-radius:4px; font-size:12px;">
      <button type="button" class="btn-row-del" onclick="removeAdminColorRow(${idx})" title="ဖျက်မည်" style="width:28px; height:28px; background:rgba(239,68,68,0.15); border:1px solid #ef4444; color:#ef4444; border-radius:4px; cursor:pointer;">
        <i class="fas fa-trash-alt"></i>
      </button>
    </div>
  `).join('');

  calculateTotalStockFromVariants();
}

    function addAdminColorRow(initialColor = '', initialQty = 0) {
      adminProductVariants.push({ color: initialColor, qty: initialQty });
      renderAdminColorInputs();
    }

    function removeAdminColorRow(idx) {
  adminProductVariants.splice(idx, 1);
  renderAdminColorInputs();
  calculateTotalStockFromVariants();
}

    function calculateTotalStockFromVariants() {
      let sum = 0;
      let hasVariants = false;
      adminProductVariants.forEach(v => {
        if (v.color && v.color.trim() !== '') {
          sum += (Number(v.qty) || 0);
          hasVariants = true;
        }
      });
      const stockInput = document.getElementById('pStock');
      if (stockInput && hasVariants) {
        stockInput.value = sum;
      }
    }

    function setAdminColors(colorsList) {
  if (Array.isArray(colorsList) && colorsList.length > 0) {
    adminProductVariants = colorsList.map(c => {
      if (typeof c === 'object' && c !== null) {
        return { color: c.color || c.name || '', qty: Number(c.qty !== undefined ? c.qty : (c.stock || 0)) || 0 };
      }
      return { color: String(c), qty: 0 };
    }).filter(v => v.color && v.color.trim() !== '');
  } else {
    adminProductVariants = [];
  }
  renderAdminColorInputs();
}

    // --- DYNAMIC ADMIN IMAGES MANAGEMENT ---
    var adminProductImages = [''];

    function renderAdminImageInputs() {
      const box = document.getElementById('adminImagesListContainer');
      if (!box) return;
      if (adminProductImages.length === 0) adminProductImages = [''];

      box.innerHTML = adminProductImages.map((imgUrl, idx) => `
        <div class="dynamic-image-card">
          <div class="dynamic-image-header">
            <span>📷 ပုံ ${idx + 1} ${idx === 0 ? '<b style="color:#00ff88;">(ပင်မပုံ)</b>' : ''}</span>
            <button type="button" class="btn-row-del" style="width:22px; height:22px;" onclick="removeAdminImageRow(${idx})" title="ဖျက်မည်">
              <i class="fas fa-times"></i>
            </button>
          </div>
          <input type="text" id="dynImgUrl_${idx}" value="${(imgUrl || '').replace(/"/g, '&quot;')}" placeholder="Image Direct URL (ImgBB/CDN)..." oninput="adminProductImages[${idx}] = this.value">
          <input type="file" id="dynImgFile_${idx}" accept="image/*">
        </div>
      `).join('');
    }

    function addAdminImageRow(initialUrl = '') {
      adminProductImages.push(initialUrl);
      renderAdminImageInputs();
    }

    function removeAdminImageRow(idx) {
      if (adminProductImages.length <= 1) {
        adminProductImages = [''];
      } else {
        adminProductImages.splice(idx, 1);
      }
      renderAdminImageInputs();
    }

    function setAdminImages(imagesList) {
      if (Array.isArray(imagesList) && imagesList.length > 0) {
        adminProductImages = [...imagesList];
      } else {
        adminProductImages = [''];
      }
      renderAdminImageInputs();
    }

    function editProduct(id) {
      if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyFullProductUi?.openFull?.({productId:id,populate:populateProductEditor})??{ok:false,reason:'test_bridge_missing'};
      const p = products.find(x => x.id === id);
      if (!p) return;
      return populateProductEditor(p);
    }
    function populateProductEditor(p) {
      document.getElementById('editProductId').value = p.id;
      document.getElementById('pName').value = p.name;
      if (document.getElementById('pNameEn')) document.getElementById('pNameEn').value = p.name_en || '';
      document.getElementById('pSku').value = p.sku || '';
      
      const catsToSet = Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : (p.category ? [p.category] : []);
      setAdminSelectedCategories(catsToSet);
      
      document.getElementById('pPrice').value = p.price;
      if (document.getElementById('pOriginalPrice')) document.getElementById('pOriginalPrice').value = p.originalPrice || '';
      if (document.getElementById('pDiscountReason')) document.getElementById('pDiscountReason').value = p.discountReason || '';
      if (document.getElementById('pIsPromoCheck')) document.getElementById('pIsPromoCheck').checked = !!p.isPromo;
      if (document.getElementById('pIsHiddenCheck')) document.getElementById('pIsHiddenCheck').checked = !!p.isHidden;
      if (document.getElementById('pIsNonCodCheck')) document.getElementById('pIsNonCodCheck').checked = !!(p.isNonCod || p.nonCod || p.isPrepaidOnly || p.prepaidOnly || p.noCod);
      document.getElementById('pCost').value = p.cost || 0;
      document.getElementById('pStock').value = (p.stock !== undefined && p.stock !== null) ? p.stock : 0;
      document.getElementById('pWeight').value = p.weight || '';
      document.getElementById('pExpiryDate').value = formatToDMY(p.expiryDate || p.expiredDate || '');
      document.getElementById('pLength').value = p.length || '';
      document.getElementById('pWidth').value = p.width || '';
      document.getElementById('pGirth').value = p.girth || '';
      document.getElementById('pDesc').value = p.description || p.desc || p.details || p.info || '';

      // Populate Dynamic Colors & Variants
    if (Array.isArray(p.colorVariants) && p.colorVariants.length > 0) {
      setAdminColors(p.colorVariants);
    } else if (Array.isArray(p.colors) && p.colors.length > 0) {
      setAdminColors(p.colors);
    } else {
      setAdminColors([]);
    }

      // Populate Dynamic Images
      const imgList = (Array.isArray(p.images) && p.images.length > 0) ? p.images : (p.image ? [p.image] : ['']);
      setAdminImages(imgList);

      document.getElementById('pYtLink').value = p.youtube || '';
      document.getElementById('pFbLink').value = p.facebook || '';
      document.getElementById('pTgLink').value = p.telegram || '';
      document.getElementById('pTtLink').value = p.tiktok || '';

      if (typeof setAdminVideos === 'function') {
            setAdminVideos((Array.isArray(p.videos) && p.videos.length > 0) ? p.videos : (p.video ? [p.video] : []));
          } else {
            document.getElementById('pVideoUrl').value = p.video || '';
          }

      calculateProfitMargin();
      document.getElementById('formHeaderTitle').textContent = 'ပြင်ဆင်ရန် - ' + p.name;
      document.getElementById('btnSubmitProduct').innerHTML = '<i class="fas fa-sync-alt"></i> ပြင်ဆင်ချက် သိမ်းမည်';
      document.getElementById('btnCancelEdit').style.display = 'block';
    }

    function resetProductForm() {
      document.getElementById('productForm').reset();
      if (document.getElementById('pExpiryDate')) document.getElementById('pExpiryDate').value = '';
      if (document.getElementById('pOriginalPrice')) document.getElementById('pOriginalPrice').value = '';
      if (document.getElementById('pDiscountReason')) document.getElementById('pDiscountReason').value = '';
      if (document.getElementById('pIsPromoCheck')) document.getElementById('pIsPromoCheck').checked = false;
      if (document.getElementById('pIsNonCodCheck')) document.getElementById('pIsNonCodCheck').checked = false;
      if (document.getElementById('pIsHiddenCheck')) document.getElementById('pIsHiddenCheck').checked = false;
      document.getElementById('editProductId').value = '';
      if (document.getElementById('pNameEn')) document.getElementById('pNameEn').value = '';
      if (typeof setAdminVideos === 'function') {
          setAdminVideos([]);
        } else {
          document.getElementById('pVideoUrl').value = '';
        }
      setAdminSelectedCategories([]);
      setAdminColors([]);
      setAdminImages(['']);
      document.getElementById('formHeaderTitle').textContent = 'ကုန်ပစ္စည်း အသစ်ထည့်ရန် / ပြင်ဆင်ရန်';
      document.getElementById('btnSubmitProduct').innerHTML = '<i class="fas fa-save"></i> ပစ္စည်း သိမ်းဆည်းမည်';
      document.getElementById('btnCancelEdit').style.display = 'none';
      calculateProfitMargin();
    }

    function renderAdminProducts() {
      filterAdminProductList();
    }

    var currentAdminProductFilterMode = 'all'; // 'all', 'instock', 'outofstock', 'promo'

    function setAdminProductTableFilter(mode) {
      currentAdminProductFilterMode = mode;
      const btns = ['btnAdminProdAll', 'btnAdminProdInStock', 'btnAdminProdOutOfStock', 'btnAdminProdPromo'];
      btns.forEach(bId => document.getElementById(bId)?.classList.remove('active'));

      if (mode === 'instock') document.getElementById('btnAdminProdInStock')?.classList.add('active');
      else if (mode === 'outofstock') document.getElementById('btnAdminProdOutOfStock')?.classList.add('active');
      else if (mode === 'promo') document.getElementById('btnAdminProdPromo')?.classList.add('active');
      else document.getElementById('btnAdminProdAll')?.classList.add('active');

      filterAdminProductList();
    }

    function toggleProductVisibility(pId) {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyCatalogUi?.visibility?.({productId:pId})??{ok:false,reason:'test_bridge_missing'};
      const p = products.find(x => x.id === pId);
      if (!p) return;
      p.isHidden = !p.isHidden;
      saveProducts();
      renderCatalog();
      filterAdminProductList();
      alert(`[ ${p.name} ] ကို ဝယ်သူမျက်နှာပြင်မှ ${p.isHidden ? 'ဖျောက်ထားလိုက်ပါပြီ (Hidden)' : 'ပြန်လည်ဖော်ပြလိုက်ပါပြီ (Visible)'}!`);
    }

    // Inject responsive styles for Inline Row Editor once
    function ensureAdminInlineEditorStyles() {
      if (document.getElementById('tlmInlineRowEditorStyles')) return;
      const st = document.createElement('style');
      st.id = 'tlmInlineRowEditorStyles';
      st.textContent = `
        .tlm-prod-table { width: 100%; border-collapse: collapse; font-size: 0.76rem; text-align: left; }
        .tlm-prod-table th { padding: 8px 6px; border-bottom: 1.5px solid #475569; color: var(--gold, #fde047); font-weight: 800; white-space: nowrap; }
        .tlm-prod-row { border-bottom: 1px solid rgba(255,255,255,0.06); transition: background 0.15s ease; }
        .tlm-prod-row:hover { background: rgba(255,255,255,0.03); }
        .tlm-inline-card {
          background: linear-gradient(145deg, rgba(15, 23, 42, 0.98), rgba(30, 27, 75, 0.94));
          border: 1.5px solid rgba(251, 191, 36, 0.65);
          border-radius: 12px;
          padding: 12px;
          margin: 6px 2px;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
        }
        .tlm-inline-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        @media (min-width: 768px) {
          .tlm-inline-grid {
            grid-template-columns: repeat(6, minmax(0, 1fr));
          }
          .tlm-inline-span-name {
            grid-column: span 2;
          }
        }
        @media (max-width: 767px) {
          .tlm-inline-span-name {
            grid-column: span 2;
          }
        }
        .tlm-inline-field label {
          display: block;
          font-size: 0.67rem;
          color: #94a3b8;
          font-weight: 700;
          margin-bottom: 3px;
        }
        .tlm-inline-field input {
          width: 100%;
          box-sizing: border-box;
          background: rgba(2, 6, 23, 0.85);
          border: 1px solid rgba(148, 163, 184, 0.35);
          border-radius: 8px;
          padding: 7px 9px;
          color: #fff;
          font-size: 0.8rem;
          font-weight: 700;
          outline: none;
          transition: border-color 0.15s ease;
        }
        .tlm-inline-field input:focus {
          border-color: #fde047;
          box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.2);
        }
      `;
      document.head.appendChild(st);
    }

    window.tlmInlineEditingProdId = null;

    function buildSingleProductRowHtml(p, __pIdx) {
      const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
      const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
      const isPromo = isProductPromo(p);
      const stockNum = Number(p.stock !== undefined ? p.stock : 0);
      const isOutOfStock = stockNum <= 0;
      const sellPrice = Number(p.price || 0);
      const costPrice = Number(p.cost || 0);
      const profitAmt = sellPrice - costPrice;
      const marginPct = sellPrice > 0 ? Math.round((profitAmt / sellPrice) * 100) : 0;
      const isEditingThis = String(window.tlmInlineEditingProdId) === String(p.id);
      const safeId = String(p.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const escId = String(p.id).replace(/'/g, "\\'");

      if (isEditingThis) {
        return `
          <tr id="tlmProdRow_${safeId}" class="tlm-prod-row tlm-prod-row-editing">
            <td colspan="9" style="padding:4px 0;">
              <div class="tlm-inline-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px; padding-bottom:6px; border-bottom:1px dashed rgba(255,255,255,0.15);">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span style="background:#fde047; color:#000; font-weight:900; font-size:0.72rem; padding:2px 7px; border-radius:6px;">#${(typeof filtered !== "undefined" ? filtered.length : (typeof products !== "undefined" ? products.length : 0)) - __pIdx}</span>
                    <img src="${thumb}" style="width:30px; height:30px; object-fit:cover; border-radius:6px;" onerror="this.src='/original/logo.png'">
                    <span style="color:#fde047; font-weight:800; font-size:0.82rem;">⚡ အတန်းလိုက် အမြန်ပြင်ဆင်နေသည်</span>
                  </div>
                  <div style="font-size:0.76rem; font-weight:800; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); padding:3px 10px; border-radius:999px;">
                    ခန့်မှန်းအမြတ်: <span id="inlProfitLive_${safeId}" style="color:${profitAmt >= 0 ? '#34d399' : '#f87171'};">${profitAmt >= 0 ? '+' : ''}${profitAmt.toLocaleString()} Ks (${marginPct}%)</span>
                  </div>
                </div>

                <div class="tlm-inline-grid">
                  <div class="tlm-inline-field">
                    <label>SKU ကုဒ်</label>
                    <input type="text" id="inlSku_${safeId}" value="${(p.sku || '').replace(/"/g, '&quot;')}" style="color:#38bdf8; font-family:monospace;">
                  </div>
                  <div class="tlm-inline-field tlm-inline-span-name">
                    <label>ပစ္စည်းအမည် *</label>
                    <input type="text" id="inlName_${safeId}" value="${(p.name || '').replace(/"/g, '&quot;')}">
                  </div>
                  <div class="tlm-inline-field">
                    <label style="color:#fde047;">ရောင်းဈေး (Ks)</label>
                    <input type="number" id="inlPrice_${safeId}" value="${sellPrice}" oninput="window.recalcInlineRowProfit('${escId}')" style="color:#fde047;">
                  </div>
                  <div class="tlm-inline-field">
                    <label style="color:#fbbf24;">အရင်းဈေး (Ks)</label>
                    <input type="number" id="inlCost_${safeId}" value="${costPrice}" oninput="window.recalcInlineRowProfit('${escId}')" style="color:#fbbf24;">
                  </div>
                  <div class="tlm-inline-field">
                    <label style="color:#34d399;">Stock လက်ကျန်</label>
                    <input type="number" id="inlStock_${safeId}" value="${stockNum}" min="0" style="color:#34d399;">
                  </div>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.08);">
                  <div class="tlm-inline-field" style="min-width:150px; flex:1; max-width:220px;">
                    <label style="color:#fca5a5;">မူရင်းဈေး (မျဉ်းခြစ်ဈေး - Optional)</label>
                    <input type="number" id="inlOrigPrice_${safeId}" value="${Number(p.originalPrice || 0) || ''}" placeholder="မရှိပါက အလွတ်ထားပါ" style="padding:5px 8px; font-size:0.75rem; color:#fca5a5;">
                  </div>
                  <div style="display:flex; gap:6px; align-items:center; margin-left:auto;">
                    <button type="button" onclick="editProduct('${escId}')" style="background:rgba(56,189,248,0.16); border:1px solid #38bdf8; color:#7dd3fc; border-radius:8px; padding:7px 11px; font-size:0.74rem; font-weight:700; cursor:pointer;">
                      <i class="fas fa-sliders-h"></i> ပုံ/အသေးစိတ်ပြင်ရန်
                    </button>
                    <button type="button" onclick="window.cancelInlineProductRowEdit()" style="background:rgba(255,255,255,0.1); border:none; color:#cbd5e1; border-radius:8px; padding:7px 12px; font-size:0.75rem; font-weight:700; cursor:pointer;">
                      ပိတ်မည်
                    </button>
                    <button type="button" onclick="window.saveInlineProductRowEdit('${escId}')" style="background:linear-gradient(135deg,#10b981,#059669); border:none; color:#fff; border-radius:8px; padding:7px 15px; font-size:0.76rem; font-weight:800; cursor:pointer; box-shadow:0 4px 12px rgba(16,185,129,0.35);">
                      <i class="fas fa-check"></i> သိမ်းဆည်းမည်
                    </button>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        `;
      }

      return `
        <tr id="tlmProdRow_${safeId}" class="tlm-prod-row" style="${isOutOfStock ? 'background:rgba(239,68,68,0.06);' : p.isHidden ? 'background:rgba(100,116,139,0.08);' : isPromo ? 'background:rgba(239,68,68,0.03);' : ''}">
          <td style="text-align:center; font-weight:800; color:#fde047; font-size:0.74rem; padding:6px 4px;">#${(typeof filtered !== "undefined" ? filtered.length : (typeof products !== "undefined" ? products.length : 0)) - __pIdx}</td>
          <td style="padding:5px 4px;"><img src="${thumb}" style="width:36px; height:36px; object-fit:cover; border-radius:6px; border:1px solid rgba(255,255,255,0.12);" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}"></td>
          <td style="padding:5px 6px; color:#38bdf8; font-family:monospace; white-space:nowrap;">${esc(p.sku||'-')}</td>
          <td style="padding:5px 6px; font-weight:600; min-width:155px;">
            <div style="color:#f8fafc; line-height:1.35;">
              ${p.name}
              ${isOutOfStock ? `<span style="background:#ef4444; color:#fff; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">ကုန်ပါပြီ</span>` : ''}
              ${p.isHidden ? `<span style="background:#64748b; color:#fff; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">ဖျောက်ထား</span>` : ''}
              ${isPromo ? `<span style="background:#f59e0b; color:#000; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">PROMO</span>` : ''}
            </div>
            ${p.discountReason ? `<div style="font-size:10px; color:#fca5a5;">🏷️ ${esc(p.discountReason)}</div>` : ''}
            <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:4px; align-items:center;">
              ${(typeof window.getProductSuppliers === 'function' ? window.getProductSuppliers(p) : []).map(s => `<span onclick="event.stopPropagation(); window.setSupplierFilter('${s.replace(/'/g, "\\'")}')" style="background:rgba(56,189,248,0.18); border:1px solid rgba(56,189,248,0.55); color:#7dd3fc; font-size:0.65rem; font-weight:800; padding:1px 6px; border-radius:4px; cursor:pointer;">🏪 ${s}</span>`).join('')}
              <button type="button" onclick="event.stopPropagation(); window.openQuickSupplierAssign('${escId}')" style="background:rgba(245,158,11,0.18); border:1px dashed rgba(245,158,11,0.6); color:#fde047; font-size:0.64rem; font-weight:800; padding:1px 6px; border-radius:4px; cursor:pointer;">+ ဆိုင်တပ်မည်</button>
            </div>
          </td>
          <td onclick="window.openInlineProductRowEdit('${escId}')" title="နှိပ်ပြီး ဈေးနှုန်းပြင်ရန်" style="padding:5px 6px; text-align:right; white-space:nowrap; cursor:pointer;">
            <b style="color:var(--gold); font-size:0.78rem;">${sellPrice.toLocaleString()} Ks</b>
            ${(Number(p.originalPrice) > sellPrice) ? `<div style="font-size:10px; color:#94a3b8; text-decoration:line-through;">${Number(p.originalPrice).toLocaleString()} Ks</div>` : ''}
          </td>
          <td onclick="window.openInlineProductRowEdit('${escId}')" title="နှိပ်ပြီး အရင်းဈေးပြင်ရန်" style="padding:5px 6px; text-align:right; white-space:nowrap; cursor:pointer;">
            <span style="color:#fbbf24; font-weight:700;">${costPrice.toLocaleString()} Ks</span>
          </td>
          <td onclick="window.openInlineProductRowEdit('${escId}')" title="နှိပ်ပြီး ပြင်ဆင်ရန်" style="padding:5px 6px; text-align:right; white-space:nowrap; cursor:pointer;">
            <div style="font-weight:800; color:${profitAmt >= 0 ? '#34d399' : '#f87171'};">${profitAmt >= 0 ? '+' : ''}${profitAmt.toLocaleString()} Ks</div>
            <div style="font-size:0.65rem; color:${profitAmt >= 0 ? '#6ee7b7' : '#fca5a5'};">${marginPct}%</div>
          </td>
          <td onclick="window.openInlineProductRowEdit('${escId}')" style="padding:5px 6px; text-align:center; font-weight:800; cursor:pointer; color:${stockNum<=0?'#ef4444':stockNum<5?'#f59e0b':'#00ff88'}">${stockNum}</td>
          <td style="padding:5px 6px; text-align:center; white-space:nowrap;">
            <button class="action-badge" style="background:linear-gradient(135deg,#8b5cf6,#6366f1); color:#fff; margin-right:2px; font-weight:800;" onclick="window.openInlineProductRowEdit('${escId}')" title="ဤအတန်းမှာပဲ အမြန်ပြင်မည်"><i class="fas fa-bolt"></i> ပြင်</button>
            <button class="action-badge" style="background:#10b981; color:#fff; margin-right:2px;" onclick="openStockAdjustmentModal('${escId}')" title="Stock ချက်ချင်းဖြည့်မည်"><i class="fas fa-boxes"></i> +Stock</button>
            <button class="action-badge" style="background:${p.isHidden ? '#64748b' : '#0284c7'}; color:#fff; margin-right:2px;" onclick="toggleProductVisibility('${escId}')" title="${p.isHidden ? 'ဝယ်သူထံ ပြန်ပြမည်' : 'ဝယ်သူထံမှ ဖျောက်ထားမည်'}"><i class="fas ${p.isHidden ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
            <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="deleteProduct('${escId}')" title="ဖျက်မည်"><i class="fas fa-trash"></i></button>
          </td>
        </tr>
      `;
    }

    function swapProductRowInPlace(pId, scrollAnchorTop) {
      const safeId = String(pId).replace(/[^a-zA-Z0-9_-]/g, '_');
      const rowEl = document.getElementById(`tlmProdRow_${safeId}`);
      if (!rowEl || !rowEl.parentElement) return false;
      const tbody = rowEl.parentElement;
      const rowIdx = Array.from(tbody.children).indexOf(rowEl);
      const prod = products.find(x => String(x.id) === String(pId));
      if (!prod) return false;
      rowEl.outerHTML = buildSingleProductRowHtml(prod, rowIdx >= 0 ? rowIdx : 0);
      const newRowEl = document.getElementById(`tlmProdRow_${safeId}`);
      if (newRowEl && typeof scrollAnchorTop === 'number') {
        const diff = newRowEl.getBoundingClientRect().top - scrollAnchorTop;
        const scroller = newRowEl.closest('.modal-content, .admin-modal-body, [style*="overflow-y"]') || window;
        if (scroller === window) {
          window.scrollBy(0, diff);
        } else {
          scroller.scrollTop += diff;
        }
      }
      return true;
    }

    window.openInlineProductRowEdit = function(pId) {
      if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
        return window.tlmLegacyCatalogUi?.openInline?.({productId:pId,doc:document})??{ok:false,reason:'test_bridge_missing'};
      }
      const prevId = window.tlmInlineEditingProdId;
      const targetSafe = String(pId).replace(/[^a-zA-Z0-9_-]/g, '_');
      const targetRow = document.getElementById(`tlmProdRow_${targetSafe}`);
      const anchorTop = targetRow ? targetRow.getBoundingClientRect().top : null;

      window.tlmInlineEditingProdId = (String(prevId) === String(pId)) ? null : String(pId);

      if (prevId && String(prevId) !== String(pId)) {
        swapProductRowInPlace(prevId, null);
      }
      if (!swapProductRowInPlace(pId, anchorTop)) {
        filterAdminProductList();
      }
    };

    window.cancelInlineProductRowEdit = function() {
      const prevId = window.tlmInlineEditingProdId;
      window.tlmInlineEditingProdId = null;
      if (!prevId || !swapProductRowInPlace(prevId, null)) {
        filterAdminProductList();
      }
    };

    window.recalcInlineRowProfit = function(pId) {
      const safeId = String(pId).replace(/[^a-zA-Z0-9_-]/g, '_');
      const sell = Number(document.getElementById(`inlPrice_${safeId}`)?.value || 0);
      const cost = Number(document.getElementById(`inlCost_${safeId}`)?.value || 0);
      const profit = sell - cost;
      const margin = sell > 0 ? Math.round((profit / sell) * 100) : 0;
      const badge = document.getElementById(`inlProfitLive_${safeId}`);
      if (badge) {
        badge.style.color = profit >= 0 ? '#34d399' : '#f87171';
        badge.textContent = `${profit >= 0 ? '+' : ''}${profit.toLocaleString()} Ks (${margin}%)`;
      }
    };

    window.saveInlineProductRowEdit = function(pId) {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyCatalogUi?.saveInline?.({productId:pId,doc:document})??{ok:false,reason:'test_bridge_missing'};
      const p = products.find(x => String(x.id) === String(pId));
      if (!p) return;
      const safeId = String(pId).replace(/[^a-zA-Z0-9_-]/g, '_');
      const rowEl = document.getElementById(`tlmProdRow_${safeId}`);
      const anchorTop = rowEl ? rowEl.getBoundingClientRect().top : null;

      const newSku = (document.getElementById(`inlSku_${safeId}`)?.value || '').trim();
      const newName = (document.getElementById(`inlName_${safeId}`)?.value || '').trim();
      const newPrice = Number(document.getElementById(`inlPrice_${safeId}`)?.value || 0);
      const newOrigPrice = Number(document.getElementById(`inlOrigPrice_${safeId}`)?.value || 0);
      const newCost = Number(document.getElementById(`inlCost_${safeId}`)?.value || 0);
      const newStock = Math.max(0, Number(document.getElementById(`inlStock_${safeId}`)?.value || 0));

      if (!newName) {
        alert('ပစ္စည်းအမည် ဖြည့်သွင်းပေးပါ ခင်ဗျာ');
        return;
      }

      p.sku = newSku || p.sku || '';
      p.name = newName;
      p.price = newPrice;
      p.originalPrice = newOrigPrice > 0 ? newOrigPrice : '';
      p.cost = newCost;
      p.stock = newStock;

      window.tlmInlineEditingProdId = null;
      saveProducts();
      renderCatalog();
      renderStockTable();
      if (!swapProductRowInPlace(pId, anchorTop)) {
        filterAdminProductList();
      }
      if (typeof window.renderSupplierSystemUI === 'function') window.renderSupplierSystemUI();
      if (typeof showClipboardToast === 'function') {
        showClipboardToast(`✅ "${p.name}" အချက်အလက်များ သိမ်းဆည်းပြီးပါပြီ`);
      }
    };

    window.__tlmProdRenderLimit = window.__tlmProdRenderLimit || (window.innerWidth <= 900 ? 15 : 80);
    window.loadMoreAdminProducts = function() {
      window.__tlmProdRenderLimit = (window.__tlmProdRenderLimit || 30) + 40;
      filterAdminProductList();
    };
    function filterAdminProductList() {
      ensureAdminInlineEditorStyles();
      const box = document.getElementById('adminProductTableContainer');
      if (!box) return;

      updateAdminPromoCountBadge();
      const searchVal = (document.getElementById('adminProductSearchInput')?.value || '').toLowerCase().trim();
      const selectedCat = document.getElementById('adminProductCategoryFilterSelect')?.value || 'All';

      const filtered = products.filter(p => {
        const matchSearch = (p.name || '').toLowerCase().includes(searchVal) || (p.sku || '').toLowerCase().includes(searchVal);
        if (!matchSearch) return false;

        if (selectedCat !== 'All') {
          const pCats = Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : (p.category ? [p.category] : []);
          const matchCat = pCats.includes(selectedCat) || (p.category && p.category.includes(selectedCat));
          if (!matchCat) return false;
        }

        const activeSup = window.tlmActiveSupplierFilter || 'ALL';
        if (activeSup !== 'ALL' && typeof window.getProductSuppliers === 'function') {
          const pSups = window.getProductSuppliers(p);
          if (activeSup === 'UNASSIGNED' && pSups.length > 0) return false;
          if (activeSup !== 'UNASSIGNED' && !pSups.includes(activeSup)) return false;
        }

        const stockNum = Number(p.stock !== undefined ? p.stock : 0);
        const isOutOfStock = stockNum <= 0;

        if (currentAdminProductFilterMode === 'instock') {
          return !isOutOfStock && !p.isHidden;
        } else if (currentAdminProductFilterMode === 'outofstock') {
          return isOutOfStock || p.isHidden;
        } else if (currentAdminProductFilterMode === 'promo') {
          return isProductPromo(p);
        }
        return true;
      });

      const __hdrEl = document.querySelector('#productsTab h4:last-of-type');
      const __actSup = window.tlmActiveSupplierFilter || 'ALL';
      if (__hdrEl) {
        if (__actSup === 'ALL') {
          __hdrEl.innerHTML = `လက်ရှိ ကုန်ပစ္စည်းများ စာရင်း <span style="color:#38bdf8; font-size:0.78rem; font-weight:700;">(စုစုပေါင်း: ${filtered.length} မျိုး)</span>`;
        } else {
          const __supLbl = __actSup === 'UNASSIGNED' ? '❓ ဆိုင်မတပ်ရသေးသော ပစ္စည်းများ' : `🏪 "${__actSup}" မှ ဝယ်ယူထားသော ပစ္စည်းများ`;
          __hdrEl.innerHTML = `<div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; background:rgba(56,189,248,0.14); border:1px solid rgba(56,189,248,0.45); padding:7px 10px; border-radius:8px; margin-bottom:4px;">
            <span style="color:#7dd3fc; font-size:0.8rem; font-weight:800;">${__supLbl} (${filtered.length} မျိုး)</span>
            <button type="button" onclick="window.setSupplierFilter('ALL')" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:3px 9px; font-size:0.7rem; font-weight:800; cursor:pointer;">✕ အားလုံးပြန်ပြမည်</button>
          </div>`;
        }
      }

      box.innerHTML = `
        <table class="tlm-prod-table">
          <thead>
            <tr>
              <th style="width:36px; text-align:center;">စဉ်</th>
              <th style="width:42px;">ပုံ</th>
              <th>SKU</th>
              <th>အမည်</th>
              <th style="text-align:right;">ရောင်းဈေး</th>
              <th style="text-align:right;">အရင်းဈေး</th>
              <th style="text-align:right;">အမြတ်</th>
              <th style="text-align:center;">Stock</th>
              <th style="text-align:center;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0 ? '<tr><td colspan="9" style="text-align:center; padding:18px; color:var(--text-muted);">ပစ္စည်း မတွေ့ရှိပါ</td></tr>' : filtered.map((p, __pIdx) => {
              const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
              const isPromo = isProductPromo(p);
              const stockNum = Number(p.stock !== undefined ? p.stock : 0);
              const isOutOfStock = stockNum <= 0;
              const sellPrice = Number(p.price || 0);
              const costPrice = Number(p.cost || 0);
              const profitAmt = sellPrice - costPrice;
              const marginPct = sellPrice > 0 ? Math.round((profitAmt / sellPrice) * 100) : 0;
              const isEditingThis = String(window.tlmInlineEditingProdId) === String(p.id);
              const safeId = String(p.id).replace(/[^a-zA-Z0-9_-]/g, '_');
              const escId = String(p.id).replace(/'/g, "\\'");

              if (isEditingThis) {
                return `
                  <tr>
                    <td colspan="9" style="padding:4px 0;">
                      <div class="tlm-inline-card">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px; padding-bottom:6px; border-bottom:1px dashed rgba(255,255,255,0.15);">
                          <div style="display:flex; align-items:center; gap:8px;">
                            <span style="background:#fde047; color:#000; font-weight:900; font-size:0.72rem; padding:2px 7px; border-radius:6px;">#${(typeof filtered !== "undefined" ? filtered.length : (typeof products !== "undefined" ? products.length : 0)) - __pIdx}</span>
                            <img src="${thumb}" style="width:30px; height:30px; object-fit:cover; border-radius:6px;" onerror="this.src='/original/logo.png'">
                            <span style="color:#fde047; font-weight:800; font-size:0.82rem;">⚡ အတန်းလိုက် အမြန်ပြင်ဆင်နေသည်</span>
                          </div>
                          <div style="font-size:0.76rem; font-weight:800; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); padding:3px 10px; border-radius:999px;">
                            ခန့်မှန်းအမြတ်: <span id="inlProfitLive_${safeId}" style="color:${profitAmt >= 0 ? '#34d399' : '#f87171'};">${profitAmt >= 0 ? '+' : ''}${profitAmt.toLocaleString()} Ks (${marginPct}%)</span>
                          </div>
                        </div>

                        <div class="tlm-inline-grid">
                          <div class="tlm-inline-field">
                            <label>SKU ကုဒ်</label>
                            <input type="text" id="inlSku_${safeId}" value="${(p.sku || '').replace(/"/g, '&quot;')}" style="color:#38bdf8; font-family:monospace;">
                          </div>
                          <div class="tlm-inline-field tlm-inline-span-name">
                            <label>ပစ္စည်းအမည် *</label>
                            <input type="text" id="inlName_${safeId}" value="${(p.name || '').replace(/"/g, '&quot;')}">
                          </div>
                          <div class="tlm-inline-field">
                            <label style="color:#fde047;">ရောင်းဈေး (Ks)</label>
                            <input type="number" id="inlPrice_${safeId}" value="${sellPrice}" oninput="window.recalcInlineRowProfit('${escId}')" style="color:#fde047;">
                          </div>
                          <div class="tlm-inline-field">
                            <label style="color:#fbbf24;">အရင်းဈေး (Ks)</label>
                            <input type="number" id="inlCost_${safeId}" value="${costPrice}" oninput="window.recalcInlineRowProfit('${escId}')" style="color:#fbbf24;">
                          </div>
                          <div class="tlm-inline-field">
                            <label style="color:#34d399;">Stock လက်ကျန်</label>
                            <input type="number" id="inlStock_${safeId}" value="${stockNum}" min="0" style="color:#34d399;">
                          </div>
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.08);">
                          <div class="tlm-inline-field" style="min-width:150px; flex:1; max-width:220px;">
                            <label style="color:#fca5a5;">မူရင်းဈေး (မျဉ်းခြစ်ဈေး - Optional)</label>
                            <input type="number" id="inlOrigPrice_${safeId}" value="${Number(p.originalPrice || 0) || ''}" placeholder="မရှိပါက အလွတ်ထားပါ" style="padding:5px 8px; font-size:0.75rem; color:#fca5a5;">
                          </div>
                          <div style="display:flex; gap:6px; align-items:center; margin-left:auto;">
                            <button type="button" onclick="editProduct('${escId}')" style="background:rgba(56,189,248,0.16); border:1px solid #38bdf8; color:#7dd3fc; border-radius:8px; padding:7px 11px; font-size:0.74rem; font-weight:700; cursor:pointer;">
                              <i class="fas fa-sliders-h"></i> ပုံ/အသေးစိတ်ပြင်ရန်
                            </button>
                            <button type="button" onclick="window.cancelInlineProductRowEdit()" style="background:rgba(255,255,255,0.1); border:none; color:#cbd5e1; border-radius:8px; padding:7px 12px; font-size:0.75rem; font-weight:700; cursor:pointer;">
                              ပိတ်မည်
                            </button>
                            <button type="button" onclick="window.saveInlineProductRowEdit('${escId}')" style="background:linear-gradient(135deg,#10b981,#059669); border:none; color:#fff; border-radius:8px; padding:7px 15px; font-size:0.76rem; font-weight:800; cursor:pointer; box-shadow:0 4px 12px rgba(16,185,129,0.35);">
                              <i class="fas fa-check"></i> သိမ်းဆည်းမည်
                            </button>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                `;
              }

              return `
                <tr id="tlmProdRow_${safeId}" class="tlm-prod-row" style="${isOutOfStock ? 'background:rgba(239,68,68,0.06);' : p.isHidden ? 'background:rgba(100,116,139,0.08);' : isPromo ? 'background:rgba(239,68,68,0.03);' : ''}">
                  <td style="text-align:center; font-weight:800; color:#fde047; font-size:0.74rem; padding:6px 4px;">#${(typeof filtered !== "undefined" ? filtered.length : (typeof products !== "undefined" ? products.length : 0)) - __pIdx}</td>
                  <td style="padding:5px 4px;"><img src="${thumb}" style="width:36px; height:36px; object-fit:cover; border-radius:6px; border:1px solid rgba(255,255,255,0.12);" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}"></td>
                  <td style="padding:5px 6px; color:#38bdf8; font-family:monospace; white-space:nowrap;">${p.sku||'-'}</td>
                  <td style="padding:5px 6px; font-weight:600; min-width:155px;">
                    <div style="color:#f8fafc; line-height:1.35;">
                      ${p.name}
                      ${isOutOfStock ? `<span style="background:#ef4444; color:#fff; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">ကုန်ပါပြီ</span>` : ''}
                      ${p.isHidden ? `<span style="background:#64748b; color:#fff; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">ဖျောက်ထား</span>` : ''}
                      ${isPromo ? `<span style="background:#f59e0b; color:#000; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">PROMO</span>` : ''}
                    </div>
                    ${p.discountReason ? `<div style="font-size:10px; color:#fca5a5;">🏷️ ${p.discountReason}</div>` : ''}
                    <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:4px; align-items:center;">
                      ${(typeof window.getProductSuppliers === 'function' ? window.getProductSuppliers(p) : []).map(s => `<span onclick="event.stopPropagation(); window.setSupplierFilter('${s.replace(/'/g, "\\'")}')" style="background:rgba(56,189,248,0.18); border:1px solid rgba(56,189,248,0.55); color:#7dd3fc; font-size:0.65rem; font-weight:800; padding:1px 6px; border-radius:4px; cursor:pointer;">🏪 ${s}</span>`).join('')}
                      <button type="button" onclick="event.stopPropagation(); window.openQuickSupplierAssign('${escId}')" style="background:rgba(245,158,11,0.18); border:1px dashed rgba(245,158,11,0.6); color:#fde047; font-size:0.64rem; font-weight:800; padding:1px 6px; border-radius:4px; cursor:pointer;">+ ဆိုင်တပ်မည်</button>
                    </div>
                  </td>
                  <td onclick="window.openInlineProductRowEdit('${escId}')" title="နှိပ်ပြီး ဈေးနှုန်းပြင်ရန်" style="padding:5px 6px; text-align:right; white-space:nowrap; cursor:pointer;">
                    <b style="color:var(--gold); font-size:0.78rem;">${sellPrice.toLocaleString()} Ks</b>
                    ${(Number(p.originalPrice) > sellPrice) ? `<div style="font-size:10px; color:#94a3b8; text-decoration:line-through;">${Number(p.originalPrice).toLocaleString()} Ks</div>` : ''}
                  </td>
                  <td onclick="window.openInlineProductRowEdit('${escId}')" title="နှိပ်ပြီး အရင်းဈေးပြင်ရန်" style="padding:5px 6px; text-align:right; white-space:nowrap; cursor:pointer;">
                    <span style="color:#fbbf24; font-weight:700;">${costPrice.toLocaleString()} Ks</span>
                  </td>
                  <td onclick="window.openInlineProductRowEdit('${escId}')" title="နှိပ်ပြီး ပြင်ဆင်ရန်" style="padding:5px 6px; text-align:right; white-space:nowrap; cursor:pointer;">
                    <div style="font-weight:800; color:${profitAmt >= 0 ? '#34d399' : '#f87171'};">${profitAmt >= 0 ? '+' : ''}${profitAmt.toLocaleString()} Ks</div>
                    <div style="font-size:0.65rem; color:${profitAmt >= 0 ? '#6ee7b7' : '#fca5a5'};">${marginPct}%</div>
                  </td>
                  <td onclick="window.openInlineProductRowEdit('${escId}')" style="padding:5px 6px; text-align:center; font-weight:800; cursor:pointer; color:${stockNum<=0?'#ef4444':stockNum<5?'#f59e0b':'#00ff88'}">${stockNum}</td>
                  <td style="padding:5px 6px; text-align:center; white-space:nowrap;">
                    <button class="action-badge" style="background:linear-gradient(135deg,#8b5cf6,#6366f1); color:#fff; margin-right:2px; font-weight:800;" onclick="window.openInlineProductRowEdit('${escId}')" title="ဤအတန်းမှာပဲ အမြန်ပြင်မည်"><i class="fas fa-bolt"></i> ပြင်</button>
                    <button class="action-badge" style="background:#10b981; color:#fff; margin-right:2px;" onclick="openStockAdjustmentModal('${escId}')" title="Stock ချက်ချင်းဖြည့်မည်"><i class="fas fa-boxes"></i> +Stock</button>
                    <button class="action-badge" style="background:${p.isHidden ? '#64748b' : '#0284c7'}; color:#fff; margin-right:2px;" onclick="toggleProductVisibility('${escId}')" title="${p.isHidden ? 'ဝယ်သူထံ ပြန်ပြမည်' : 'ဝယ်သူထံမှ ဖျောက်ထားမည်'}"><i class="fas ${p.isHidden ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
                    <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="deleteProduct('${escId}')" title="ဖျက်မည်"><i class="fas fa-trash"></i></button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    function deleteProduct(id) {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_writer_fenced'};
      if (confirm('ပစ္စည်းကို စာရင်းမှ ဖျက်ရန် သေချာပါသလား?')) {
        products = products.filter(x => x.id !== id);
        saveProducts();
        renderCatalog();
        renderAdminProducts();
        renderStockTable();
      }
    }
    // Day/Month/Year (DD/MM/YYYY) ရိုက်ထည့်မှုကို Auto-Slash နှင့် ISO Date ပြောင်းပေးသည့်စနစ်
function formatDMYDateInput(el) {
  let v = el.value.replace(/\D/g, '').slice(0, 8);
  if (v.length >= 5) {
    el.value = v.slice(0, 2) + '/' + v.slice(2, 4) + '/' + v.slice(4);
  } else if (v.length >= 3) {
    el.value = v.slice(0, 2) + '/' + v.slice(2);
  } else {
    el.value = v;
  }
}

function parseDMYToISO(str) {
  const s = (str || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (!m) return s;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

    function addDiscountCode() {
      const code = (document.getElementById('newDiscountCode')?.value || '').trim().toUpperCase();
      const type = document.getElementById('newDiscountType')?.value || 'fixed';
      const category = document.getElementById('newDiscountCategory')?.value || 'discount';
      const val = Number(document.getElementById('newDiscountVal')?.value || 0);
      const limit = Number(document.getElementById('newDiscountLimit')?.value || 0);
      const expiry = parseDMYToISO(document.getElementById('newDiscountExpiry')?.value || '');

      if (!code || val <= 0) {
        alert('ကျေးဇူးပြု၍ ကူပွန်ကုဒ်နှင့် လျှော့ပေးမည့် တန်ဖိုးကို မှန်ကန်စွာ ဖြည့်သွင်းပါ။');
        return;
      }
      if (discounts.some(d => (d.code || '').toUpperCase() === code)) {
        alert('ဤကူပွန်ကုဒ် ရှိနှင့်ပြီးသား ဖြစ်ပါသည်။');
        return;
      }

      discounts.push({ code, type, category, val, limit, used: 0, expiry });
      saveDiscounts();
      renderDiscountsList();
      alert(`ကူပွန်ကုဒ် [ ${code} ] အသစ် ထည့်သွင်းပြီးပါပြီဗျာ!`);
      document.getElementById('newDiscountCode').value = '';
      document.getElementById('newDiscountVal').value = '';
      if (document.getElementById('newDiscountLimit')) document.getElementById('newDiscountLimit').value = '';
      if (document.getElementById('newDiscountExpiry')) document.getElementById('newDiscountExpiry').value = '';
    }

    var defaultCouponCategories = [
      { id: 'discount', label: '🏷️ ပစ္စည်း လျှော့ဈေး', badge: '🏷️ ပစ္စည်း', color: '#34d399', bg: 'rgba(16,185,129,0.18)', border: 'rgba(16,185,129,0.4)' },
      { id: 'deli', label: '🚚 Deli ပို့ခ လျှော့ဈေး', badge: '🚚 Deli', color: '#38bdf8', bg: 'rgba(56,189,248,0.18)', border: 'rgba(56,189,248,0.4)' },
      { id: 'vip', label: '👑 VIP / အထူး ကူပွန်', badge: '👑 VIP/အထူး', color: '#fde047', bg: 'rgba(250,204,21,0.18)', border: 'rgba(250,204,21,0.4)' }
    ];

    var customCouponCategories = JSON.parse(localStorage.getItem('tm_coupon_categories') || '[]');
    var currentCouponFilterTab = 'all';

    function getAllCouponCategories() {
      return [...defaultCouponCategories, ...customCouponCategories];
    }

    function saveCustomCouponCategoriesCloud() {
      localStorage.setItem('tm_coupon_categories', JSON.stringify(customCouponCategories));
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
        (typeof database !== 'undefined' ? database : fbDb).ref('shop_coupon_categories').set(customCouponCategories);
      }
    }

    if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
      (typeof database !== 'undefined' ? database : fbDb).ref('shop_coupon_categories').on('value', snap => {
        const val = snap.val();
        if (Array.isArray(val)) {
          customCouponCategories = val;
          localStorage.setItem('tm_coupon_categories', JSON.stringify(customCouponCategories));
          renderDiscountsList();
        }
      });
    }

    function addCustomCouponCategory() {
      const name = prompt('ထပ်တိုးလိုသော ကူပွန် အမျိုးအစား အမည်ကို ရိုက်ထည့်ပါ (ဥပမာ - 🔥 Flash Sale သို့မဟုတ် 🎁 Gift):');
      if (!name || !name.trim()) return;
      const cleanName = name.trim();
      const catId = 'cat_' + Date.now();
      customCouponCategories.push({
        id: catId,
        label: cleanName,
        badge: cleanName,
        color: '#c084fc',
        bg: 'rgba(192,132,252,0.18)',
        border: 'rgba(192,132,252,0.4)'
      });
      saveCustomCouponCategoriesCloud();
      renderCouponCategoryControls();
      const sel = document.getElementById('newDiscountCategory');
      if (sel) sel.value = catId;
    }

    function deleteCustomCouponCategory() {
      const sel = document.getElementById('newDiscountCategory');
      if (!sel) return;
      const val = sel.value;
      if (['discount', 'deli', 'vip'].includes(val)) {
        alert('မူလ အမျိုးအစား (၃) ခုကို ဖျက်၍မရပါ။ ကိုယ်တိုင်ထပ်တိုးထားသော အမျိုးအစားများကိုသာ ဖျက်နိုင်ပါသည်။');
        return;
      }
      if (!confirm('ရွေးချယ်ထားသော ကူပွန် အမျိုးအစားကို ဖျက်ရန် သေချာပါသလား?')) return;
      customCouponCategories = customCouponCategories.filter(c => c.id !== val);
      if (currentCouponFilterTab === val) currentCouponFilterTab = 'all';
      saveCustomCouponCategoriesCloud();
      renderDiscountsList();
    }

    function renderCouponCategoryControls() {
      const allCats = getAllCouponCategories();
      const sel = document.getElementById('newDiscountCategory');
      if (sel) {
        const prevVal = sel.value;
        sel.innerHTML = allCats.map(c => `<option value="${c.id}">${c.label}</option>`).join('');
        if (prevVal && allCats.some(c => c.id === prevVal)) sel.value = prevVal;
      }

      const tabsBox = document.getElementById('couponFilterTabs');
      if (tabsBox) {
        const allBtn = `<button type="button" onclick="setCouponFilterTab('all')" class="coupon-tab-btn" style="padding:4px 9px; font-size:0.72rem; border-radius:6px; border:1px solid ${currentCouponFilterTab === 'all' ? '#10b981' : '#334155'}; background:${currentCouponFilterTab === 'all' ? 'rgba(16,185,129,0.2)' : '#1e293b'}; color:${currentCouponFilterTab === 'all' ? '#6ee7b7' : '#cbd5e1'}; font-weight:${currentCouponFilterTab === 'all' ? '700' : '400'}; cursor:pointer;">အားလုံး (${discounts.length})</button>`;
        const catBtns = allCats.map(c => {
          const isAct = currentCouponFilterTab === c.id;
          const cnt = discounts.filter(d => getCouponCategory(d) === c.id).length;
          return `<button type="button" onclick="setCouponFilterTab('${c.id}')" class="coupon-tab-btn" style="padding:4px 9px; font-size:0.72rem; border-radius:6px; border:1px solid ${isAct ? '#10b981' : '#334155'}; background:${isAct ? 'rgba(16,185,129,0.2)' : '#1e293b'}; color:${isAct ? '#6ee7b7' : '#cbd5e1'}; font-weight:${isAct ? '700' : '400'}; cursor:pointer;">${c.badge} (${cnt})</button>`;
        }).join('');
        tabsBox.innerHTML = allBtn + catBtns;
      }
    }

    function setCouponFilterTab(tab) {
      currentCouponFilterTab = tab;
      renderDiscountsList();
    }

    function getCouponCategory(d) {
      if (d.category) return d.category;
      const codeUp = (d.code || '').toUpperCase();
      if (codeUp.startsWith('DE') || codeUp.includes('DELI') || codeUp.includes('FREE')) return 'deli';
      if (codeUp.startsWith('VIP') || codeUp.startsWith('WELCOME') || d.type === 'percent') return 'vip';
      return 'discount';
    }

    function toggleCouponActiveState(idx) {
      if (!discounts[idx]) return;
      discounts[idx].paused = !discounts[idx].paused;
      saveDiscounts();
      renderDiscountsList();
    }

    function copyCouponCodeAdmin(code, btnEl) {
      navigator.clipboard?.writeText(code);
      if (btnEl) {
        const orig = btnEl.innerHTML;
        btnEl.innerHTML = '✅';
        setTimeout(() => { btnEl.innerHTML = orig; }, 1200);
      }
    }

    function renderDiscountsList() {
      renderCouponCategoryControls();
      const box = document.getElementById('adminDiscountsList');
      if (!box) return;

      const totalBadge = document.getElementById('couponTotalBadge');
      if (totalBadge) totalBadge.textContent = `(စုစုပေါင်း ${discounts.length} ခု)`;

      const searchVal = (document.getElementById('couponSearchInput')?.value || '').trim().toUpperCase();
      const allCats = getAllCouponCategories();
      const todayStr = new Date().toISOString().split('T')[0];

      const mapped = discounts.map((d, idx) => {
        const cat = getCouponCategory(d);
        const catObj = allCats.find(c => c.id === cat) || allCats[0];
        const badgeHtml = `<span style="font-size:0.64rem; padding:1px 5px; border-radius:4px; background:${catObj.bg}; color:${catObj.color}; border:1px solid ${catObj.border};">${catObj.badge}</span>`;
        return { d, idx, cat, badgeHtml };
      }).filter(item => {
        const matchTab = (currentCouponFilterTab === 'all') || (item.cat === currentCouponFilterTab);
        const matchSearch = !searchVal || (item.d.code || '').toUpperCase().includes(searchVal);
        return matchTab && matchSearch;
      });

      if (mapped.length === 0) {
        box.innerHTML = '<p style="grid-column:1/-1; color:var(--text-muted); font-size:0.8rem; text-align:center; padding:14px;">ကိုက်ညီသော ကူပွန် မရှိသေးပါ</p>';
      } else {
        box.innerHTML = mapped.map(({ d, idx, badgeHtml }) => {
          const valText = d.type === 'percent' ? `${d.val}% Off` : `${Number(d.val || 0).toLocaleString()} Ks`;
          const limitText = d.limit > 0 ? ` • သုံးပြီး: ${d.used || 0}/${d.limit}` : '';
          const isExpired = d.expiry && d.expiry < todayStr;
          const isLimitFull = d.limit > 0 && (d.used || 0) >= d.limit;
          const isPaused = !!d.paused;

          let statusTag = '';
          if (isPaused) statusTag = '<span style="font-size:0.62rem; color:#f59e0b; background:rgba(245,158,11,0.15); padding:1px 4px; border-radius:3px;">⏸️ ပိတ်ထား</span>';
          else if (isExpired) statusTag = '<span style="font-size:0.62rem; color:#f87171; background:rgba(239,68,68,0.15); padding:1px 4px; border-radius:3px;">⏰ ကုန်ပြီ</span>';
          else if (isLimitFull) statusTag = '<span style="font-size:0.62rem; color:#f87171; background:rgba(239,68,68,0.15); padding:1px 4px; border-radius:3px;">🚫 ပြည့်ပြီ</span>';

          const expText = d.expiry ? ` • Exp: ${d.expiry}` : '';
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; background:${isPaused ? 'rgba(15,23,42,0.5)' : 'rgba(255,255,255,0.04)'}; opacity:${isPaused ? '0.65' : '1'}; border:1px solid #334155; padding:7px 9px; border-radius:7px; gap:6px;">
              <div style="min-width:0; flex:1;">
                <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                  <b style="color:var(--gold); font-size:0.82rem;">${d.code}</b>
                  ${badgeHtml}
                  ${statusTag}
                </div>
                <div style="color:#cbd5e1; font-size:0.71rem; margin-top:2px;">${valText}${limitText}${expText}</div>
              </div>
              <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                <button type="button" onclick="copyCouponCodeAdmin('${d.code}', this)" title="ကုဒ်ကူးယူမည်" style="background:rgba(56,189,248,0.15); border:1px solid #38bdf8; color:#7dd3fc; border-radius:5px; padding:4px 6px; font-size:0.7rem; cursor:pointer;">📋</button>
                <button type="button" onclick="toggleCouponActiveState(${idx})" title="${isPaused ? 'ပြန်ဖွင့်မည်' : 'ခဏပိတ်ထားမည်'}" style="background:${isPaused ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)'}; border:1px solid ${isPaused ? '#10b981' : '#f59e0b'}; color:${isPaused ? '#6ee7b7' : '#fcd34d'}; border-radius:5px; padding:4px 6px; font-size:0.7rem; cursor:pointer;">${isPaused ? '▶️' : '⏸️'}</button>
                <button type="button" onclick="discounts.splice(${idx},1); saveDiscounts(); renderDiscountsList();" title="ဖျက်မည်" style="background:rgba(239,68,68,0.2); border:1px solid #ef4444; color:#fca5a5; border-radius:5px; padding:4px 6px; font-size:0.7rem; cursor:pointer;">🗑️</button>
              </div>
            </div>
          `;
        }).join('');
      }

      if (document.getElementById('cfgFreeDeliveryThreshold')) document.getElementById('cfgFreeDeliveryThreshold').value = vipConfig.freeDeliveryThreshold || 3;
      if (document.getElementById('cfgVipThreshold')) document.getElementById('cfgVipThreshold').value = vipConfig.vipThreshold || 5;
      if (document.getElementById('cfgVipDiscountPercent')) document.getElementById('cfgVipDiscountPercent').value = vipConfig.vipDiscountPercent || 5;
    }

    setTimeout(() => { if (typeof renderDiscountsList === 'function') renderDiscountsList(); }, 600);

    // မြို့ဒေတာပုံစံဟောင်းမှ ပုံစံသစ်သို့ အလိုအလျောက် ပြောင်းလဲပေးခြင်း
function normalizeTownData(townList, defaultFee = 5000, defaultDuration = "3/4 ရက်အတွင်း") {
  if (!Array.isArray(townList)) return [];
  return townList.map(item => {
    if (typeof item === 'string') {
      return {
        name: item.trim(),
        fee: Number(defaultFee) || 5000,
        duration: defaultDuration || "3/4 ရက်အတွင်း",
        cod: true
      };
    }
    return {
      name: item.name || '',
      fee: Number(item.fee) || Number(defaultFee) || 5000,
      duration: item.duration || defaultDuration || "3/4 ရက်အတွင်း",
      cod: item.cod !== false
    };
  }).filter(t => t.name && t.name.length > 0);
}

    function renderAdminDeliverySettings() {
      const container = document.getElementById('adminDeliveryCompaniesContainer');
      if (!container) return;

      const comps = (deliveryConfig && Array.isArray(deliveryConfig.companies)) ? deliveryConfig.companies : [];

      container.innerHTML = comps.map((comp, cIdx) => `
        <div style="background:rgba(255,255,255,0.03); border:1px solid var(--card-border); border-radius:10px; padding:10px; margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <div style="display:flex; align-items:center; gap:6px; flex:1; margin-right:8px;">
              <span style="color:var(--gold); font-size:0.75rem; font-weight:bold;">🏢 ကုမ္ပဏီ #${cIdx + 1}</span>
              <input type="text" value="${(comp.name || '').replace(/"/g, '&quot;')}" placeholder="Deli ကုမ္ပဏီအမည်" oninput="deliveryConfig.companies[${cIdx}].name = this.value" style="padding:5px 8px; font-size:0.78rem; background:#0f172a; border:1px solid #334155; color:#fff; border-radius:6px; flex:1;">
            </div>
            <button type="button" class="btn-row-del" onclick="removeDeliveryCompany(${cIdx})" title="ကုမ္ပဏီဖျက်မည်">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-bottom:8px;">
            <div class="form-group" style="margin:0;">
              <label style="font-size:10px;">ပို့ဆောင်ခ (Ks)</label>
              <input type="number" value="${comp.fee || 0}" oninput="deliveryConfig.companies[${cIdx}].fee = Number(this.value) || 0" style="padding:5px; font-size:0.75rem;">
            </div>
            <div class="form-group" style="margin:0;">
              <label style="font-size:10px;">ပုံမှန်ကြာချိန်</label>
              <input type="text" value="${(comp.days || '').replace(/"/g, '&quot;')}" placeholder="1 - 2 ရက်" oninput="deliveryConfig.companies[${cIdx}].days = this.value" style="padding:5px; font-size:0.75rem;">
            </div>
            <div class="form-group" style="margin:0; display:flex; flex-direction:column; justify-content:flex-end;">
              <label style="display:flex; align-items:center; gap:4px; font-size:10.5px; color:#38bdf8; cursor:pointer; padding-bottom:6px;">
                <input type="checkbox" ${comp.isCod !== false ? 'checked' : ''} onchange="deliveryConfig.companies[${cIdx}].isCod = this.checked"> COD ရရှိသည်
              </label>
            </div>
          </div>

          <!-- ဝယ်သူထံ ပြသမည့် အသိပေးချက် သတင်းအချက်အလက် စာသားဘောက်စ် -->
          <div class="form-group" style="margin-bottom:8px;">
            <label style="font-size:10.5px; color:#fbbf24;"><i class="fas fa-bullhorn"></i> ဝယ်သူသို့ ပြသမည့် အသိပေးချက် / မှတ်ချက် (Customer Notice):</label>
            <input type="text" value="${(comp.customerNotice || '').replace(/"/g, '&quot;')}" placeholder="ဥပမာ - ဒီနေ့ငွေလွှဲ နောက်တစ်ရက် ဂိတ်ချပါသည် (သို့) တန်ဆာခ ဝယ်သူရှင်းရမည်" oninput="deliveryConfig.companies[${cIdx}].customerNotice = this.value" style="padding:5px 8px; font-size:0.75rem; background:#0f172a; border:1px solid #334155; color:#fde047; border-radius:6px; width:100%;">
          </div>

          <!-- DYNAMIC TOWNS LIST WITH SEARCH & ROW SYSTEM -->
                  ${(() => {
                    if (!comp.townDetails) {
                      comp.townDetails = normalizeTownData(comp.townships || [], comp.fee, comp.days);
                    }
                    const towns = comp.townDetails || [];
                    return `
                      <div style="margin-top: 10px; background: rgba(0,0,0,0.3); border: 1px solid #334155; border-radius: 8px; padding: 10px;">
                        <!-- ထိပ်တန်း မြို့ရှာဖွေသည့် အကွက် -->
                        <div style="display: flex; gap: 8px; margin-bottom: 8px; align-items: center;">
                          <span style="font-size: 11px; color: var(--gold); font-weight: bold; white-space: nowrap;">📍 မြို့များ (${towns.length} မြို့)</span>
                          <input type="text" 
                                 id="townSearch_${cIdx}"
                                 placeholder="🔍 မြို့အမည် ရိုက်ရှာပါ..." 
                                 oninput="onSearchCompanyTown(${cIdx}, this.value)"
                                 style="flex: 1; padding: 5px 8px; font-size: 11px; background: #0f172a; border: 1px solid #0284c7; color: #fff; border-radius: 4px; outline: none;">
                        </div>

                        <!-- မြို့အသစ် အမြန်ထည့်သည့် Form -->
                        <div style="display: flex; gap: 6px; margin-bottom: 8px; flex-wrap: wrap;">
                          <input type="text" id="newTownName_${cIdx}" placeholder="မြို့အမည်" style="flex: 2; min-width: 90px; padding: 6px; font-size: 11px; background: #1e293b; border: 1px solid #475569; color: #fff; border-radius: 4px;">
                          <input type="number" id="newTownFee_${cIdx}" placeholder="ပို့ခ (Ks)" value="${comp.fee || ''}" style="flex: 1.5; min-width: 70px; padding: 6px; font-size: 11px; background: #1e293b; border: 1px solid #475569; color: #fff; border-radius: 4px;">
                          <input type="text" id="newTownDuration_${cIdx}" placeholder="ကြာချိန် (ရက်)" value="${comp.days || ''}" style="flex: 1.5; min-width: 70px; padding: 6px; font-size: 11px; background: #1e293b; border: 1px solid #475569; color: #fff; border-radius: 4px;">
                          <label style="display: flex; align-items: center; gap: 4px; font-size: 11px; color: #cbd5e1; cursor: pointer;">
                            <input type="checkbox" id="newTownCod_${cIdx}" ${comp.isCod !== false ? 'checked' : ''} style="accent-color: #0284c7;"> COD ရ
                          </label>
                          <button type="button" onclick="addNewTownToCompany(${cIdx})" style="padding: 6px 12px; font-size: 11px; background: #0284c7; color: #fff; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">+ မြို့ထည့်မည်</button>
                        </div>

                       <!-- မြို့စာရင်း (၁၀၀% အလုပ်လုပ်သော Mobile Native Scroll Container) -->
                        <div id="companyTownsList_${cIdx}" ontouchstart="event.stopPropagation()" ontouchmove="event.stopPropagation()" style="height: 180px; min-height: 180px; max-height: 180px; overflow-y: scroll !important; overflow-x: hidden !important; -webkit-overflow-scrolling: touch !important; touch-action: pan-y !important; display: block; padding-right: 4px; border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 6px; background: rgba(10, 15, 30, 0.4);">
                          <div style="display: flex; flex-direction: column; gap: 4px; padding: 4px 0;">
                            ${towns.length === 0 ? `<div style="text-align: center; color: #64748b; font-size: 11px; padding: 12px;">မြို့များ မထည့်ရသေးပါ</div>` : 
                              towns.map((t, tIdx) => `
                                <div id="townRow_${cIdx}_${tIdx}" style="display: flex !important; flex-direction: row !important; flex-wrap: nowrap !important; align-items: center; background: rgba(15, 23, 42, 0.75); border: 1px solid #1e293b; padding: 6px 6px; border-radius: 4px; box-sizing: border-box; width: 100%; gap: 4px; touch-action: pan-y !important;">
                                  <span style="width: 26%; min-width: 0; font-size: 11px; font-weight: 600; color: #f8fafc; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left;">${t.name}</span>
                                  <span style="width: 20%; min-width: 0; font-size: 10.5px; font-weight: 600; color: #38bdf8; text-align: center; white-space: nowrap;">${Number(t.fee).toLocaleString()} Ks</span>
                                  <span style="width: 26%; min-width: 0; font-size: 10px; color: #94a3b8; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${t.duration}</span>
                                  <div style="width: 13%; display: flex; justify-content: center; flex-shrink: 0;">
                                    <span style="padding: 2px 4px; border-radius: 3px; font-size: 8.5px; font-weight: 600; white-space: nowrap; ${t.cod ? 'background: rgba(16,185,129,0.15); color: #10b981; border: 1px solid rgba(16,185,129,0.3);' : 'background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3);'}">
                                      ${t.cod ? 'COD' : 'Prepaid'}
                                    </span>
                                  </div>
                                  <div style="width: 15%; display: flex; gap: 3px; justify-content: flex-end; flex-shrink: 0;">
                                    <button type="button" onclick="quickEditTown(${cIdx}, ${tIdx}, event)" title="ပြင်ဆင်ရန်" style="background: rgba(2, 132, 199, 0.15); border: 1px solid rgba(2, 132, 199, 0.35); color: #38bdf8; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 10px;">
                                      <i class="fas fa-edit" style="pointer-events: none;"></i>
                                    </button>
                                    <button type="button" onclick="removeTownFromCompany(${cIdx}, ${tIdx}, event)" title="ဖျက်ရန်" style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #ef4444; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 10px;">
                                      <i class="fas fa-trash-alt" style="pointer-events: none;"></i>
                                    </button>
                                  </div>
                                </div>
                              `).join('')}
                          </div>
                        </div>
                      </div>
                  `;
                })()}
        </div>
  `).join('') + `
    <div style="margin-top:16px; margin-bottom:12px; display:flex; justify-content:center;">
      <button type="button" class="btn-gold" onclick="saveDeliveryConfig()" style="width:100%; padding:12px; font-size:0.95rem; font-weight:bold; cursor:pointer; background:linear-gradient(135deg, #d4af37, #f3e5ab); color:#000; border:none; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.3);">
        <i class="fas fa-save"></i> 💾 Deli အချက်အလက်များ သိမ်းဆည်းမည်
      </button>
    </div>
  `;
}

    function addDeliveryCompany() {
      if (!deliveryConfig.companies) deliveryConfig.companies = [];
      deliveryConfig.companies.push({
        id: 'comp_' + Date.now(),
        name: 'Deli ကုမ္ပဏီအသစ်',
        fee: 3000,
        days: '2 - 4 ရက်',
        isCod: true,
        townships: ['ရန်ကုန် (မြို့တွင်း)']
      });
      saveDeliveryConfig();
    }

    function removeDeliveryCompany(cIdx) {
      if (confirm('ဤ Deli ကုမ္ပဏီကို ဖျက်ရန် သေချာပါသလား?')) {
        deliveryConfig.companies.splice(cIdx, 1);
        saveDeliveryConfig();
      }
    }

    // မြို့အသစ် ထည့်သွင်းခြင်း
function addNewTownToCompany(cIdx) {
  const nameInp = document.getElementById(`newTownName_${cIdx}`);
  const feeInp = document.getElementById(`newTownFee_${cIdx}`);
  const durInp = document.getElementById(`newTownDuration_${cIdx}`);
  const codInp = document.getElementById(`newTownCod_${cIdx}`);

  const townName = nameInp ? nameInp.value.trim() : '';
  if (!townName) {
    alert("ကျေးဇူးပြု၍ မြို့အမည် ရိုက်ထည့်ပေးပါ");
    return;
  }

  const comp = deliveryConfig.companies[cIdx];
  if (!comp.townDetails) {
    comp.townDetails = normalizeTownData(comp.townships || [], comp.fee, comp.days);
  }

  const existIdx = comp.townDetails.findIndex(t => t.name.toLowerCase() === townName.toLowerCase());
  const townObj = {
    name: townName,
    fee: Number(feeInp ? feeInp.value : 0) || Number(comp.fee) || 5000,
    duration: (durInp ? durInp.value.trim() : '') || comp.days || "3/4 ရက်အတွင်း",
    cod: codInp ? codInp.checked : true
  };

  if (existIdx >= 0) {
    comp.townDetails[existIdx] = townObj;
  } else {
    comp.townDetails.unshift(townObj);
  }

  comp.townships = comp.townDetails.map(t => t.name);

  if (nameInp) nameInp.value = '';
  saveDeliveryConfig();
  renderAdminDeliverySettings();
}

// ခဲတံနှိပ်လျှင် တန်းထဲတွင် တိုက်ရိုက် Edit Box များအဖြစ် ပြောင်းလဲပေးခြင်း (Inline Edit)
window.quickEditTown = function(cIdx, tIdx, ev) {
  if (ev) {
    if (typeof ev.preventDefault === 'function') ev.preventDefault();
    if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
  }
  const row = document.getElementById(`townRow_${cIdx}_${tIdx}`);
  if (!row) return;

  const comp = deliveryConfig && deliveryConfig.companies ? deliveryConfig.companies[cIdx] : null;
  if (!comp || !comp.townDetails) return;
  const t = comp.townDetails[tIdx];
  if (!t) return;

  row.style.background = '#1e293b';
  row.style.border = '1px solid #0284c7';
  row.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 6px; width: 100%;">
      <div style="display: flex; gap: 4px;">
        <input type="text" id="inline_name_${cIdx}_${tIdx}" value="${t.name || ''}" placeholder="မြို့အမည်" style="flex: 1.5; padding: 4px 6px; font-size: 11px; background: #0f172a; border: 1px solid #475569; color: #fff; border-radius: 4px;">
        <input type="number" id="inline_fee_${cIdx}_${tIdx}" value="${t.fee !== undefined ? t.fee : (comp.fee || 0)}" placeholder="ပို့ခ" style="flex: 1.1; padding: 4px 6px; font-size: 11px; background: #0f172a; border: 1px solid #475569; color: #fff; border-radius: 4px;">
        <input type="text" id="inline_dur_${cIdx}_${tIdx}" value="${t.duration || comp.days || '2-3 ရက်'}" placeholder="ကြာချိန်" style="flex: 1.4; padding: 4px 6px; font-size: 11px; background: #0f172a; border: 1px solid #475569; color: #fff; border-radius: 4px;">
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 2px;">
        <label style="display: flex; align-items: center; gap: 4px; font-size: 10.5px; color: #cbd5e1; cursor: pointer;">
          <input type="checkbox" id="inline_cod_${cIdx}_${tIdx}" ${t.cod ? 'checked' : ''} style="accent-color: #0284c7; width: 13px; height: 13px;"> COD ရွေးခွင့်ပြုမည်
        </label>
        <div style="display: flex; gap: 5px;">
          <button type="button" onclick="saveInlineTown(${cIdx}, ${tIdx}, event)" style="padding: 3px 8px; font-size: 10.5px; background: #10b981; border: none; color: #fff; border-radius: 3px; cursor: pointer; font-weight: 600;">သိမ်းမည်</button>
          <button type="button" onclick="renderAdminDeliverySettings()" style="padding: 3px 8px; font-size: 10.5px; background: #64748b; border: none; color: #fff; border-radius: 3px; cursor: pointer;">မသိမ်းပါ</button>
        </div>
      </div>
    </div>
  `;
};

// ပြင်ဆင်ထားသော မြို့အချက်အလက်များကို သိမ်းဆည်းခြင်း
window.saveInlineTown = function(cIdx, tIdx, ev) {
  if (ev) {
    if (typeof ev.preventDefault === 'function') ev.preventDefault();
    if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
  }
  const comp = deliveryConfig && deliveryConfig.companies ? deliveryConfig.companies[cIdx] : null;
  if (!comp || !comp.townDetails || !comp.townDetails[tIdx]) return;

  const nInp = document.getElementById(`inline_name_${cIdx}_${tIdx}`);
  const fInp = document.getElementById(`inline_fee_${cIdx}_${tIdx}`);
  const dInp = document.getElementById(`inline_dur_${cIdx}_${tIdx}`);
  const cInp = document.getElementById(`inline_cod_${cIdx}_${tIdx}`);

  if (nInp && fInp && dInp && cInp) {
    comp.townDetails[tIdx] = {
      name: nInp.value.trim() || comp.townDetails[tIdx].name,
      fee: Number(fInp.value) || 0,
      duration: dInp.value.trim() || '2-3 ရက်',
      cod: cInp.checked
    };
    comp.townships = comp.townDetails.map(t => t.name);
    if (typeof saveDeliveryConfig === 'function') saveDeliveryConfig();
    if (typeof renderAdminDeliverySettings === 'function') renderAdminDeliverySettings();
  }
};

// မြို့စာရင်းမှ ဖျက်ထုတ်ခြင်း
window.removeTownFromCompany = function(cIdx, tIdx, ev) {
  if (ev) {
    if (typeof ev.preventDefault === 'function') ev.preventDefault();
    if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
  }
  const comp = deliveryConfig && deliveryConfig.companies ? deliveryConfig.companies[cIdx] : null;
  if (!comp || !comp.townDetails || !comp.townDetails[tIdx]) return;

  if (!confirm(`"${comp.townDetails[tIdx].name}" ကို ဖျက်ရန် သေချာပါသလား?`)) return;

  comp.townDetails.splice(tIdx, 1);
  comp.townships = comp.townDetails.map(t => t.name);
  if (typeof saveDeliveryConfig === 'function') saveDeliveryConfig();
  if (typeof renderAdminDeliverySettings === 'function') renderAdminDeliverySettings();
};

// မြို့အမည် ရိုက်ရှာသည့်အခါ Filter လုပ်ပေးခြင်း
function onSearchCompanyTown(cIdx, query) {
  const comp = deliveryConfig.companies[cIdx];
  if (!comp || !comp.townDetails) return;

  const q = (query || '').toLowerCase().trim();
  const filtered = comp.townDetails.map((t, origIdx) => ({ ...t, origIdx })).filter(t => !q || t.name.toLowerCase().includes(q));
  const listEl = document.getElementById(`companyTownsList_${cIdx}`);
  if (!listEl) return;

  listEl.innerHTML = filtered.length === 0 ? `<div style="text-align: center; color: #64748b; font-size: 11px; padding: 12px;">ရှာမတွေ့ပါ</div>` :
    `<div style="display: flex; flex-direction: column; gap: 4px; padding: 4px 0;">` +
    filtered.map(t => `
      <div id="townRow_${cIdx}_${t.origIdx}" style="display: flex !important; flex-direction: row !important; flex-wrap: nowrap !important; align-items: center; background: rgba(15, 23, 42, 0.75); border: 1px solid #1e293b; padding: 6px 6px; border-radius: 4px; box-sizing: border-box; width: 100%; gap: 4px; touch-action: pan-y !important;">
        <span style="width: 26%; min-width: 0; font-size: 11px; font-weight: 600; color: #f8fafc; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left;">${t.name}</span>
        <span style="width: 20%; min-width: 0; font-size: 10.5px; font-weight: 600; color: #38bdf8; text-align: center; white-space: nowrap;">${Number(t.fee).toLocaleString()} Ks</span>
        <span style="width: 26%; min-width: 0; font-size: 10px; color: #94a3b8; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${t.duration}</span>
        <div style="width: 13%; display: flex; justify-content: center; flex-shrink: 0;">
          <span style="padding: 2px 4px; border-radius: 3px; font-size: 8.5px; font-weight: 600; white-space: nowrap; ${t.cod ? 'background: rgba(16,185,129,0.15); color: #10b981; border: 1px solid rgba(16,185,129,0.3);' : 'background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3);'}">
            ${t.cod ? 'COD' : 'Prepaid'}
          </span>
        </div>
        <div style="width: 15%; display: flex; gap: 3px; justify-content: flex-end; flex-shrink: 0;">
          <button type="button" onclick="quickEditTown(${cIdx}, ${t.origIdx}, event)" title="ပြင်ဆင်ရန်" style="background: rgba(2, 132, 199, 0.15); border: 1px solid rgba(2, 132, 199, 0.35); color: #38bdf8; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 10px;">
            <i class="fas fa-edit" style="pointer-events: none;"></i>
          </button>
          <button type="button" onclick="removeTownFromCompany(${cIdx}, ${t.origIdx}, event)" title="ဖျက်ရန်" style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #ef4444; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 10px;">
            <i class="fas fa-trash-alt" style="pointer-events: none;"></i>
          </button>
        </div>
      </div>
    `).join('') + `</div>`;
}

    function saveDeliveryConfig() {
  localStorage.setItem('tm_delivery_config', JSON.stringify(deliveryConfig));
  if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) (typeof database !== 'undefined' ? database : fbDb).ref('shop_delivery_config').set(deliveryConfig);
  if (typeof initTownshipDatalist === 'function') initTownshipDatalist();
  if (typeof window.tlmRefreshGroupedDeli === 'function') window.tlmRefreshGroupedDeli();
  if (typeof renderAdminDeliverySettings === 'function') renderAdminDeliverySettings();
  alert('✅ Deli အချက်အလက်များကို အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီခင်ဗျာ။');
}

    function exportProductsExcel() {
      const data = products.map(p => ({
        SKU: p.sku || '', Name: p.name, Category: Array.isArray(p.categories) && p.categories.length > 0 ? p.categories.join(', ') : (p.category || ''), SellingPrice: p.price,
        CostPrice: p.cost || 0, Stock: p.stock, Damaged: p.damaged || 0
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Products");
      XLSX.writeFile(wb, "Tolimoli_Products.xlsx");
    }

    function importProductsExcel(e) {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      const bridge=window.tlmLegacyAdminStatusUi,file=e.target.files[0];
      if(!bridge?.importCountRows||!file)return {ok:false,reason:'versioned_count_sheet_required'};
      return file.arrayBuffer().then(bytes=>{
        const wb=XLSX.read(new Uint8Array(bytes),{type:'array'});
        const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:null});
        return bridge.importCountRows(rows);
      });
    }
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(evt) {
        try {
          const data = new Uint8Array(evt.target.result);
          const wb = XLSX.read(data, { type: 'array' });
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
          if (rows && rows.length > 0) {
            rows.forEach(r => {
              const sku = r.SKU || ('TM-' + Math.floor(1000 + Math.random()*9000));
              const exist = products.find(p => p.sku === sku);
              if (exist) {
                exist.name = r.Name || exist.name;
                exist.price = Number(r.SellingPrice) || exist.price;
                exist.cost = Number(r.CostPrice) || exist.cost;
                exist.stock = Number(r.Stock) || exist.stock;
              } else {
                products.push({
                  id: 'p_' + Date.now() + Math.random(), sku: sku, name: r.Name || 'Product',
                  category: r.Category || 'တုန်စက်', price: Number(r.SellingPrice) || 0,
                  cost: Number(r.CostPrice) || 0,
          suppliers: String(r['Suppliers'] || r['suppliers'] || r['Shop'] || '').split(/[,|/]+/).map(s => s.trim()).filter(Boolean), stock: Number(r.Stock) || 0, damaged: 0,
                  image: 'logo.png', images: ['logo.png'], rating: 5.0
                });
              }
            });
            saveProducts();
            renderCatalog();
            renderAdminProducts();
            renderStockTable();
            alert('Excel မှ ကုန်ပစ္စည်း စာရင်းများကို အောင်မြင်စွာ တင်သွင်းပြီးပါပြီ!');
          }
        } catch(err) {
          alert('Excel ဖိုင် ဖတ်ရှုရာတွင် မှားယွင်းနေပါသည်');
        }
      };
      reader.readAsArrayBuffer(file);
    }

    function exportStockExcel() {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      const bridge=window.tlmLegacyAdminStatusUi;
      if(!bridge?.countTemplate)return {ok:false,reason:'test_bridge_missing'};
      return bridge.countTemplate().then(result=>{
        if(!result.ok)return result;
        const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(result.rows),'VersionedStockCount');
        XLSX.writeFile(wb,'Tolimoli_Test_Stock_Count.xlsx');return result;
      });
    }
      const data = products.map(p => ({
        SKU: p.sku || '', Name: p.name, Category: Array.isArray(p.categories) && p.categories.length > 0 ? p.categories.join(', ') : (p.category || ''), CurrentStock: p.stock,
        Damaged: p.damaged || 0, CostPrice: p.cost || 0, SellingPrice: p.price
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Inventory");
      XLSX.writeFile(wb, "Tolimoli_Stock_Report.xlsx");
    }

    function exportStockPDF() {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF();
      doc.setFontSize(14);
      doc.text("Tolimoli Myanmar - Inventory Stock Report", 14, 15);
      doc.setFontSize(10);
      doc.text("Export Date: " + new Date().toLocaleDateString(), 14, 22);

      let y = 32;
      doc.text("SKU | Name | Cat | Stock | Price", 14, y);
      y += 6;
      products.forEach(p => {
        if (y > 280) { doc.addPage(); y = 20; }
        doc.text(`${p.sku||'-'} | ${p.name.substring(0,18)} | ${p.stock} pcs | ${p.price} Ks`, 14, y);
        y += 7;
      });
      doc.save("Tolimoli_Stock_Report.pdf");
    }

    function exportOrdersExcel() {
      const targetList = Array.isArray(window._latestFilteredAdminOrders) ? window._latestFilteredAdminOrders : orders;
      const monthTag = (window._ordFilterMonth && window._ordFilterMonth !== 'all') ? `_${window._ordFilterMonth}` : '';
      const data = targetList.map((o, idx) => ({
        No: idx + 1,
        OrderID: o.id, Date: formatExactDateTime(o.date), Customer: o.customer,
        Phone: o.phone, Township: o.township || '', Address: o.address,
        DeliveryService: o.deliveryService || '', Payment: o.payment,
        TotalMMK: o.total, Status: o.status || 'Pending',
        CancelRemark: o.cancelRemark || ''
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Orders");
      XLSX.writeFile(wb, `Tolimoli_Orders${monthTag}.xlsx`);
    }

    function exportCustomersExcel() {
      const targetList = Array.isArray(window._latestAdminCustList) ? window._latestAdminCustList : [];
      const monthTag = (window._custFilterMonth && window._custFilterMonth !== 'all') ? `_${window._custFilterMonth}` : '';
      const data = targetList.map((c, idx) => ({
        No: idx + 1,
        CustomerName: c.name,
        Phone: c.phone,
        Township: c.township || '',
        Address: c.address,
        Type: c.isVip ? 'VIP' : (c.isNewInPeriod ? 'New' : 'Repeat'),
        FavoriteCategory: c.favCategory || '-',
        OrderCount: c.orderCount,
        TotalSpentMMK: c.totalSpent,
        AdminNote: c.adminNote || '',
        RiskFlag: c.isRiskFlagged ? 'COD Warning' : 'Normal',
        LastOrderDateTime: formatExactDateTime(c.lastDate)
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Customers");
      XLSX.writeFile(wb, `Customer_Directory${monthTag}.xlsx`);
    }

    function exportAnalyticsExcel() {
      let gross = 0, discountsTot = 0, refunds = 0;
      orders.forEach(o => {
        const tot = Number(o.total || 0);
        const st = String(o.status || '');
        gross += tot;
        discountsTot += Number(o.discountAmount || 0);
        if (st.includes('Returned') || st.includes('Cancelled') || st.includes('ပယ်ဖျက်')) {
          refunds += tot;
        }
      });
      const data = [
        { Metric: "Gross Sales", Amount: gross },
        { Metric: "Refunds", Amount: refunds },
        { Metric: "Discounts", Amount: discountsTot },
        { Metric: "Net Sales", Amount: gross - refunds - discountsTot }
      ];
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Financial_Report");
      XLSX.writeFile(wb, "Sales_Analytics_Report.xlsx");
    }

    function saveCentralSettings() {
      botConfig.tgToken = document.getElementById('cfgTgBotToken').value.trim();
      botConfig.tgChatId = document.getElementById('cfgTgChatId').value.trim();
      botConfig.imgbbKey = document.getElementById('cfgImgbbApiKey').value.trim();
      botConfig.ownerPhone = document.getElementById('cfgOwnerPhone').value.trim() || '09000000000';
      botConfig.kpayPhone = document.getElementById('cfgKpayPhone').value.trim() || '09000000000';
      botConfig.kpayName = document.getElementById('cfgKpayName').value.trim() || 'TEST ONLY - DO NOT PAY';
      botConfig.wavePhone = document.getElementById('cfgWavePhone').value.trim() || '09000000000';
      botConfig.waveName = document.getElementById('cfgWaveName').value.trim() || 'TEST ONLY - DO NOT PAY';
      botConfig.promoText = document.getElementById('cfgPromoText').value.trim();
      botConfig.promoEnable = document.getElementById('cfgPromoEnable').checked;
      botConfig.minOrderAmount = Number(document.getElementById('cfgMinOrderAmount')?.value) || 0;
      botConfig.newsTitle = document.getElementById('cfgNewsTitle')?.value.trim() || '';
      botConfig.newsBody = document.getElementById('cfgNewsBody')?.value.trim() || '';
      botConfig.newsEnable = document.getElementById('cfgNewsEnable')?.checked;
      const trustBox = document.getElementById('cfgTrustItems');
      if (trustBox && trustBox.dataset.ready === '1' && typeof window.tlmReadTrustEditor === 'function') {
        const trustData = window.tlmReadTrustEditor();
        botConfig.trustEnable = trustData.trustEnable;
        botConfig.trustItems = trustData.trustItems;
      }
      const stockModeVal = document.getElementById('cfgStockOutMode')?.value || 'hide';
  botConfig.stockOutMode = stockModeVal;
  botConfig.autoHideOutOfStock = (stockModeVal === 'hide');

      localStorage.setItem('tm_bot_config', JSON.stringify(botConfig));
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) (typeof database !== 'undefined' ? database : fbDb).ref('shop_bot_config').set(botConfig);
      
      saveDeliveryConfig();
      applyCentralSettingsUI();
      alert('Settings အားလုံးနှင့် Delivery အချက်အလက်များ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ!');
    }

    function applyCentralSettingsUI() {
      if (typeof window.tlmRenderPromoBanner === 'function') {
        window.tlmRenderPromoBanner();
      } else {
        const bar = document.getElementById('promoBannerBar');
        const txt = document.getElementById('promoBannerText');
        if (bar && txt) {
          if (botConfig.promoEnable && botConfig.promoText) {
            txt.textContent = botConfig.promoText;
            bar.title = botConfig.promoText;
            bar.style.display = 'block';
          } else {
            bar.title = '';
            bar.style.display = 'none';
          }
        }
      }
      if (typeof window.tlmRenderTrustBar === 'function') window.tlmRenderTrustBar();
      const kP = document.getElementById('dispKpayPhone'); if (kP) kP.textContent = botConfig.kpayPhone;
      const kN = document.getElementById('dispKpayName'); if (kN) kN.textContent = botConfig.kpayName;
      const wP = document.getElementById('dispWavePhone'); if (wP) wP.textContent = botConfig.wavePhone;
      const wN = document.getElementById('dispWaveName'); if (wN) wN.textContent = botConfig.waveName;
    }

    async function changeAdminPinWithVerification() {
      let cur = localStorage.getItem('tm_admin_pin');
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
        try {
          const snap = await (typeof database !== 'undefined' ? database : fbDb).ref('shop_admin_pin').once('value');
          if (snap.val()) cur = String(snap.val()).trim();
        } catch(e) {}
      }
      if (!cur) return alert('လက်ရှိ PIN အချက်အလက် မတွေ့ရှိပါ။ ကျေးဇူးပြု၍ Admin PIN ဖြင့် အရင် Log in ဝင်ပေးပါ။');

      const o = document.getElementById('cfgOldPin').value.trim();
      const n = document.getElementById('cfgNewPin').value.trim();
      if (o !== cur) return alert('လက်ရှိ PIN မှားယွင်းနေပါသည်');
      if (!n || n.length < 4) return alert('PIN အသစ် အနည်းဆုံး ၄ လုံး ရိုက်ထည့်ပါ');
      
      if (typeof window.setAdminPin === 'function') {
        window.setAdminPin(n, true);
      } else {
        localStorage.setItem('tm_admin_pin', n);
        try { sessionStorage.setItem('tlm_verified_pin', n); } catch(_) {}
      }
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
        await (typeof database !== 'undefined' ? database : fbDb).ref('shop_admin_pin').set(n);
      }
      alert('Admin PIN အောင်မြင်စွာ ပြောင်းလဲပြီးပါပြီ (ဖုန်းအားလုံး Sync ဖြစ်သွားပါပြီ)');
      document.getElementById('cfgOldPin').value = '';
      document.getElementById('cfgNewPin').value = '';
    }

    // openModal moved to js/app-core.js


// === ADMIN MODULE: Admin Live Chat Inbox & Auto-Reply Rules ===
// 3. ADMIN LIVE CHAT INBOX CONTROLLER
    // =========================================================================
    let adminChatFilterMode = 'active'; // 'active' or 'done'
    const _adminChatMsgsBySession = {};

    function _renderFilteredChatSessionsFromVal(val) {
      const container = document.getElementById('adminChatSessionsListContainer');
      if (!container) return;

      const parentBox = container.parentElement;
      if (parentBox) {
        parentBox.style.display = 'flex';
        parentBox.style.flexDirection = 'column';
        parentBox.style.justifyContent = 'flex-start';
        parentBox.style.alignSelf = 'stretch';
        parentBox.style.height = '100%';
        parentBox.style.minHeight = '0';
        parentBox.style.gap = '8px';
        if (parentBox.parentElement && window.innerWidth > 768) {
          parentBox.parentElement.style.alignItems = 'stretch';
        }
        if (!parentBox.dataset.tabWired) {
          parentBox.dataset.tabWired = '1';
         parentBox.querySelectorAll('button').forEach(b => {
            const txt = (b.textContent || '').trim();
            if (txt.includes('Active')) {
              b.id = 'adminChatTabActive';
              b.removeAttribute('onclick');
              b.onclick = (e) => { e.preventDefault(); setAdminChatFilter('active'); };
            }
            if (txt.includes('Done')) {
              b.id = 'adminChatTabDone';
              b.removeAttribute('onclick');
              b.onclick = (e) => { e.preventDefault(); setAdminChatFilter('done'); };
            }
          });
        }
      }

      const btnAct = document.getElementById('adminChatTabActive');
      const btnDone = document.getElementById('adminChatTabDone');
      if (btnAct && btnDone) {
        btnAct.style.opacity = adminChatFilterMode === 'active' ? '1' : '0.55';
        btnDone.style.opacity = adminChatFilterMode === 'done' ? '1' : '0.55';
        btnAct.style.height = '32px';
        btnDone.style.height = '32px';
        if (btnAct.parentElement) {
          btnAct.parentElement.style.flexShrink = '0';
          btnAct.parentElement.style.marginBottom = '0';
        }
      }

      container.style.flex = '1';
      container.style.height = '100%';
      container.style.overflowY = 'auto';
      container.style.marginTop = '0';

      if (!val || typeof val !== 'object') {
        container.innerHTML = '<p style="color:var(--text-muted); font-size:0.75rem; text-align:center;">လက်ရှိ စကားဝိုင်း မရှိသေးပါ။</p>';
        return;
      }

      const entries = Object.entries(val).filter(([k, d]) => {
        if (!d || !(d.messages || d.lastMessage)) return false;
        const st = d.status || 'active';
        return adminChatFilterMode === 'done' ? st === 'done' : st !== 'done';
      }).sort((a, b) => (b[1].lastUpdate || 0) - (a[1].lastUpdate || 0));

      if (!entries.length) {
        container.innerHTML = `<p style="color:var(--text-muted); font-size:0.75rem; text-align:center; padding:12px 0;">${adminChatFilterMode === 'done' ? 'ပြီးစီးပြီးသော (Done) စကားဝိုင်း မရှိသေးပါ။' : 'လက်ရှိ (Active) စကားဝိုင်း မရှိသေးပါ။'}</p>`;
        return;
      }

      container.innerHTML = entries.map(([sId, data]) => {
        const isAct = adminActiveSelectedSession === sId;
        const lastMsg = data.lastMessage || 'မေးမြန်းမှု';
        const rowBg = isAct ? 'rgba(0,255,136,0.15)' : 'rgba(255,255,255,0.04)';
        const rowBorder = isAct ? '#00ff88' : '#334155';
        const titleColor = isAct ? '#00ff88' : 'var(--gold)';
        return `<div data-chat-session="${sId}" onclick="selectAdminChatSession('${sId}')" style="background:${rowBg}; border:1px solid ${rowBorder}; border-radius:8px; padding:8px; margin-bottom:6px; cursor:pointer;"><div style="display:flex; justify-content:space-between; align-items:center;"><b data-chat-title style="color:${titleColor}; font-size:11.5px;">${sId}</b><button onclick="event.stopPropagation(); deleteAdminChatSession('${sId}')" style="background:none; border:none; color:#f87171; font-size:11px; cursor:pointer; padding:0 2px;">×</button></div><div style="color:#cbd5e1; font-size:10.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:3px;">${lastMsg}</div></div>`;
      }).join('');
    }

    function setAdminChatFilter(mode) {
      adminChatFilterMode = mode;
      if (_adminChatsCache && Object.keys(_adminChatsCache).length) {
        _renderFilteredChatSessionsFromVal(_adminChatsCache);
      } else {
        renderAdminChatSessionsList();
      }
    }

    function toggleAdminChatStatus(sessionId, newStatus) {
      if(location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyPrivateChatUi?.status(sessionId,newStatus==='done'?'closed':'open');
      if (typeof fbDb === 'undefined' || !sessionId) return;
      (typeof database !== 'undefined' ? database : fbDb).ref(`support_chats/${sessionId}/status`).set(newStatus);
      selectAdminChatSession(sessionId);
    }

    function backToAdminChatListMobile() {
      adminActiveSelectedSession = null;
      const listPane = document.getElementById('adminChatSessionsListContainer');
      const convPane = document.getElementById('adminChatConversationPane');
      const gridWrap = listPane ? listPane.parentElement : null;
      if (gridWrap && window.innerWidth <= 768) {
        gridWrap.style.display = 'block';
        gridWrap.style.height = 'auto';
      }
      if (listPane) listPane.style.display = 'block';
      if (convPane && window.innerWidth <= 768) convPane.style.display = 'none';
    }

    function selectAdminChatSession(sessionId) {
      adminActiveSelectedSession = sessionId;
      const cachedSession = (typeof _adminChatsCache === 'object' && _adminChatsCache && _adminChatsCache[sessionId]) ? _adminChatsCache[sessionId] : null;
      const listWrap = document.getElementById('adminChatSessionsListContainer');
      if (listWrap) {
        listWrap.querySelectorAll('[data-chat-session]').forEach(el => {
          const active = el.getAttribute('data-chat-session') === sessionId;
          el.style.background = active ? 'rgba(0,255,136,0.15)' : 'rgba(255,255,255,0.04)';
          el.style.borderColor = active ? '#00ff88' : '#334155';
          const titleEl = el.querySelector('[data-chat-title]');
          if (titleEl) titleEl.style.color = active ? '#00ff88' : 'var(--gold)';
        });
      }

      const listPane = document.getElementById('adminChatSessionsListContainer');
      const convPane = document.getElementById('adminChatConversationPane');
      const gridWrap = listPane ? listPane.parentElement : null;
      const header = document.getElementById('adminActiveChatHeader');
      const replyBar = document.getElementById('adminChatReplyBar');
      const msgsBox = document.getElementById('adminActiveChatMessages');

      const isMobileView = window.innerWidth <= 768;
      if (isMobileView) {
        if (gridWrap) {
          gridWrap.style.display = 'block';
          gridWrap.style.height = 'auto';
        }
        if (listPane) listPane.style.display = 'none';
        } else {
        if (gridWrap) {
          gridWrap.style.display = 'grid';
          gridWrap.style.height = '62vh';
        }
        if (listPane) {
          listPane.style.display = 'flex';
          listPane.style.flexDirection = 'column';
          listPane.style.justifyContent = 'flex-start';
          listPane.style.height = '100%';
          listPane.style.alignSelf = 'stretch';
        }
        if (convPane) convPane.style.display = 'flex';
      }

      if (header) {
        const isDone = cachedSession ? cachedSession.status === 'done' : false;
        const backBtn = isMobileView
          ? `<button type="button" onclick="backToAdminChatListMobile()" style="background:rgba(255,255,255,0.1); color:#fff; border:none; border-radius:6px; padding:4px 8px; font-size:11px; cursor:pointer;"><i class="fas fa-arrow-left"></i></button>`
          : '';
        const toggleBtn = isDone
          ? `<button type="button" onclick="toggleAdminChatStatus('${sessionId}', 'active')" style="background:#10b981; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-size:10.5px; font-weight:600; cursor:pointer; white-space:nowrap; flex-shrink:0;">Active ပြန်လုပ်မည်</button>`
          : `<button type="button" onclick="toggleAdminChatStatus('${sessionId}', 'done')" style="background:#ea580c; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-size:10.5px; font-weight:600; cursor:pointer; white-space:nowrap; flex-shrink:0;">Done ပြီးစီး</button>`;
        header.style.display = 'flex';
        header.style.alignItems = 'center';
        header.style.gap = '6px';
        header.style.flexWrap = 'wrap';
        header.innerHTML = `${backBtn}<span style="display:inline-flex; align-items:center; gap:4px;"><i class="fas fa-user-circle"></i> <b>${sessionId}</b></span><span style="margin-left:auto;">${toggleBtn}</span>`;
      }
      if (replyBar) {
        replyBar.style.display = 'flex';
        replyBar.style.marginTop = 'auto';
        replyBar.style.paddingTop = '6px';
      }
      if (msgsBox) {
        msgsBox.style.minHeight = isMobileView ? '230px' : '220px';
        msgsBox.style.maxHeight = isMobileView ? '44vh' : '340px';
      }
      if (!msgsBox || typeof fbDb === 'undefined') return;

      const renderChatMsgsFromObj = (val) => {
        if (adminActiveSelectedSession !== sessionId) return;
        let msgItems = [];
        if (Array.isArray(val)) {
          msgItems = val.filter(Boolean);
        } else if (val && typeof val === 'object') {
          msgItems = Object.entries(val)
            .sort((a, b) => {
              const ta = Number(a[1]?.timestamp || a[1]?.createdAt || a[1]?.ts || 0);
              const tb = Number(b[1]?.timestamp || b[1]?.createdAt || b[1]?.ts || 0);
              if (ta && tb && ta !== tb) return ta - tb;
              return String(a[0]).localeCompare(String(b[0]));
            })
            .map(([, m]) => m)
            .filter(m => m && typeof m === 'object');
        }

        if (!msgItems.length) {
          const liveSess = (_adminChatsCache && _adminChatsCache[sessionId]) || cachedSession;
          const fallbackText = liveSess && liveSess.lastMessage ? String(liveSess.lastMessage) : '';
          if (fallbackText) {
            const isAdm = fallbackText.startsWith('Admin:');
            const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
            msgsBox.innerHTML = `<div style="align-self:${isAdm ? 'flex-end' : 'flex-start'}; background:${isAdm ? 'linear-gradient(135deg,#1e3a8a,#1d4ed8)' : 'rgba(255,255,255,0.08)'}; color:#fff; padding:7px 10px; border-radius:10px; max-width:82%; font-size:12px; line-height:1.45;">
              <b style="font-size:9.5px; color:${isAdm ? '#fde047' : '#38bdf8'}; display:block; margin-bottom:2px;">${isAdm ? 'Admin' : 'Customer'}</b>
              <span>${esc(fallbackText.replace(/^Admin:\s*/, ''))}</span>
            </div>`;
          } else {
            msgsBox.innerHTML = '<p style="color:var(--text-muted); font-size:0.75rem; text-align:center; margin-top:20px;">စကားပြောထားခြင်း မရှိသေးပါ</p>';
          }
          return;
        }

        const list = msgItems.length > 60 ? msgItems.slice(-60) : msgItems;
        const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
        msgsBox.innerHTML = list.map(m => {
          const isAdmin = m.sender === 'admin';
          let media = '';
          const safeUrl = esc(m.mediaUrl || '');
          if (m.mediaUrl) {
            if (m.mediaType === 'audio' || String(m.mediaUrl).includes('file_id=') || String(m.mediaUrl).startsWith('data:audio')) {
              media = `<div style="margin-top:6px;"><audio controls preload="none" src="${safeUrl}" style="height:36px; max-width:210px;"></audio></div>`;
            } else if (m.mediaType === 'video') {
              media = `<video controls preload="metadata" src="${safeUrl}" style="max-width:180px; max-height:180px; border-radius:6px; margin-top:4px;"></video>`;
            } else {
              media = `<img loading="lazy" src="${safeUrl}" onclick="openAdminChatPhotoZoom(this.src)" style="max-width:180px; max-height:180px; border-radius:6px; margin-top:4px; cursor:zoom-in;">`;
            }
          }
          return `<div style="align-self:${isAdmin ? 'flex-end' : 'flex-start'}; background:${isAdmin ? 'linear-gradient(135deg,#1e3a8a,#1d4ed8)' : 'rgba(255,255,255,0.08)'}; color:#fff; padding:7px 10px; border-radius:10px; max-width:82%; font-size:12px; line-height:1.45;">
            <b style="font-size:9.5px; color:${isAdmin ? '#fde047' : '#38bdf8'}; display:block; margin-bottom:2px;">${isAdmin ? 'Admin' : 'Customer'}</b>
            ${m.text ? `<span>${esc(m.text)}</span>` : ''}
            ${media}
            <span style="font-size:9px; opacity:0.6; display:block; text-align:right; margin-top:3px;">${esc(m.timeStr || '')}</span>
          </div>`;
        }).join('');
        msgsBox.scrollTop = msgsBox.scrollHeight;
      };

      if(location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
        window.tlmLegacyPrivateChatUi?.view(sessionId).then(r=>{if(r.ok&&adminActiveSelectedSession===sessionId)window.tlmLegacyPrivateChatUi.render(document,msgsBox,r.rows,sessionId);});return;
      }
      window._renderActiveChatMsgs = renderChatMsgsFromObj;
      const latestSess = (_adminChatsCache && _adminChatsCache[sessionId]) || cachedSession;
      const initialMsgs = (latestSess && latestSess.messages) || _adminChatMsgsBySession[sessionId] || null;
      renderChatMsgsFromObj(initialMsgs);

      if (!initialMsgs) {
        (typeof database !== 'undefined' ? database : fbDb).ref(`support_chats/${sessionId}`).once('value', snap => {
          const sVal = snap.val();
          if (sVal) {
            if (!_adminChatsCache || typeof _adminChatsCache !== 'object') _adminChatsCache = {};
            _adminChatsCache[sessionId] = sVal;
            if (sVal.messages) {
              _adminChatMsgsBySession[sessionId] = sVal.messages;
              renderChatMsgsFromObj(sVal.messages);
            }
          }
        });
      }
    }
    function openAdminChatPhotoZoom(src) {
      let ov = document.getElementById('adminChatPhotoZoomOverlay');
      if (!ov) {
        ov = document.createElement('div');
        ov.id = 'adminChatPhotoZoomOverlay';
        ov.onclick = (e) => { if (e.target === ov) ov.style.display = 'none'; };
        ov.innerHTML = `<div style="background:#0f172a; border:1px solid rgba(255,255,255,0.2); border-radius:12px; padding:12px; max-width:92vw; max-height:90vh; display:flex; flex-direction:column; gap:10px; box-shadow:0 20px 60px rgba(0,0,0,0.9);">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:20px;">
            <span style="color:#fff; font-weight:600; font-size:14px;">🖼️ ဝယ်သူပို့ထားသော ဓာတ်ပုံ</span>
            <button type="button" onclick="document.getElementById('adminChatPhotoZoomOverlay').style.display='none'" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:5px 12px; cursor:pointer; font-weight:bold;">✕ ပိတ်မည်</button>
          </div>
          <div style="display:flex; justify-content:center; align-items:center; overflow:auto;">
            <img id="adminChatPhotoZoomImg" src="" style="max-width:86vw; max-height:76vh; object-fit:contain; border-radius:8px;">
          </div>
        </div>`;
        document.body.appendChild(ov);
      }
      const imgEl = document.getElementById('adminChatPhotoZoomImg');
      if (imgEl) imgEl.src = src;
      ov.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.85); display:flex; justify-content:center; align-items:center; z-index:2147483647; padding:16px;';
    }

    function handleAdminChatMediaChosen(e) {
      const file = (e.target ?? e).files?.[0];
      if (!file) return;
      adminSelectedChatMediaFile = file;
      const bar = document.getElementById('adminChatMediaPreviewBar');
      const txt = document.getElementById('adminChatMediaFileName');
      if (bar && txt) {
        bar.style.display = 'flex';
        txt.innerText = `📎 ${file.type.startsWith('video') ? '🎥 ဗီဒီယို' : '📷 ဓာတ်ပုံ'}: ${file.name}`;
      }
    }

    function clearAdminChatMedia() {
      adminSelectedChatMediaFile = null;
      const fInp = document.getElementById('adminChatMediaFileInput');
      if (fInp) fInp.value = '';
      const bar = document.getElementById('adminChatMediaPreviewBar');
      if (bar) bar.style.display = 'none';
    }

    async function sendAdminLiveChatReply() {
      if(location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
        const input=document.getElementById('adminChatReplyInput'),text=input?.value?.trim()||'';if(!adminActiveSelectedSession||(!text&&!adminSelectedChatMediaFile))return;
        const ui=window.tlmLegacyPrivateChatUi,r=adminSelectedChatMediaFile?await ui?.postMedia(adminActiveSelectedSession,adminSelectedChatMediaFile,text):await ui?.post(adminActiveSelectedSession,text);
        if(!r?.ok)return alert('Test စာ/ဖိုင် မသိမ်းရသေးပါ။ မူလစာ/ဖိုင်ဖြင့် ပြန်စမ်းပါ');
        if(input)input.value='';clearAdminChatMedia();selectAdminChatSession(adminActiveSelectedSession);return;
      }
      if (!adminActiveSelectedSession) return alert('Chat ရွေးချယ်ပေးပါ');
      const input = document.getElementById('adminChatReplyInput');
      const text = input ? input.value.trim() : '';
      if (!text && !adminSelectedChatMediaFile) return;

      const btn = document.getElementById('btnAdminSendChat');
      if (btn) btn.disabled = true;

      let mediaUrl = '';
      let mType = '';
      if (adminSelectedChatMediaFile) {
        mType = adminSelectedChatMediaFile.type.startsWith('video') ? 'video' : 'image';
        if (mType === 'image') mediaUrl = await uploadToImgBB(adminSelectedChatMediaFile);
        else mediaUrl = await readFileAsBase64(adminSelectedChatMediaFile);
      }

      const msgObj = {
        sender: 'admin',
        text: text,
        mediaUrl: mediaUrl,
        mediaType: mType,
        timestamp: Date.now(),
        timeStr: formatExactDateTime(new Date())
      };

      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
        (typeof database !== 'undefined' ? database : fbDb).ref(`support_chats/${adminActiveSelectedSession}/messages`).push(msgObj);
        (typeof database !== 'undefined' ? database : fbDb).ref(`support_chats/${adminActiveSelectedSession}/lastUpdate`).set(Date.now());
        (typeof database !== 'undefined' ? database : fbDb).ref(`support_chats/${adminActiveSelectedSession}/lastMessage`).set(`Admin: ${text || (mType === 'video' ? '🎥 ဗီဒီယို' : '📷 ဓာတ်ပုံ')}`);

        (typeof database !== 'undefined' ? database : fbDb).ref(`support_chats/${adminActiveSelectedSession}/telegramThreadId`).once('value', snap => {
          const tId = snap.val() || localStorage.getItem('tm_tg_topic_' + adminActiveSelectedSession);
          const adminMsg = `👑 <b>[ဆိုင်ရှင် / Admin ပြန်ကြားချက်]</b>\n` +
            `💬 <b>စာသား:</b> ${text || '(မီဒီယာဖိုင်)'}\n` +
            (mediaUrl ? `📎 <b>ဖိုင်:</b> <a href="${mediaUrl}">မီဒီယာကြည့်ရန် နှိပ်ပါ</a>` : '');

          fetch('/api/telegram-webhook', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'sendLiveChat',
              messageText: adminMsg,
              topicId: tId || null
            })
          }).catch(e => console.warn('Admin Telegram Reply error:', e));
        });
      }

      clearAdminChatMedia();
      if (input) input.value = '';
      if (btn) btn.disabled = false;
    }

    // =========================================================================
    // 4. DATABASE-DRIVEN AUTO REPLY BOT MANAGER
    // =========================================================================
    function renderAdminBotConfigUI() {
      // FAQ chips list in Admin Tab
      const cBox = document.getElementById('adminFaqChipsListContainer');
      if (cBox) {
        cBox.innerHTML = faqChipsList.map((f, i) => `
          <div style="background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:6px; padding:6px 8px; margin-bottom:4px; display:flex; justify-content:space-between; align-items:center; font-size:11px;">
            <div>
              <b style="color:var(--gold);">${f.title}</b>
              <div style="color:#cbd5e1; font-size:10px; margin-top:2px;">${f.answer}</div>
            </div>
            <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="deleteFaqChipConfig(${i})">ဖျက်မည်</button>
          </div>
        `).join('');
      }

      // Keyword rules list in Admin Tab
      const kBox = document.getElementById('adminKeywordRulesListContainer');
      if (kBox) {
        kBox.innerHTML = keywordRulesList.map((k, i) => `
          <div style="background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:6px; padding:6px 8px; margin-bottom:4px; display:flex; justify-content:space-between; align-items:center; font-size:11px;">
            <div>
              <b style="color:#00ff88;">သော့ချက်စကားလုံး: "${k.key}"</b>
              <div style="color:#cbd5e1; font-size:10px; margin-top:2px;">${k.answer}</div>
            </div>
            <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="deleteKeywordRuleConfig(${i})">ဖျက်မည်</button>
          </div>
        `).join('');
      }

      renderDynamicFaqChips();
    }

    function addNewFaqChipConfig() {
      const t = document.getElementById('newFaqBtnTitle').value.trim();
      const a = document.getElementById('newFaqAnswer').value.trim();
      if (!t || !a) return alert('ခလုတ်အမည်နှင့် အဖြေ ဖြည့်သွင်းပါ');

      faqChipsList.push({ id: 'f_' + Date.now(), title: t, answer: a });
      saveBotConfigRules();
      document.getElementById('newFaqBtnTitle').value = '';
      document.getElementById('newFaqAnswer').value = '';
      renderAdminBotConfigUI();
        renderAdminStationTypesUI();
      renderAdminStationsDirectory();
      alert('FAQ Chip အသစ် အောင်မြင်စွာ ထည့်ပြီးပါပြီ!');
    }

    function deleteFaqChipConfig(i) {
      if (confirm('ဤ FAQ Chip ကို ဖျက်ရန် သေချာပါသလား?')) {
        faqChipsList.splice(i, 1);
        saveBotConfigRules();
        renderAdminBotConfigUI();
        renderAdminStationTypesUI();
      renderAdminStationsDirectory();
      }
    }

    function addNewKeywordReplyRule() {
      const k = document.getElementById('newKeywordRuleKey').value.trim();
      const a = document.getElementById('newKeywordRuleAns').value.trim();
      if (!k || !a) return alert('သော့ချက်စကားလုံးနှင့် အဖြေ ဖြည့်သွင်းပါ');

      keywordRulesList.push({ id: 'k_' + Date.now(), key: k, answer: a });
      saveBotConfigRules();
      document.getElementById('newKeywordRuleKey').value = '';
      document.getElementById('newKeywordRuleAns').value = '';
      renderAdminBotConfigUI();
        renderAdminStationTypesUI();
      renderAdminStationsDirectory();
      alert('Keyword Rule အသစ် အောင်မြင်စွာ ထည့်ပြီးပါပြီ!');
    }

    function deleteKeywordRuleConfig(i) {
      if (confirm('ဤ Keyword Rule ကို ဖျက်ရန် သေချာပါသလား?')) {
        keywordRulesList.splice(i, 1);
        saveBotConfigRules();
        renderAdminBotConfigUI();
        renderAdminStationTypesUI();
      renderAdminStationsDirectory();
      }
    }

    function saveBotConfigRules() {
      localStorage.setItem('tm_faq_chips', JSON.stringify(faqChipsList));
      localStorage.setItem('tm_keyword_rules', JSON.stringify(keywordRulesList));
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
        (typeof database !== 'undefined' ? database : fbDb).ref('shop_bot_faq_chips').set(faqChipsList);
        (typeof database !== 'undefined' ? database : fbDb).ref('shop_bot_keyword_rules').set(keywordRulesList);
      }
    }

    // =========================================================================
    // 5. CUSTOMER ORDER TRACKING NOTIFICATIONS
    // =========================================================================
    function notifyCustomerOrderStatusChange(order) {
      if (!order) return;
      // Record in Firebase for user realtime tracking
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
        (typeof database !== 'undefined' ? database : fbDb).ref(`order_updates/${order.id}`).set({
          orderId: order.id,
          status: order.status || '',
          voucherNo: order.voucherNo || '',
          busLine: order.busLineName || '',
          date: Date.now()
        });
      }
    }

    function checkCustomerOrderUpdatesOnLoad() {
      if (typeof fbDb === 'undefined') return;
      const mySavedOrders = orders.map(o => o.id);
      if (mySavedOrders.length === 0) return;

      mySavedOrders.forEach(oId => {
        (typeof database !== 'undefined' ? database : fbDb).ref(`order_updates/${oId}`).on('value', snap => {
          const val = snap.val();
          if (val) {
            const lastNotifiedKey = 'tm_notified_status_' + oId;
            const prevNotified = localStorage.getItem(lastNotifiedKey);
            if (prevNotified !== val.status) {
              localStorage.setItem(lastNotifiedKey, val.status);
              showVisualNotificationToast('📦 အော်ဒါအခြေအနေ အသိပေးချက်', `အော်ဒါ [${oId}] ၏ အခြေအနေမှာ: "${val.status}" သို့ ပြောင်းလဲသွားပါပြီ!`, 'fa-truck-loading');
            }
          }
        });
      });
    }

    // =========================================================================
    // 6. ENHANCED COMMUNITY FORUM WITH COMMENTS/REPLIES & MEDIA
    // =========================================================================
    var isAutoApproveCommunity = localStorage.getItem('tm_auto_approve_comm') === 'true';

    function toggleAutoApproveCommunity(val) {
      isAutoApproveCommunity = val;
      localStorage.setItem('tm_auto_approve_comm', val ? 'true' : 'false');
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) (typeof database !== 'undefined' ? database : fbDb).ref('shop_auto_approve_comm').set(val);
      showClipboardToast(val ? 'Auto-Approve ဖွင့်လိုက်ပါပြီ' : 'Admin စစ်ဆေးပြီးမှ ပြပါမည်');
    }

    async function submitCommunityPost() {
      const t = document.getElementById('commTopicInput').value.trim();
      const b = document.getElementById('commBodyInput').value.trim();
      const mFile = document.getElementById('commMediaFileInput')?.files[0];
      if (!t || !b) return alert('ခေါင်းစဉ်နှင့် အကြောင်းအရာ ဖြည့်သွင်းပါ');

      const btn = document.getElementById('btnSubmitCommPost');
      if (btn) btn.disabled = true;

      let mediaUrl = '';
      let mediaType = '';
      if (mFile) {
        mediaType = mFile.type.startsWith('video') ? 'video' : 'image';
        if (mediaType === 'image') mediaUrl = await uploadToImgBB(mFile);
        else mediaUrl = await readFileAsBase64(mFile);
      }

      const newPost = {
        id: 'cp_' + Date.now(),
        title: t,
        body: b,
        mediaUrl: mediaUrl,
        mediaType: mediaType,
        approved: isAutoApproveCommunity,
        date: 'ယခုလေးတင်',
        timestamp: Date.now(),
        replies: []
      };

      communityPosts.unshift(newPost);
      localStorage.setItem('tm_community_posts', JSON.stringify(communityPosts));
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) (typeof database !== 'undefined' ? database : fbDb).ref('shop_community_threads').set(communityPosts);

      document.getElementById('commTopicInput').value = '';
      document.getElementById('commBodyInput').value = '';
      if (document.getElementById('commMediaFileInput')) document.getElementById('commMediaFileInput').value = '';
      if (btn) btn.disabled = false;

      renderCommunityPostsUI();
      renderAdminCommunityPosts();
      alert(isAutoApproveCommunity ? 'ဆွေးနွေးချက် တင်ပြီးပါပြီ!' : 'ဆွေးနွေးချက် ပေးပို့ပြီးပါပြီ! Admin ဘက်မှ အတည်ပြုပြီးပါက ဖော်ပြပေးပါမည်ခင်ဗျာ။');
    }

    function renderCommunityPostsUI() {
      const box = document.getElementById('communityPostsContainer');
      const countLabel = document.getElementById('commTotalCountLabel');
      if (!box) return;

      const approved = communityPosts.filter(p => p.approved);
      if (countLabel) countLabel.innerText = `${approved.length} ခု`;

      if (approved.length === 0) {
        box.innerHTML = '<p style="color:var(--text-muted); font-size:0.75rem; text-align:center;">ဆွေးနွေးချက် မရှိသေးပါ</p>';
        return;
      }

      box.innerHTML = approved.map(p => {
        let mediaHtml = '';
        if (p.mediaUrl) {
          if (p.mediaType === 'video') mediaHtml = `<video controls src="${p.mediaUrl}" class="comm-media-preview" style="width:100%;"></video>`;
          else mediaHtml = `<a href="${p.mediaUrl}" target="_blank"><img src="${p.mediaUrl}" class="comm-media-preview" style="max-width:100%;"></a>`;
        }

        const replies = p.replies || [];
        let repliesHtml = replies.map(r => `
          <div style="background:rgba(255,255,255,0.04); border-radius:6px; padding:6px 8px; font-size:11px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <b style="color:${r.isAdmin ? 'var(--gold)' : '#38bdf8'}; font-size:10.5px;">${r.isAdmin ? '👑 Tolimoli Official / Admin' : r.author || 'Anonymous'}</b>
              <span style="font-size:9px; opacity:0.6;">${r.date || ''}</span>
            </div>
            <div style="color:#ddd; margin-top:2px;">${r.text}</div>
          </div>
        `).join('');

        return `
          <div style="background:rgba(255,255,255,0.03); border:1px solid #334155; border-radius:8px; padding:10px;">
            <div style="font-weight:700; color:var(--gold); font-size:0.82rem;">${p.title}</div>
            <div style="font-size:0.75rem; color:#cbd5e1; margin:4px 0;">${p.body}</div>
            ${mediaHtml}
            <div style="font-size:0.65rem; color:var(--text-muted); margin-top:4px;">📅 ${p.date} • Anonymous User</div>

            <!-- Replies / Comments Section -->
            <div class="comm-reply-box">
              <div style="font-size:10px; color:#38bdf8; font-weight:bold; margin-bottom:2px;"><i class="fas fa-reply"></i> အကြံပြုအဖြေများ (${replies.length}):</div>
              ${repliesHtml}
              <!-- Reply input -->
              <div style="display:flex; gap:4px; margin-top:4px;">
                <input type="text" id="commReplyInput_${p.id}" placeholder="အကြံပြုချက် / အဖြေ ရေးပါ..." style="flex:1; padding:4px 8px; font-size:10.5px; background:#0f172a; border:1px solid #334155; color:#fff; border-radius:4px; outline:none;">
                <button type="button" class="btn-secondary" onclick="submitCommunityReply('${p.id}', false)" style="padding:4px 8px; font-size:10px; background:#0284c7; color:#fff; border:none;">
                  ဖြေမည်
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    function submitCommunityReply(postId, isAdminReply = false) {
      const input = document.getElementById(`commReplyInput_${postId}`) || document.getElementById(`adminCommReplyInput_${postId}`);
      const text = input ? input.value.trim() : '';
      if (!text) return alert('အဖြေစာသား ရိုက်ထည့်ပါ');

      const post = communityPosts.find(x => x.id === postId);
      if (!post) return;
      if (!post.replies) post.replies = [];

      post.replies.push({
        id: 'rep_' + Date.now(),
        author: isAdminReply ? 'Tolimoli Admin' : 'User',
        isAdmin: isAdminReply,
        text: text,
        date: 'ယခုလေးတင်'
      });

      localStorage.setItem('tm_community_posts', JSON.stringify(communityPosts));
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) (typeof database !== 'undefined' ? database : fbDb).ref('shop_community_threads').set(communityPosts);

      if (input) input.value = '';
      renderCommunityPostsUI();
      renderAdminCommunityPosts();
      showClipboardToast('အဖြေ ပို့ပြီးပါပြီ!');
    }

    function renderAdminCommunityPosts() {
      const box = document.getElementById('adminCommunityPostsList');
      if (!box) return;
      if (!communityPosts || communityPosts.length === 0) {
        box.innerHTML = '<p style="color:var(--text-muted); font-size:0.8rem; text-align:center; padding:14px;">လက်ရှိ ဆွေးနွေးမှု ပို့စ်များ မရှိသေးပါ</p>';
        return;
      }
      box.innerHTML = communityPosts.map((p, i) => {
        const replies = p.replies || [];
        return `
          <div style="background:rgba(255,255,255,0.03); border:1px solid #334155; border-radius:6px; padding:8px; margin-bottom:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <b style="color:var(--gold); font-size:0.8rem;">${p.title}</b>
              <span style="font-size:0.68rem; color:${p.approved ? '#10b981' : '#f59e0b'}; font-weight:bold;">${p.approved ? 'Approved' : 'Pending Review'}</span>
            </div>
            <p style="font-size:0.72rem; color:#cbd5e1; margin:3px 0;">${p.body}</p>
            ${p.mediaUrl ? `<div style="font-size:10px; color:#38bdf8; margin:2px 0;">📎 Media: <a href="${p.mediaUrl}" target="_blank">ကြည့်ရှုရန်</a></div>` : ''}
            
            <!-- Admin Reply in Community -->
            <div style="display:flex; gap:4px; margin:6px 0;">
              <input type="text" id="adminCommReplyInput_${p.id}" placeholder="Admin အနေဖြင့် တရားဝင် အဖြေပေးရန်..." style="flex:1; padding:4px 8px; font-size:11px; background:#0f172a; border:1px solid var(--gold); color:#fff; border-radius:4px;">
              <button class="action-badge" style="background:linear-gradient(135deg, var(--gold), #b38914); color:#12091f; font-weight:bold;" onclick="submitCommunityReply('${p.id}', true)">
                Admin ဖြေမည်
              </button>
            </div>

            <div style="display:flex; gap:6px; justify-content:flex-end; margin-top:4px;">
              ${!p.approved ? `<button class="action-badge" style="background:#10b981; color:#fff;" onclick="communityPosts[${i}].approved = true; localStorage.setItem('tm_community_posts', JSON.stringify(communityPosts)); if(typeof fbDb!=='undefined') (typeof database !== 'undefined' ? database : fbDb).ref('shop_community_threads').set(communityPosts); renderAdminCommunityPosts(); renderCommunityPostsUI();">Approve ပြုမည်</button>` : ''}
              <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="communityPosts.splice(${i},1); localStorage.setItem('tm_community_posts', JSON.stringify(communityPosts)); if(typeof fbDb!=='undefined') (typeof database !== 'undefined' ? database : fbDb).ref('shop_community_threads').set(communityPosts); renderAdminCommunityPosts(); renderCommunityPostsUI();">Delete</button>
            </div>
          </div>
        `;
      }).join('');
    }
      // Community Posts Cloud Sync
    if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
      (typeof database !== 'undefined' ? database : fbDb).ref('shop_community_threads').on('value', snap => {
        const val = snap.val();
        if (val) {
          communityPosts = Array.isArray(val) ? val : Object.values(val);
          localStorage.setItem('tm_community_posts', JSON.stringify(communityPosts));
          if (typeof renderCommunityPostsUI === 'function') renderCommunityPostsUI();
          if (typeof renderAdminCommunityPosts === 'function') renderAdminCommunityPosts();
        }
      });
    }
    setTimeout(() => { if (typeof renderAdminCommunityPosts === 'function') renderAdminCommunityPosts(); }, 700);
    // =========================================================================
    // MASTER DELIVERY STATIONS & GATES DIRECTORY (ကားဂိတ်နှင့် ROYAL ရုံးခွဲများ)
    // =========================================================================

// === ADMIN MODULE: Admin Delivery Stations Directory ===
// DYNAMIC DELIVERY STATION TYPES (ADMIN စိတ်ကြိုက် အတိုး/အလျော့ ပြုလုပ်နိုင်သော စနစ်)
    var defaultStationTypes = [
      { id: 'bus', name: '🚌 အဝေးပြေးကားဂိတ်', prefix: 'ဂိတ်', badgeBg: '#f59e0b', badgeColor: '#000' },
      { id: 'royal', name: '🏢 Royal Express ရုံးခွဲ', prefix: 'Royal', badgeBg: '#ef4444', badgeColor: '#fff' },
      { id: 'deli', name: '🚚 အခြား Deli (MGL / Ninja / Speed စသည်)', prefix: 'Deli', badgeBg: '#10b981', badgeColor: '#fff' },
      { id: 'home', name: '🏠 အိမ်အရောက် Delivery ရုံးခွဲ', prefix: 'အိမ်အရောက်', badgeBg: '#38bdf8', badgeColor: '#000' }
    ];
    var stationTypes = defaultStationTypes;
    try {
      const sTypes = JSON.parse(localStorage.getItem('tm_station_types'));
      if (Array.isArray(sTypes) && sTypes.length > 0) stationTypes = sTypes;
    } catch(e) {}

    function renderAdminStationTypesUI() {
      const chipsBox = document.getElementById('adminStationTypesChipsContainer');
      const selectBox = document.getElementById('newStationTypeSelect');

      if (chipsBox) {
        chipsBox.innerHTML = stationTypes.map((t, idx) => `
          <span style="background:${t.badgeBg || '#334155'}; color:${t.badgeColor || '#fff'}; font-size:10px; font-weight:bold; padding:2px 8px; border-radius:12px; display:inline-flex; align-items:center; gap:5px; box-shadow:0 1px 4px rgba(0,0,0,0.4);">
            ${t.name} [Tag: ${t.prefix || t.id}]
            <i class="fas fa-times" onclick="deleteStationTypeConfig(${idx})" style="cursor:pointer; opacity:0.8; font-size:11px;" title="ဤအမျိုးအစား ဖျက်မည်"></i>
          </span>
        `).join('');
      }

      if (selectBox) {
        selectBox.innerHTML = stationTypes.map(t => `
          <option value="${t.id}">${t.name}</option>
        `).join('');
      }
    }

    function addNewStationTypeConfig() {
      const nameInput = document.getElementById('newCustomTypeTitle');
      const prefixInput = document.getElementById('newCustomTypePrefix');
      const name = nameInput ? nameInput.value.trim() : '';
      let prefix = prefixInput ? prefixInput.value.trim() : '';

      if (!name) return alert('ကျေးဇူးပြု၍ အမျိုးအစားအမည် ရိုက်ထည့်ပါခင်ဗျာ (ဥပမာ- 🚚 MGL Express)');
      if (!prefix) prefix = name.split(' ')[0] || 'Deli';

      const typeId = 'type_' + Date.now();
      const palette = ['#10b981', '#8b5cf6', '#ec4899', '#f59e0b', '#0284c7', '#14b8a6'];
      const badgeBg = palette[stationTypes.length % palette.length];

      stationTypes.push({
        id: typeId,
        name: name,
        prefix: prefix,
        badgeBg: badgeBg,
        badgeColor: '#ffffff'
      });

      saveStationTypesStorage();
      renderAdminStationTypesUI();
      populateStationSelectOptions();

      if (nameInput) nameInput.value = '';
      if (prefixInput) prefixInput.value = '';
      alert(`အမျိုးအစားသစ် [ ${name} ] ကို အောင်မြင်စွာ ထည့်သွင်းပြီးပါပြီခင်ဗျာ!`);
    }

    function deleteStationTypeConfig(idx) {
      if (stationTypes.length <= 1) return alert('အနည်းဆုံး အမျိုးအစား ၁ ခု ရှိရပါမည်ခင်ဗျာ');
      if (confirm(`အမျိုးအစား [ ${stationTypes[idx].name} ] ကို ဖျက်ရန် သေချာပါသလား?`)) {
        stationTypes.splice(idx, 1);
        saveStationTypesStorage();
        renderAdminStationTypesUI();
        populateStationSelectOptions();
        renderAdminStationTypesUI();
      renderAdminStationsDirectory();
      }
    }

    function saveStationTypesStorage() {
      localStorage.setItem('tm_station_types', JSON.stringify(stationTypes));
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) (typeof database !== 'undefined' ? database : fbDb).ref('shop_station_types').set(stationTypes);
    }

    function getStationTypeMeta(typeId) {
      const found = stationTypes.find(t => t.id === typeId);
      if (found) {
        return {
          label: found.prefix.toUpperCase(),
          badgeBg: found.badgeBg,
          badgeColor: found.badgeColor,
          prefix: found.prefix,
          name: found.name
        };
      }
      return { label: 'DELI', badgeBg: '#10b981', badgeColor: '#fff', prefix: 'Deli', name: 'Deli' };
    }

    var defaultDeliveryStations = [
      { id: 'st_1', type: 'bus', name: 'မန္တလာမင်း (မန္တလေးဂိတ်)', phone: '09420011223, 09970011223', address: 'မန္တလေး ကျွဲဆည်ကန် ကားကြီးဝင်း၊ အမှတ် (၃၅) ဂိတ်' },
      { id: 'st_2', type: 'bus', name: 'ရွှေမန္တလာ (နေပြည်တော်ဂိတ်)', phone: '09400123456', address: 'နေပြည်တော် ဘောဂသီရိ အဝေးပြေးကားဝင်း' },
      { id: 'st_3', type: 'bus', name: 'ဒို့ညီနောင် (တောင်ကြီးဂိတ်)', phone: '09250111222', address: 'တောင်ကြီး မြို့မကားကြီးဝင်း၊ အမှတ် (၁၅) ဂိတ်' },
      { id: 'st_4', type: 'royal', name: 'Royal Express (မန္တလေး ၇၃ လမ်းရုံး)', phone: '09777888999', address: '၇၃ လမ်း၊ ၃၁ x ၃၂ ကြား၊ မန္တလေးမြို့' },
      { id: 'st_5', type: 'royal', name: 'Royal Express (မုံရွာရုံးခွဲ)', phone: '09666555444', address: 'ဗိုလ်ချုပ်လမ်း၊ အမှတ် ၁၂ ရုံးခွဲ၊ မုံရွာမြို့' },
      { id: 'st_6', type: 'deli', name: 'MGL Express (မန္တလေးရုံးခွဲ)', phone: '09888999111', address: '၇၈ လမ်း၊ ၃၈ x ၃၉ ကြား၊ မန္တလေးမြို့' },
      { id: 'st_7', type: 'deli', name: 'Ninja Van (ရန်ကုန် Hub)', phone: '09111222333', address: 'လှိုင်သာယာ စက်မှုဇုန်၊ ရန်ကုန်မြို့' }
    ];
    var deliveryStations = defaultDeliveryStations;
    try {
      const sStations = JSON.parse(localStorage.getItem('tm_delivery_stations'));
      if (Array.isArray(sStations) && sStations.length > 0) deliveryStations = sStations;
    } catch(e) {}

    var editingStationIdx = null;

function renderAdminStationsDirectory() {
  const container = document.getElementById('adminStationsDirectoryListContainer');
  if (!container) return;

  // မိုဘိုင်းဖုန်းတွင် လက်ချောင်းဖြင့် အပေါ်အောက် လွတ်လပ်စွာ scroll ဆွဲနိုင်စေရန်
  container.style.cssText = "display: block !important; width: 100% !important; max-height: 280px !important; height: 280px !important; overflow-y: scroll !important; overflow-x: hidden !important; -webkit-overflow-scrolling: touch !important; touch-action: pan-y !important; box-sizing: border-box !important;";

  const searchVal = (document.getElementById('adminStationSearchInput')?.value || '').toLowerCase().trim();

  if (!Array.isArray(deliveryStations) || deliveryStations.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted); font-size:11px; text-align:center; padding:8px;">ဂိတ် / ရုံးခွဲ မရှိသေးပါ</p>';
    return;
  }

  // ရိုက်ရှာထားသော စာလုံးနှင့် ကိုက်ညီသည့် စာရင်းများကိုသာ Filter စစ်ထုတ်ခြင်း
  const filtered = deliveryStations.map((st, idx) => ({ ...st, originalIdx: idx })).filter(st => {
    const destStr = Array.isArray(st.destinations) ? st.destinations.join(' ') : (st.destinations || st.township || '');
    const constNameMatch = (st.name || '').toLowerCase().includes(searchVal);
    const constPhoneMatch = String(st.phone || '').toLowerCase().includes(searchVal);
    const constAddrMatch = (st.address || '').toLowerCase().includes(searchVal);
    const constTypeMatch = (st.type || '').toLowerCase().includes(searchVal);
    const constTownMatch = destStr.toLowerCase().includes(searchVal);
    return constNameMatch || constPhoneMatch || constAddrMatch || constTypeMatch || constTownMatch;
  });

  if (filtered.length === 0) {
    container.innerHTML = '<p style="color:#f87171; font-size:11px; text-align:center; padding:8px;">ရှာဖွေမှုနှင့် ကိုက်ညီသော ရုံးခွဲ/ဂိတ် မရှိပါ</p>';
    return;
  }

  container.innerHTML = filtered.map(st => {
    const isBus = st.type === 'bus' || !st.type;
    const badgeBg = isBus ? '#f59e0b' : '#ef4444';
    const badgeText = isBus ? 'BUS' : (st.type ? st.type.toUpperCase() : 'DELI');

    // ရောက်ရှိနိုင်သော မြို့များ စာရင်း ဖော်ထုတ်ခြင်း
    let destArr = [];
    if (Array.isArray(st.destinations) && st.destinations.length > 0) {
      destArr = st.destinations;
    } else if (Array.isArray(st.townships) && st.townships.length > 0) {
      destArr = st.townships;
    } else if (st.destinations || st.township) {
      destArr = String(st.destinations || st.township).split(/[,၊]/).map(s => s.trim()).filter(Boolean);
    }
    const destDisplay = destArr.join(', ');

    // ဖုန်းနံပါတ် ပြသခြင်း
    const phoneDisplay = Array.isArray(st.phone) ? st.phone.join(', ') : (st.phone || '-');

    return `
      <div style="background:rgba(255,255,255,0.03); border:1px solid #334155; border-radius:8px; padding:10px 12px; margin-bottom:8px !important; display:flex !important; flex-direction:row; justify-content:space-between; align-items:flex-start; gap:8px; width:100% !important; box-sizing:border-box !important;">
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap;">
            <span style="background:${badgeBg}; color:#000; font-size:9px; font-weight:800; padding:1px 5px; border-radius:4px;">${badgeText}</span>
            <span style="font-weight:700; color:#fff; font-size:12px;">${st.name || ''}</span>
          </div>
          
          <div style="font-size:11px; color:#10b981; margin-bottom:4px; display:flex; align-items:center; gap:5px;">
            <i class="fas fa-phone-alt" style="font-size:10px;"></i> <span>${phoneDisplay}</span>
          </div>

          ${destDisplay ? `
          <div style="font-size:10.5px; color:#38bdf8; margin-bottom:4px; line-height:1.4;">
            <i class="fas fa-map-marker-alt" style="font-size:10px; color:#38bdf8;"></i> 
            <span style="font-weight:600;">ရောက်ရှိနိုင်သောမြို့များ:</span> ${destDisplay}
          </div>` : ''}

          <div style="font-size:10.5px; color:#94a3b8; line-height:1.4;">
            <i class="fas fa-location-arrow" style="font-size:10px; color:#64748b;"></i> ${st.address || '-'}
          </div>
          ${(Number(st.deliFee) > 0 || st.deliNote) ? `
          <div style="font-size:10.5px; color:#fbbf24; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.25); border-radius:6px; padding:3px 8px; margin-top:4px; display:inline-flex; align-items:center; gap:5px; flex-wrap:wrap;">
            <i class="fas fa-coins"></i>
            ${Number(st.deliFee) > 0 ? `<strong>${Number(st.deliFee).toLocaleString()} Ks</strong>` : ''}
            ${st.deliNote ? `<span>${Number(st.deliFee) > 0 ? '• ' : ''}${st.deliNote}</span>` : ''}
          </div>` : ''}
        </div>

        <div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
          <button type="button" onclick="editDeliveryStation(${st.originalIdx})" style="background:#0284c7; color:#fff; border:none; border-radius:6px; padding:6px 10px; font-size:11px; cursor:pointer; display:flex; align-items:center; gap:4px;">
            <i class="fas fa-edit"></i> ပြင်
          </button>
          <button type="button" onclick="deleteDeliveryStation(${st.originalIdx})" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:6px 10px; font-size:11px; cursor:pointer;">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// ရုံးခွဲ / ကားဂိတ် အချက်အလက်များ Form ထဲသို့ ပြန်ထည့်ပေးခြင်း
function editDeliveryStation(idx) {
  const st = deliveryStations[idx];
  if (!st) return;

  editingStationIdx = idx;

  const typeSel = document.getElementById('newStationTypeSelect');
  if (typeSel && st.type) typeSel.value = st.type;

  const nameInp = document.getElementById('newStationNameInput');
  if (nameInp) nameInp.value = st.name || '';

  const addrInp = document.getElementById('newStationAddressInput');
  if (addrInp) addrInp.value = st.address || '';
  // ၂။ ရောက်ရှိနိုင်သော မြို့များ ပြန်ဖြည့်ခြင်း (အဟောင်း/အသစ် Data အားလုံးကို ရှာဖတ်ခြင်း)
  const townInp = document.getElementById('newStationTownship');
  if (townInp) {
    let destText = '';
    if (Array.isArray(st.destinations) && st.destinations.length > 0) {
      destText = st.destinations.join(', ');
    } else if (Array.isArray(st.townships) && st.townships.length > 0) {
      destText = st.townships.join(', ');
    } else {
      destText = st.destinations || st.township || st.destination || '';
    }
    townInp.value = destText;
  }

  // ၃။ ခရီးကြာချိန် ပြန်ဖြည့်ခြင်း
  const durInp = document.getElementById('newStationDuration');
  if (durInp) {
    durInp.value = st.duration || st.deliveryDays || st.estDays || '';
  }
  const feeInp = document.getElementById('newStationDeliFee');
  if (feeInp) feeInp.value = Number(st.deliFee) > 0 ? st.deliFee : '';
  const noteInp = document.getElementById('newStationDeliNote');
  if (noteInp) noteInp.value = st.deliNote || '';

  // ၄။ ဖုန်းနံပါတ်များ ပြန်လည်ပြသခြင်း
  let phones = [];
  if (Array.isArray(st.phone)) {
    phones = st.phone;
  } else if (st.phone) {
    phones = String(st.phone).split(/[,၊\n]/).map(p => p.trim()).filter(Boolean);
  }
  if (phones.length === 0) phones = [''];

  if (typeof stationPhoneList !== 'undefined') {
    stationPhoneList = phones;
  }

  const phoneBox = document.getElementById('stationPhoneInputsContainer');
  if (phoneBox) {
    phoneBox.innerHTML = '';
    phones.forEach((pVal, pIdx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex; gap:6px; align-items:center; margin-bottom:4px;';
      row.innerHTML = `
        <input type="text" class="station-phone-input" value="${pVal}" placeholder="09xxxxxxxxx" style="flex:1; padding:7px 10px; background:rgba(255,255,255,0.06); border:1px solid #334155; border-radius:6px; color:#fff; font-size:11px;">
        ${pIdx > 0 ? `<button type="button" onclick="this.parentElement.remove()" style="background:rgba(239,68,68,0.2); border:1px solid #ef4444; color:#ef4444; border-radius:6px; padding:6px 10px; cursor:pointer;"><i class="fas fa-trash-alt"></i></button>` : ''}
      `;
      phoneBox.appendChild(row);
    });
  } else {
    renderStationPhoneInputs();
  }

  const btnSave = document.getElementById('btnSaveStationSubmit');
  if (btnSave) {
    btnSave.innerHTML = '<i class="fas fa-sync-alt"></i> ပြင်ဆင်ချက် သိမ်းဆည်းမည်';
    btnSave.style.background = 'linear-gradient(135deg, #0284c7, #0369a1)';
    btnSave.style.color = '#fff';
  }
  const btnCancel = document.getElementById('btnCancelStationEdit');
  if (btnCancel) btnCancel.style.display = 'block';

  document.getElementById('newStationNameInput')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelStationEdit() {
  editingStationIdx = null;
  const nameInp = document.getElementById('newStationNameInput');
  if (nameInp) nameInp.value = '';
  const addrInp = document.getElementById('newStationAddressInput');
  if (addrInp) addrInp.value = '';
  const townInp = document.getElementById('newStationTownship');
  if (townInp) townInp.value = '';
  const durInp = document.getElementById('newStationDuration');
  if (durInp) durInp.value = '';
  const feeInp = document.getElementById('newStationDeliFee');
  if (feeInp) feeInp.value = '';
  const noteInp = document.getElementById('newStationDeliNote');
  if (noteInp) noteInp.value = '';

  const phoneBox = document.getElementById('stationPhoneInputsContainer');
  if (phoneBox) {
    phoneBox.innerHTML = `
      <div style="display: flex; gap: 6px; align-items: center;">
        <input type="text" class="station-phone-input" placeholder="09xxxxxxxxx" style="flex: 1; padding: 7px 10px; background: #1e293b; border: 1px solid #334155; color: #fff; border-radius: 6px; font-size: 11.5px; outline: none;">
      </div>
    `;
  }

  const btnSave = document.getElementById('btnSaveStationSubmit');
  if (btnSave) {
    btnSave.innerHTML = '<i class="fas fa-save"></i> ဂိတ် / ရုံးခွဲ စာရင်း သိမ်းဆည်းမည်';
    btnSave.style.background = '';
    btnSave.style.color = '';
  }
  const btnCancel = document.getElementById('btnCancelStationEdit');
  if (btnCancel) btnCancel.style.display = 'none';
}
  function addStationPhoneField(val = '') {
  const container = document.getElementById('stationPhoneInputsContainer');
  if (!container) return;

  const row = document.createElement('div');
  row.style.cssText = 'display: flex; gap: 6px; align-items: center;';
  row.innerHTML = `
    <input type="text" class="station-phone-input" value="${val}" placeholder="09xxxxxxxxx" style="flex: 1; padding: 7px 10px; background: #1e293b; border: 1px solid #334155; color: #fff; border-radius: 6px; font-size: 11.5px; outline: none;">
    <button type="button" onclick="this.parentElement.remove()" style="background: rgba(239, 68, 68, 0.2); border: 1px solid #ef4444; color: #ef4444; width: 30px; height: 30px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 12px;" title="ဖျက်မည်">
      <i class="fas fa-trash-alt"></i>
    </button>
  `;
  container.appendChild(row);
}
    function saveNewDeliveryStationFromAdmin() {
  const type = document.getElementById('newStationTypeSelect')?.value || 'bus';
  const name = document.getElementById('newStationNameInput')?.value.trim();
  const phoneInputs = Array.from(document.querySelectorAll('#stationPhoneInputsContainer .station-phone-input, .station-phone-input'));
const phone = phoneInputs.map(inp => inp.value.trim()).filter(Boolean).join(', ');
  const address = document.getElementById('newStationAddressInput')?.value.trim();
  
  // မြို့နယ်နှင့် ကြာချိန် အသစ်ဖတ်ယူခြင်း
    const township = document.getElementById('newStationTownship')?.value.trim() || '';
    const duration = document.getElementById('newStationDuration')?.value.trim() || '';
  const deliFee = Number(document.getElementById('newStationDeliFee')?.value || 0) || 0;
  const deliNote = document.getElementById('newStationDeliNote')?.value.trim() || '';
    // မြို့နယ်များကို ကော်မာ (သို့မဟုတ်) ပုဒ်ဖြတ်များဖြင့် array အဖြစ် ခွဲထုတ်ခြင်း
    const destinations = township ? township.split(/[,၊\n]/).map(t => t.trim()).filter(Boolean) : [];

    if (!name || !phone) return alert('ဂိတ်အမည်နှင့် ဖုန်းနံပါတ် ပြည့်စုံစွာ ဖြည့်သွင်းပါခင်ဗျာ');

    if (editingStationIdx !== null && deliveryStations[editingStationIdx]) {
      // ပြင်ဆင်သိမ်းဆည်းခြင်း (Update Mode)
      deliveryStations[editingStationIdx].type = type;
      deliveryStations[editingStationIdx].name = name;
      deliveryStations[editingStationIdx].phone = phone;
      deliveryStations[editingStationIdx].address = address;
      deliveryStations[editingStationIdx].township = township;
      deliveryStations[editingStationIdx].destinations = destinations;
      deliveryStations[editingStationIdx].duration = duration;
    deliveryStations[editingStationIdx].deliFee = deliFee;
    deliveryStations[editingStationIdx].deliNote = deliNote;
      alert(`'${name}' ၏ အချက်အလက်များကို အောင်မြင်စွာ ပြင်ဆင်ပြီးပါပြီ!`);
  } else {
    // အသစ်ထည့်သွင်းခြင်း (Create Mode)
    deliveryStations.push({
      id: 'st_' + Date.now(),
      type, name, phone, address, township, destinations, duration, deliFee, deliNote
    });
    alert(`[ ${name} ] ကို ဂိတ်/ရုံးခွဲ စာရင်းထဲ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ!`);
  }

  saveDeliveryStationsStorage();
  renderAdminStationTypesUI();
  renderAdminStationsDirectory();
  populateStationSelectOptions();

  cancelStationEdit();
}

    function deleteDeliveryStation(idx) {
      if (confirm(`ဤဂိတ်/ရုံးခွဲ [ ${deliveryStations[idx].name} ] ကို စာရင်းမှ ဖျက်ရန် သေချာပါသလား?`)) {
        deliveryStations.splice(idx, 1);
        saveDeliveryStationsStorage();
        renderAdminStationTypesUI();
      renderAdminStationsDirectory();
        populateStationSelectOptions();
      }
    }

    function saveDeliveryStationsStorage() {
      localStorage.setItem('tm_delivery_stations', JSON.stringify(deliveryStations));
      if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) (typeof database !== 'undefined' ? database : fbDb).ref('shop_delivery_stations').set(deliveryStations);
    }

    function populateStationSelectOptions() {
  const dataList = document.getElementById('dtlStationDataList');
  if (!dataList || !Array.isArray(deliveryStations)) return;

  dataList.innerHTML = deliveryStations.map(st => {
    const meta = getStationTypeMeta(st.type);
    const displayText = `[${meta.prefix}] ${st.name}`;
    return `<option value="${displayText}">`;
  }).join('');
}

function handleStationSelectAutoFill(typedText) {
  if (!typedText || !Array.isArray(deliveryStations)) return;

  const cleanText = typedText.trim().toLowerCase();
  const st = deliveryStations.find(x => {
    const meta = getStationTypeMeta(x.type);
    const fullText = `[${meta.prefix}] ${x.name}`.toLowerCase();
    return fullText === cleanText || x.name.toLowerCase() === cleanText;
  });

  if (!st) return;

  const busInp = document.getElementById('dtlBusLine');
  const phoneInp = document.getElementById('dtlStationPhone');
  const addrInp = document.getElementById('dtlStationAddress');

  if (busInp) busInp.value = st.name || '';
  if (phoneInp) phoneInp.value = st.phone || '';
  if (addrInp) addrInp.value = st.address || '';
}

    // Firebase real-time listener for delivery stations directory
    if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
      (typeof database !== 'undefined' ? database : fbDb).ref('shop_station_types').on('value', snap => {
        const val = snap.val();
        if (Array.isArray(val) && val.length > 0) {
          stationTypes = val;
          localStorage.setItem('tm_station_types', JSON.stringify(stationTypes));
          renderAdminStationTypesUI();
          populateStationSelectOptions();
          renderAdminStationTypesUI();
      renderAdminStationsDirectory();
        }
      });
      (typeof database !== 'undefined' ? database : fbDb).ref('shop_delivery_stations').on('value', snap => {
        const val = snap.val();
        if (Array.isArray(val) && val.length > 0) {
          deliveryStations = val;
          localStorage.setItem('tm_delivery_stations', JSON.stringify(deliveryStations));
          renderAdminStationTypesUI();
      renderAdminStationsDirectory();
          populateStationSelectOptions();
        }
      });
    }

// Expose and invoke renderAdminDeliverySettings on admin module load
window.renderAdminDeliverySettings = renderAdminDeliverySettings;
if (typeof renderAdminDeliverySettings === 'function') {
  renderAdminDeliverySettings();
  setTimeout(() => {
    if (typeof renderAdminDeliverySettings === 'function') renderAdminDeliverySettings();
  }, 500);
}

window.addDiscountCode = addDiscountCode;
window.addCustomCouponCategory = addCustomCouponCategory;
window.deleteCustomCouponCategory = deleteCustomCouponCategory;
window.setCouponFilterTab = setCouponFilterTab;
window.toggleCouponActiveState = toggleCouponActiveState;
window.copyCouponCodeAdmin = copyCouponCodeAdmin;
window.renderDiscountsList = renderDiscountsList;
window.saveDiscounts = saveDiscounts;

window.saveOrderActualTaxiFare = function(orderId) {
  const inputEl = document.getElementById('editOrderActualTaxiInput');
  const payToCustomerEl = document.getElementById('editOrderTaxiChargeCustomer');
  if (!inputEl) return;
  const actualTaxi = Math.max(0, Number(inputEl.value) || 0);
  const chargeCustomer = Boolean(payToCustomerEl?.checked);

  if (typeof orders !== 'undefined' && Array.isArray(orders)) {
    const idx = orders.findIndex(o => String(o.id) === String(orderId));
    if (idx !== -1) {
      const ord = orders[idx];
      const prevTaxi = Number(ord.actualTaxiFare || 0);
      const prevCharged = Boolean(ord.taxiChargedToCustomer);
      const baseWithoutPrevTaxi = prevCharged ? Math.max(0, (Number(ord.total) || 0) - prevTaxi) : (Number(ord.total) || 0);

      ord.actualTaxiFare = actualTaxi;
      ord.taxiChargedToCustomer = chargeCustomer;
      ord.deliveryFee = chargeCustomer ? actualTaxi : (Number(ord.deliveryFee) || 0);
      ord.total = chargeCustomer ? (baseWithoutPrevTaxi + actualTaxi) : baseWithoutPrevTaxi;

      if (typeof fbDb !== 'undefined' && ord.firebaseKey) {
        fbDb.ref('orders/' + ord.firebaseKey).update({
          actualTaxiFare: ord.actualTaxiFare,
          taxiChargedToCustomer: ord.taxiChargedToCustomer,
          deliveryFee: ord.deliveryFee,
          total: ord.total
        }).catch(() => {});
      }
      if (typeof renderAdminOrders === 'function') renderAdminOrders();
    }
  }
};

(function injectTaxiInputIntoEditOrderModal() {
  const origOpenEdit = window.openOrderEditModal;
  if (typeof origOpenEdit !== 'function' || origOpenEdit.__taxiWrapped) return;
  window.openOrderEditModal = function(orderId) {
    origOpenEdit.apply(this, arguments);
    setTimeout(() => {
      const ord = (typeof orders !== 'undefined' && Array.isArray(orders))
        ? orders.find(o => String(o.id) === String(orderId))
        : null;
      if (!ord) return;
      const modalBody = document.querySelector('#orderEditModal .modal-content, #orderEditModal .modal-box, #orderEditModal .modal-card, #orderEditModal .modal-dialog, #orderEditModal > div');
      if (!modalBody || document.getElementById('tlmAdminTaxiEditorBox')) return;

      const box = document.createElement('div');
      box.id = 'tlmAdminTaxiEditorBox';
      box.style.cssText = 'display:block; width:100%; box-sizing:border-box; margin:10px 0; padding:10px; border-radius:8px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.35); clear:both;';
      box.innerHTML = `
        <div style="font-size:0.75rem; font-weight:700; color:#38bdf8; margin-bottom:6px;">🚕 အမှန်တကယ် Taxi / Deli ကျသင့်ငွေ (Ks)</div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <input type="number" id="editOrderActualTaxiInput" value="${Number(ord.actualTaxiFare || 0)}" placeholder="ဥပမာ - 6500" style="flex:1; min-width:120px; padding:6px 8px; border-radius:6px; background:#0f172a; color:#fff; border:1px solid #475569; font-size:0.78rem;">
          <button type="button" onclick="window.saveOrderActualTaxiFare('${String(ord.id).replace(/'/g, "\\'")}')" style="background:#10b981; color:#000; border:none; border-radius:6px; padding:6px 12px; font-size:0.75rem; font-weight:800; cursor:pointer;">သိမ်းမည်</button>
        </div>
        <label style="display:flex; align-items:center; gap:6px; margin-top:6px; font-size:0.72rem; color:#cbd5e1; cursor:pointer;">
          <input type="checkbox" id="editOrderTaxiChargeCustomer" ${ord.taxiChargedToCustomer ? 'checked' : ''} style="cursor:pointer;">
          <span>ဝယ်သူထံမှ တောင်းခံမည် (မရွေးပါက ဆိုင်စရိတ် / Delivery Expense အဖြစ် မှတ်မည်)</span>
        </label>
      `;
      const innerContent = document.querySelector('#orderEditModal .modal-content');
      if (innerContent) {
        const saveBtn = innerContent.querySelector('button[onclick*="saveOrderEdits"], button.btn-gold, button[type="submit"]');
        if (saveBtn && saveBtn.parentNode) {
          saveBtn.parentNode.insertBefore(box, saveBtn);
        } else {
          innerContent.appendChild(box);
        }
      } else if (modalBody) {
        modalBody.appendChild(box);
      }
    }, 40);
  };
  window.openOrderEditModal.__taxiWrapped = true;
})();

window.renderMonthlyTaxiDeliSummary = function() {
  const host = document.getElementById('ordersSummaryCards') || document.getElementById('ordersCodSummary') || document.querySelector('#tab-orders .kpi-grid, #ordersSection');
  if (!host || !Array.isArray(typeof orders !== 'undefined' ? orders : null)) return;

  const monthFilter = String(document.getElementById('orderMonthFilter')?.value || 'all');
  const filtered = orders.filter(o => {
    if (!o) return false;
    if (monthFilter === 'all') return true;
    const dStr = String(o.date || o.createdAt || '');
    return dStr.includes(monthFilter);
  });

  let totalTaxiCost = 0;
  let totalDeliFee = 0;
  filtered.forEach(o => {
    totalTaxiCost += Number(o.actualTaxiFare || 0);
    totalDeliFee += Number(o.deliveryFee || 0);
  });

  let badge = document.getElementById('tlmMonthlyTaxiSummaryBadge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'tlmMonthlyTaxiSummaryBadge';
    badge.style.cssText = 'margin:8px 0; padding:8px 12px; border-radius:8px; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.3); color:#e0f2fe; font-size:0.75rem; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;';
    host.insertAdjacentElement('afterend', badge);
  }
  badge.innerHTML = `
    <span>🚕 <strong>Taxi / Deli စရိတ် စုစုပေါင်း:</strong> ${totalTaxiCost.toLocaleString()} Ks</span>
    <span>📦 <strong>အော်ဒါ ပို့ဆောင်ခ စုစုပေါင်း:</strong> ${totalDeliFee.toLocaleString()} Ks (${filtered.length} ခု)</span>
  `;
};

if (typeof window.renderAdminOrders === 'function' && !window.renderAdminOrders.__taxiSumWrapped) {
  const _origRenderOrders = window.renderAdminOrders;
  window.renderAdminOrders = function() {
    _origRenderOrders.apply(this, arguments);
    if (typeof window.renderMonthlyTaxiDeliSummary === 'function') window.renderMonthlyTaxiDeliSummary();
  };
  window.renderAdminOrders.__taxiSumWrapped = true;
}




// ============================================================================
// TOLIMOLI MULTI-SUPPLIER / SHOP LABELING & FINANCIAL VALUATION SYSTEM (V167)
// ============================================================================
(function() {
  const LS_SUPPLIERS_KEY = 'tlm_supplier_labels_v1';
  window.tlmSupplierList = [];
  window.tlmSelectedFormSuppliers = [];
  window.tlmActiveSupplierFilter = 'ALL'; // 'ALL' | 'UNASSIGNED' | '<shopName>'

  function normalizeSupplierNames(raw) {
    if (!raw) return [];
    const arr = Array.isArray(raw) ? raw : String(raw).split(/[,|/]+/);
    const out = [];
    arr.forEach(x => {
      const s = String(x || '').trim();
      if (s && !out.includes(s)) out.push(s);
    });
    return out;
  }

  window.getProductSuppliers = function(p) {
    if (!p || typeof p !== 'object') return [];
    return normalizeSupplierNames(p.suppliers || p.supplier || p.shops || p.shop || []);
  };

  function loadLocalSuppliers() {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_SUPPLIERS_KEY) || '[]');
      if (Array.isArray(saved)) window.tlmSupplierList = normalizeSupplierNames(saved);
    } catch (_) {}
  }

  function saveLocalSuppliers() {
    try {
      localStorage.setItem(LS_SUPPLIERS_KEY, JSON.stringify(window.tlmSupplierList));
    } catch (_) {}
  }

  window.syncSuppliersFromProductsAndFirebase = function() {
    loadLocalSuppliers();
    const merged = [...window.tlmSupplierList];
    const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    prods.forEach(p => {
      window.getProductSuppliers(p).forEach(s => {
        if (!merged.includes(s)) merged.push(s);
      });
    });
    window.tlmSupplierList = merged;
    saveLocalSuppliers();

    if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined') && !window._tlmSupplierFbListening) {
      window._tlmSupplierFbListening = true;
      try {
        (typeof database !== 'undefined' ? database : fbDb).ref('supplier_labels').on('value', snap => {
          const val = snap.val();
          if (Array.isArray(val)) {
            const next = [...window.tlmSupplierList];
            val.forEach(s => {
              const clean = String(s || '').trim();
              if (clean && !next.includes(clean)) next.push(clean);
            });
            window.tlmSupplierList = next;
            saveLocalSuppliers();
            window.renderSupplierSystemUI();
          }
        });
      } catch (_) {}
    }
  };

  function persistSupplierMasterList() {
    if(window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return;
    saveLocalSuppliers();
    if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
      try { (typeof database !== 'undefined' ? database : fbDb).ref('supplier_labels').set(window.tlmSupplierList); } catch (_) {}
    }
  }

  window.addNewSupplierLabel = function() {
    const inp = document.getElementById('tlmNewSupplierInput');
    if (!inp) return;
    const name = String(inp.value || '').trim();
    if (!name) return;
    if (!window.tlmSupplierList.includes(name)) {
      window.tlmSupplierList.push(name);
      persistSupplierMasterList();
    }
    if (!window.tlmSelectedFormSuppliers.includes(name)) {
      window.tlmSelectedFormSuppliers.push(name);
    }
    inp.value = '';
    window.renderSupplierSystemUI();
  };

  window.deleteSupplierMasterLabel = function(name, ev) {
    if (ev) ev.stopPropagation();
    if (!confirm(`ဆိုင်နာမည် "${name}" ကို စာရင်းမှ ဖျက်မှာ သေချာပါသလား?`)) return;
    window.tlmSupplierList = window.tlmSupplierList.filter(s => s !== name);
    window.tlmSelectedFormSuppliers = window.tlmSelectedFormSuppliers.filter(s => s !== name);
    if (window.tlmActiveSupplierFilter === name) window.tlmActiveSupplierFilter = 'ALL';
    persistSupplierMasterList();
    window.renderSupplierSystemUI();
    if (typeof renderAdminProducts === 'function') renderAdminProducts();
  };

  window.toggleFormSupplierChip = function(name) {
    if (window.tlmSelectedFormSuppliers.includes(name)) {
      window.tlmSelectedFormSuppliers = window.tlmSelectedFormSuppliers.filter(s => s !== name);
    } else {
      window.tlmSelectedFormSuppliers.push(name);
    }
    window.renderSupplierFormChips();
  };

  window.setSupplierFilter = function(val) {
    window.tlmActiveSupplierFilter = val || 'ALL';
    if (typeof filterAdminProductList === 'function') filterAdminProductList();
    if (typeof renderStockTable === 'function') renderStockTable();
    window.renderSupplierSystemUI();
  };

  window.copySupplierRestockList = function() {
    const filter = window.tlmActiveSupplierFilter;
    const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const targetProds = prods.filter(p => {
      if (!p) return false;
      const sups = window.getProductSuppliers(p);
      if (filter === 'UNASSIGNED') return sups.length === 0;
      if (filter !== 'ALL') return sups.includes(filter);
      return true;
    });
    const lowItems = targetProds.filter(p => Number(p.stock || 0) <= 2);
    const listToCopy = lowItems.length > 0 ? lowItems : targetProds;
    if (listToCopy.length === 0) return alert('Copy ကူးရန် ပစ္စည်းစာရင်း မရှိပါ');
    const title = filter === 'ALL' ? 'ဆိုင်အားလုံး' : (filter === 'UNASSIGNED' ? 'ဆိုင်မတပ်ရသေး' : filter);
    const lines = [
      `📋 Restock မှာယူရန် စာရင်း (${title}) - ${new Date().toLocaleDateString('en-GB')}`,
      ...listToCopy.map((p, i) => `${i + 1}. ${p.name} [${p.sku || '-'}] — လက်ကျန်: ${Number(p.stock || 0)} ခု`)
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    alert(`✅ "${title}" အတွက် ပစ္စည်း (${listToCopy.length} မျိုး) စာရင်းကို Copy ကူးပြီးပါပြီ! Viber / Telegram တွင် Paste ချပြီး ပေးပို့နိုင်ပါပြီ။`);
  };

  // Quick Assign Modal/Popover directly from table row without opening full edit form
  window.openQuickSupplierAssign = function(prodId) {
    if(window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyFullProductUi?.openSupplier?.({productId:prodId,render:renderQuickSupplierModal})??{ok:false,reason:'test_bridge_missing'};
    const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const prod = prods.find(p => p && String(p.id) === String(prodId));
    if (!prod) return;
    window.syncSuppliersFromProductsAndFirebase();
    return renderQuickSupplierModal(prod);
  };
  function renderQuickSupplierModal(prod){
    let modal = document.getElementById('tlmQuickSupplierModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tlmQuickSupplierModal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.78); z-index:2147483647; display:flex; align-items:center; justify-content:center; padding:16px;';
      document.body.appendChild(modal);
    }
    const currentSups = new Set(window.getProductSuppliers(prod));
    const supplierNames=[...new Set([...window.tlmSupplierList,...currentSups])];
    const chipsHtml = supplierNames.length === 0
      ? '<div style="color:#94a3b8; font-size:0.78rem; padding:8px 0;">ဆိုင်နာမည် မရှိသေးပါ — အောက်တွင် ဆိုင်အသစ် ရိုက်ထည့်ပါ။</div>'
      : supplierNames.map(s => {
          const checked = currentSups.has(s);
          return `<label style="display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:8px; border:1px solid ${checked ? '#f59e0b' : 'rgba(255,255,255,0.14)'}; background:${checked ? 'rgba(245,158,11,0.18)' : 'rgba(255,255,255,0.04)'}; cursor:pointer; font-size:0.82rem; color:#fff; font-weight:700;">
            <input type="checkbox" class="tlm-qs-chk" value="${s.replace(/"/g, '&quot;')}" ${checked ? 'checked' : ''} style="width:16px; height:16px; accent-color:#f59e0b;">
            <span>🏪 ${s}</span>
          </label>`;
        }).join('');

    modal.style.display = 'flex';
    modal.innerHTML = `
      <div style="background:#161224; border:1.5px solid #d4af37; border-radius:14px; max-width:430px; width:100%; padding:16px; color:#fff; box-shadow:0 20px 50px rgba(0,0,0,0.65);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div style="font-weight:800; font-size:0.92rem; color:#fde047;">🏪 ဆိုင်နာမည် Label တွဲတပ်ရန် (၂–၃ ဆိုင် ရွေးနိုင်သည်)</div>
          <button type="button" onclick="document.getElementById('tlmQuickSupplierModal').style.display='none'" style="background:none; border:none; color:#94a3b8; font-size:1.1rem; cursor:pointer;">✕</button>
        </div>
        <div style="font-size:0.78rem; color:#38bdf8; font-weight:700; margin-bottom:10px;">${prod.name} <span style="color:#94a3b8;">(${prod.sku || ''})</span></div>
        <div id="tlmQuickSupList" style="display:grid; grid-template-columns:1fr 1fr; gap:7px; max-height:220px; overflow-y:auto; margin-bottom:10px;">
          ${chipsHtml}
        </div>
        <div style="display:flex; gap:6px; margin-bottom:12px;">
          <input type="text" id="tlmQuickNewSupInp" placeholder="ဆိုင်အသစ် အမည်ရိုက်ထည့်ရန်..." style="flex:1; background:rgba(255,255,255,0.07); border:1px solid rgba(255,255,255,0.18); border-radius:8px; padding:7px 10px; color:#fff; font-size:0.78rem;">
          <button type="button" onclick="window.addSupplierInQuickModal('${String(prod.id).replace(/'/g, '')}')" style="background:#10b981; color:#000; border:none; border-radius:8px; padding:7px 11px; font-weight:800; font-size:0.75rem; cursor:pointer;">+ ထည့်မည်</button>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:8px;">
          <button type="button" onclick="document.getElementById('tlmQuickSupplierModal').style.display='none'" style="background:rgba(255,255,255,0.1); color:#cbd5e1; border:none; border-radius:8px; padding:8px 14px; font-size:0.78rem; font-weight:700; cursor:pointer;">ပိတ်မည်</button>
          <button type="button" onclick="window.saveQuickSupplierAssign('${String(prod.id).replace(/'/g, '')}')" style="background:#f59e0b; color:#000; border:none; border-radius:8px; padding:8px 16px; font-size:0.8rem; font-weight:800; cursor:pointer;">💾 သိမ်းဆည်းမည်</button>
        </div>
      </div>
    `;
  };

  window.addSupplierInQuickModal = function(prodId) {
    if(window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyFullProductUi?.addSupplier?.({productId:prodId,name:document.getElementById('tlmQuickNewSupInp')?.value,chosen:Array.from(document.querySelectorAll('.tlm-qs-chk:checked'),e=>e.value),render:renderQuickSupplierModal})??{ok:false,reason:'test_bridge_missing'};
    const inp = document.getElementById('tlmQuickNewSupInp');
    const name = String(inp?.value || '').trim();
    if (!name) return;
    if (!window.tlmSupplierList.includes(name)) {
      window.tlmSupplierList.push(name);
      persistSupplierMasterList();
    }
    const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const prod = prods.find(p => p && String(p.id) === String(prodId));
    if (prod) {
      const next = normalizeSupplierNames([...window.getProductSuppliers(prod), name]);
      prod.suppliers = next;
    }
    window.openQuickSupplierAssign(prodId);
  };

  window.saveQuickSupplierAssign = async function(prodId) {
    if(window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return window.tlmLegacyFullProductUi?.saveSupplier?.({productId:prodId,chosen:Array.from(document.querySelectorAll('.tlm-qs-chk:checked'),e=>e.value)})??{ok:false,reason:'test_bridge_missing'};
    const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const prod = prods.find(p => p && String(p.id) === String(prodId));
    if (!prod) return;
    const chks = Array.from(document.querySelectorAll('.tlm-qs-chk:checked')).map(el => el.value);
    const chosen = normalizeSupplierNames(chks);
    prod.suppliers = chosen;

    if ((typeof database !== 'undefined' || typeof fbDb !== 'undefined')) {
      try {
        await (typeof database !== 'undefined' ? database : fbDb).ref(`shop_products/${prod.id}/suppliers`).set(chosen);
      } catch (_) {}
    }
    if (typeof saveProducts === 'function') {
      try { saveProducts(); } catch (_) {}
    }
    const modal = document.getElementById('tlmQuickSupplierModal');
    if (modal) modal.style.display = 'none';
    window.renderSupplierSystemUI();
    if (typeof renderAdminProducts === 'function') renderAdminProducts();
    if (typeof renderStockTable === 'function') renderStockTable();
  };

  // Compute Stock Valuation & Per-Shop Breakdown (Method A: full attribution per shop, deduplicated global total, stock > 0 only)
  window.computeSupplierValuationStats = function() {
    const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    let globalCost = 0;
    let globalRetail = 0;
    let globalStockUnits = 0;
    let unassignedCount = 0;

    const shopMap = {};
    window.tlmSupplierList.forEach(s => {
      shopMap[s] = { name: s, itemCount: 0, stockUnits: 0, totalCost: 0, totalRetail: 0, totalProfit: 0 };
    });

    prods.forEach(p => {
      if (!p) return;
      const sups = window.getProductSuppliers(p);
      if (sups.length === 0) unassignedCount += 1;

      const stock = Math.max(0, Number(p.stock || 0));
      const cost = Math.max(0, Number(p.cost || 0));
      const price = Math.max(0, Number(p.price || 0));

      const lineCost = stock > 0 ? (cost * stock) : 0;
      const lineRetail = stock > 0 ? (price * stock) : 0;
      const lineProfit = lineRetail - lineCost;

      // Global deduplicated sum (counted once even if product has 2-3 shops)
      globalStockUnits += stock;
      globalCost += lineCost;
      globalRetail += lineRetail;

      // Method (A): full credit in each tagged shop's ledger
      sups.forEach(s => {
        if (!shopMap[s]) {
          shopMap[s] = { name: s, itemCount: 0, stockUnits: 0, totalCost: 0, totalRetail: 0, totalProfit: 0 };
        }
        shopMap[s].itemCount += 1;
        shopMap[s].stockUnits += stock;
        shopMap[s].totalCost += lineCost;
        shopMap[s].totalRetail += lineRetail;
        shopMap[s].totalProfit += lineProfit;
      });
    });

    const globalProfit = globalRetail - globalCost;
    const globalMarginPct = globalRetail > 0 ? Math.round((globalProfit / globalRetail) * 100) : 0;
    const shops = Object.values(shopMap).sort((a, b) => b.totalCost - a.totalCost || b.itemCount - a.itemCount);

    return {
      totalProducts: prods.length,
      unassignedCount,
      globalStockUnits,
      globalCost,
      globalRetail,
      globalProfit,
      globalMarginPct,
      shops
    };
  };

  window.renderSupplierFormChips = function() {
    const box = document.getElementById('tlmSupplierFormChipsBox');
    if (!box) return;
    const cntEl = document.getElementById('tlmSupplierFormCount');
    if (cntEl) cntEl.textContent = `${window.tlmSelectedFormSuppliers.length} ဆိုင် ရွေးထားသည်`;

    if (window.tlmSupplierList.length === 0) {
      box.innerHTML = '<span style="font-size:0.74rem; color:#94a3b8;">ဆိုင်နာမည် မရှိသေးပါ — အောက်က အကွက်တွင် ဆိုင်နာမည်အသစ် ရိုက်ထည့်ပါ။</span>';
      return;
    }
    box.innerHTML = window.tlmSupplierList.map(s => {
      const active = window.tlmSelectedFormSuppliers.includes(s);
      const safeS = s.replace(/'/g, "\\'");
      return `<div onclick="window.toggleFormSupplierChip('${safeS}')" style="display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border-radius:999px; font-size:0.74rem; font-weight:800; cursor:pointer; border:1px solid ${active ? '#f59e0b' : 'rgba(255,255,255,0.18)'}; background:${active ? 'rgba(245,158,11,0.24)' : 'rgba(255,255,255,0.05)'}; color:${active ? '#fde047' : '#e2e8f0'};">
        <span>🏪 ${s}</span>
        <span onclick="window.deleteSupplierMasterLabel('${safeS}', event)" title="ဖျက်မည်" style="color:#f87171; font-weight:900; padding-left:2px;">×</span>
      </div>`;
    }).join('');
  };

  window.renderSupplierSummaryCardHtml = function(stats) {
    const f = window.tlmActiveSupplierFilter;
    const filterChips = [
      `<button type="button" onclick="window.setSupplierFilter('ALL')" style="padding:5px 10px; border-radius:999px; font-size:0.72rem; font-weight:800; cursor:pointer; border:1px solid ${f === 'ALL' ? '#f59e0b' : 'rgba(255,255,255,0.16)'}; background:${f === 'ALL' ? '#f59e0b' : 'rgba(255,255,255,0.06)'}; color:${f === 'ALL' ? '#000' : '#fff'};">🏪 ဆိုင်အားလုံး (${stats.totalProducts})</button>`,
      `<button type="button" onclick="window.setSupplierFilter('UNASSIGNED')" style="padding:5px 10px; border-radius:999px; font-size:0.72rem; font-weight:800; cursor:pointer; border:1px solid ${f === 'UNASSIGNED' ? '#ef4444' : 'rgba(239,68,68,0.4)'}; background:${f === 'UNASSIGNED' ? '#ef4444' : 'rgba(239,68,68,0.12)'}; color:${f === 'UNASSIGNED' ? '#fff' : '#fca5a5'};">❓ ဆိုင်မတပ်ရသေး (${stats.unassignedCount} မျိုး)</button>`,
      ...stats.shops.map(sh => {
        const isAct = f === sh.name;
        const safeS = sh.name.replace(/'/g, "\\'");
        return `<button type="button" onclick="window.setSupplierFilter('${safeS}')" style="padding:5px 10px; border-radius:999px; font-size:0.72rem; font-weight:800; cursor:pointer; border:1px solid ${isAct ? '#38bdf8' : 'rgba(56,189,248,0.38)'}; background:${isAct ? '#38bdf8' : 'rgba(56,189,248,0.12)'}; color:${isAct ? '#000' : '#7dd3fc'};">🏪 ${sh.name} (${sh.itemCount} မျိုး)</button>`;
      })
    ].join('');

    const shopRowsHtml = stats.shops.length === 0
      ? '<div style="font-size:0.74rem; color:#94a3b8; padding:6px 0;">ဆိုင်နာမည် Label များ သတ်မှတ်ပြီးသည်နှင့် ဆိုင်တစ်ဆိုင်ချင်းစီ၏ အရင်းနှင့် အမြတ် ဇယား ပေါ်လာပါမည်။</div>'
      : `<div style="overflow-x:auto; margin-top:8px;">
          <table style="width:100%; border-collapse:collapse; font-size:0.74rem; text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid rgba(255,255,255,0.12); color:#94a3b8;">
                <th style="padding:6px 8px;">ဆိုင်နာမည် (နှိပ်ပြီး စစ်ထုတ်ရန်)</th>
                <th style="padding:6px 8px; text-align:right;">အမျိုး</th>
                <th style="padding:6px 8px; text-align:right;">လက်ကျန်</th>
                <th style="padding:6px 8px; text-align:right;">လက်ကျန်အရင်း</th>
                <th style="padding:6px 8px; text-align:right;">ခန့်မှန်းအမြတ်</th>
                <th style="padding:6px 8px; text-align:right;">Margin</th>
              </tr>
            </thead>
            <tbody>
              ${stats.shops.map(sh => {
                const mPct = sh.totalRetail > 0 ? Math.round((sh.totalProfit / sh.totalRetail) * 100) : 0;
                const safeS = sh.name.replace(/'/g, "\\'");
                const activeRow = f === sh.name;
                return `<tr onclick="window.setSupplierFilter('${safeS}')" style="cursor:pointer; border-bottom:1px solid rgba(255,255,255,0.06); background:${activeRow ? 'rgba(56,189,248,0.16)' : 'transparent'};">
                  <td style="padding:7px 8px; font-weight:800; color:#7dd3fc;">🏪 ${sh.name}</td>
                  <td style="padding:7px 8px; text-align:right; color:#e2e8f0;">${sh.itemCount} မျိုး</td>
                  <td style="padding:7px 8px; text-align:right; color:#cbd5e1;">${sh.stockUnits.toLocaleString()} ခု</td>
                  <td style="padding:7px 8px; text-align:right; font-weight:700; color:#fbbf24;">${sh.totalCost.toLocaleString()} Ks</td>
                  <td style="padding:7px 8px; text-align:right; font-weight:800; color:#34d399;">+${sh.totalProfit.toLocaleString()} Ks</td>
                  <td style="padding:7px 8px; text-align:right; color:#a7f3d0;">${mPct}%</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;

    return `
      <div style="background:linear-gradient(135deg, rgba(30,27,75,0.75), rgba(15,23,42,0.9)); border:1px solid rgba(212,175,55,0.35); border-radius:12px; padding:12px; margin:10px 0;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <div style="font-weight:800; font-size:0.84rem; color:#fde047;">💰 ဆိုင်တစ်ခုလုံး လုံးပေါင်း နှင့်🏪 ဆိုင်အလိုက် လက်ကျန် အရင်း / အမြတ် ရှင်းတမ်း</div>
          <button type="button" onclick="window.copySupplierRestockList()" style="background:#10b981; color:#000; border:none; border-radius:7px; padding:5px 10px; font-size:0.72rem; font-weight:800; cursor:pointer;">📋 Restock စာရင်း Copy ကူးမည်</button>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:8px; margin-bottom:10px;">
          <div style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px;">
            <div style="font-size:0.68rem; color:#94a3b8;">လက်ကျန်ပစ္စည်း စုစုပေါင်း အရင်း</div>
            <div style="font-size:0.95rem; font-weight:900; color:#fbbf24;">${stats.globalCost.toLocaleString()} Ks</div>
            <div style="font-size:0.64rem; color:#cbd5e1;">လက်ကျန် ${stats.globalStockUnits.toLocaleString()} ခု (Stock > 0)</div>
          </div>
          <div style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px;">
            <div style="font-size:0.68rem; color:#94a3b8;">လက်ကျန်ပစ္စည်း ရောင်းရငွေတန်ဖိုး</div>
            <div style="font-size:0.95rem; font-weight:900; color:#38bdf8;">${stats.globalRetail.toLocaleString()} Ks</div>
            <div style="font-size:0.64rem; color:#cbd5e1;">ဆိုင်တစ်ခုလုံး လုံးပေါင်း</div>
          </div>
          <div style="background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); border-radius:8px; padding:8px 10px;">
            <div style="font-size:0.68rem; color:#a7f3d0;">စုစုပေါင်း ခန့်မှန်းအမြတ်</div>
            <div style="font-size:0.95rem; font-weight:900; color:#34d399;">+${stats.globalProfit.toLocaleString()} Ks</div>
            <div style="font-size:0.64rem; color:#6ee7b7;">ပျမ်းမျှ Margin: ${stats.globalMarginPct}%</div>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-bottom:6px;">
          ${filterChips}
        </div>
        ${shopRowsHtml}
      </div>
    `;
  };

  window.renderSupplierSystemUI = function() {
    window.syncSuppliersFromProductsAndFirebase();
    const stats = window.computeSupplierValuationStats();

    // 1. Inject Supplier Form Chips inside #productsTab right after Category Chips container
    const prodTab = document.getElementById('productsTab');
    if (prodTab && !document.getElementById('tlmSupplierFormSection')) {
      const sec = document.createElement('div');
      sec.id = 'tlmSupplierFormSection';
      sec.style.cssText = 'background:rgba(56,189,248,0.07); border:1px solid rgba(56,189,248,0.28); border-radius:10px; padding:10px 12px; margin:10px 0;';
      sec.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <label style="font-size:0.78rem; font-weight:800; color:#7dd3fc;">🏪 ပစ္စည်းယူသည့် ဆိုင်နာမည်များ (Supplier Labels — ၂/၃ ဆိုင် တွဲရွေးနိုင်သည်)</label>
          <span id="tlmSupplierFormCount" style="font-size:0.72rem; color:#fde047; font-weight:700;">0 ဆိုင် ရွေးထားသည်</span>
        </div>
        <div id="tlmSupplierFormChipsBox" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;"></div>
        <div style="display:flex; gap:6px;">
          <input type="text" id="tlmNewSupplierInput" placeholder="ဆိုင်နာမည်အသစ် ရိုက်ထည့်ပါ (ဥပမာ - ဆိုင် A, မင်္ဂလာဈေး, 1688)..." style="flex:1; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.16); border-radius:8px; padding:7px 10px; color:#fff; font-size:0.78rem;">
          <button type="button" onclick="window.addNewSupplierLabel()" style="background:#38bdf8; color:#000; border:none; border-radius:8px; padding:7px 12px; font-weight:800; font-size:0.76rem; cursor:pointer;">+ ဆိုင်ထည့်မည်</button>
        </div>
      `;
      const catInput = document.getElementById('newCategoryInput') || prodTab.querySelector('input[placeholder*="အမျိုးအစားအသစ်"]');
      if (catInput && catInput.parentElement && catInput.parentElement.parentElement) {
        catInput.parentElement.parentElement.insertBefore(sec, catInput.parentElement.nextSibling);
      } else {
        prodTab.insertBefore(sec, prodTab.firstChild);
      }
    }
    window.renderSupplierFormChips();

    // 2. Inject Financial & Per-Shop Summary inside #productsTab and #stockTab
    if (prodTab) {
      let sumBox = document.getElementById('tlmProductsSupplierSummaryBox');
      if (!sumBox) {
        sumBox = document.createElement('div');
        sumBox.id = 'tlmProductsSupplierSummaryBox';
        const tbl = prodTab.querySelector('table');
        if (tbl && tbl.parentElement) tbl.parentElement.insertBefore(sumBox, tbl);
        else prodTab.appendChild(sumBox);
      }
      sumBox.innerHTML = window.renderSupplierSummaryCardHtml(stats);
    }

    const stockTab = document.getElementById('stockTab');
    if (stockTab) {
      let stkSum = document.getElementById('tlmStockSupplierSummaryBox');
      if (!stkSum) {
        stkSum = document.createElement('div');
        stkSum.id = 'tlmStockSupplierSummaryBox';
        stockTab.insertBefore(stkSum, stockTab.firstChild);
      }
      stkSum.innerHTML = window.renderSupplierSummaryCardHtml(stats);
    }
  };

  // Render Sales Analytics Per-Supplier Realized Revenue & Profit
  window.renderSupplierSalesAnalyticsCard = function(validOrders) {
    const anTab = document.getElementById('analyticsTab');
    if (!anTab) return;
    let box = document.getElementById('tlmAnalyticsSupplierBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tlmAnalyticsSupplierBox';
      anTab.appendChild(box);
    }
    const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const shopSales = {};
    window.tlmSupplierList.forEach(s => {
      shopSales[s] = { name: s, soldQty: 0, revenue: 0, cost: 0, profit: 0 };
    });

    (validOrders || []).forEach(o => {
      const items = Array.isArray(o.items) ? o.items : [];
      items.forEach(it => {
        if (!it) return;
        const prod = prods.find(p => p && (
          (it.id !== undefined && String(p.id) === String(it.id)) ||
          (it.sku && p.sku && String(p.sku).toLowerCase() === String(it.sku).toLowerCase()) ||
          (it.name && p.name && String(p.name).trim() === String(it.name).trim())
        ));
        if (!prod) return;
        const sups = window.getProductSuppliers(prod);
        if (sups.length === 0) return;
        const qty = Math.max(1, Number(it.qty || 1));
        const unitSell = Number(it.price ?? prod.price ?? 0);
        const unitCost = Number(prod.cost || 0);
        const rev = unitSell * qty;
        const cst = unitCost * qty;
        sups.forEach(s => {
          if (!shopSales[s]) shopSales[s] = { name: s, soldQty: 0, revenue: 0, cost: 0, profit: 0 };
          shopSales[s].soldQty += qty;
          shopSales[s].revenue += rev;
          shopSales[s].cost += cst;
          shopSales[s].profit += (rev - cst);
        });
      });
    });

    const rows = Object.values(shopSales).filter(r => r.soldQty > 0 || window.tlmSupplierList.includes(r.name))
      .sort((a, b) => b.revenue - a.revenue);

    if (rows.length === 0) {
      box.innerHTML = '';
      return;
    }

    box.innerHTML = `
      <div style="background:rgba(30,27,75,0.65); border:1px solid rgba(56,189,248,0.35); border-radius:12px; padding:12px; margin-top:12px;">
        <div style="font-weight:800; font-size:0.84rem; color:#7dd3fc; margin-bottom:8px;">🏪🏪 ဆိုင်အလိုက် ရောင်းထွက်ငွေ နှင့် အမြတ်အစစ် (Sales by Supplier)</div>
        <div style="overflow-x:auto;">
          <table style="width:100%; border-collapse:collapse; font-size:0.74rem; text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid rgba(255,255,255,0.12); color:#94a3b8;">
                <th style="padding:6px 8px;">ဆိုင်နာမည်</th>
                <th style="padding:6px 8px; text-align:right;">ရောင်းရအရေအတွက်</th>
                <th style="padding:6px 8px; text-align:right;">ရောင်းရငွေ</th>
                <th style="padding:6px 8px; text-align:right;">အရင်း</th>
                <th style="padding:6px 8px; text-align:right;">အမြတ်အစစ်</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                  <td style="padding:7px 8px; font-weight:800; color:#fde047;">🏪 ${r.name}</td>
                  <td style="padding:7px 8px; text-align:right; color:#e2e8f0;">${r.soldQty.toLocaleString()} ခု</td>
                  <td style="padding:7px 8px; text-align:right; font-weight:700; color:#38bdf8;">${r.revenue.toLocaleString()} Ks</td>
                  <td style="padding:7px 8px; text-align:right; color:#fbbf24;">${r.cost.toLocaleString()} Ks</td>
                  <td style="padding:7px 8px; text-align:right; font-weight:800; color:#34d399;">+${r.profit.toLocaleString()} Ks</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  // Hook into product form & admin renderers once loaded
  window.__installSupplierHooks = function() {
    if (window.__tlmSupplierHooksDone) return;
    if (typeof window.renderAdminProducts !== 'function') return;
    window.__tlmSupplierHooksDone = true;

    const origRenderAdminProducts = window.renderAdminProducts;
    window.renderAdminProducts = function() {
      const r = origRenderAdminProducts.apply(this, arguments);
      window.renderSupplierSystemUI();
      return r;
    };

    if (typeof window.renderStockTable === 'function') {
      const origRenderStock = window.renderStockTable;
      window.renderStockTable = function() {
        const r = origRenderStock.apply(this, arguments);
        window.renderSupplierSystemUI();
        return r;
      };
    }

    if (typeof window.editProduct === 'function') {
      const origEditProduct = window.editProduct;
      window.editProduct = function(id) {
        const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
        const prod = prods.find(p => p && String(p.id) === String(id));
        window.tlmSelectedFormSuppliers = prod ? window.getProductSuppliers(prod) : [];
        const r = origEditProduct.apply(this, arguments);
        setTimeout(() => window.renderSupplierSystemUI(), 20);
        return r;
      };
    }

    if (typeof window.resetProductForm === 'function') {
      const origResetForm = window.resetProductForm;
      window.resetProductForm = function() {
        window.tlmSelectedFormSuppliers = [];
        const r = origResetForm.apply(this, arguments);
        setTimeout(() => window.renderSupplierSystemUI(), 20);
        return r;
      };
    }
  };

  setInterval(window.__installSupplierHooks, 600);
})();

// ============================================================================
// EXACT DEFAULT PRODUCT IMAGE URL INPUT ROW (V228)
// ============================================================================
(function() {
  function ensureDefaultProductImageInput() {
    const scope = document.getElementById('productsTab') || document.getElementById('adminDashboardModal') || document;
    const btns = scope.querySelectorAll('button');
    let addBtn = null;
    for (const b of btns) {
      if ((b.textContent || '').includes('ဓာတ်ပုံထပ်တိုးမည်')) { addBtn = b; break; }
    }
    if (!addBtn) return;

    // Check the dedicated image list container (usually nextElementSibling of the header row, or known IDs)
    const headerRow = addBtn.parentElement;
    const listBox = document.getElementById('productImagesContainer')
      || document.getElementById('adminProductImagesContainer')
      || document.getElementById('productImageInputs')
      || (headerRow ? headerRow.nextElementSibling : null);

    if (listBox && listBox.querySelectorAll('input').length === 0) {
      addBtn.click();
    }
  }
  window.ensureDefaultProductImageInput = ensureDefaultProductImageInput;

  // Run immediately when admin.js finishes loading & whenever Admin tabs/forms open
  setTimeout(ensureDefaultProductImageInput, 80);
  setTimeout(ensureDefaultProductImageInput, 350);

  ['openAdminDashboard', 'switchAdminTab', 'resetProductForm', 'renderAdminProducts'].forEach(fnName => {
    const orig = window[fnName];
    if (typeof orig === 'function' && !orig.__tlmPhotoRowHooked) {
      const wrapped = function() {
        const res = orig.apply(this, arguments);
        setTimeout(ensureDefaultProductImageInput, 30);
        return res;
      };
      wrapped.__tlmPhotoRowHooked = true;
      window[fnName] = wrapped;
    }
  });
})();


// ============================================================================
// DEDICATED STEADY SUPPLIER SUMMARY & UNASSIGNED FILTER IN ITEMS & PRODUCTS TAB (V239)
// ============================================================================
(function() {
  if (window.__tlmProductsSupplierCardV239) return;
  window.__tlmProductsSupplierCardV239 = true;

  window.renderProductsTabSupplierCard = function() {
    const prodTab = document.getElementById('productsTab');
    if (!prodTab || !Array.isArray(window.products)) return;

    let host = document.getElementById('tlmProductsTabSupplierCard');
    if (!host) {
      host = document.createElement('div');
      host.id = 'tlmProductsTabSupplierCard';
      host.style.cssText = 'margin:14px 0 16px; background:rgba(15,23,42,0.92); border:1px solid rgba(250,204,21,0.35); border-radius:14px; padding:14px;';

      // Place directly above "လက်ရှိ ကုန်ပစ္စည်းများ စာရင်း" heading or product table inside #productsTab
      const anchorHeading = Array.from(prodTab.querySelectorAll('h2, h3, h4, div')).find(
        el => el.children.length === 0 && (el.textContent || '').includes('လက်ရှိ ကုန်ပစ္စည်းများ စာရင်း')
      );
      const tableWrap = prodTab.querySelector('table')?.closest('div') || prodTab.querySelector('table');
      const targetNode = anchorHeading || tableWrap;
      if (targetNode && targetNode.parentNode) {
        targetNode.parentNode.insertBefore(host, targetNode);
      } else {
        prodTab.appendChild(host);
      }
    }

    const getSups = typeof window.getProductSuppliers === 'function'
      ? window.getProductSuppliers
      : (p) => Array.isArray(p.suppliers) ? p.suppliers : (p.supplier ? [p.supplier] : []);

    const activeFilter = String(window.currentSupplierFilter || 'ALL');
    let unassignedCount = 0;
    let totalCost = 0;
    let totalSell = 0;
    let totalStock = 0;
    const statsMap = {};

    window.products.forEach(p => {
      const stk = Math.max(0, Number(p.stock !== undefined ? p.stock : 0));
      const sell = Number(p.price || 0);
      const cost = Number(p.cost || 0);
      if (stk > 0) {
        totalStock += stk;
        totalCost += cost * stk;
        totalSell += sell * stk;
      }
      const sups = getSups(p).map(s => String(s || '').trim()).filter(Boolean);
      if (sups.length === 0) {
        unassignedCount++;
      } else {
        sups.forEach(s => {
          if (!statsMap[s]) statsMap[s] = { count: 0, stock: 0, cost: 0, profit: 0 };
          statsMap[s].count += 1;
          if (stk > 0) {
            statsMap[s].stock += stk;
            statsMap[s].cost += cost * stk;
            statsMap[s].profit += (sell - cost) * stk;
          }
        });
      }
    });

    const totalProfit = totalSell - totalCost;
    const avgMargin = totalSell > 0 ? Math.round((totalProfit / totalSell) * 100) : 0;
    const supplierNames = Object.keys(statsMap).sort((a, b) => statsMap[b].count - statsMap[a].count);

    const chipStyle = (isActive, accent) => isActive
      ? `background:${accent}; color:#000; border:1px solid ${accent}; font-weight:900;`
      : `background:rgba(30,41,59,0.9); color:#e2e8f0; border:1px solid rgba(148,163,184,0.35); font-weight:700;`;

    host.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
        <div style="color:#fde047; font-weight:900; font-size:0.86rem;">
          ��🏪 ဆိုင်အလိုက် ပစ္စည်းစစ်ထုတ်ရန် နှင့် လက်ကျန်ရှင်းတမ်း:
        </div>
        <div style="font-size:0.74rem; color:#cbd5e1; font-weight:700;">
          စုစုပေါင်းအရင်း: <b style="color:#fbbf24;">${totalCost.toLocaleString()} Ks</b> |
          ခန့်မှန်းအမြတ်: <b style="color:#34d399;">+${totalProfit.toLocaleString()} Ks (${avgMargin}%)</b>
        </div>
      </div>

      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
        <button type="button" onclick="window.applyProductsTabSupplierFilter('ALL')" style="${chipStyle(activeFilter === 'ALL', '#facc15')} border-radius:8px; padding:5px 10px; font-size:0.75rem; cursor:pointer;">
          🏪 ဆိုင်အားလုံး (${window.products.length})
        </button>
        <button type="button" onclick="window.applyProductsTabSupplierFilter('UNASSIGNED')" style="${chipStyle(activeFilter === 'UNASSIGNED', '#f87171')} border-radius:8px; padding:5px 10px; font-size:0.75rem; cursor:pointer;">
          ❓ ဆိုင်မတပ်ရသေး (${unassignedCount} မျိုး)
        </button>
        ${supplierNames.map(name => {
          const esc = name.replace(/'/g, "\\'");
          const isAct = activeFilter === name;
          return `<button type="button" onclick="window.applyProductsTabSupplierFilter('${esc}')" style="${chipStyle(isAct, '#38bdf8')} border-radius:8px; padding:5px 10px; font-size:0.75rem; cursor:pointer;">
            🏪 ${name} (${statsMap[name].count} မျိုး)
          </button>`;
        }).join('')}
      </div>

      <div style="overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; font-size:0.74rem;">
          <thead>
            <tr style="color:#94a3b8; border-bottom:1px solid rgba(255,255,255,0.1); text-align:left;">
              <th style="padding:5px 6px;">ဆိုင်နာမည် (နှိပ်ပြီး စစ်ထုတ်ရန်)</th>
              <th style="padding:5px 6px; text-align:right;">အမျိုး</th>
              <th style="padding:5px 6px; text-align:right;">လက်ကျန်</th>
              <th style="padding:5px 6px; text-align:right;">လက်ကျန်အရင်း</th>
              <th style="padding:5px 6px; text-align:right;">ခန့်မှန်းအမြတ်</th>
            </tr>
          </thead>
          <tbody>
            ${supplierNames.map(name => {
              const st = statsMap[name];
              const esc = name.replace(/'/g, "\\'");
              const isAct = activeFilter === name;
              return `<tr onclick="window.applyProductsTabSupplierFilter('${esc}')" style="cursor:pointer; border-bottom:1px solid rgba(255,255,255,0.05); background:${isAct ? 'rgba(56,189,248,0.14)' : 'transparent'};">
                <td style="padding:5px 6px; color:#7dd3fc; font-weight:800;">🏪 ${name}</td>
                <td style="padding:5px 6px; text-align:right; color:#e2e8f0;">${st.count} မျိုး</td>
                <td style="padding:5px 6px; text-align:right; color:#e2e8f0;">${st.stock.toLocaleString()} ခု</td>
                <td style="padding:5px 6px; text-align:right; color:#fbbf24; font-weight:700;">${st.cost.toLocaleString()} Ks</td>
                <td style="padding:5px 6px; text-align:right; color:#34d399; font-weight:800;">+${st.profit.toLocaleString()} Ks</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  };

  window.applyProductsTabSupplierFilter = function(val) {
    if (typeof window.setSupplierFilter === 'function') {
      window.setSupplierFilter(val);
    } else {
      window.currentSupplierFilter = val;
      if (typeof window.filterAdminProductList === 'function') window.filterAdminProductList();
    }
    window.renderProductsTabSupplierCard();
  };

  // Hook into product & supplier updates so this card stays 100% live and never disappears
  ['renderSupplierSystemUI', 'filterAdminProductList', 'saveProducts', 'switchAdminTab'].forEach(fnName => {
    const orig = window[fnName];
    if (typeof orig === 'function' && !orig.__tlmProdSupV239) {
      const wrapped = function() {
        const res = orig.apply(this, arguments);
        try { window.renderProductsTabSupplierCard(); } catch (_) {}
        return res;
      };
      wrapped.__tlmProdSupV239 = true;
      window[fnName] = wrapped;
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(window.renderProductsTabSupplierCard, 150));
  } else {
    setTimeout(window.renderProductsTabSupplierCard, 150);
  }
  window.addEventListener('load', () => setTimeout(window.renderProductsTabSupplierCard, 250));
})();


// =========================================================================
// STEP 3: PRO OPS DASHBOARD (COD RECONCILIATION, STOCK LEDGER, AUDIT TRAIL)
// =========================================================================
window.recordAdminAuditLog = function(type, summary) {
  try {
    const key = 'tlm_admin_audit_logs';
    const logs = JSON.parse(localStorage.getItem(key) || '[]');
    logs.push({
      time: new Date().toLocaleString('en-GB'),
      type: String(type || 'ACTION'),
      summary: String(summary || '')
    });
    if (logs.length > 100) logs.splice(0, logs.length - 100);
    localStorage.setItem(key, JSON.stringify(logs));
  } catch (_) {}
};

window.renderProOpsDashboard = function() {
  // 1. COD Reconciliation by busLineName / delivery
  const codBox = document.getElementById('codReconciliationBox');
  if (codBox && Array.isArray(window.orders || (typeof orders !== 'undefined' ? orders : []))) {
    const list = typeof orders !== 'undefined' ? orders : (window.orders || []);
    const map = {};
    list.forEach(o => {
      if (!o) return;
      const carrier = String(o.busLineName || o.deliveryService || o.delivery || 'Unassigned').trim() || 'Unassigned';
      if (!map[carrier]) map[carrier] = { count: 0, settled: 0, pending: 0, cancelled: 0 };
      const tot = Number(o.total || 0);
      const st = String(o.status || '');
      map[carrier].count += 1;
      if (st.includes('Returned') || st.includes('Cancelled') || st.includes('ပယ်ဖျက်')) {
        map[carrier].cancelled += tot;
      } else if (st.includes('Settled') || st.includes('ရှင်းပြီး') || st.includes('လက်ခံရရှိပြီး')) {
        map[carrier].settled += tot;
      } else {
        map[carrier].pending += tot;
      }
    });
    const rows = Object.entries(map).map(([k, v]) => `
      <tr style="border-bottom:1px solid #1e293b;">
        <td style="padding:6px; font-weight:600; color:#fff;">${k}</td>
        <td style="padding:6px; text-align:center;">${v.count}</td>
        <td style="padding:6px; text-align:right; color:#10b981;">${v.settled.toLocaleString()} Ks</td>
        <td style="padding:6px; text-align:right; color:#f59e0b;">${v.pending.toLocaleString()} Ks</td>
        <td style="padding:6px; text-align:right; color:#ef4444;">${v.cancelled.toLocaleString()} Ks</td>
      </tr>`).join('');
    codBox.innerHTML = rows
      ? `<table style="width:100%; border-collapse:collapse;">
          <thead><tr style="border-bottom:1px solid #334155; color:#94a3b8; font-size:0.72rem;">
            <th style="padding:6px; text-align:left;">ကားဂိတ် / Delivery</th>
            <th style="padding:6px; text-align:center;">အော်ဒါ</th>
            <th style="padding:6px; text-align:right;">ရပြီးငွေ (Settled)</th>
            <th style="padding:6px; text-align:right;">ကျန်ငွေ (Pending)</th>
            <th style="padding:6px; text-align:right;">Cancel/Return</th>
          </tr></thead><tbody>${rows}</tbody></table>`
      : '<div style="color:#94a3b8; padding:8px;">အော်ဒါမှတ်တမ်း မရှိသေးပါ</div>';
  }

  // 2. Stock Movement Ledger
  const ledBox = document.getElementById('stockLedgerBox');
  if (ledBox) {
    const prods = typeof products !== 'undefined' ? products : (window.products || []);
    const allLogs = [];
    prods.forEach(p => {
      if (p && Array.isArray(p.adjustmentLogs)) {
        p.adjustmentLogs.forEach(l => {
          allLogs.push({
            sku: p.sku || '-',
            name: p.name || '',
            color: l.color || '',
            action: l.action || '',
            qty: l.qty || 0,
            reason: l.reason || '',
            date: l.date || ''
          });
        });
      }
    });
    const rows = allLogs.reverse().slice(0, 100).map(l => {
      const badge = l.action === 'in' ? '<span style="color:#10b981;">➕ IN</span>'
                  : l.action === 'return' ? '<span style="color:#38bdf8;">🔄 RETURN</span>'
                  : l.action === 'out' ? '<span style="color:#f59e0b;">➖ OUT</span>'
                  : '<span style="color:#ef4444;">⚠️ DAMAGE</span>';
      return `<tr style="border-bottom:1px solid #1e293b;">
        <td style="padding:5px; color:#94a3b8; white-space:nowrap;">${l.date}</td>
        <td style="padding:5px;">${badge}</td>
        <td style="padding:5px; color:#fff;">${l.name}${l.color ? ' ['+l.color+']' : ''}</td>
        <td style="padding:5px; text-align:center; font-weight:700;">${l.qty}</td>
        <td style="padding:5px; color:#cbd5e1;">${l.reason}</td>
      </tr>`;
    }).join('');
    ledBox.innerHTML = rows
      ? `<table style="width:100%; border-collapse:collapse;">
          <thead><tr style="border-bottom:1px solid #334155; color:#94a3b8; font-size:0.72rem;">
            <th style="padding:5px; text-align:left;">ရက်စွဲ</th>
            <th style="padding:5px; text-align:left;">အမျိုးအစား</th>
            <th style="padding:5px; text-align:left;">ပစ္စည်း</th>
            <th style="padding:5px; text-align:center;">Qty</th>
            <th style="padding:5px; text-align:left;">အကြောင်းရင်း</th>
          </tr></thead><tbody>${rows}</tbody></table>`
      : '<div style="color:#94a3b8; padding:8px;">Stock အဝင်/အထွက် မှတ်တမ်း မရှိသေးပါ</div>';
  }

  // 3. Audit Trail
  const audBox = document.getElementById('adminAuditTrailBox');
  if (audBox) {
    try {
      const logs = JSON.parse(localStorage.getItem('tlm_admin_audit_logs') || '[]').reverse();
      audBox.innerHTML = logs.length
        ? logs.map(l => `<div style="padding:5px 0; border-bottom:1px solid #1e293b;"><span style="color:#64748b;">[${l.time}]</span> <b style="color:#38bdf8;">${l.type}</b> — ${l.summary}</div>`).join('')
        : '<div style="color:#94a3b8; padding:8px;">Admin လုပ်ဆောင်မှု မှတ်တမ်း မရှိသေးပါ (Stock ပြင်ဆင်မှု / Order Status ပြောင်းလဲမှုများ အလိုအလျောက် မှတ်တမ်းတင်ပါမည်)</div>';
    } catch (_) {}
  }
};


// =========================================================================
// DIRECT THERMAL / WAYBILL LABEL PRINT (58mm / 80mm, DISCREET PARCEL)
// =========================================================================
window.printThermalLabel = function(orderObj, widthMm) {
  const o = orderObj || (typeof currentActiveOrderForDetail !== 'undefined' ? currentActiveOrderForDetail : null);
  if (!o) return alert('Print ထုတ်မည့် အော်ဒါကို အရင်ရွေးပါ');
  const w = Number(widthMm) === 58 ? '58mm' : '80mm';
  const payText = String(o.payment || '').toUpperCase();
  const isCod = payText.includes('COD') || payText.includes('အိမ်အရောက်');
  const codAmt = Number(o.total || 0).toLocaleString() + ' Ks';
  const qrData = encodeURIComponent(String(o.id || ''));
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${qrData}`;

  const esc = s => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const win = window.open('', '_blank', 'width=420,height=650');
  if (!win) return alert('Pop-up block ဖြစ်နေပါသည်။ Browser setting တွင် Allow လုပ်ပေးပါ။');

  win.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Label-${esc(o.id)}</title>
<style>
  @page { size: ${w} auto; margin: 2mm; }
  * { box-sizing: border-box; font-family: sans-serif; }
  body { margin: 0; padding: 4px; width: ${w}; color: #000; background: #fff; font-size: 11px; }
  .box { border: 2px solid #000; padding: 6px; border-radius: 4px; }
  .hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px dashed #000; padding-bottom: 4px; margin-bottom: 5px; }
  .brand { font-weight: 800; font-size: 13px; }
  .discreet { background: #000; color: #fff; font-size: 9px; font-weight: 700; padding: 2px 5px; border-radius: 3px; text-transform: uppercase; }
  .lbl { font-size: 9.5px; color: #333; font-weight: 700; margin-top: 4px; }
  .val { font-size: 12px; font-weight: 800; line-height: 1.3; word-break: break-word; }
  .cod { margin: 6px 0; border: 2px solid #000; text-align: center; padding: 4px; font-weight: 900; font-size: 13px; }
  .ft { display: flex; justify-content: space-between; align-items: center; border-top: 1.5px dashed #000; padding-top: 5px; margin-top: 5px; }
  .qr img { width: 64px; height: 64px; display: block; }
  @media print { .no-print { display: none !important; } }
</style></head>
<body>
  <div class="box">
    <div class="hdr">
      <div class="brand">TOLIMOLI MYANMAR</div>
      <div class="discreet">100% Discreet Parcel</div>
    </div>
    <div class="lbl">လက်ခံသူ (TO):</div>
    <div class="val">${esc(o.customerName || o.name || o.buyerName || o.customer || o.fullName || '-')}</div>
    <div class="val">📞 ${esc(o.phone || '-')}</div>
    <div class="lbl">လိပ်စာ / မြို့နယ် / ကားဂိတ်:</div>
    <div class="val" style="font-size:11px;font-weight:700;">${esc(o.address || o.city || '-')}${o.busLineName ? ' | ' + esc(o.busLineName) : ''}</div>
    ${o.voucherNo ? `<div class="lbl">ဘောင်ချာ/Track: <b style="color:#000;">${esc(o.voucherNo)}</b></div>` : ''}
    <div class="cod">${isCod ? 'COD ကောက်ခံရန်: ' + codAmt : 'PAID / ငွေရှင်းပြီး'}</div>
    <div class="ft">
      <div>
        <div class="lbl" style="margin-top:0;">ORDER ID:</div>
        <div style="font-weight:800;font-size:11.5px;">${esc(o.id || '-')}</div>
        <div style="font-size:9px;margin-top:2px;">လျှို့ဝှက်ထုပ်ပိုးမှု • အတွင်းပစ္စည်းအမည် မဖော်ပြပါ</div>
      </div>
      <div class="qr"><img src="${qrUrl}" alt="QR" onload="setTimeout(()=>window.print(),250)" onerror="setTimeout(()=>window.print(),250)"></div>
    </div>
  </div>
  <div class="no-print" style="text-align:center;margin-top:10px;">
    <button onclick="window.print()" style="padding:6px 14px;font-weight:bold;cursor:pointer;">🖨️ Print Now</button>
    <button onclick="window.close()" style="padding:6px 12px;margin-left:6px;cursor:pointer;">Close</button>
  </div>
</body></html>`);
  win.document.close();
};


// =========================================================================
// OPEN LABEL APP (70x90mm) HIGH-CONTRAST PNG GENERATOR + MOBILE SHARE
// =========================================================================
window.downloadOpenLabelPng = function(orderObj) {
  const o = orderObj || (typeof currentActiveOrderForDetail !== 'undefined' ? currentActiveOrderForDetail : null);
  if (!o) return alert('Label ထုတ်မည့် အော်ဒါကို အရင်ရွေးပါ');

  const W = 560, H = 720; // 70mm x 90mm aspect ratio (203 DPI friendly)
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // White background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Outer border
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, W - 28, H - 28);

  const wrapText = (text, x, y, maxW, lineH, maxLines) => {
    const words = String(text || '-').split(/\s+/);
    let line = '', lines = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        line = words[i];
        y += lineH;
        lines++;
        if (maxLines && lines >= maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y);
    return y + lineH;
  };

  const name = o.customerName || o.name || o.buyerName || o.customer || o.fullName || '-';
  const phone = o.phone || '-';
  const addr = [o.address || o.city || '-', o.busLineName || ''].filter(Boolean).join(' | ');
  const payText = String(o.payment || '').toUpperCase();
  const isCod = payText.includes('COD') || payText.includes('အိမ်အရောက်');
  const codStr = isCod ? ('COD: ' + Number(o.total || 0).toLocaleString() + ' Ks') : 'PAID / ငွေရှင်းပြီး';

  // Header row
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('TOLIMOLI MYANMAR', 28, 56);
  ctx.fillRect(352, 30, 180, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('100% DISCREET', 382, 51);

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(14, 76); ctx.lineTo(W - 14, 76); ctx.stroke();

  // Name row
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Name:', 28, 110);
  ctx.font = 'bold 24px sans-serif';
  wrapText(name, 140, 110, 390, 30, 2);
  ctx.beginPath(); ctx.moveTo(14, 142); ctx.lineTo(W - 14, 142); ctx.stroke();

  // Contact row
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Contact:', 28, 178);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(String(phone), 140, 178);
  ctx.beginPath(); ctx.moveTo(14, 206); ctx.lineTo(W - 14, 206); ctx.stroke();

  // Address row
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Address:', 28, 242);
  ctx.font = 'bold 21px sans-serif';
  wrapText(addr, 140, 242, 390, 30, 5);
  ctx.beginPath(); ctx.moveTo(14, 390); ctx.lineTo(W - 14, 390); ctx.stroke();

  // Total / COD box
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Total:', 28, 434);
  ctx.lineWidth = 3;
  ctx.strokeRect(140, 404, 390, 48);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(codStr, 158, 437);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(14, 468); ctx.lineTo(W - 14, 468); ctx.stroke();

  // Product / Discreet row
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Product:', 28, 504);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Cosmetics (Discreet Parcel)', 140, 504);
  ctx.beginPath(); ctx.moveTo(14, 526); ctx.lineTo(W - 14, 526); ctx.stroke();

  // Remark / Voucher row
  const remParts = [o.remark || o.note || '', o.busLineName ? ('ဂိတ်: ' + o.busLineName) : '', o.stationPhone ? ('ဖုန်း: ' + o.stationPhone) : '', o.voucherNo ? ('V: ' + o.voucherNo) : ''].filter(Boolean); const rem = remParts.join(' | ') || '-';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Remark:', 28, 560);
  ctx.font = '18px sans-serif';
  wrapText(rem, 140, 560, 250, 24, 2);

  // Order ID + Thank you footer
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('ID: ' + String(o.id || '-'), 28, 636);
  ctx.font = '16px sans-serif';
  ctx.fillText('ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါတယ်ခင်ဗျာ', 28, 678);

  let exported = false;
  const exportCanvas = () => {
    if (exported) return;
    exported = true;
    const filename = 'Label-' + String(o.id || 'order') + '.png';
    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/png');
    } catch (err) {
      return alert('Label ပုံထုတ်မရပါ: ' + (err && err.message ? err.message : 'Canvas error'));
    }

    // Convert directly to Blob so mobile Share/Save responds instantly without hanging
    try {
      canvas.toBlob((blob) => {
        if (typeof window.tlmShowVoucherSaveFallback === 'function') {
          window.tlmShowVoucherSaveFallback(dataUrl, filename, blob);
        }
      }, 'image/png');
    } catch (_) {
      if (typeof window.tlmShowVoucherSaveFallback === 'function') {
        window.tlmShowVoucherSaveFallback(dataUrl, filename, null);
      }
    }

    // Also try auto-download in parallel
    try {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (_) {}
  };

  // 1.5s timeout so slow/VPN networks never block the button
  const qrTimer = setTimeout(exportCanvas, 1500);
  const qr = new Image();
  qr.crossOrigin = 'anonymous';
  qr.onload = () => {
    clearTimeout(qrTimer);
    try { ctx.drawImage(qr, 412, 538, 116, 116); } catch (_) {}
    exportCanvas();
  };
  qr.onerror = () => {
    clearTimeout(qrTimer);
    exportCanvas();
  };
  qr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=' + encodeURIComponent(String(o.id || ''));
};


// =========================================================================
// OPEN LABEL APP: BATCH EXPORT ORDERS AS CSV (EXCEL IMPORT)
// =========================================================================
window.exportOpenLabelCsv = function() {
  const list = (typeof orders !== 'undefined' ? orders : (window.orders || [])).filter(o => {
    if (!o) return false;
    const st = String(o.status || '').toLowerCase();
    return !st.includes('cancelled') && !st.includes('returned') && !st.includes('ပယ်ဖျက်');
  });
  if (list.length === 0) return alert('Export လုပ်ရန် အော်ဒါ မရှိသေးပါ');

  const csvEsc = v => '"' + String(v || '').replace(/\r?\n/g, ' ').replace(/"/g, '""') + '"';
  const headers = ['Name', 'Contact', 'Address', 'Total', 'Product', 'Remark', 'OrderID'];
  const rows = list.map(o => {
    const name = o.customerName || o.name || o.buyerName || o.customer || o.fullName || '-';
    const phone = o.phone || '-';
    const addr = [o.address || o.city || '-', o.busLineName || ''].filter(Boolean).join(' | ');
    const payText = String(o.payment || '').toUpperCase();
    const isCod = payText.includes('COD') || payText.includes('အိမ်အရောက်');
    const total = isCod ? ('COD: ' + Number(o.total || 0).toLocaleString() + ' Ks') : 'PAID';
    const rem = [o.remark || o.note || '', o.stationPhone ? ('ဖုန်း: ' + o.stationPhone) : '', o.voucherNo ? ('V: ' + o.voucherNo) : ''].filter(Boolean).join(' | ');
    return [name, phone, addr, total, 'Cosmetics (Discreet)', rem || '-', o.id || ''].map(csvEsc).join(',');
  });

  // UTF-8 BOM so Myanmar Unicode renders properly in Excel & Open Label App
  const csvContent = '\uFEFF' + headers.join(',') + '\r\n' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'OpenLabel-Orders-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
};
