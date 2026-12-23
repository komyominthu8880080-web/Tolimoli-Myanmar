
// =========================================================================
// UNIVERSAL MODAL STACK: STEP-BY-STEP BACK & X NAVIGATION (CUSTOMER + ADMIN)
// =========================================================================
if (!window.__tlmModalPopstateBound) {
  window.__tlmModalPopstateBound = true;
  window.__tlmModalHistory = window.__tlmModalHistory || [];
  window.__tlmSkipPop = false;

  window.addEventListener('popstate', () => {
    // Step-nav owns customer/admin Back so this legacy handler cannot close extra layers.
    if (window.__tlmStepNav) return;
    if (window.__tlmSkipPop) {
      window.__tlmSkipPop = false;
      return;
    }
    if (window.__tlmModalHistory && window.__tlmModalHistory.length > 0) {
      const topId = window.__tlmModalHistory.pop();
      const topEl = document.getElementById(topId);
      if (topEl) {
        try {
          topEl.querySelectorAll('video').forEach(v => { try { v.pause(); v.currentTime = 0; } catch (_) {} });
          topEl.querySelectorAll('iframe').forEach(f => { try { f.src = ''; } catch (_) {} });
        } catch (_) {}
        topEl.classList.remove('active');
        topEl.style.setProperty('display', 'none', 'important');
      }
      // Restore previous modal in stack if any
      if (window.__tlmModalHistory.length > 0) {
        const prevId = window.__tlmModalHistory[window.__tlmModalHistory.length - 1];
        const prevEl = document.getElementById(prevId);
        if (prevEl) {
          prevEl.classList.add('active');
          prevEl.style.setProperty('display', 'flex', 'important');
          prevEl.style.setProperty('opacity', '1', 'important');
          prevEl.style.setProperty('visibility', 'visible', 'important');
        }
      } else {
        document.body.classList.remove('modal-open');
        const topHeader = document.querySelector('header');
        if (topHeader) topHeader.style.removeProperty('display');
        const catWrapper = document.querySelector('.category-bar-wrapper') || document.querySelector('.category-wrapper');
        if (catWrapper) catWrapper.style.removeProperty('display');
        const bottomBar = document.querySelector('.mobile-bottom-bar');
        if (bottomBar) bottomBar.style.removeProperty('display');
      }
    }
  });
}


// =========================================================================
// VOUCHER HELPERS: html2canvas RETRY + IN-APP BROWSER SAVE FALLBACK
// =========================================================================
window.tlmEnsureHtml2Canvas = function(cb, tries) {
  tries = tries || 0;
  if (typeof html2canvas !== 'undefined') return cb(true);
  if (tries === 0 && !document.getElementById('tlm-h2c-loader')) {
    const s = document.createElement('script');
    s.id = 'tlm-h2c-loader';
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    s.onload = () => cb(typeof html2canvas !== 'undefined');
    s.onerror = () => cb(false);
    document.head.appendChild(s);
    return;
  }
  if (tries >= 15) return cb(false);
  setTimeout(() => window.tlmEnsureHtml2Canvas(cb, tries + 1), 300);
};

window.tlmShowVoucherSaveFallback = function(dataUrl, filename, directBlob) {
  let ov = document.getElementById('tlmVoucherFallbackModal');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'tlmVoucherFallbackModal';
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:16px;';
    ov.innerHTML = `<div style="background:#0f172a;border:1px solid #334155;border-radius:12px;max-width:360px;width:100%;padding:14px;text-align:center;color:#fff;">
      <div style="font-size:0.85rem;font-weight:700;color:#ffd700;margin-bottom:6px;">📲 ပုံကို ဖိထားပြီး Save ပါ</div>
      <div style="font-size:0.72rem;color:#94a3b8;margin-bottom:8px;">In-App Browser ဖြစ်နေပါက အောက်ပါပုံပေါ် လက်ဖိထား၍ Save Image ကို ရွေးပါ။</div>
      <img id="tlmVoucherFallbackImg" alt="Voucher" style="max-width:100%;max-height:60vh;border-radius:8px;border:1px solid #334155;margin-bottom:10px;">
      <div style="display:flex;gap:8px;justify-content:center;">
        <button type="button" id="tlmVoucherShareBtn" style="display:none;background:#10b981;color:#fff;border:none;padding:7px 14px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;">Share / Save</button>
        <button type="button" onclick="document.getElementById('tlmVoucherFallbackModal').style.display='none';" style="background:#334155;color:#fff;border:none;padding:7px 16px;border-radius:8px;font-size:0.78rem;cursor:pointer;">ပိတ်မည်</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
  }
  const img = document.getElementById('tlmVoucherFallbackImg');
  if (img) img.src = dataUrl;
  const shareBtn = document.getElementById('tlmVoucherShareBtn');
  if (shareBtn && navigator.canShare) {
    shareBtn.style.display = 'inline-block';
    shareBtn.onclick = async () => {
      try {
        const blob = directBlob || await (await fetch(dataUrl)).blob();
        const file = new File([blob], filename || 'Voucher.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: filename || 'Voucher' });
        }
      } catch (_) {}
    };
  }
  ov.style.display = 'flex';
};


// =========================================================================
// STEP 4: SMART SEARCH & IN-STOCK-FIRST HELPER
// =========================================================================
window.tlmSmartMatch = function(p, query) {
  if (!query) return true;
  if (!p) return false;
  const q = String(query).toLowerCase().trim();
  const hay = `${p.name || ''} ${p.sku || ''} ${p.category || ''} ${(Array.isArray(p.categories) ? p.categories.join(' ') : '')} ${p.description || ''}`.toLowerCase();
  if (hay.includes(q)) return true;
  // Multi-word token match
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every(t => hay.includes(t))) return true;
  // Simple 1-char typo tolerance for single-word latin queries >= 4 chars
  if (tokens.length === 1 && q.length >= 4 && /^[a-z0-9-]+$/.test(q)) {
    const words = hay.split(/[^a-z0-9-]+/).filter(w => w.length >= 3);
    for (const w of words) {
      if (Math.abs(w.length - q.length) <= 1) {
        let diff = 0;
        const len = Math.min(w.length, q.length);
        for (let i = 0; i < len; i++) {
          if (w[i] !== q[i]) diff++;
          if (diff > 1) break;
        }
        if (diff + Math.abs(w.length - q.length) <= 1) return true;
      }
    }
  }
  return false;
};

// Automatically apply in-stock-first priority after catalog renders (non-destructive)
window.tlmApplyInStockFirstDom = function() {
  const grid = document.getElementById('productGrid') || document.getElementById('catalogGrid');
  if (!grid || !grid.children || grid.children.length < 2) return;
  const cards = Array.from(grid.children);
  const out = cards.filter(c => /out of stock|ပစ္စည်းကုန်/i.test(c.textContent || ''));
  if (out.length > 0 && out.length < cards.length) {
    out.forEach(c => grid.appendChild(c));
  }
};

window.attachAdminChatNoti = window.attachAdminChatNoti || function(){};
window.cartReservationTimer = window.cartReservationTimer || null;
// === Extracted from script [10] ===
function updateSoundToggleUI() { if (typeof applySoundToggleUI === "function") applySoundToggleUI(typeof isAudioMuted !== "undefined" ? isAudioMuted : false); }
    if (false && 'serviceWorker' in navigator) {
      
    // GLOBAL ADMIN BACKGROUND CHAT NOTIFICATION LISTENER

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(err => console.log('SW Note:', err));
      });
    }

    var deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredPrompt = e;
      const b = document.getElementById('btnInstallAppBottom');
      if (b) b.style.display = 'flex';
    });

    function triggerInstallPrompt() {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(res => {
          if (res.outcome === 'accepted') {
            deferredPrompt = null;
          }
        });
      } else {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
        if (isIOS) {
          alert('📱 iPhone / iPad တွင် App သွင်းရန် -\nSafari ရဲ့ အောက်ဘက် (သို့မဟုတ် အပေါ်ဘက်) ရှိ Share ခလုတ် (⬆️) ကို နှိပ်ပြီး "Add to Home Screen (ပင်မစာမျက်နှာသို့ ထည့်မည်)" ကို ရွေးပေးပါခင်ဗျာ။');
        } else {
          alert('📱 Android / Chrome တွင် App သွင်းရန် -\nBrowser ၏ ညာဘက်အပေါ်ထောင့်ရှိ Menu (⋮ သုံးစက်) ကို နှိပ်ပြီး "Install app" သို့မဟုတ် "Add to Home screen" ကို နှိပ်၍ သွင်းယူနိုင်ပါသည်ခင်ဗျာ။');
        }
      }
    }

    function quickExit() {
      window.location.replace("https://www.google.com");
    }

    const defaultHomeDelivery = [
      "ရန်ကုန် (ကျောက်တံတား)", "ရန်ကုန် (ပန်းဘဲတန်း)", "ရန်ကုန် (လသာ)", "ရန်ကုန် (လမ်းမတော်)", "ရန်ကုန် (ဗိုလ်တထောင်)", "ရန်ကုန် (ပုဇွန်တောင်)",
      "ရန်ကုန် (ဗဟန်း)", "ရန်ကုန် (စမ်းချောင်း)", "ရန်ကုန် (ကမာရွတ်)", "ရန်ကုန် (ဒဂုံ)", "ရန်ကုန် (အလုံ)", "ရန်ကုန် (ကြည့်မြင်တိုင်)",
      "ရန်ကုန် (မရမ်းကုန်း)", "ရန်ကုန် (လှိုင်)", "ရန်ကုန် (ရန်ကင်း)", "ရန်ကုန် (တာမွေ)", "ရန်ကုန် (မင်္ဂလာတောင်ညွန့်)", "ရန်ကုန် (သင်္ဃန်းကျွန်း)",
      "ရန်ကုန် (တောင်ဥက္ကလာ)", "ရန်ကုန် (မြောက်ဥက္ကလာ)", "ရန်ကုန် (ဒဂုံမြို့သစ်မြောက်ပိုင်း)", "ရန်ကုန် (ဒဂုံမြို့သစ်တောင်ပိုင်း)", "ရန်ကုန် (ဒဂုံမြို့သစ်အရှေ့ပိုင်း)",
      "ရန်ကုန် (ဒဂုံဆိပ်ကမ်း)", "ရန်ကုန် (သာကေတ)", "ရန်ကုန် (ဒေါပုံ)", "ရန်ကုန် (အင်းစိန်)", "ရန်ကုန် (လှိုင်သာယာ)", "ရန်ကုန် (ရွှေပြည်သာ)",
      "ရန်ကုန် (မင်္ဂလာဒုံ)", "ရန်ကုန် (ထောက်ကြန့်)", "ရန်ကုန် (မှော်ဘီ)", "ရန်ကုန် (တိုက်ကြီး)", "ရန်ကုန် (သန်လျင်)", "ရန်ကုန် (ကျောက်တန်း)", "ရန်ကုန် (ခရမ်း)", "ရန်ကုန် (သုံးခွ)",
      "မန္တလေး", "သာစည်", "အမရပူရ", "ပုသိမ်ကြီး", "မြစ်ငယ်", "ပုလိပ်", "အုန်းချော", "တံတားဦး", "ကျောက်ဆည်", "ကျောက်ပန်းတောင်း", "မိတ္ထီလာ", "ဝမ်းတွင်း", "ပြင်ဦးလွင်", "အနီးစခန်း", "မြင်ခြံ", "ပုဂံ", "ညောင်ဦး",
      "မကွေး", "မင်းဘူး", "စကု", "တောင်တွင်းကြီး", "ရေနံချောင်း", "သရက်", "အောင်လံ",
      "တောင်ကြီး", "အေးသာယာ", "ရပ်စောက်", "ရွှေညောင်", "အောင်ပန်း", "ဟိုပုံး", "ညောင်ရွှေ", "လွိုင်ကော်",
      "ဘားအံ", "လှိုင်းဘွဲ့", "မြိုင်ကလေး",
      "မော်လမြိုင်", "မုဒုံ", "သထုံ", "ဘီးလင်း", "ကျိုက်ထို", "သံဖြူဇရပ်", "ရေး", "ပေါင်", "ကျိုက်မရော", "ချောင်းဆုံ",
      "နေပြည်တော် (တပ်ကုန်း)", "နေပြည်တော် (ပျဉ်းမနား)", "နေပြည်တော် (သပြေကုန်း)", "နေပြည်တော် (ရေဆင်း)", "နေပြည်တော် (ပုဗ္ဗသီရိ)", "နေပြည်တော် (လယ်ဝေး)",
      "ပဲခူး", "တောင်ငူ", "တောကျွဲအင်း", "ဖြူး", "ညောင်လေးပင်", "ပေါင်းတည်", "နတ်တလင်း", "ဒိုက်ဦး", "အုတ်တွင်း", "ကဝ", "ရေတာရှည်",
      "ထားဝယ်", "မြိတ်",
      "ပုသိမ်", "ဟင်္သာတ", "မြောင်းမြ", "ပန်းတနော်", "ဇလွန်", "ကျုံပျော်", "မအူပင်", "ဝါးခဲမ", "ဖျာပုံ", "ကျိုက်လတ်", "အိမ်မဲ", "လပွတ္တာ",
      "စစ်ကိုင်း", "ရွှေဘို", "မုံရွာ"
    ];

    const defaultBusDelivery = [
      "မြစ်ကြီးနား (ဂိတ်ချ)", "ဖားကန့် (ဂိတ်ချ)", "တနိုင်း (ဂိတ်ချ)", "မိုးမောက် (ဂိတ်ချ)", "ဝိုင်းမော် (ဂိတ်ချ)", "မိုးကောင်း (ဂိတ်ချ)", "မိုးညှင်း (ဂိတ်ချ)", "နမ္မတီး (ဂိတ်ချ)", "ဗန်းမော် (ဂိတ်ချ)",
      "မြဝတီ (ဂိတ်ချ)", "ကော့ကရိတ် (ဂိတ်ချ)", "မူဆယ် (ဂိတ်ချ)", "ကျောက်မဲ (ဂိတ်ချ)", "သီပေါ (ဂိတ်ချ)",
      "စစ်တွေ (ဂိတ်ချ)", "ကျောက်ဖြူ (ဂိတ်ချ)", "တောင်ကုတ် (ဂိတ်ချ)", "သံတွဲ (ဂိတ်ချ)", "မာန်အောင် (ဂိတ်ချ)", "မင်းပြား (ဂိတ်ချ)", "ကျောက်တော် (ဂိတ်ချ)", "မြောက်ဦး (ဂိတ်ချ)", "အမ်း (ဂိတ်ချ)", "ရမ်းဗြဲ (ဂိတ်ချ)",
      "ဟားခါး (ဂိတ်ချ)", "တမူး (ဂိတ်ချ)", "ထီးချိုင့် (ဂိတ်ချ)", "ကောလင်း (ဂိတ်ချ)", "ဆားလင်းကြီး (ဂိတ်ချ)",
      "မိုးကုတ် (ဂိတ်ချ)", "သပိတ်ကျင်း (ဂိတ်ချ)", "ငါန်းဇွန် (ဂိတ်ချ)", "တောင်သာ (ဂိတ်ချ)", "နွားထိုးကြီး (ဂိတ်ချ)",
      "ပြည် (ဂိတ်ချ)", "ရွှေတောင် (ဂိတ်ချ)", "ပေါက်ခေါင်း (ဂိတ်ချ)", "ရွှေကျင် (ဂိတ်ချ)",
      "အခြား မြန်မာတစ်နိုင်ငံလုံး မြို့များ (ကားဂိတ်အရောက်ပို့)"
    ];

        var deliveryConfig = {
      companies: [
        {
          id: 'home',
          name: 'Royal Express အိမ်အရောက်',
          fee: 5000,
          days: '1 - 2 ရက်',
          isCod: true,
          townships: defaultHomeDelivery
        },
        {
          id: 'bus',
          name: 'ကားဂိတ်ချ',
          fee: 2000,
          days: '2 - 3 ရက်',
          isCod: false,
          townships: defaultBusDelivery
        }
      ]
    };
    try {
      var sDeli = JSON.parse(localStorage.getItem('tm_delivery_config'));
      if (sDeli) {
        if (Array.isArray(sDeli.companies)) {
          deliveryConfig = sDeli;
        } else {
          deliveryConfig = {
            companies: [
              {
                id: 'home',
                name: 'Royal Express အိမ်အရောက်',
                fee: Number(sDeli.homeFee) || 5000,
                days: sDeli.homeDaysDefault || '1 - 2 ရက်',
                isCod: true,
                townships: sDeli.homeTownships || defaultHomeDelivery
              },
              {
                id: 'bus',
                name: 'ကားဂိတ်ချ',
                fee: Number(sDeli.busFee) || 2000,
                days: sDeli.busDaysDefault || '2 - 3 ရက်',
                isCod: false,
                townships: sDeli.busTownships || defaultBusDelivery
              }
            ]
          };
        }
      }
    } catch(e) {}

    var currentSelectedTownship = "", currentDeliveryService = "", currentDeliveryFee = 0, currentEstimatedDays = "";

    function initTownshipDatalist() {
  const dl = document.getElementById('townshipList');
  if (!dl) return;
  dl.innerHTML = '';

  const comps = (typeof deliveryConfig !== 'undefined' && deliveryConfig && Array.isArray(deliveryConfig.companies)) ? deliveryConfig.companies : [];
  const addedSet = new Set();

  comps.forEach(comp => {
    const compName = comp.name || 'Deli';
    const list = comp.townDetails || (Array.isArray(comp.townships) ? comp.townships.map(t => ({ name: t, fee: comp.fee, duration: comp.days, cod: comp.isCod !== false })) : []);
    
    list.forEach(t => {
      const tName = (typeof t === 'string' ? t : t.name || '').trim();
      const tFee = typeof t === 'object' && t.fee !== undefined ? t.fee : comp.fee;
      if (tName && !addedSet.has(tName)) {
        addedSet.add(tName);
        const opt = document.createElement('option');
        opt.value = tName;
        opt.label = `${tName} - ${compName} (${Number(tFee || 0).toLocaleString()} Ks)`;
        dl.appendChild(opt);
      }
    });
  });
}

   // ==========================================
// 🚀 BULLETPROOF SMART DELI ENGINE (FIXED & ENHANCED)
// ==========================================

// ၁။ Quick Pills & Clear Button
function selectQuickTownship(townName) {
  const input = document.getElementById('custTownshipInput');
  if (!input) return;
  input.value = townName;
  
  // Input အကွက်ထဲ အချက်အလက် တိုက်ရိုက်ထည့်သွင်းပြီး Event နှိုးဆွခြင်း
  const evt = new Event('input', { bubbles: true });
  input.dispatchEvent(evt);
  handleTownshipSelect();
}

function clearTownshipInput() {
  if (typeof window.tlmClearDeliSelection === 'function') {
    window.tlmClearDeliSelection();
    return;
  }
  const input = document.getElementById('custTownshipInput');
  if (input) input.value = '';
  localStorage.removeItem('tm_saved_township');
  localStorage.removeItem('tm_saved_deliservice');
  handleTownshipSelect();
}

// ၁။ ရောက်ရှိမည့်ရက် အတိအကျ တွက်ချက်ပေးသည့် Engine (Burmese Date Engine)
function calculateEstimatedDeliveryDateText(daysStr) {
  let minDays = 1, maxDays = 2;
  const numMatches = (daysStr || '').match(/\d+/g);
  if (numMatches && numMatches.length >= 2) {
    minDays = parseInt(numMatches[0], 10);
    maxDays = parseInt(numMatches[1], 10);
  } else if (numMatches && numMatches.length === 1) {
    minDays = parseInt(numMatches[0], 10);
    maxDays = minDays + 1;
  }

  const burmeseMonths = ["ဇန်နဝါရီ", "ဖေဖော်ဝါရီ", "မတ်", "ဧပြီ", "မေ", "ဇွန်", "ဇူလိုင်", "ဩဂုတ်", "စက်တင်ဘာ", "အောက်တိုဘာ", "နိုဝင်ဘာ", "ဒီဇင်ဘာ"];
  const burmeseDays = ["တနင်္ဂနွေ", "တနင်္လာ", "အင်္ဂါ", "ဗုဒ္ဓဟူး", "ကြာသပတေး", "သောကြာ", "စနေ"];

  const now = new Date();
  const d1 = new Date(now);
  d1.setDate(now.getDate() + minDays);
  const d2 = new Date(now);
  d2.setDate(now.getDate() + maxDays);

  const mName = burmeseMonths[d1.getMonth()];
  return `${mName} ${d1.getDate()} မှ ${d2.getDate()} ရက် (${burmeseDays[d1.getDay()]}/${burmeseDays[d2.getDay()]}) အတွင်း`;
}

// မြို့နယ်ရိုက်ထည့်မှုနှင့် Admin Dashboard ရှိ Deli ကုမ္ပဏီများ တိုက်ရိုက်ချိတ်ဆက်ခြင်း
// မြို့နယ်ရိုက်ထည့်မှုနှင့် Admin Dashboard ရှိ Deli ကုမ္ပဏီများ တိုက်ရိုက်ချိတ်ဆက်ခြင်း (ရန်ကုန်အတွက် ကားဂိတ်စစ်ထုတ်ခြင်း)
function handleTownshipSelect() {
  const input = document.getElementById('custTownshipInput');
  let val = input ? input.value.trim() : '';
  const clearBtn = document.getElementById('btnTownshipClear');
  const busGateSec = document.getElementById('customerBusGateSection');
  const deliContainer = document.getElementById('dynamicDeliOptionsContainer');
  const cardsList = document.getElementById('deliServiceCardsList');
  const alertEl = document.getElementById('townshipRequiredAlert');

  if (clearBtn) clearBtn.style.display = val ? 'flex' : 'none';
  if (alertEl) alertEl.style.display = 'none';

  if (!val) {
    const sb = document.getElementById('townshipSuggestionsBox');
    if (sb) sb.style.display = 'none';
    currentDeliveryFee = 0;
    currentSelectedTownship = '';
    currentDeliveryService = '';
    currentEstimatedDays = '';
    if (busGateSec) busGateSec.style.display = 'none';
    if (deliContainer) deliContainer.style.setProperty('display', 'none', 'important');
    updateCheckoutGrandTotal(0);
    return;
  }

  currentSelectedTownship = val;
  const cleanVal = val.toLowerCase().replace(/(မြို့နယ်|မြို့)/g, '').trim();
  const isYangon = /စမ်းချောင်း|လှိုင်|ကမာရွတ်|ဗဟန်း|ဒဂုံ|တာမွေ|အင်းစိန်|မရမ်းကုန်း|ကျောက်တံတား|ပန်းဘဲတန်း|လသာ|လမ်းမတော်|ဗိုလ်တထောင်|ပုဇွန်တောင်|အလုံ|ကြည့်မြင်တိုင်|ရန်ကင်း|မင်္ဂလာတောင်ညွန့်|သင်္ဃန်းကျွန်း|တောင်ဥက္ကလာ|မြောက်ဥက္ကလာ|ဒဂုံမြို့သစ်|သာကေတ|ဒေါပုံ|လှိုင်သာယာ|ရွှေပြည်သာ|မင်္ဂလာဒုံ|ထောက်ကြန့်|မှော်ဘီ|တိုက်ကြီး|သန်လျင်|ကျောက်တန်း|ခရမ်း|သုံးခွ|yangon|ygn|ရန်ကုန်/i.test(val);

  const comps = (typeof deliveryConfig !== 'undefined' && deliveryConfig && Array.isArray(deliveryConfig.companies)) 
                ? deliveryConfig.companies 
                : [];

  let availableDeliOptions = [];
  let hasAnyTownMatch = false;
  const suggBox = document.getElementById('townshipSuggestionsBox');
  const allTownNamesSet = new Set();

  comps.forEach(comp => {
    const townList = comp.townDetails || (Array.isArray(comp.townships) ? comp.townships.map(t => ({ name: t, fee: comp.fee, duration: comp.days, cod: comp.isCod !== false })) : []);
    
    const matchedTown = townList.find(t => {
      const tName = (typeof t === 'string' ? t : t.name || '').toLowerCase().replace(/(မြို့နယ်|မြို့)/g, '').trim();
      if (tName) allTownNamesSet.add(typeof t === 'string' ? t.trim() : (t.name || '').trim());
      return tName && (cleanVal === tName);
    });

    const isBus = (comp.name || '').includes('ကားဂိတ်') || comp.id === 'bus';

    // 🛑 အရေးကြီးချက်: ရန်ကုန်မြို့တွင်းဖြစ်ပါက ကားဂိတ်ချ Deli ကို လုံးဝ မထည့်ပေးပါ
    if (isYangon && isBus) return;

    if (matchedTown) {
      hasAnyTownMatch = true;
      availableDeliOptions.push({
        id: comp.id || ('comp_' + Math.random()),
        name: comp.name || 'Deli',
        fee: (matchedTown.fee !== undefined && matchedTown.fee !== null) ? Number(matchedTown.fee) : Number(comp.fee || 0),
        duration: matchedTown.duration || comp.days || '2 - 3 ရက်',
        cod: matchedTown.cod !== undefined ? matchedTown.cod : (comp.isCod !== false),
        isBus: isBus,
        notice: comp.customerNotice || ''
      });
    } else if (!isYangon && isBus) {
      // နယ်မြို့များအတွက် ကားဂိတ်ချ Option အမြဲ ပါဝင်စေခြင်း
      availableDeliOptions.push({
        id: comp.id || 'bus',
        name: comp.name || 'ကားဂိတ်အရောက်ပို့',
        fee: Number(comp.fee) || 2500,
        duration: comp.days || '1 - 2 ရက်',
        cod: comp.isCod === true,
        isBus: true,
        notice: comp.customerNotice || 'နယ်ရောက်တန်ဆာခအား ဂိတ်ရောက်မှ ပေးချေရန်'
      });
    }
  });

  // အကယ်၍ Admin ထဲတွင် မြို့မထည့်ရသေးပါက Default အဖြစ် အိမ်အရောက် Deli ကို ပြသခြင်း
  if (!hasAnyTownMatch) {
    const matchingSuggestions = Array.from(allTownNamesSet).filter(rawN => {
      const norm = rawN.toLowerCase().replace(/\([^)]*\)/g, '').trim();
      return norm.includes(cleanVal) || cleanVal.includes(norm);
    }).slice(0, 12);

    // 1. စာရင်းထဲရှိ မြို့နယ်များနှင့် တစ်ဝက်တစ်ပျက် တိုက်ဆိုင်နေပါက Autocomplete စာရင်းပြပြီး Deli ကို ခေတ္တပိတ်ထားမည်
    if (matchingSuggestions.length > 0) {
      if (suggBox) {
        suggBox.style.display = 'block';
        suggBox.innerHTML = matchingSuggestions.map(tName => {
          const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
          return `
          <div onclick="selectQuickTownship('${String(tName).replace(/'/g, "\\'")}')" style="padding:8px 12px; font-size:12px; color:#f8fafc; border-bottom:1px solid rgba(255,255,255,0.06); cursor:pointer; display:flex; align-items:center; justify-content:space-between;">
            <span><i class="fas fa-map-marker-alt" style="color:#f59e0b; margin-right:6px;"></i>${esc(tName)}</span>
            <span style="font-size:10px; color:#38bdf8;">ရွေးမည် →</span>
          </div>
        `;}).join('');
      }
      currentDeliveryFee = 0;
      currentDeliveryService = '';
      currentEstimatedDays = '';
      if (deliContainer) deliContainer.style.setProperty('display', 'none', 'important');
      if (busGateSec) busGateSec.style.display = 'none';
      updateCheckoutGrandTotal(0);
      return;
    }

    // 2. စာရင်းထဲ လုံးဝမပါသော နယ်မြို့နာမည် (အနည်းဆုံး ၂ လုံးအထက်) ဖြစ်ပါက ကားဂိတ်ချ Deli နှင့် မှတ်ချက်ကို ပြန်ဖွင့်ပေးမည်
    if (suggBox) suggBox.style.display = 'none';
    if (cleanVal.length < 2 || availableDeliOptions.length === 0) {
      currentDeliveryFee = 0;
      currentDeliveryService = '';
      currentEstimatedDays = '';
      if (deliContainer) deliContainer.style.setProperty('display', 'none', 'important');
      if (busGateSec) busGateSec.style.display = 'none';
      updateCheckoutGrandTotal(0);
      return;
    }
  } else if (suggBox) {
    suggBox.style.display = 'none';
  }

  if (availableDeliOptions.length === 0 && comps.length > 0) {
    const firstComp = comps.find(c => !((c.name || '').includes('ကားဂိတ်') || c.id === 'bus')) || comps[0];
    if (firstComp) {
      availableDeliOptions.push({
        id: firstComp.id,
        name: firstComp.name,
        fee: Number(firstComp.fee) || 5000,
        duration: firstComp.days || '24နာရီအတွင်း',
        cod: firstComp.isCod !== false,
        isBus: false,
        notice: firstComp.customerNotice || ''
      });
    }
  }

  if (isYangon && !availableDeliOptions.some(o => o.isTaxi)) {
    availableDeliOptions.push({
      id: 'yangon_taxi_express',
      name: 'Taxi / အမြန်ပို့ (Yangon Express)',
      fee: 0,
      duration: '၁ – ၂ နာရီအတွင်း အမြန်ပို့ဆောင်ပေးပါသည်',
      cod: false,
      isBus: false,
      isTaxi: true,
      notice: 'Taxi ခကို ပစ္စည်းရောက်ချိန် ရှင်းပေးရပါမည် (ပစ္စည်းဖိုး ငွေကြိုလွှဲသီးသန့်)'
    });
  }

  window.currentAvailableDeliList = availableDeliOptions;
  // ဝယ်သူဘက်ခြမ်း UI Cards တည်ဆောက်ပြသခြင်း
  if (deliContainer && cardsList) {
    deliContainer.style.setProperty('display', 'block', 'important');
    cardsList.style.setProperty('display', 'block', 'important');

    let defaultIdx = 0;
    const saved = localStorage.getItem('tm_saved_deliservice');
    if (saved) {
      const idx = availableDeliOptions.findIndex(o => o.name === saved);
      if (idx > -1) defaultIdx = idx;
    }
    const unknownTownBanner = (!hasAnyTownMatch && !isYangon)
      ? `<div style="background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.45); border-radius:8px; padding:8px 10px; margin-bottom:8px; font-size:11px; color:#fde047; line-height:1.45;">
          ℹ️ <b>"${val}"</b> ကို အိမ်အရောက်ငွေချေ (COD) မြို့စာရင်းတွင် မတွေ့ပါ — စာလုံးပေါင်း ပြန်စစ်ကြည့်ပါ (သို့) စာရင်းမပါဝင်သော နယ်မြို့ဖြစ်ပါက အောက်ပါ <b>ကားဂိတ်ချ / ငွေကြိုလွှဲ</b> စနစ်ဖြင့် ပို့ဆောင်ပေးပါသည်။
        </div>`
      : '';
    cardsList.innerHTML = unknownTownBanner + availableDeliOptions.map((opt, idx) => {
      const isBus = opt.isBus;
      const isTaxi = Boolean(opt.isTaxi);
      const iconStr = isTaxi ? '🚕' : (isBus ? '🚌' : '🚚');
      const priceBadge = isTaxi
        ? '<span style="color:#38bdf8; font-size:11.5px;">Taxi ခ ကျသင့်ငွေအတိုင်း</span>'
        : `${Number(opt.fee).toLocaleString()} Ks`;
      const codTagText = isTaxi
        ? '💳 ငွေကြိုလွှဲသီးသန့် (COD မရပါ)'
        : (opt.cod ? '💵 COD ရရှိသည်' : '💳 ငွေကြိုရှင်းရပါမည်');
      return `
        <div class="deli-option-card-smart ${idx === defaultIdx ? 'active-selected' : ''}" 
             id="deliSmartCard_${idx}" 
             onclick="selectDeliSmartCard(${idx})"
             style="background:${idx === defaultIdx ? 'rgba(212, 175, 55, 0.15)' : 'rgba(255,255,255,0.06)'}; border:1.5px solid ${idx === defaultIdx ? '#d4af37' : 'rgba(255,255,255,0.15)'}; border-radius:10px; padding:10px 12px; margin-bottom:8px; cursor:pointer;">
          
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <span style="font-weight:bold; font-size:12.5px; color:#fff;">
              ${iconStr} ${opt.name}
            </span>
            <span style="font-weight:bold; font-size:13px; color:#d4af37; text-align:right;">
              ${priceBadge}
            </span>
          </div>

          <div style="font-size:11px; color:#cbd5e1; margin-bottom:5px;">
            <i class="fas fa-clock" style="color:#fbbf24;"></i> ${isTaxi ? 'ပို့ဆောင်ချိန်:' : 'ပုံမှန်ကြာချိန်:'} <b style="color:#fff;">${opt.duration}</b>
          </div>

          <div>
            <span style="background:${opt.cod ? '#10b981' : '#ef4444'}; color:#fff; font-size:10px; padding:2px 7px; border-radius:4px; font-weight:bold;">
              ${codTagText}
            </span>
          </div>
          ${opt.notice ? `<div style="font-size:10px; color:#fde047; margin-top:4px;">📢 ${opt.notice}</div>` : ''}
        </div>
      `;
    }).join('');

    selectDeliSmartCard(defaultIdx);
  }

  localStorage.setItem('tm_saved_township', val);
}

// ၃။ ဝယ်သူ Card တစ်ခုချင်းစီကို ရွေးချယ်သည့်အခါ
function selectDeliSmartCard(idx) {
  if (!window.currentAvailableDeliList || !window.currentAvailableDeliList[idx]) return;
  const chosen = window.currentAvailableDeliList[idx];

  document.querySelectorAll('.deli-option-card-smart').forEach((card, i) => {
    card.classList.remove('active-selected');
    card.style.borderColor = (i === idx) ? '#d4af37' : 'rgba(255,255,255,0.15)';
    card.style.background = (i === idx) ? 'rgba(212, 175, 55, 0.15)' : 'rgba(255,255,255,0.05)';
  });

  const target = document.getElementById(`deliSmartCard_${idx}`);
  if (target) {
    target.classList.add('active-selected');
    target.style.borderColor = '#d4af37';
    target.style.background = 'rgba(212, 175, 55, 0.15)';
  }

  const _subNow = Array.isArray(cart) ? cart.reduce((s, c) => s + ((Number(c.price) || 0) * (Number(c.qty) || 1)), 0) : 0;
  const _freeDeliGoal = 0;
  const _isCartFreeDeli = false;
  const isTaxiChoice = Boolean(chosen.isTaxi);
  window._isTaxiDeliverySelected = isTaxiChoice;
  window._rawSelectedDeliFee = isTaxiChoice ? 0 : (Number(chosen.fee) || 0);
  window._disabledCartMilestoneFreeDeli = !isTaxiChoice && _isCartFreeDeli;
  const _vipOnNow = (!window.tlmIsVipSystemEnabled || window.tlmIsVipSystemEnabled());
  currentDeliveryFee = (isTaxiChoice || (_vipOnNow && typeof currentVipStatus !== 'undefined' && currentVipStatus.isFreeDelivery)) ? 0 : (Number(chosen.fee) || 0);
  currentDeliveryService = chosen.name;
  window.currentDeliveryService = chosen.name;
  currentEstimatedDays = chosen.duration;

  // ကားဂိတ်ချ ရွေးထားလျှင် ဂိတ်စာရင်းများကို ချက်ချင်း အလိုအလျောက် ဆွဲတင်ပေးခြင်း
  const busGateSec = document.getElementById('customerBusGateSection');
  if (busGateSec) {
    if (chosen.isBus) {
      busGateSec.style.display = 'block';
      filterBusGatesForTownship(currentSelectedTownship);
    } else {
      busGateSec.style.display = 'none';
    }
  }

  // COD စစ်ဆေးခြင်း
  const codCard = document.getElementById('payMethod_cod');
  if (codCard) {
    if (chosen.cod) {
      codCard.style.opacity = '1';
      codCard.style.pointerEvents = 'auto';
    } else {
      codCard.style.opacity = '0.35';
      codCard.style.pointerEvents = 'none';
      if (selectedPaymentMethod === 'cod' || selectedPaymentMethod === 'COD') {
        if (typeof selectPaymentMethod === 'function') selectPaymentMethod('kpay');
      }
    }
  }

  localStorage.setItem('tm_saved_deliservice', chosen.name);
  updateCheckoutGrandTotal(currentDeliveryFee);
  if (typeof window.syncAllCheckoutDisplays === 'function') window.syncAllCheckoutDisplays();
}

// ၄။ ပို့ခနှင့် စုစုပေါင်းငွေကို တိုက်ရိုက်တွက်ချက်ပေးသည့် Function
function getCheckoutAmounts() {
  const t = readCheckoutOrderPrice();
  return t ? {subTotal:t.sub, totalDiscount:t.discount, deliFee:t.rawDeli, grandTotal:t.grandTotal}
    : {subTotal:0, totalDiscount:0, deliFee:0, grandTotal:0};
}

function updateCheckoutGrandTotal(deliFee) {
  if (deliFee !== undefined && deliFee !== null) {
    currentDeliveryFee = Number(deliFee) || 0;
  }

  const { subTotal, totalDiscount, deliFee: actualDeli, grandTotal } = getCheckoutAmounts();
  if (actualDeli === 0) currentDeliveryFee = 0;

  const subTotalEl = document.getElementById('cartSubTotal');
  if (subTotalEl) subTotalEl.innerText = subTotal.toLocaleString() + ' Ks';

  const discEl = document.getElementById('cartDiscountText');
  if (discEl) discEl.innerText = '- ' + totalDiscount.toLocaleString() + ' Ks';

  const feeText = document.getElementById('cartDeliveryFeeText');
  const _vipAllowed2 = (!window.tlmIsVipSystemEnabled || window.tlmIsVipSystemEnabled());
  const _isFreeNow = Boolean(_vipAllowed2 && typeof currentVipStatus !== 'undefined' && currentVipStatus && currentVipStatus.isFreeDelivery);
  if (feeText) {
    if (_isFreeNow && currentSelectedTownship) {
      feeText.innerHTML = '<span style="color:#10b981; font-weight:700;">0 Ks (Free Deli)</span>';
    } else {
      feeText.innerText = actualDeli.toLocaleString() + ' Ks';
    }
  }

  const _exactSub = Array.isArray(cart) ? cart.reduce((s, c) => s + ((Number(c.price) || 0) * (Number(c.qty) || 1)), 0) : 0;
  const _vipFreeGoal = (typeof logisticsConfig !== 'undefined' && logisticsConfig?.freeDelivery?.enabled) ? (Number(logisticsConfig.freeDelivery.minAmount) || 50000) : 0;
  const _fallbackFreeGoal = (typeof minFreeAmount !== 'undefined' && Number(minFreeAmount)) || 0;
  const _useFreeGoal = _vipFreeGoal > 0 ? _vipFreeGoal : _fallbackFreeGoal;
  const _hitFreeGoalNow = Boolean(currentVipStatus?.isFreeDelivery || (_useFreeGoal > 0 && _exactSub >= _useFreeGoal));
  if (typeof updateCartProgressBar === 'function') {
    updateCartProgressBar(_exactSub, _useFreeGoal > 0, _useFreeGoal, _hitFreeGoalNow);
  }
  const totalEl = document.getElementById('cartTotalPrice');
  if (totalEl) totalEl.innerText = grandTotal.toLocaleString() + ' MMK';
  if (typeof syncStickyCheckoutFooter === 'function') syncStickyCheckoutFooter();

  const stickyTotalEl = document.getElementById('stickyCartTotalPrice');
  if (stickyTotalEl) stickyTotalEl.innerText = grandTotal.toLocaleString() + ' MMK';

  const stickyBadgeEl = document.getElementById('stickyDeliBadge');
  if (stickyBadgeEl) {
    if (_isFreeNow && currentSelectedTownship) {
      stickyBadgeEl.innerText = '(Deli ပါပြီး)';
      stickyBadgeEl.style.color = '#10b981';
    } else if (actualDeli > 0) {
      stickyBadgeEl.innerText = `(+ Deli ${actualDeli.toLocaleString()} Ks)`;
      stickyBadgeEl.style.color = '#38bdf8';
    } else {
      stickyBadgeEl.innerText = '(မြို့နယ် ရွေးပါ)';
      stickyBadgeEl.style.color = '#f59e0b';
    }
  }

  window.currentCheckoutTotalAmount = grandTotal;
  if (typeof renderQrBoxContent === 'function') renderQrBoxContent();
}

    var DEFAULT_CATEGORIES = ['တုန်စက်', 'မတု', 'ချောဆီ', 'ကျားတု', 'ကြီးရှည်ကျင့်ပြောင်း', 'စီလီကွန်အစွပ်', 'BDSM ပစ္စည်းများ', 'နောက်ပေါက်သုံးပစ္စည်း', 'ကြာဆေး', 'ကြီးဆေး', 'အမျိုးသမီးသုံးဖီးဆေး', 'သုတ်ထိန်းကွင်း'];
    var categories = DEFAULT_CATEGORIES;
    try {
      var sc = JSON.parse(localStorage.getItem('tm_categories'));
      if (Array.isArray(sc) && sc.length > 0) categories = Array.from(new Set(sc.map(x => String(x || '').trim()).filter(Boolean)));
    } catch(e) {}

    var products = [];
    const tlmBoundedTestHost=typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev';
    if(!tlmBoundedTestHost)try { products = JSON.parse(localStorage.getItem('tm_products')) || []; } catch(e) {}
    if (!tlmBoundedTestHost&&(!products || products.length === 0)) {
      products = [
        {
          id: 'p1', sku: 'TM-LUX-01', name: 'Tolimoli Luxe Gold Wireless Massager', category: 'တုန်စက်',
          price: 58000, cost: 35000, stock: 12, damaged: 0, rating: 4.9, image: 'logo.png', images: ['logo.png'], video: '',
          colors: ['ရွှေရောင်', 'ခရမ်းရောင်'], length: '19.5 cm', width: '3.8 cm', girth: '12 cm', weight: '220 g',
          youtube: 'https://youtube.com/@tolimolimyanmar', facebook: 'https://www.facebook.com/@adulttoysshopmyanmar',
          telegram: 'http://t.me/tolimolimyanmarchannel', tiktok: 'http://tiktok.com/@tolimolimyanmar',
          description: 'အရည်အသွေးမြင့် ရေစိုခံ ဆီလီကွန်သားဖြင့် ပြုလုပ်ထားပါသည်။'
        }
      ];
    }

    var orders = [];
if(!tlmBoundedTestHost)try { orders = JSON.parse(localStorage.getItem('tm_orders')) || []; } catch(e) {}

// Firebase Realtime Cloud Sync ဖြင့် အော်ဒါများနှင့် Customer စာရင်း အမြဲတမ်း ဆွဲတင်ခြင်း (Safe Delayed Sync)
window.addEventListener('load', function() {
  setTimeout(function() {
    var db = (typeof fbDb !== 'undefined' ? fbDb : (typeof firebase !== 'undefined' && firebase.database ? firebase.database() : null));
    if (db) {
      if (!document.getElementById('adminModal')?.classList.contains('active') && !localStorage.getItem('tm_admin_pin')) return;
      db.ref('shop_orders').once('value', function(snap) {
        var val = snap.val();
        if (val) {
          var fbOrders = Array.isArray(val) ? val : Object.values(val);
          if (fbOrders.length > 0) {
            orders = fbOrders;
            try { localStorage.setItem('tm_orders', JSON.stringify(orders)); } catch(e) {}
            if (typeof renderOrdersList === 'function') renderOrdersList();
            if (typeof renderCustomerDirectory === 'function') renderCustomerDirectory();
          }
        }
      });
    }
  }, 1000);
});

    var cart = [];
    try { cart = JSON.parse(localStorage.getItem('tm_cart')) || []; } catch(e) {}

    var botConfig = {
  tgToken: '',     // ဘာမှ မထည့်ရပါ (Backend မှ သုံးမည်)
  tgChatId: '',    // ဘာမှ မထည့်ရပါ (Backend မှ သုံးမည်)
  imgbbKey: '',    // ဘာမှ မထည့်ရပါ (Backend မှ သုံးမည်)
  ownerPhone: '09000000000',
  kpayPhone: '09000000000',
  kpayName: 'TEST ONLY - DO NOT PAY',
  wavePhone: '09000000000',
  waveName: 'TEST ONLY - DO NOT PAY',
  promoText: '🔥 Tolimoli Myanmar မှ ကြိုဆိုပါသည်! ကုန်ပစ္စည်းအသစ်များ ရောက်ရှိပါသည်။',
  promoEnable: true,
  minOrderAmount: 0,
  newsTitle: '📢 ဆိုင်သတင်းနှင့် အသိပေးချက်များ',
  newsBody: '• ကုန်ပစ္စည်းများအားလုံးကို Cosmetics အမည်ဖြင့် လျှို့ဝှက်ထုပ်ပိုး ပေးပို့ပါသည်။\n• KPay / WavePay ငွေလွှဲရာတွင် ဖုန်းနံပါတ် 09000000000 သို့သာ လွှဲပေးပါရန် မေတ္တာရပ်ခံအပ်ပါသည်။',
  newsEnable: true,
  autoHideOutOfStock: true,
  trustEnable: true
};
    try {
      var sCfg = JSON.parse(localStorage.getItem('tm_bot_config'));
      if (sCfg) botConfig = Object.assign(botConfig, sCfg);
    } catch(e) {}

    window.TLM_HOME_TRUST = ['၁၀၀% လျှို့ဝှက်ထုပ်ပိုးမှု', 'ရန်ကုန် (24hr အတွင်း)', 'နယ် COD (3/4 ရက်အတွင်း)'];
    window.TLM_TRUST_DEFAULTS = window.TLM_HOME_TRUST.slice();

    function tlmEscHtml(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    window.tlmTrustEnabled = function () {
      if (typeof botConfig.trustEnable === 'boolean') return botConfig.trustEnable;
      return true;
    };

    window.tlmTrustItems = function () {
      if (!Array.isArray(botConfig.trustItems)) return window.TLM_TRUST_DEFAULTS.slice();
      return botConfig.trustItems.map(function (item) { return String(item || '').trim(); }).filter(Boolean);
    };

    window.tlmRenderPromoBanner = function () {
      const bar = document.getElementById('promoBannerBar');
      const txt = document.getElementById('promoBannerText');
      if (!bar || !txt) return;
      if (botConfig.promoEnable && botConfig.promoText) {
        txt.textContent = botConfig.promoText;
        bar.title = botConfig.promoText;
        bar.style.display = 'block';
      } else {
        bar.title = '';
        bar.style.display = 'none';
      }
    };

    window.tlmRenderTrustBar = function () {
      const bar = document.getElementById('tlmTrustBar');
      if (!bar) return;
      if (!window.tlmTrustEnabled()) {
        bar.hidden = true;
        bar.innerHTML = '';
        return;
      }
      bar.hidden = false;
      bar.innerHTML = window.TLM_HOME_TRUST.map(function (item) {
        return '<span class="tlm-trust-card tlm-trust-item">' + tlmEscHtml(item) + '</span>';
      }).join('');
    };

    window.tlmSyncTrustBarEditor = function () {
      const box = document.getElementById('cfgTrustItems');
      const enable = document.getElementById('cfgTrustEnable');
      if (!box) return;
      if (enable) enable.checked = window.tlmTrustEnabled();
      box.innerHTML = window.TLM_HOME_TRUST.map(function (text) {
        return '<p class="tlm-trust-fixed">' + tlmEscHtml(text) + '</p>';
      }).join('');
      box.dataset.ready = '1';
    };

    window.tlmReadTrustEditor = function () {
      const enable = document.getElementById('cfgTrustEnable');
      return {
        trustEnable: enable ? !!enable.checked : window.tlmTrustEnabled(),
        trustItems: window.TLM_HOME_TRUST.slice()
      };
    };

    window.tlmAddTrustRow = function () {
      const box = document.getElementById('cfgTrustItems');
      if (!box) return;
      if (box.dataset.ready !== '1') window.tlmSyncTrustBarEditor();
      const row = document.createElement('div');
      row.className = 'tlm-trust-edit-row';
      row.innerHTML = '<input type="text" class="cfg-trust-item" value="" placeholder="စာတန်းတို"><button type="button" onclick="tlmRemoveTrustRow(this)">ဖျက်မည်</button>';
      box.appendChild(row);
      const input = row.querySelector('input');
      if (input) input.focus();
    };

    window.tlmRemoveTrustRow = function (btn) {
      const row = btn && btn.closest ? btn.closest('.tlm-trust-edit-row') : null;
      const box = document.getElementById('cfgTrustItems');
      if (row) row.remove();
      if (box && !box.querySelector('.tlm-trust-edit-row')) window.tlmAddTrustRow();
    };

    window.tlmPersistBotConfig = function () {
      try { localStorage.setItem('tm_bot_config', JSON.stringify(botConfig)); } catch (err) {}
      const db = (typeof database !== 'undefined' && database && database.ref) ? database : ((typeof fbDb !== 'undefined' && fbDb && fbDb.ref) ? fbDb : null);
      if (db) {
        try { db.ref('shop_bot_config').set(botConfig).catch(function () {}); } catch (err) {}
      }
    };

    window.tlmSaveTrustBar = function () {
      const box = document.getElementById('cfgTrustItems');
      if (!box || box.dataset.ready !== '1') window.tlmSyncTrustBarEditor();
      const data = window.tlmReadTrustEditor();
      botConfig.trustEnable = data.trustEnable;
      botConfig.trustItems = data.trustItems;
      window.tlmPersistBotConfig();
      window.tlmRenderTrustBar();
      const note = document.getElementById('tlmTrustSaveNote');
      if (note) note.textContent = 'ပင်မစာမျက်နှာတွင် ကတ် ၃ ခုကို ပြင်ဆင်ပြီးပါပြီ';
    };

    var discounts = [
      { code: 'WELCOME5', type: 'percent', val: 5 },
      { code: 'VIP2000', type: 'fixed', val: 2000 }
    ];
    try {
      var sDisc = JSON.parse(localStorage.getItem('tm_discounts'));
      if (Array.isArray(sDisc)) discounts = sDisc;
    } catch(e) {}

    var vipConfig = {
      freeDeliveryThreshold: 3,
      vipThreshold: 5,
      vipDiscountPercent: 5
    };
    try {
      var sVip = JSON.parse(localStorage.getItem('tm_vip_config'));
      if (sVip) vipConfig = Object.assign(vipConfig, sVip);
    } catch(e) {}

    var currentVipStatus = { isFreeDelivery: false, isVip: false, discountAmount: 0 };
    var currentAppliedDiscount = 0;
        var selectedCategory = 'All';
    var selectedPaymentMethod = 'KBZPay';
    var currentDetailProduct = null;
    var currentSelectedColor = '';
    var cardSelectedColors = {};
    var lastSubmittedOrder = null;

    var wishlist = [];
    try { wishlist = JSON.parse(localStorage.getItem('tm_wishlist')) || []; } catch(e) {}
    var isDiscreetMaskActive = localStorage.getItem('tm_discreet_mask') === 'true';
    var currentRedeemedPointsDiscount = 0;
    var selectedAdminCategories = [];
    var adminProductColors = [''];
    var adminProductImages = [''];

    const firebaseConfig = null;
    // The isolated main-shaped rehearsal must never initialize the live
    // Firebase SDK, even if another legacy code path tries to reference it.
    if(!tlmBoundedTestHost)firebase.initializeApp(firebaseConfig);
    const _rawFbDb = tlmBoundedTestHost?{ref:path=>{
      const ready=()=>Promise.resolve(window.tlmLegacyBoundedReady).then(()=>window.tlmLegacyBoundedReadUi?.ref(path));
      const read=()=>ready().then(r=>r?r.once('value'):{val:()=>null,exists:()=>false});
      const denied=async()=>{throw Error('legacy_writer_fenced');};
      return window.tlmLegacyBoundedReadUi?.ref(path)??{once:async(_e,cb)=>{const r=await read();cb?.(r);return r;},on:(_e,cb)=>{read().then(cb).catch(()=>{});return cb;},off:()=>{},child:k=>_rawFbDb.ref(path+'/'+k),set:denied,update:denied,push:denied,remove:denied,transaction:denied,orderByChild:()=>_rawFbDb.ref(path),equalTo:()=>_rawFbDb.ref(path),limitToLast:()=>_rawFbDb.ref(path)};
    }}:firebase.database();
  const ADMIN_PROTECTED_ROOTS = [
    'shop_stock_config', 'shop_min_order_presets', 'shop_products', 'products',
    'shop_vip_config', 'shop_categories', 'shop_delivery_config', 'shop_delivery_stations',
    'shop_discounts', 'foc_campaign_settings', 'articles', 'lucky_draws',
    'chat_quick_replies', 'chat_qr_accounts', 'shop_coupon_categories',
    'shop_community_threads', 'shop_bot_faq_chips', 'shop_bot_keyword_rules',
    'order_updates', 'loyalty_settings', 'customer_points_adjustments',
    'combo_deals', 'shop_promo_status', 'shop_station_types',
    'shop_discount_reason_presets', 'shop_auto_approve_comm', 'shop_news',
    'shop_settings', 'delivery_rates'
  ];

  async function callAdminDbProxy(path, op, value) {
    const pin = localStorage.getItem('tm_admin_pin') || '';
    const res = await fetch('/api/admin-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(typeof window.getAdminAuthHeader === 'function' ? window.getAdminAuthHeader() : { 'x-admin-pin': pin }) },
      body: JSON.stringify({ path, op, value })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Admin DB Write Failed');
    }
    return json.data;
  }

  function wrapDbRef(refObj, pathStr) {
    const cleanPath = String(pathStr || '').replace(/^\/+|\/+$/g, '');
    const rootNode = cleanPath.split('/')[0];
    const isAdminPinActive = Boolean(localStorage.getItem('tm_admin_pin'));
    const shouldProxyWrite = ADMIN_PROTECTED_ROOTS.includes(rootNode);

  if (!shouldProxyWrite) return refObj;

    return new Proxy(refObj, {
      get(target, prop) {
        if (prop === 'set') return (val) => callAdminDbProxy(cleanPath, 'set', val);
        if (prop === 'update') return (val) => callAdminDbProxy(cleanPath, 'update', val);
        if (prop === 'push') return (val) => callAdminDbProxy(cleanPath, 'push', val);
        if (prop === 'remove') return () => callAdminDbProxy(cleanPath, 'remove');
        if (prop === 'child') return (sub) => wrapDbRef(target.child(sub), `${cleanPath}/${sub}`);
        const orig = target[prop];
        return typeof orig === 'function' ? orig.bind(target) : orig;
      }
    });
  }

  let _adminChatsCache = null;
  let _adminChatsCacheAt = 0;
  let _adminChatsInFlight = null;

  async function fetchAdminChatsCached(forceRefresh = false) {
    if(location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      await Promise.resolve(window.tlmLegacyBoundedReady);
      const r=await window.tlmLegacyPrivateChatUi?.list();if(!r?.ok)return {};
      _adminChatsCache=Object.fromEntries(r.rows.map(x=>[x.id,{lastUpdate:x.last_update,status:x.status==='closed'?'done':'active',version:x.version}]));return _adminChatsCache;
    }
    const now = Date.now();
    if (!forceRefresh && _adminChatsCache && (now - _adminChatsCacheAt) < 120000) {
      return _adminChatsCache;
    }
    if (!forceRefresh && _adminChatsInFlight) {
      return _adminChatsInFlight;
    }
    const pin = localStorage.getItem('tm_admin_pin') || '';
    _adminChatsInFlight = (async () => {
      try {
        const res = await fetch('/api/admin-db?path=support_chats', {
          headers: (typeof window.getAdminAuthHeader === 'function' ? window.getAdminAuthHeader() : { 'x-admin-pin': pin })
        });
        const data = res.ok ? await res.json() : _adminChatsCache;
        if (data) {
          _adminChatsCache = data;
          _adminChatsCacheAt = Date.now();
        }
        return _adminChatsCache;
      } catch (_) {
        return _adminChatsCache;
      } finally {
        _adminChatsInFlight = null;
      }
    })();
    return _adminChatsInFlight;
  }

  function resolveChatPathFromCache(allChats, cleanPath) {
    if (!allChats || typeof allChats !== 'object') return null;
    if (cleanPath === 'support_chats') return allChats;
    const parts = cleanPath.split('/').filter(Boolean);
    let cur = allChats;
    for (let i = 1; i < parts.length; i++) {
      if (cur && typeof cur === 'object' && parts[i] in cur) {
        cur = cur[parts[i]];
      } else {
        return null;
      }
    }
    return cur;
  }

  const fbDb = new Proxy(_rawFbDb, {
    get(target, prop) {
      if (prop === 'ref') {
        return (path) => {
          if(tlmBoundedTestHost)return target.ref(path);
          const cleanPath = String(path || '').replace(/^\/+|\/+$/g, '');
          const baseRef = wrapDbRef(target.ref(path), path);
          const isAdminPinActive = Boolean(localStorage.getItem('tm_admin_pin'));

          if (isAdminPinActive && (cleanPath === 'support_chats' || cleanPath === 'shop_orders' || cleanPath === 'orders')) {
            return new Proxy(baseRef, {
              get(rTarget, rProp) {
                if (rProp === 'set' || rProp === 'update' || rProp === 'push' || rProp === 'remove') {
                  return async (...args) => {
                    _adminChatsCache = null;
                    _adminChatsCacheAt = 0;
                    return await baseRef[rProp](...args);
                  };
                }
                if (rProp === 'once') {
                  return async () => {
                    if (cleanPath.startsWith('support_chats')) {
                      const allChats = await fetchAdminChatsCached(false);
                      const data = resolveChatPathFromCache(allChats, cleanPath);
                      return { val: () => data, exists: () => Boolean(data) };
                    }
                    const res = await fetch('/api/orders', {
                      headers: { ...(typeof window.getAdminAuthHeader === 'function' ? window.getAdminAuthHeader() : {}), 'x-admin-pin': window._tlmCapturedAdminPin || sessionStorage.getItem('tlm_verified_pin') || localStorage.getItem('tm_admin_pin') || '' }
                    });
                    const data = res.ok ? await res.json() : null;
                    return { val: () => data, exists: () => Boolean(data) };
                  };
                }
                if (rProp === 'on') {
                  return (eventType, cb) => {
                    if (cleanPath.startsWith('support_chats')) {
                      if (_adminChatsCache) {
                        const cachedData = resolveChatPathFromCache(_adminChatsCache, cleanPath);
                        cb({ val: () => cachedData, exists: () => Boolean(cachedData) });
                        return cb;
                      }
                      fetchAdminChatsCached(false).then((allChats) => {
                        const freshData = resolveChatPathFromCache(allChats, cleanPath);
                        cb({ val: () => freshData, exists: () => Boolean(freshData) });
                      }).catch(() => {});
                      return cb;
                    }

                    const runSync = async () => {
                      try {
                        const res = await fetch('/api/orders', {
                          headers: { ...(typeof window.getAdminAuthHeader === 'function' ? window.getAdminAuthHeader() : {}), 'x-admin-pin': window._tlmCapturedAdminPin || sessionStorage.getItem('tlm_verified_pin') || localStorage.getItem('tm_admin_pin') || '' }
                        });
                        const data = res.ok ? await res.json() : null;
                        cb({ val: () => data, exists: () => Boolean(data) });
                      } catch (_) {}
                    };
                    runSync();
                    return cb;
                  };
                }
                const orig = rTarget[rProp];
                return typeof orig === 'function' ? orig.bind(rTarget) : orig;
              }
            });
          }
          return baseRef;
        };
      }
      const orig = target[prop];
      return typeof orig === 'function' ? orig.bind(target) : orig;
    }
  });
  const database = fbDb;
    // Fetch Articles from Firebase
function fetchArticles() {
  if (typeof database === 'undefined') return;
  database.ref('articles').on('value', (snapshot) => {
    if (window.__tlmHoldArticles) return;
    const data = snapshot.val();
    if (typeof appArticles !== 'undefined') {
      appArticles = [];
    } else {
      window.appArticles = [];
    }
    if (data) {
      Object.keys(data).forEach((key) => {
        appArticles.push({ id: key, ...data[key] });
      });
    }
    if (typeof renderAdminArticleList === 'function') renderAdminArticleList();
    if (typeof renderStorefrontArticles === 'function') renderStorefrontArticles();
    if (typeof renderLinkedProductArticles === 'function') renderLinkedProductArticles();
    if (typeof checkUrlForArticle === 'function') checkUrlForArticle();
  });
}
fetchArticles();

    // Admin PIN is verified securely via /api/admin-auth (not read from client RTDB)

        fbDb.ref('shop_categories').on('value', snap => {
      const val = snap.val();
      if (Array.isArray(val) && val.length > 0) {
        categories = Array.from(new Set(val.map(x => String(x || '').trim()).filter(Boolean)));
        localStorage.setItem('tm_categories', JSON.stringify(categories));
        renderCategoryUI();
        renderAdminCategoryChips();
      }
    });
    fbDb.ref('shop_delivery_config').on('value', snap => {
      const val = snap.val();
      if (val) {
        deliveryConfig = val;
        localStorage.setItem('tm_delivery_config', JSON.stringify(deliveryConfig));
        initTownshipDatalist();
        if (typeof window.tlmRefreshGroupedDeli === 'function') window.tlmRefreshGroupedDeli();
        if (typeof renderAdminDeliverySettings === 'function') renderAdminDeliverySettings();
      }
    });
    fbDb.ref('shop_bot_config').on('value', snap => {
      const val = snap.val();
      if (!val || typeof val !== 'object') return;
      botConfig = Object.assign({}, botConfig, val);
      try { localStorage.setItem('tm_bot_config', JSON.stringify(botConfig)); } catch (err) {}
      if (typeof window.tlmRenderPromoBanner === 'function') window.tlmRenderPromoBanner();
      if (typeof window.tlmRenderTrustBar === 'function') window.tlmRenderTrustBar();
      const trustBox = document.getElementById('cfgTrustItems');
      if (trustBox && trustBox.dataset.ready === '1' && typeof window.tlmSyncTrustBarEditor === 'function') {
        window.tlmSyncTrustBarEditor();
      }
    });

    // Promo Codes စာရင်းကို Firebase မှ Realtime ဆွဲယူသိမ်းဆည်းခြင်း
    fbDb.ref('promo_codes').on('value', snap => {
      const val = snap.val();
      if (val) {
        window.cloudPromoCodes = val;
        try { localStorage.setItem('tm_promo_codes', JSON.stringify(val)); } catch(e){}
      }
    });

    // CLOUD DATABASE REAL-TIME LISTENERS (PERSISTENT DATA - CLOUD TO BROWSER)
    const catalogLoad=tlmBoundedTestHost?Promise.resolve(window.tlmLegacyBoundedReady).then(()=>window.tlmLegacyBoundedReadUi?.loadCatalog()).then(r=>r?.ok?r.rows:null):fetch('/api/products').then(r => r.ok ? r.json() : null);
    catalogLoad.then(val => {
    if (val) {
      products = Array.isArray(val) ? val.filter(Boolean) : Object.values(val);
      if(!tlmBoundedTestHost)try { localStorage.setItem('tm_products', JSON.stringify(products)); } catch(e) {}
      if (typeof renderCatalog === 'function') renderCatalog();
      if (typeof renderCategoryUI === 'function') renderCategoryUI();
      if (typeof renderAdminProducts === 'function') renderAdminProducts();
      if (typeof renderStockTable === 'function') renderStockTable();
      if (typeof populateFocProductDropdown === 'function') populateFocProductDropdown();
    }
  }).catch(() => {});

    function saveProducts() {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_writer_fenced'};
  products = (products || []).filter(p => p && p.name && p.id);
  localStorage.setItem('tm_products', JSON.stringify(products));
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('shop_products').set(products);
  }
  
  const currentPin = localStorage.getItem('tm_admin_pin') || '';
  fetch('/api/products', {
    method: 'PUT',
    headers: { 
      'Content-Type': 'application/json',
      'x-admin-pin': currentPin
    },
    body: JSON.stringify(products)
  }).catch(e => console.log('Products API Note:', e));
}

    function saveOrders() {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_writer_fenced'};
      if (typeof deduplicateOrders === 'function') orders = deduplicateOrders(orders);
  try {
    const lightOrders = (Array.isArray(orders) ? orders : []).slice(-30).map(o => {
      if (!o || typeof o !== 'object') return o;
      const copy = { ...o };
      if (typeof copy.slipImage === 'string' && copy.slipImage.startsWith('data:')) copy.slipImage = '';
      if (typeof copy.paymentSlip === 'string' && copy.paymentSlip.startsWith('data:')) copy.paymentSlip = '';
      return copy;
    });
    localStorage.setItem('tm_orders', JSON.stringify(lightOrders));
  } catch (err) {
    try {
      localStorage.removeItem('tm_orders');
      const latestOnly = (Array.isArray(orders) ? orders : []).slice(-5).map(o => ({
        ...o,
        slipImage: (typeof o?.slipImage === 'string' && o.slipImage.startsWith('data:')) ? '' : (o?.slipImage || ''),
        paymentSlip: (typeof o?.paymentSlip === 'string' && o.paymentSlip.startsWith('data:')) ? '' : (o?.paymentSlip || '')
      }));
      localStorage.setItem('tm_orders', JSON.stringify(latestOnly));
    } catch (_) {}
  }
  // Cache only. The server persists each order by ID. Writing an array to
  // the Firebase root creates numeric-key copies and can overwrite other orders.
}
    function saveCart() {
  localStorage.setItem('tm_cart', JSON.stringify(cart));
  updateCartBadge();
  const totalQty = Array.isArray(cart) ? cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0) : 0;
  document.querySelectorAll('div, section, aside').forEach(el => {
    if (el.children.length <= 4 && el.textContent && el.textContent.includes('ခြင်းတောင်းထဲ ပစ္စည်း') && el.textContent.includes('ကျန်ရှိနေပါသည်')) {
      if (totalQty === 0) {
        el.style.display = 'none';
      } else {
        el.innerHTML = el.innerHTML.replace(/\(\s*\d+\s*\)/g, `(${totalQty})`);
      }
    }
  });
}
    function saveDiscounts() {
      localStorage.setItem('tm_discounts', JSON.stringify(discounts));
      const _db = (typeof database !== 'undefined') ? database : (typeof fbDb !== 'undefined' ? fbDb : null);
      if (_db) {
        _db.ref('shop_discounts').set(discounts).catch(e => console.warn('Discounts sync note:', e));
      }
    }

    function saveVipConfigSettings() {
      vipConfig.freeDeliveryThreshold = Number(document.getElementById('cfgFreeDeliveryThreshold')?.value) || 3;
      vipConfig.vipThreshold = Number(document.getElementById('cfgVipThreshold')?.value) || 5;
      vipConfig.vipDiscountPercent = Number(document.getElementById('cfgVipDiscountPercent')?.value) || 5;
      localStorage.setItem('tm_vip_config', JSON.stringify(vipConfig));
      const _db = (typeof database !== 'undefined') ? database : (typeof fbDb !== 'undefined' ? fbDb : null);
      if (_db) {
        _db.ref('shop_vip_config').set(vipConfig)
          .then(() => alert('✅ VIP & Repeat Customer စည်းမျဉ်းများကို Cloud သို့ သိမ်းဆည်းပြီးပါပြီ!'))
          .catch(err => alert('Firebase သိမ်းဆည်းရာတွင် အမှားဖြစ်ပါသည်: ' + err.message));
      } else {
        alert('✅ VIP & Repeat Customer စည်းမျဉ်းများကို သိမ်းဆည်းပြီးပါပြီ!');
      }
    }
    // ==================== COMBO DEALS MANAGEMENT LOGIC ====================
let comboDeals = [];

// ၁။ Dropdown များထဲသို့ ပစ္စည်းစာရင်း ထည့်သွင်းခြင်း
function populateComboProductDropdowns() {
  const mainSelect = document.getElementById('comboMainProduct');
  const bundleSelect = document.getElementById('comboBundleProduct');
  if (!mainSelect || !bundleSelect || !Array.isArray(products)) return;

  const currentMain = mainSelect.value;
  const currentBundle = bundleSelect.value;

  mainSelect.innerHTML = '<option value="">-- အဓိက ပစ္စည်း ရွေးချယ်ပါ --</option>';
  bundleSelect.innerHTML = '<option value="">-- တွဲဖက်မည့် ပစ္စည်း ရွေးချယ်ပါ --</option>';

  products.forEach(p => {
   const pName = p.name ? p.name.substring(0, 35) : 'Unnamed';
    const priceText = p.price ? `${Number(p.price).toLocaleString()} Ks` : '';
    const optText = `${pName} (${priceText})`;

    mainSelect.innerHTML += `<option value="${p.id}">${optText}</option>`;
    bundleSelect.innerHTML += `<option value="${p.id}">${optText}</option>`;
  });

  mainSelect.value = currentMain;
  bundleSelect.value = currentBundle;
}

// ၂။ Firebase RTDB မှ Combo Deals များ ဆွဲယူဖတ်ရှုခြင်း
async function loadComboDealsFromRTDB() {
  if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_combo_path_fenced'};
  populateComboProductDropdowns();
  const container = document.getElementById('comboDealsListContainer');
  if (container) container.innerHTML = '<div style="color: #94a3b8; text-align: center; padding: 10px;">ဒေတာ ရယူနေပါသည်...</div>';

  try {
    const res = await fetch("https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app/combo_deals.json");
    if (!res.ok) throw new Error("Fetch failed");
    const data = await res.json();
    
    comboDeals = [];
    if (data) {
      Object.keys(data).forEach(key => {
        if (data[key]) comboDeals.push({ id: key, ...data[key] });
      });
    }
    renderComboDealsList();
  } catch (err) {
    console.error("Load Combo Deals Error:", err);
    if (container) container.innerHTML = '<div style="color: #ef4444; text-align: center; padding: 10px;">Combo Deals များ ဆွဲယူ၍ မရပါ</div>';
  }
}

// ၃။ Admin UI တွင် Combo Deals စာရင်း ပြသခြင်း
function renderComboDealsList() {
  const container = document.getElementById('comboDealsListContainer');
  if (!container) return;

  if (comboDeals.length === 0) {
    container.innerHTML = '<div style="color: #64748b; font-size: 0.85rem; text-align: center; padding: 15px;">Combo Deal များ မရှိသေးပါ</div>';
    return;
  }

  container.innerHTML = comboDeals.map(deal => {
    const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
    const mainP = products.find(p => String(p.id) === String(deal.mainProductId)) || { name: 'ဖျက်လိုက်သော ပစ္စည်း', price: 0 };
    const bundleP = products.find(p => String(p.id) === String(deal.bundleProductId)) || { name: 'ဖျက်လိုက်သော ပစ္စည်း', price: 0 };
    
    const origTotal = Number(mainP.price || 0) + Number(bundleP.price || 0);
    const saveAmt = Math.round((origTotal * Number(deal.discountPercent)) / 100);
    const finalPrice = origTotal - saveAmt;

    const isActive = deal.isActive !== false;

    return `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #0f172a; border-radius: 8px; border: 1px solid ${isActive ? '#334155' : '#450a0a'};">
        <div style="flex: 1; min-width: 0;">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
            <span style="background: #dc2626; color: white; font-size: 0.75rem; padding: 2px 6px; border-radius: 4px; font-weight: bold;">
              ${deal.discountPercent}% OFF
            </span>
            <strong style="color: #fff; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${esc(mainP.name.substring(0, 25))} + ${esc(bundleP.name.substring(0, 25))}
            </strong>
          </div>
          <div style="font-size: 0.8rem; color: #94a3b8;">
            <span style="text-decoration: line-through;">${origTotal.toLocaleString()} Ks</span>
            <span style="color: #10b981; font-weight: bold; margin-left: 6px;">${finalPrice.toLocaleString()} MMK</span>
            <span style="color: #f59e0b; margin-left: 6px;">(${saveAmt.toLocaleString()} Ks သက်သာမည်)</span>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 8px; margin-left: 12px;">
          <button type="button" onclick="toggleComboStatus('${deal.id}', ${!isActive})" style="padding: 6px 12px; border-radius: 6px; border: none; cursor: pointer; font-size: 0.75rem; font-weight: bold; background: ${isActive ? '#065f46' : '#374151'}; color: ${isActive ? '#34d399' : '#9ca3af'};">
            ${isActive ? '🟢 ဖွင့်ထားသည်' : '⚪ ပိတ်ထားသည်'}
          </button>
          <button type="button" onclick="editComboDeal('${deal.id}')" style="background: #1e293b; color: #38bdf8; border: 1px solid #475569; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.75rem;">
            ပြင်မည်
          </button>
          <button type="button" onclick="deleteComboDeal('${deal.id}')" style="background: #1e293b; color: #ef4444; border: 1px solid #475569; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.75rem;">
            ဖျက်မည်
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// ၄။ Combo Deal အသစ်ထည့်ခြင်း / ပြင်ဆင်ခြင်း သိမ်းဆည်းရန်
async function saveComboDeal() {
  if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_combo_path_fenced'};
  const editId = document.getElementById('comboEditId').value;
  const mainProductId = document.getElementById('comboMainProduct').value;
  const bundleProductId = document.getElementById('comboBundleProduct').value;
  const discountPercent = Number(document.getElementById('comboDiscountPercent').value);
  const isActive = document.getElementById('comboIsActive').checked;

  if (!mainProductId || !bundleProductId) {
    alert("အဓိက ပစ္စည်းနှင့် တွဲဖက်မည့် ပစ္စည်း ၂ မျိုးလုံး ရွေးချယ်ပေးပါ");
    return;
  }
  if (mainProductId === bundleProductId) {
    alert("အဓိက ပစ္စည်းနှင့် တွဲဖက်မည့် ပစ္စည်းသည် မတူညီသော ပစ္စည်းများ ဖြစ်ရပါမည်");
    return;
  }
  if (!discountPercent || discountPercent <= 0 || discountPercent >= 100) {
    alert("လျှော့ဈေး ရာခိုင်နှုန်း (၁ မှ ၉၉ ကြား) အမှန် ရိုက်ထည့်ပေးပါ");
    return;
  }

  const dealPayload = {
    mainProductId,
    bundleProductId,
    discountPercent,
    isActive,
    updatedAt: Date.now()
  };

  const saveBtn = document.getElementById('comboSaveBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = "သိမ်းဆည်းနေပါသည်...";

  try {
    const dealId = editId ? editId : `combo_${Date.now()}`;
    const url = `https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app/combo_deals/${dealId}.json`;
    
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dealPayload)
    });

    if (!res.ok) throw new Error("Save failed");

    alert("Combo Deal သိမ်းဆည်းပြီးပါပြီ!");
    resetComboForm();
    await loadComboDealsFromRTDB();
  } catch (err) {
    console.error("Save Combo Error:", err);
    alert("သိမ်းဆည်း၍ မရပါ: " + err.message);
  } finally {
    saveBtn.disabled = false;
  }
}

// ၅။ ဖွင့်/ပိတ် Toggle ခလုတ်
async function toggleComboStatus(dealId, newStatus) {
  if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_combo_path_fenced'};
  try {
    const url = `https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app/combo_deals/${dealId}/isActive.json`;
    await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newStatus)
    });
    const d = comboDeals.find(x => x.id === dealId);
    if (d) d.isActive = newStatus;
    renderComboDealsList();
  } catch (err) {
    alert("အခြေအနေ ပြောင်းလဲ၍ မရပါ");
  }
}

// ၆။ ပြင်ဆင်ရန် Form ထဲ ဖြည့်သွင်းခြင်း
function editComboDeal(dealId) {
  const deal = comboDeals.find(x => x.id === dealId);
  if (!deal) return;

  document.getElementById('comboEditId').value = deal.id;
  document.getElementById('comboMainProduct').value = deal.mainProductId;
  document.getElementById('comboBundleProduct').value = deal.bundleProductId;
  document.getElementById('comboDiscountPercent').value = deal.discountPercent;
  document.getElementById('comboIsActive').checked = deal.isActive !== false;

  document.getElementById('comboSaveBtn').textContent = "💾 Combo Deal ပြင်ဆင်ချက် သိမ်းမည်";
  document.getElementById('comboCancelBtn').style.display = "inline-block";
}

// ၇။ Form ကို မူလအခြေအနေသို့ ပြန်ထားခြင်း
function resetComboForm() {
  document.getElementById('comboEditId').value = "";
  document.getElementById('comboMainProduct').value = "";
  document.getElementById('comboBundleProduct').value = "";
  document.getElementById('comboDiscountPercent').value = "";
  document.getElementById('comboIsActive').checked = true;
  document.getElementById('comboSaveBtn').textContent = "+ Combo Deal အသစ် သိမ်းဆည်းမည်";
  document.getElementById('comboCancelBtn').style.display = "none";
}

// ၈။ ဖျက်ပစ်ခြင်း
async function deleteComboDeal(dealId) {
  if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_combo_path_fenced'};
  if (!confirm("ဤ Combo Deal ကို အပြီးတိုင် ဖျက်ပစ်ရန် သေချာပါသလား?")) return;
  try {
    const url = `https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app/combo_deals/${dealId}.json`;
    await fetch(url, { method: "DELETE" });
    comboDeals = comboDeals.filter(x => x.id !== dealId);
    renderComboDealsList();
  } catch (err) {
    alert("ဖျက်၍ မရပါ");
  }
}

// ==================== STOREFRONT COMBO DEAL RENDER LOGIC ====================
async function checkAndRenderProductComboDeal(mainProduct) {
  if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev')return {ok:false,reason:'legacy_combo_path_fenced'};
  const comboContainer = document.getElementById('comboDealBox');
  if (!comboContainer || !mainProduct) return;

  comboContainer.style.display = 'none';

  try {
    if ((!comboDeals || comboDeals.length === 0) && !window.__comboFetchAttempted) {
      window.__comboFetchAttempted = true;
      const res = await fetch("https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app/combo_deals.json");
      if (res.ok) {
        const data = await res.json();
        comboDeals = [];
        if (data) {
          Object.keys(data).forEach(k => {
            if (data[k]) comboDeals.push({ id: k, ...data[k] });
          });
        }
      }
    }

    const activeDeal = comboDeals.find(d => 
      String(d.mainProductId) === String(mainProduct.id) && d.isActive !== false
    );

    if (activeDeal) {
      const bundleItem = products.find(p => String(p.id) === String(activeDeal.bundleProductId));
      if (bundleItem) {
        const origTotal = Number(mainProduct.price || 0) + Number(bundleItem.price || 0);
        const discountAmt = Math.round((origTotal * Number(activeDeal.discountPercent)) / 100);
        const finalPrice = origTotal - discountAmt;

        const percentBadge = document.getElementById('comboDiscountBadge');
        if (percentBadge) percentBadge.textContent = `${activeDeal.discountPercent}% OFF`;

        const bundleTitle = document.getElementById('comboBundleTitle');
        if (bundleTitle) bundleTitle.textContent = bundleItem.name || 'တွဲဖက်ပစ္စည်း';

        const bundleImg = document.getElementById('comboBundleImg');
        if (bundleImg) {
          bundleImg.src = bundleItem.image || bundleItem.imageUrl || (bundleItem.images && bundleItem.images[0]) || '';
        }

        const origPriceEl = document.getElementById('comboOriginalPrice');
        if (origPriceEl) origPriceEl.textContent = `${origTotal.toLocaleString()} Ks`;

        const finalPriceEl = document.getElementById('comboFinalPrice');
        if (finalPriceEl) finalPriceEl.textContent = `${finalPrice.toLocaleString()} MMK`;

        const saveAmtEl = document.getElementById('comboSaveAmount');
        if (saveAmtEl) saveAmtEl.textContent = `(သီးသန့်ဝယ်တာထက် ${discountAmt.toLocaleString()} Ks သက်သာမည်)`;

        const buyComboBtn = document.getElementById('btnBuyCombo');
        if (buyComboBtn) {
          buyComboBtn.onclick = () => {
            addToCart(mainProduct.id, 1);
            addToCart(bundleItem.id, 1);
            alert(`${mainProduct.name} နှင့် ${bundleItem.name} တို့ကို Combo လျှော့ဈေးဖြင့် ခြင်းတောင်းထဲ ထည့်ပြီးပါပြီ!`);
          };
        }
        comboContainer.style.display = 'block';
      }
    }
  } catch (err) {
    console.error("Check Combo Deal Error:", err);
  }
}
    function formatExactDateTime(dateInput) {
      const d = dateInput ? new Date(dateInput) : new Date();
      if (isNaN(d.getTime())) return String(dateInput || '-');
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      let hours = d.getHours();
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const seconds = String(d.getSeconds()).padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      return `${day}-${month}-${year} | ${hours}:${minutes}:${seconds} ${ampm}`;
    }
function deduplicateOrders(orderList) {
      if (!Array.isArray(orderList)) return [];
      const seen = new Set();
      return orderList.filter(item => {
        if (!item || !item.id) return false;
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
    }
    // PERSISTENT ORDER FETCHING (FIREBASE DIRECT + SERVER BACKUP)
    async function fetchAdminOrdersWithPin(pin) {
      if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
        await Promise.resolve(window.tlmLegacyBoundedReady);
        const r=await window.tlmLegacyBoundedReadUi?.loadOrders();
        if(!r?.ok)return {ok:false,reason:'orders_read_unconfirmed'};
        orders=r.rows;
        if(typeof renderAdminOrders==='function')renderAdminOrders();
        if(typeof renderAdminCustomers==='function')renderAdminCustomers();
        if(typeof renderAnalytics==='function')renderAnalytics();
        return {ok:true,count:orders.length};
      }
      const currentPin = pin || localStorage.getItem('tm_admin_pin') || '';

      // နည်းလမ်း ၁ - Firebase Cloud မှ အရင်ဆုံး တိုက်ရိုက်ဆွဲယူခြင်း (အမြဲတမ်း Persistent ဖြစ်သည်)
      if (typeof fbDb !== 'undefined') {
        fbDb.ref('shop_orders').once('value', snap => {
          const val = snap.val();
          if (val) {
            const raw = Array.isArray(val) ? val : Object.values(val);
orders = deduplicateOrders(raw);
            localStorage.setItem('tm_orders', JSON.stringify(orders));
          }
          if (typeof renderAdminOrders === 'function') renderAdminOrders();
          if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
          if (typeof renderAnalytics === 'function') renderAnalytics();
          if (typeof renderStockTable === 'function') renderStockTable();
        });
      }

      // နည်းလမ်း ၂ - Vercel Serverless API မှ Backup Sync ဆွဲယူခြင်း
      try {
        const res = await fetch('/api/orders', {
          headers: { 'x-admin-pin': currentPin || window._tlmCapturedAdminPin || sessionStorage.getItem('tlm_verified_pin') || localStorage.getItem('tm_admin_pin') || '' }
        });
        if (res.ok) {
          const data = await res.json();
          if (data) {
            const raw = Array.isArray(data) ? data : Object.values(data);
orders = deduplicateOrders(raw);
            localStorage.setItem('tm_orders', JSON.stringify(orders));
            if (typeof renderAdminOrders === 'function') renderAdminOrders();
            if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
            if (typeof renderAnalytics === 'function') renderAnalytics();
            if (typeof renderStockTable === 'function') renderStockTable();
          }
        }
      } catch (err) {
        console.warn('Vercel API sync note:', err);
      }
    }

    function renderCatalog() {
      products = (products || []).filter(p => p && p.name && p.id);
      const grid = document.getElementById('productGrid');
      if (!grid) return;

      const searchVal = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
      const sortVal = document.getElementById('sortFilterSelect')?.value || 'price-asc';

      let filtered = products.filter(p => {
        let matchCat = false;
        if (selectedCategory === 'All') {
          matchCat = true;
        } else if (selectedCategory === 'Promotion') {
          matchCat = isProductPromo(p);
        } else {
          const pCats = Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : (p.category ? [p.category] : []);
          matchCat = pCats.includes(selectedCategory) || (p.category && p.category.includes(selectedCategory));
        }
        const matchSearch = (p.name || '').toLowerCase().includes(searchVal) || (p.name_en || '').toLowerCase().includes(searchVal) || (p.sku || '').toLowerCase().includes(searchVal);
        
        // Admin က လက်ဖြင့် မျက်လုံးပိတ် (ဖျောက်ထား) သော ပစ္စည်းများကိုသာ Customers ထံမှ ဖျောက်ခြင်း
    if (p.isHidden) return false;

        const stockMode = botConfig.stockOutMode || (botConfig.autoHideOutOfStock ? 'hide' : 'bottom');
      if (stockMode === 'hide' && (Number(p.stock) || 0) <= 0) return false;

    return matchCat && matchSearch;
      });

      if (sortVal === 'price_high') {
        filtered.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
      } else if (sortVal === 'popular') {
        filtered.sort((a, b) => Number(b.rating || 5) - Number(a.rating || 5));
      } else if (sortVal === 'stock') {
        filtered.sort((a, b) => Number(b.stock || 0) - Number(a.stock || 0));
      } else {
        // default သို့မဟုတ် price_low ဖြစ်ပါက Admin စိတ်ကြိုက် sortOrder ရှိပါက အရင်စီမည်၊ မရှိပါက ဈေးအနည်းဆုံးမှ အများဆုံးသို့ အလိုအလျောက် စီပြမည်
        filtered.sort((a, b) => {
          const orderA = a.sortOrder !== undefined && a.sortOrder !== null && a.sortOrder !== '' ? Number(a.sortOrder) : 9999;
          const orderB = b.sortOrder !== undefined && b.sortOrder !== null && b.sortOrder !== '' ? Number(b.sortOrder) : 9999;
          if (orderA !== orderB) {
            return orderA - orderB;
          }
          return Number(a.price || 0) - Number(b.price || 0);
        });
      }

      // စတော့ခ်ရှိသော ပစ္စည်းများကို အပေါ်တင်ပြီး ကုန်သွားသော ပစ္စည်းများကို အောက်ဆုံးသို့ အလိုအလျောက် ပို့ပေးခြင်း
  filtered.sort((a, b) => {
    const aStock = Number(a.stock !== undefined ? a.stock : 10);
    const bStock = Number(b.stock !== undefined ? b.stock : 10);
    const aOut = aStock <= 0 ? 1 : 0;
    const bOut = bStock <= 0 ? 1 : 0;
    return aOut - bOut;
  });

      if (filtered.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:35px; color:var(--text-muted); font-size:0.85rem;">ပစ္စည်း မတွေ့ရှိပါ</div>';
        return;
      }

      grid.innerHTML = filtered.map(p => {
        const stockNum = Number(p.stock !== undefined ? p.stock : 0);
        const isOutOfStock = stockNum <= 0;
        const isLowStock = stockNum > 0 && stockNum <= 3;
        const isWishlisted = (wishlist || []).includes(p.id);

        let badgeHtml = '';
        if (isOutOfStock) {
          badgeHtml = '<span class="badge-stock" style="color:#ef4444; border:1px solid #ef4444;">❌ ပစ္စည်းကုန်</span>';
        } else if (!isLowStock) {
          badgeHtml = '<span class="badge-stock in-stock">● Stock ရှိ</span>';
        }

        const isNonCodItem = p.isNonCod === true || 
          (Array.isArray(p.categories) && p.categories.some(c => c.includes('ငွေချေမရ') || c.includes('COD မရ'))) ||
          (p.category && (p.category.includes('ငွေချေမရ') || p.category.includes('COD မရ')));

        const nonCodBadge = isNonCodItem ? `
          <span style="position: absolute; top: 6px; right: 38px; 
                       background: rgba(239, 68, 68, 0.95); color: #fff; 
                       font-size: 0.62rem; font-weight: 700; padding: 2px 6px; 
                       border-radius: 4px; z-index: 3; display: inline-flex; 
                       align-items: center; gap: 3px;">
            <i class="fas fa-credit-card"></i> ငွေကြိုလွှဲသီးသန့်
          </span>
        ` : '';
        
        const rawVariantList = (Array.isArray(p.colors) && p.colors.length > 0)
          ? p.colors
          : (Array.isArray(p.colorVariants) ? p.colorVariants.map(v => v && v.color) : []);
        // Filter out variants with stock <= 0
        const variantStockMap = {};
        if (Array.isArray(p.colorVariants)) {
          p.colorVariants.forEach(v => {
            if (v && v.color) variantStockMap[v.color] = Number(v.qty) || 0;
          });
        }
        let colors = rawVariantList.map(c => String(c || '').trim()).filter(Boolean);
        if (Object.keys(variantStockMap).length > 0) {
          colors = colors.filter(c => (variantStockMap[c] || 0) > 0);
        }
        if (!cardSelectedColors[p.id] && colors.length > 0) cardSelectedColors[p.id] = colors[0];
        const hasMultiVariants = colors.length > 1;
        const cardVariantsHtml = hasMultiVariants ? `
          <div class="card-variant-strip" onclick="event.stopPropagation();" style="margin:5px 0 6px;">
            <div style="font-size:9.5px; color:#fde047; font-weight:700; margin-bottom:3px; display:flex; align-items:center; justify-content:space-between;">
              <span>🎨 ရွေးရန် (${colors.length} မျိုး)</span>
              <span style="color:#38bdf8; font-size:9px;">ရွေးပြီးထည့်ပါ</span>
            </div>
            <div style="display:flex; gap:4px; overflow-x:auto; padding-bottom:2px; scrollbar-width:none;">
              ${colors.map(c => {
                const isSel = cardSelectedColors[p.id] === c;
                const escC = c.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                const safeC = (typeof window.escapeHtml === 'function') ? window.escapeHtml(c) : String(c).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
                return `<button type="button" onclick="event.stopPropagation(); selectCardVariantChip('${String(p.id).replace(/'/g,"&#39;")}', '${escC}', this)" style="flex-shrink:0; padding:2px 7px; border-radius:6px; font-size:10px; font-weight:700; cursor:pointer; border:1px solid ${isSel ? '#facc15' : 'rgba(255,255,255,0.22)'}; background:${isSel ? 'rgba(250,204,21,0.22)' : 'rgba(15,23,42,0.85)'}; color:${isSel ? '#fde047' : '#e2e8f0'};">${safeC}</button>`;
              }).join('')}
            </div>
          </div>
        ` : '';

        const urgencyMsg = isLowStock ? `<div class="low-stock-urgency"><i class="fas fa-fire"></i> လက်ကျန် ${stockNum} ခုသာ ကျန်ပါတော့သည်! အမြန်ဝယ်ယူပါ</div>` : '';
        const mainImg = (Array.isArray(p.images) && p.images.length > 0) ? p.images[0] : (p.image || 'logo.webp');
        const localizedName = (window.tlmGetLang && window.tlmGetLang() === 'en' && p.name_en) ? p.name_en : p.name;
        const rawName = isDiscreetMaskActive ? getDiscreetMaskName(localizedName) : localizedName;
        const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'));
        const displayName = esc(rawName);
        const safeSku = p.sku ? esc(p.sku) : '';
        const safeDiscountReason = p.discountReason ? esc(p.discountReason) : '';
        const safeMainImg = esc(mainImg);

        return `
          <div class="product-card ${isOutOfStock ? 'out-of-stock' : ''}" onclick="openProductDetail('${esc(p.id)}')" style="cursor: pointer;">
            <div class="img-wrap">
              <img src="${safeMainImg}" alt="${displayName}" loading="lazy" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
            </div>
            <div class="card-body">
              <h3 class="product-title">${displayName}</h3>
              <div class="tlm-card-buy">
                <div class="tlm-price-pill">${Number(p.price).toLocaleString()} Ks</div>
                <button type="button" class="tlm-card-cart" ${isOutOfStock ? 'disabled' : ''} aria-label="ခြင်းတောင်းထဲထည့်မည်" onclick="event.stopPropagation(); if(typeof quickAddToCart==='function') quickAddToCart('${String(p.id).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}', event);">
                  <i class="fas fa-cart-plus" aria-hidden="true"></i>
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    if (typeof startFlashSaleCountdown === 'function') startFlashSaleCountdown();
  }

    // ==========================================
// FLASH SALE COUNTDOWN TICKER ENGINE
// ==========================================
function startFlashSaleCountdown() {
  function updateClocks() {
    const now = new Date();
    // ညသန်းခေါင် (Midnight 23:59:59) အထိ ကျန်ရှိသော အချိန်ကို တွက်ချက်ခြင်း
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    let diff = Math.max(0, Math.floor((midnight - now) / 1000));

    const hours = String(Math.floor(diff / 3600)).padStart(2, '0');
    diff %= 3600;
    const minutes = String(Math.floor(diff / 60)).padStart(2, '0');
    const seconds = String(diff % 60).padStart(2, '0');
    const timeStr = `${hours}:${minutes}:${seconds}`;

    document.querySelectorAll('.flash-sale-clock').forEach(clock => {
      clock.textContent = timeStr;
    });
  }

  updateClocks();
  if (!window.flashSaleInterval) {
    window.flashSaleInterval = setInterval(updateClocks, 1000);
  }
}
// ==========================================
// SMART SEARCH & FILTER SUGGESTIONS LOGIC
// ==========================================
function renderSearchSuggestions(query) {
  const box = document.getElementById('searchSuggestionsBox');
  if (!box) return;

  const q = (query || '').trim().toLowerCase();
  if (!q || q.length < 1) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }

  // ရိုက်ထည့်ထားသော စာလုံးနှင့် ကိုက်ညီသည့် ပစ္စည်းများ ရှာဖွေခြင်း (အများဆုံး ၆ ခု ပြသမည်)
  const matches = (typeof products !== 'undefined' ? products : []).filter(p => {
    if (p.isHidden) return false;
    const nameMatch = (p.name || '').toLowerCase().includes(q);
    const skuMatch = (p.sku || '').toLowerCase().includes(q);
    return nameMatch || skuMatch;
  }).slice(0, 6);

  if (matches.length === 0) {
    box.innerHTML = `<div style="padding: 10px; font-size: 11px; color: #94a3b8; text-align: center;">ရှာမတွေ့ပါခင်ဗျာ</div>`;
    box.style.display = 'block';
    return;
  }

  box.innerHTML = matches.map(p => {
    const imgUrl = (Array.isArray(p.images) && p.images.length > 0) ? p.images[0] : (p.image || 'logo.png');
    const priceFormatted = Number(p.price || 0).toLocaleString();
    const isOut = Number(p.stock !== undefined ? p.stock : 0) <= 0;

    return `
      <div onclick="selectSearchSuggestion('${p.id}')" style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px; cursor: pointer; transition: background 0.2s;" onmouseover="this.style.background='rgba(99,102,241,0.2)'" onmouseout="this.style.background='transparent'">
        <img src="${imgUrl}" style="width: 34px; height: 34px; object-fit: cover; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1);" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 11px; font-weight: bold; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${(window.tlmGetLang && window.tlmGetLang() === 'en' && p.name_en) ? p.name_en : (p.name || '')}</div>
          <div style="font-size: 10px; color: #fbbf24; font-weight: bold;">${priceFormatted} MMK ${isOut ? '<span style="color:#ef4444; margin-left:4px;">(ကုန်ပြီ)</span>' : ''}</div>
        </div>
        <i class="fas fa-chevron-right" style="color: #64748b; font-size: 10px;"></i>
      </div>
    `;
  }).join('');

  box.style.display = 'block';
}

function selectSearchSuggestion(productId) {
  const box = document.getElementById('searchSuggestionsBox');
  if (box) box.style.display = 'none';
  if (typeof openProductDetail === 'function') {
    openProductDetail(productId);
  }
}

// Search input တွင် စာရိုက်တိုင်း suggestions စစ်ဆေးပြသခြင်း နှင့် Back button ချိတ်ဆက်မှု
  document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('searchInput');
    let isSearchPushed = false;

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const val = e.target.value;
        renderSearchSuggestions(val);

        // စာရိုက်လိုက်ချိန်တွင် မူလအခြေအနေမှ Back ပြန်ဆုတ်နိုင်ရန် History State တစ်ခု မှတ်ထားမည်
        if (val.trim() !== '' && !isSearchPushed && !window.__tlmStepNav) {
          window.history.pushState({ searchActive: true }, '');
          isSearchPushed = true;
        } else if (val.trim() === '' && isSearchPushed) {
          isSearchPushed = false;
        }
      });
    }

    // ဖုန်း၏ Back Button ကို နှိပ်လိုက်ပါက Search Box ကို ရှင်းပြီး မူလပစ္စည်းများ ပြန်ပြမည်
    window.addEventListener('popstate', (e) => {
      if (window.__tlmStepNav) return;
      if (searchInput && searchInput.value.trim() !== '') {
        searchInput.value = '';
        isSearchPushed = false;

        // Suggestions box ပိတ်ခြင်း
        const box = document.getElementById('searchSuggestionsBox');
        if (box) box.style.display = 'none';

        // မူလ ပစ္စည်းများ အကုန် ပြန်ပြသရန် filter refresh လုပ်ခြင်း
        if (typeof filterProducts === 'function') {
          filterProducts();
        } else if (typeof renderProducts === 'function') {
          renderProducts(products);
        } else {
          searchInput.dispatchEvent(new Event('input'));
        }
      }
    });

    // အပြင်ဘက်ကို ကလစ်နှိပ်ပါက suggestion box ကို ပိတ်ပေးခြင်း
    document.addEventListener('click', (e) => {
      const box = document.getElementById('searchSuggestionsBox');
      const searchInput = document.getElementById('searchInput');
      if (box && searchInput && !searchInput.contains(e.target) && !box.contains(e.target)) {
        box.style.display = 'none';
      }
    });
  });
    // ==========================================
// PRODUCT COMPARISON TOOL LOGIC
// ==========================================
var comparedProductIds = [];

function toggleProductCompare(productId) {
  if (typeof products === 'undefined') return;

  const idx = comparedProductIds.indexOf(productId);
  if (idx > -1) {
    comparedProductIds.splice(idx, 1);
  } else {
    if (comparedProductIds.length >= 3) {
      return alert('အများဆုံး ၃ မျိုးအထိသာ တစ်ပြိုင်နက် နှိုင်းယှဉ်နိုင်ပါသည်ခင်ဗျာ။');
    }
    comparedProductIds.push(productId);
  }

  renderFloatingCompareBar();
}

function renderFloatingCompareBar() {
  let bar = document.getElementById('floatingCompareBar');
  if (comparedProductIds.length === 0) {
    if (bar) bar.style.display = 'none';
    return;
  }

  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'floatingCompareBar';
    bar.style.position = 'fixed';
    bar.style.bottom = '70px';
    bar.style.left = '50%';
    bar.style.transform = 'translateX(-50%)';
    bar.style.zIndex = '9999';
    bar.style.width = '90%';
    bar.style.maxWidth = '420px';
    bar.style.background = 'linear-gradient(135deg, #1e293b, #0f172a)';
    bar.style.border = '1.5px solid #f59e0b';
    bar.style.borderRadius = '30px';
    bar.style.padding = '8px 16px';
    bar.style.boxShadow = '0 8px 24px rgba(0,0,0,0.5)';
    bar.style.display = 'flex';
    bar.style.justifyContent = 'space-between';
    bar.style.alignItems = 'center';
    document.body.appendChild(bar);
  }

  bar.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px;">
      <span style="background:#f59e0b; color:#000; font-weight:bold; font-size:11px; width:22px; height:22px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center;">
        ${comparedProductIds.length}
      </span>
      <span style="color:#fff; font-size:12px; font-weight:bold;">ပစ္စည်း ရွေးထားသည်</span>
    </div>
    <div style="display:flex; gap:8px;">
      <button type="button" onclick="openComparisonModal()" style="background:#10b981; border:none; color:#fff; font-size:11.5px; font-weight:bold; padding:6px 12px; border-radius:20px; cursor:pointer;">
        ⚖️ ယှဉ်ကြည့်မည်
      </button>
      <button type="button" onclick="comparedProductIds=[]; renderFloatingCompareBar();" style="background:#ef4444; border:none; color:#fff; font-size:11px; padding:6px 10px; border-radius:20px; cursor:pointer;">
        ✕
      </button>
    </div>
  `;
  bar.style.display = 'flex';
}

function openComparisonModal() {
  if (comparedProductIds.length < 2) {
    return alert('နှိုင်းယှဉ်ရန်အတွက် အနည်းဆုံး ပစ္စည်း ၂ မျိုး ရွေးချယ်ပေးပါခင်ဗျာ။');
  }

  const compList = comparedProductIds.map(id => products.find(p => p.id === id)).filter(Boolean);

  let compModal = document.getElementById('productCompareModal');
  if (!compModal) {
    compModal = document.createElement('div');
    compModal.id = 'productCompareModal';
    compModal.className = 'modal-overlay';
    compModal.style.zIndex = '100000';
    compModal.style.position = 'fixed';
    compModal.style.inset = '0';
    compModal.style.background = 'rgba(0,0,0,0.85)';
    compModal.style.display = 'flex';
    compModal.style.alignItems = 'center';
    compModal.style.justifyContent = 'center';
    compModal.style.padding = '12px';
    document.body.appendChild(compModal);
  }

  let tableHeaderCols = compList.map(p => `
    <th style="padding:10px 6px; text-align:center; min-width:110px; border-bottom:1px solid #334155;">
      <img src="${(Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png'}" style="width:55px; height:55px; object-fit:cover; border-radius:8px; margin-bottom:4px;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
      <div style="font-size:11px; color:#fff; line-height:1.2; font-weight:bold; height:28px; overflow:hidden;">${(window.tlmGetLang && window.tlmGetLang() === 'en' && p.name_en) ? p.name_en : p.name}</div>
      <div style="color:#f59e0b; font-size:12px; font-weight:bold; margin-top:4px;">${Number(p.price).toLocaleString()} Ks</div>
    </th>
  `).join('');

  let rowWeight = compList.map(p => `<td style="padding:8px 6px; text-align:center; font-size:11px; color:#cbd5e1; border-bottom:1px solid #1e293b;">${p.weight || p.size || '-'}</td>`).join('');
  let rowMaterial = compList.map(p => `<td style="padding:8px 6px; text-align:center; font-size:11px; color:#cbd5e1; border-bottom:1px solid #1e293b;">${p.material || 'Silicone / Medical Grade'}</td>`).join('');
  let rowWaterproof = compList.map(p => `<td style="padding:8px 6px; text-align:center; font-size:11px; color:#10b981; border-bottom:1px solid #1e293b;">💧 ရေစိုခံ (IPX7)</td>`).join('');
  let rowStock = compList.map(p => `<td style="padding:8px 6px; text-align:center; font-size:11px; border-bottom:1px solid #1e293b;">${(p.stock !== undefined && Number(p.stock) <= 0) ? '<span style="color:#ef4444;">ပစ္စည်းပြတ်</span>' : '<span style="color:#10b981;">Stock ရှိ</span>'}</td>`).join('');
  
  let rowAction = compList.map(p => `
    <td style="padding:10px 6px; text-align:center;">
      <button type="button" onclick="quickAddToCart('${p.id}'); document.getElementById('productCompareModal').style.display='none';" style="background:#2563eb; border:none; color:#fff; font-size:10.5px; padding:6px 8px; border-radius:6px; cursor:pointer; width:100%;">
        <i class="fas fa-cart-plus"></i> ဝယ်မည်
      </button>
    </td>
  `).join('');

  compModal.innerHTML = `
    <div style="background:#0f172a; border:1px solid #334155; border-radius:14px; width:100%; max-width:480px; max-height:85vh; overflow-y:auto; padding:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid #334155; padding-bottom:8px;">
        <h3 style="margin:0; font-size:14px; color:var(--gold);"><i class="fas fa-balance-scale"></i> ပစ္စည်းများ နှိုင်းယှဉ်ချက်</h3>
        <button type="button" onclick="document.getElementById('productCompareModal').style.display='none'" style="background:none; border:none; color:#94a3b8; font-size:18px; cursor:pointer;">✕</button>
      </div>

      <div style="overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; margin-bottom:10px;">
          <thead>
            <tr>
              <th style="padding:8px 6px; text-align:left; font-size:11px; color:#94a3b8; border-bottom:1px solid #334155;">ပစ္စည်း</th>
              ${tableHeaderCols}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:8px 6px; font-size:11px; color:#94a3b8; border-bottom:1px solid #1e293b;">အလေးချိန်/ဆိုဒ်</td>
              ${rowWeight}
            </tr>
            <tr>
              <td style="padding:8px 6px; font-size:11px; color:#94a3b8; border-bottom:1px solid #1e293b;">အသုံးပြုပစ္စည်း</td>
              ${rowMaterial}
            </tr>
            <tr>
              <td style="padding:8px 6px; font-size:11px; color:#94a3b8; border-bottom:1px solid #1e293b;">ရေစိုခံမှု</td>
              ${rowWaterproof}
            </tr>
            <tr>
              <td style="padding:8px 6px; font-size:11px; color:#94a3b8; border-bottom:1px solid #1e293b;">လက်ကျန်</td>
              ${rowStock}
            </tr>
            <tr>
              <td style="padding:8px 6px; font-size:11px; color:#94a3b8;">ခြင်းတောင်း</td>
              ${rowAction}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  compModal.style.display = 'flex';
}
        function toggleDiscreetMask() {
      isDiscreetMaskActive = !isDiscreetMaskActive;
      localStorage.setItem('tm_discreet_mask', isDiscreetMaskActive ? 'true' : 'false');
      applyDiscreetMaskUI();
      renderCatalog();
    }

    function applyDiscreetMaskUI() {
      const btn = document.getElementById('btnDiscreetMask');
      const brandTitle = document.querySelector('.brand-title');
      if (isDiscreetMaskActive) {
        document.body.classList.add('discreet-mask-active');
        if (btn) btn.classList.add('mask-active');
        if (brandTitle) brandTitle.textContent = 'PS Online Care';
      } else {
        document.body.classList.remove('discreet-mask-active');
        if (btn) btn.classList.remove('mask-active');
        if (brandTitle) brandTitle.textContent = 'Tolimoli Myanmar';
      }
    }

    function getDiscreetMaskName(realName) {
      const cosmeticAliases = [
        'Skin Glow Facial Essence & Massager',
        'Natural Herbal Aromatherapy Serum',
        'Deep Relax Body Care Roller',
        'Pure Organic Skin Moisturizing Gel',
        'Facial Beauty Contour Device',
        'Gentle Care Essential Therapy Set'
      ];
      let hash = 0;
      for (let i = 0; i < realName.length; i++) hash = (hash << 5) - hash + realName.charCodeAt(i);
      const idx = Math.abs(hash) % cosmeticAliases.length;
      return cosmeticAliases[idx];
    }

    function toggleWishlist(pId) {
      if (navigator.vibrate) { navigator.vibrate(40); }
      const idx = wishlist.indexOf(pId);
      if (idx > -1) {
        wishlist.splice(idx, 1);
      } else {
        wishlist.push(pId);
      }
      localStorage.setItem('tm_wishlist', JSON.stringify(wishlist));
      updateWishlistBadges();
      renderCatalog();
      if (document.getElementById('wishlistModal').classList.contains('active')) {
        renderWishlistUI();
      }
    }

    function updateWishlistBadges() {
      const count = (wishlist || []).length;
      const b1 = document.getElementById('wishlistCount');
      if (b1) {
        b1.textContent = count;
        b1.style.display = count > 0 ? 'flex' : 'none';
      }
      const b2 = document.getElementById('wishlistCountBottom');
      if (b2) b2.textContent = count;
    }

    function openWishlistModal() {
      renderWishlistUI();
      openModal('wishlistModal');
    }

    function renderWishlistUI() {
      const list = document.getElementById('wishlistItemsList');
      if (!list) return;
      if (!wishlist || wishlist.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding:30px; color:var(--text-muted); font-size:0.8rem;">❤️ အသဲပုံထဲတွင် ပစ္စည်းမရှိသေးပါ</div>';
        return;
      }
      const wishProducts = products.filter(p => wishlist.includes(p.id));
      list.innerHTML = wishProducts.map(p => {
        const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
        return `
          <div style="display:flex; align-items:center; gap:10px; background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:8px; padding:8px; margin-bottom:6px;">
            <img src="${thumb}" style="width:48px; height:48px; border-radius:6px; object-fit:cover;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
            <div style="flex:1;">
              <h4 style="font-size:0.8rem; color:#fff; margin:0 0 2px;">${(window.tlmGetLang && window.tlmGetLang() === 'en' && p.name_en) ? p.name_en : p.name}</h4>
              <span style="font-size:0.75rem; color:var(--gold); font-weight:bold;">${Number(p.price).toLocaleString()} Ks</span>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="action-badge" style="background:var(--primary); color:#fff;" onclick="closeModal('wishlistModal'); openProductDetail('${p.id}');">
                <i class="fas fa-shopping-cart"></i> ဝယ်မည်
              </button>
              <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="toggleWishlist('${p.id}')">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    // =========================================================
// 🌟 MODERN LOYALTY POINTS ENGINE (FIREBASE REALTIME SYNC)
// =========================================================
var loyaltyConfig = {
  enabled: true,
  earnRate: 1000,   // 1000 Ks = 1 Point
  redeemRate: 10    // 1 Point = 10 Ks
};
var customerPointsAdjustments = {}; // Firebase မှ Admin တိုး/နှုတ် နှင့် သုံးပြီးသား Point မှတ်တမ်း

// Firebase မှ Loyalty Settings နှင့် Customer Point Adjustments များကို Real-time နားထောင်ခြင်း
(function initLoyaltyFirebaseSync() {
  if (typeof database === 'undefined') return;

  database.ref('loyalty_settings').on('value', (snap) => {
    const val = snap.val();
    if (val) {
      loyaltyConfig.enabled = val.enabled !== false;
      loyaltyConfig.earnRate = Number(val.earnRate) > 0 ? Number(val.earnRate) : 1000;
      loyaltyConfig.redeemRate = Number(val.redeemRate) > 0 ? Number(val.redeemRate) : 10;
    }
    syncLoyaltyAdminUI();
    if (typeof checkVipBenefitsOnPhoneInput === 'function') checkVipBenefitsOnPhoneInput();
  });

  database.ref('customer_points_adjustments').on('value', (snap) => {
    customerPointsAdjustments = snap.val() || {};
    if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
    if (typeof checkVipBenefitsOnPhoneInput === 'function') checkVipBenefitsOnPhoneInput();
  });
})();

function syncLoyaltyAdminUI() {
  const chk = document.getElementById('adminLoyaltyMasterToggle');
  const lbl = document.getElementById('adminLoyaltyToggleLabel');
  const hint = document.getElementById('loyaltyStatusHint');
  const earnInp = document.getElementById('adminLoyaltyEarnRate');
  const redeemInp = document.getElementById('adminLoyaltyRedeemRate');

  if (chk) chk.checked = loyaltyConfig.enabled;
  if (lbl) {
    lbl.innerText = loyaltyConfig.enabled ? 'စနစ် ဖွင့်ထားသည်' : 'စနစ် ပိတ်ထားသည်';
    lbl.style.color = loyaltyConfig.enabled ? '#10b981' : '#ef4444';
  }
  if (hint) {
    hint.innerText = loyaltyConfig.enabled
      ? `လက်ရှိ အခြေအနေ: ဖွင့်ထားပါသည် (${loyaltyConfig.earnRate.toLocaleString()} Ks = 1 pt | 1 pt = ${loyaltyConfig.redeemRate.toLocaleString()} Ks)`
      : 'လက်ရှိ အခြေအနေ: ယာယီ ရပ်နားထားပါသည် (OFF)';
    hint.style.color = loyaltyConfig.enabled ? '#a7f3d0' : '#fca5a5';
  }
  if (earnInp && document.activeElement !== earnInp) earnInp.value = loyaltyConfig.earnRate;
  if (redeemInp && document.activeElement !== redeemInp) redeemInp.value = loyaltyConfig.redeemRate;
}

function toggleLoyaltyMasterSwitch() {
  const chk = document.getElementById('adminLoyaltyMasterToggle');
  loyaltyConfig.enabled = chk ? chk.checked : true;
  saveLoyaltySettingsToFirebase();
}

function saveLoyaltySettingsToFirebase() {
  const chk = document.getElementById('adminLoyaltyMasterToggle');
  const earnInp = document.getElementById('adminLoyaltyEarnRate');
  const redeemInp = document.getElementById('adminLoyaltyRedeemRate');

  const payload = {
    enabled: chk ? chk.checked : true,
    earnRate: Math.max(100, Number(earnInp?.value) || 1000),
    redeemRate: Math.max(1, Number(redeemInp?.value) || 10),
    updatedAt: Date.now()
  };

  if (typeof database !== 'undefined') {
    database.ref('loyalty_settings').set(payload).then(() => {
      syncLoyaltyAdminUI();
      alert('✅ Loyalty Point စည်းမျဉ်းများကို သိမ်းဆည်းပြီးပါပြီ!');
    });
  }
}

// ဝယ်သူ၏ လက်ကျန် Point အတိအကျ တွက်ချက်ခြင်း (အော်ဒါမှရသော Point + Admin တိုး/နှုတ် Point)
function calculateCustomerPoints(phoneDigits) {
  if (!phoneDigits) return 0;
  const cleanPhone = String(phoneDigits).replace(/[^0-9]/g, '');
  let earned = 0;
  const earnDivisor = Number(loyaltyConfig.earnRate) || 1000;

  if (Array.isArray(orders)) {
    orders.forEach(o => {
      if (!o || !o.phone) return;
      const p = String(o.phone).replace(/[^0-9]/g, '');
      if (p === cleanPhone && !String(o.status).includes('Returned') && !String(o.status).includes('Cancel')) {
        earned += Math.floor((Number(o.total) || 0) / earnDivisor);
      }
    });
  }

  const manualAdj = Number(customerPointsAdjustments[cleanPhone]) || 0;
  return Math.max(0, earned + manualAdj);
}

// Checkout တွင် Point သုံးမည် အမှန်ခြစ်သည့်အခါ ငွေလျှော့ပေးခြင်း
function togglePointsRedemption() {
  const chk = document.getElementById('chkUsePoints');
  const pCount = Number(document.getElementById('availPointsCount')?.innerText) || 0;
  const rate = Number(loyaltyConfig.redeemRate) || 10;

  if (loyaltyConfig.enabled && chk && chk.checked && pCount > 0) {
    currentRedeemedPointsDiscount = pCount * rate;
    window.currentRedeemedPointsUsedCount = pCount;
  } else {
    currentRedeemedPointsDiscount = 0;
    window.currentRedeemedPointsUsedCount = 0;
  }
  if (typeof renderCartUI === 'function') renderCartUI();
}

// Admin မှ ဝယ်သူတစ်ဦးချင်းစီ၏ Point ကို တိုးခြင်း / နှုတ်ခြင်း
function openAdminPointAdjustModal(phone, custName) {
  const cleanPhone = String(phone).replace(/[^0-9]/g, '');
  const currentPts = calculateCustomerPoints(cleanPhone);
  const input = prompt(
    `🍃 ${custName || cleanPhone} (${cleanPhone})\n` +
    `လက်ရှိ Point: ${currentPts} မှတ်\n\n` +
    `Point တိုးလိုပါက ဂဏန်းရိုက်ထည့်ပါ (ဥပမာ: 50)\n` +
    `Point နှုတ်လိုပါက အနှုတ်လက္ခဏာ ခံရိုက်ပါ (ဥပမာ: -30)`
  );
  if (input === null || input.trim() === '') return;

  const delta = parseInt(input.trim(), 10);
  if (isNaN(delta) || delta === 0) {
    alert('⚠️ မှန်ကန်သော Point ဂဏန်း ရိုက်ထည့်ပါ။');
    return;
  }

  const prevAdj = Number(customerPointsAdjustments[cleanPhone]) || 0;
  const newAdj = prevAdj + delta;

  if (typeof database !== 'undefined') {
    database.ref('customer_points_adjustments/' + cleanPhone).set(newAdj).then(() => {
      alert(`✅ ${custName || cleanPhone} အတွက် Point ${delta > 0 ? '+' + delta : delta} ပြင်ဆင်ပြီးပါပြီ! (လက်ကျန်: ${Math.max(0, currentPts + delta)} မှတ်)`);
    });
  }
}

    function handleSortFilterChange() {
      renderCatalog();
    }

    function openNewsModal() {
      const title = document.getElementById('newsModalTitle');
      const body = document.getElementById('newsModalBody');
      if (title) title.innerText = botConfig.newsTitle || 'ဆိုင်သတင်းနှင့် အသိပေးချက်များ';
      if (body) body.innerText = botConfig.newsBody || '• ကုန်ပစ္စည်းများအားလုံးကို Cosmetics အမည်ဖြင့် လျှို့ဝှက်ထုပ်ပိုး ပေးပို့ပါသည်။\n• KPay / WavePay ငွေလွှဲရာတွင် ဖုန်းနံပါတ် 09000000000 သို့သာ လွှဲပေးပါရန် မေတ္တာရပ်ခံအပ်ပါသည်။';
      openModal('newsModal');
    }

    // ==========================================
// VERIFIED BUYER REVIEW SYSTEM
// ==========================================
function renderProductReviews(p) {
  const container = document.getElementById('detailReviewsContainer');
  if (!container) return;

  // LocalStorage မှ သိမ်းဆည်းထားသော အမှန်တကယ် User Reviews များကို ဆွဲယူခြင်း
  const allReviewsKey = 'tm_product_reviews_' + (p ? p.id : 'default');
  let savedReviews = [];
  try {
    savedReviews = JSON.parse(localStorage.getItem(allReviewsKey)) || [];
  } catch(e) { savedReviews = []; }

  // မူလ default reviews များနှင့် ပေါင်းစပ်ပြသခြင်း
  const defaultReviews = [
    { name: 'K*** M***', isVerified: true, rating: 5, date: 'မနေ့က', text: 'ထုပ်ပိုးမှု ၁၀၀% လျှို့ဝှက်သေသပ်တယ်၊ အပြင်က ကြည့်ရင် အလှကုန်လိုပဲ။ အရမ်းသဘောကျလို့ ထပ်မှာဦးမယ်။' },
    { name: 'A*** Z***', isVerified: true, rating: 5, date: '၃ ရက်ခန့်က', text: 'ပစ္စည်း Original အစစ် ရောက်ပါတယ်။ Deli လည်း မြန်တယ်ဗျာ။' }
  ];

  const displayList = [...savedReviews, ...defaultReviews];

  const reviewsHtml = displayList.map(r => `
    <div class="review-item-card" style="background:rgba(255,255,255,0.02); border:1px solid #334155; border-radius:8px; padding:8px 10px; margin-bottom:8px;">
      <div class="review-user-name" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
        <span style="font-weight:bold; font-size:12px; color:#fff;">
          👤 ${r.name} 
          ${r.isVerified ? '<span style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid #10b981; font-size:9.5px; padding:1px 5px; border-radius:10px; margin-left:4px;"><i class="fas fa-check-circle"></i> ဝယ်ယူအားပေးထားသူ</span>' : '<span style="background:#334155; color:#94a3b8; font-size:9.5px; padding:1px 5px; border-radius:10px; margin-left:4px;">ဧည့်သည်</span>'}
        </span>
        <span style="color:#fbbf24; font-size:11px;">${'★'.repeat(r.rating || 5)}${'☆'.repeat(5 - (r.rating || 5))}</span>
      </div>
      <div style="color:#cbd5e1; font-size:11.5px; line-height:1.4; margin-bottom:4px;">${r.text}</div>
      <span style="color:var(--text-muted); font-size:10px; display:block;">📅 ${r.date}</span>
    </div>
  `).join('');

  // Review Form & Verified Check UI
  container.innerHTML = `
    <div style="margin-bottom:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <h4 style="margin:0; font-size:13px; color:var(--gold);"><i class="fas fa-comments"></i> သုံးသပ်ချက်များ (${displayList.length})</h4>
        <button type="button" onclick="document.getElementById('writeReviewBox').style.display = document.getElementById('writeReviewBox').style.display === 'none' ? 'block' : 'none'" style="background:none; border:1px solid #3b82f6; color:#60a5fa; font-size:10.5px; padding:3px 8px; border-radius:6px; cursor:pointer;">
          <i class="fas fa-pen"></i> Review ရေးမည်
        </button>
      </div>

      <!-- Review Form Box -->
      <div id="writeReviewBox" style="display:none; background:rgba(255,255,255,0.03); border:1px dashed #475569; border-radius:8px; padding:10px; margin-bottom:10px;">
        <div style="font-size:11px; color:#cbd5e1; margin-bottom:6px;">အော်ဒါတင်ဖူးသော ဖုန်းနံပါတ်ဖြင့် Verified Buyer အဖြစ် Review ရေးပါ -</div>
        <input type="tel" id="reviewPhoneVerify" placeholder="အော်ဒါတင်ခဲ့သော ဖုန်းနံပါတ် (09...)" style="width:100%; box-sizing:border-box; background:#0f172a; border:1px solid #334155; color:#fff; padding:6px 8px; border-radius:6px; font-size:11px; margin-bottom:6px;">
        <input type="text" id="reviewUserName" placeholder="ပြသမည့်အမည် (သို့မဟုတ် ကလောင်အမည်)" style="width:100%; box-sizing:border-box; background:#0f172a; border:1px solid #334155; color:#fff; padding:6px 8px; border-radius:6px; font-size:11px; margin-bottom:6px;">
        <textarea id="reviewUserText" rows="2" placeholder="ပစ္စည်းအပေါ် သင်၏ စစ်မှန်သော သုံးသပ်ချက်..." style="width:100%; box-sizing:border-box; background:#0f172a; border:1px solid #334155; color:#fff; padding:6px 8px; border-radius:6px; font-size:11px; margin-bottom:6px;"></textarea>
        
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:4px; font-size:11px; color:#fbbf24;">
            <span>အဆင့်:</span>
            <select id="reviewRatingSelect" style="background:#0f172a; border:1px solid #334155; color:#fbbf24; border-radius:4px; font-size:11px; padding:2px;">
              <option value="5">★★★★★ (၅ ပွင့်)</option>
              <option value="4">★★★★☆ (၄ ပွင့်)</option>
              <option value="3">★★★☆☆ (၃ ပွင့်)</option>
            </select>
          </div>
          <button type="button" onclick="submitVerifiedReview('${p ? p.id : ''}')" style="background:#10b981; border:none; color:#fff; font-size:11px; font-weight:bold; padding:5px 12px; border-radius:6px; cursor:pointer;">
            တင်သွင်းမည်
          </button>
        </div>
      </div>

      <!-- Reviews List Container -->
      <div id="reviewsListItems">${reviewsHtml}</div>
    </div>
  `;
}

// Review တင်သွင်းခြင်းနှင့် ဖုန်းနံပါတ် စစ်ဆေးခြင်း Logic
function submitVerifiedReview(productId) {
  const phone = document.getElementById('reviewPhoneVerify')?.value.trim();
  const name = document.getElementById('reviewUserName')?.value.trim();
  const text = document.getElementById('reviewUserText')?.value.trim();
  const rating = Number(document.getElementById('reviewRatingSelect')?.value || 5);

  if (!phone || phone.length < 8) return alert('ကျေးဇူးပြု၍ စစ်မှန်သော ဖုန်းနံပါတ် ရိုက်ထည့်ပေးပါခင်ဗျာ။');
  if (!name) return alert('ကျေးဇူးပြု၍ သင်၏ အမည် ရိုက်ထည့်ပေးပါခင်ဗျာ။');
  if (!text) return alert('ကျေးဇူးပြု၍ သုံးသပ်ချက် စာသား ရေးသားပေးပါခင်ဗျာ။');

  // ဆိုင်တွင် အမှန်တကယ် အော်ဒါတင်ဖူးခြင်း ရှိ/မရှိ orders array ထဲတွင် စစ်ဆေးခြင်း
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const hasPurchased = (typeof orders !== 'undefined') && orders.some(o => {
    const oPhone = String(o.phone || '').replace(/[^0-9]/g, '');
    return oPhone && (oPhone.includes(cleanPhone) || cleanPhone.includes(oPhone));
  });

  const newRev = {
    name: name.slice(0, 1) + '*** ' + (name.length > 2 ? name.slice(-1) + '***' : '***'),
    isVerified: hasPurchased,
    rating: rating,
    date: 'ယခုလေးတင်',
    text: text
  };

  const key = 'tm_product_reviews_' + (productId || 'default');
  let currentList = [];
  try {
    currentList = JSON.parse(localStorage.getItem(key)) || [];
  } catch(e) { currentList = []; }

  currentList.unshift(newRev);
  localStorage.setItem(key, JSON.stringify(currentList));

  if (hasPurchased) {
    alert('🎉 ကျေးဇူးတင်ပါသည်! သင်သည် စစ်မှန်သော ဝယ်ယူအားပေးသူ (Verified Buyer) အဖြစ် သတ်မှတ်အတည်ပြုပြီး Review တင်ပေးလိုက်ပါပြီခင်ဗျာ။');
  } else {
    alert('✅ သုံးသပ်ချက် ပေးပို့မှုအတွက် ကျေးဇူးတင်ပါသည်ခင်ဗျာ။');
  }

  const prod = (typeof products !== 'undefined') ? products.find(x => x.id === productId) : null;
  renderProductReviews(prod || { id: productId });
}
  // ==========================================
// RECENTLY VIEWED PRODUCTS ENGINE
// ==========================================
function trackRecentlyViewed(productId) {
  try {
    let recent = JSON.parse(localStorage.getItem('tm_recent_views') || '[]');
    recent = recent.filter(id => id !== productId);
    recent.unshift(productId);
    if (recent.length > 10) recent = recent.slice(0, 10);
    localStorage.setItem('tm_recent_views', JSON.stringify(recent));
    renderRecentlyViewedSection();
  } catch (e) {
    console.log('Recent view track error:', e);
  }
}

function renderRecentlyViewedSection() {
  try {
    let container = document.getElementById('tmRecentlyViewedWrapper');
    const grid = document.getElementById('productGrid');
    if (!grid) return;

    if (!container) {
      container = document.createElement('div');
      container.id = 'tmRecentlyViewedWrapper';
      container.style.marginTop = '24px';
      container.style.marginBottom = '20px';
      container.style.padding = '0 10px';
      grid.parentNode.insertBefore(container, grid.nextSibling);
    }

    const recentIds = JSON.parse(localStorage.getItem('tm_recent_views') || '[]');
    if (!Array.isArray(recentIds) || recentIds.length === 0) {
      container.style.display = 'none';
      return;
    }

    const recentProducts = recentIds
      .map(id => (typeof products !== 'undefined' ? products : []).find(p => p.id === id))
      .filter(p => p && !p.isHidden);

    if (recentProducts.length === 0) {
      container.style.display = 'none';
      return;
    }

    container.style.display = 'block';
    container.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
        <div style="font-size:13px; font-weight:bold; color:#f8fafc; display:flex; align-items:center; gap:6px;">
          <i class="fas fa-history" style="color:#6366f1;"></i> မကြာသေးမီက သင်ကြည့်ရှုခဲ့သည်များ
        </div>
        <button type="button" onclick="localStorage.removeItem('tm_recent_views'); renderRecentlyViewedSection();" style="background:none; border:none; color:#94a3b8; font-size:11px; cursor:pointer;">
          ရှင်းလင်းမည်
        </button>
      </div>
      <div style="display:flex; gap:10px; overflow-x:auto; padding-bottom:8px; scrollbar-width:none;">
        ${recentProducts.map(p => {
          const img = (Array.isArray(p.images) && p.images.length > 0) ? p.images[0] : (p.image || 'logo.png');
          const priceStr = Number(p.price || 0).toLocaleString();
          return `
            <div onclick="if(typeof openProductDetail==='function') openProductDetail('${p.id}')" style="flex:0 0 110px; background:#1e1b4b; border:1px solid rgba(99,102,241,0.25); border-radius:10px; padding:8px; cursor:pointer; text-align:center; transition:transform 0.2s;">
              <img src="${img}" loading="lazy" decoding="async" style="width:100%; height:75px; object-fit:cover; border-radius:6px; margin-bottom:6px;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.webp';}else{this.onerror=null;}">
              <div style="font-size:11px; font-weight:bold; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name || ''}</div>
              <div style="font-size:10px; color:#fbbf24; font-weight:bold; margin-top:2px;">${priceStr} MMK</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } catch (err) {
    console.log('Render recent views error:', err);
  }
}

// စာမျက်နှာ စဖွင့်ချိန်တွင် အလိုအလျောက် စစ်ဆေးပြသခြင်း
setTimeout(() => {
  renderRecentlyViewedSection();
}, 1500);

// --- MODERN TOAST NOTIFICATION HELPER ---
function showClipboardToast(message) { showToast(message, 'success'); }
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) {
    alert(message);
    return;
  }

  const toast = document.createElement('div');
  toast.style.cssText = `
    background: ${type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#10b981'};
    color: #ffffff;
    padding: 10px 16px;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 4px 15px rgba(0,0,0,0.35);
    display: flex;
    align-items: center;
    gap: 8px;
    pointer-events: auto;
    opacity: 0;
    transform: translateY(-10px);
    transition: opacity 0.3s ease, transform 0.3s ease;
    max-width: 320px;
  `;

  let icon = 'fa-check-circle';
  if (type === 'error') icon = 'fa-times-circle';
  if (type === 'warning') icon = 'fa-exclamation-triangle';

  const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
  toast.innerHTML = `<i class="fas ${icon}" style="font-size: 15px;"></i> <span>${esc(message)}</span>`;
  container.appendChild(toast);

  // Animation ပြသခြင်း
  setTimeout(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  }, 10);

  // ၃ စက္ကန့်အကြာတွင် အလိုအလျောက် ပျောက်ကွယ်သွားစေခြင်း
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// Open Product from Shared URL Parameter (?product=ID)
window.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const sharedPid = urlParams.get('product');
  if (sharedPid) {
    setTimeout(() => {
      if (typeof openProductDetail === 'function') openProductDetail(sharedPid);
    }, 800);
  }
});
// --- SMART PRODUCT RECOMMENDATION ENGINE ---
function renderRecommendedProducts(currentProduct) {
  const container = document.getElementById('detailRecommendedContainer');
  const list = document.getElementById('detailRecommendedList');
  if (!container || !list || !currentProduct) return;

  // အမျိုးအစားတူပြီး လက်ရှိပစ္စည်းမဟုတ်သော အခြားပစ္စည်းများကို ရှာဖွေခြင်း
  const related = (products || []).filter(p => p.id !== currentProduct.id && p.category === currentProduct.category);

  const cross = document.getElementById('detailCrossSellBox');
  if (related.length === 0) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'block';
  if (cross) cross.style.display = 'none';
  list.innerHTML = related.slice(0, 6).map(item => {
    const thumb = (Array.isArray(item.images) && item.images[0]) || item.image || 'logo.png';
    const priceFormatted = Number(item.price || 0).toLocaleString() + ' MMK';
    return `
      <div onclick="openProductDetail('${item.id}')" style="min-width: 105px; max-width: 105px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 6px; cursor: pointer; text-align: center; flex-shrink: 0; transition: transform 0.2s ease;">
        <img src="${thumb}" style="width: 100%; height: 75px; object-fit: cover; border-radius: 6px; margin-bottom: 4px;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
        <div style="font-size: 10px; color: #fff; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 2px;">${item.name}</div>
        <div style="font-size: 10px; color: var(--gold); font-weight: bold;">${priceFormatted}</div>
      </div>
    `;
  }).join('');
}
// ရက်စွဲကို DD/MM/YYYY ပုံစံပြောင်းပေးမည့် Helper Function
function formatToDMY(dateStr) {
  if (!dateStr || String(dateStr).trim() === '' || dateStr === '-') return '';
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }
  const parts = String(dateStr).split(/[-/]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) return `${parts[2]}/${parts[1]}/${parts[0]}`; // YYYY-MM-DD -> DD/MM/YYYY
  }
  return dateStr;
}
// Admin input တွင် နံပါတ်ရိုက်ထည့်စဉ် DD/MM/YYYY အဖြစ် အလိုအလျောက် format ချပေးခြင်း
function formatExpiryInput(input) {
  let v = input.value.replace(/\D/g, '').slice(0, 8);
  if (v.length >= 5) {
    input.value = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
  } else if (v.length >= 3) {
    input.value = `${v.slice(0, 2)}/${v.slice(2)}`;
  } else {
    input.value = v;
  }
}
    function openProductDetail(id) {
      const p = products.find(x => x.id === id);
      if (!p) return;
      const __tlmPrevDetailId = currentDetailProduct ? currentDetailProduct.id : '';
      const __tlmDetailEl = document.getElementById('productDetailModal');
      const __tlmDetailWasOpen = !!(__tlmDetailEl && __tlmDetailEl.classList.contains('active'));
      currentDetailProduct = p;
      if (typeof trackRecentlyViewed === 'function') trackRecentlyViewed(id);
      checkAndRenderProductComboDeal(p);
      
      // Modal ပွင့်တိုင်း အပေါ်ဆုံးမှ အမြဲ စတင်ပြသစေရန်
      const modalContentBox = document.querySelector('#productDetailModal .modal-content');
      if (modalContentBox) modalContentBox.scrollTop = 0;

      const stockNum = Number(p.stock !== undefined ? p.stock : 0);
      const isOutOfStock = stockNum <= 0;
      const isLowStock = stockNum > 0 && stockNum <= 3;

      // Update Sticky Quick Buy Bar Data
  const stickyBar = document.getElementById('detailStickyBar');
  const stickyImg = document.getElementById('stickyBarImg');
  const stickyTitle = document.getElementById('stickyBarTitle');
  const stickyPrice = document.getElementById('stickyBarPrice');
  const stickyAddBtn = document.getElementById('stickyBarAddBtn');

  if (stickyBar) {
    stickyBar.style.display = 'none'; // စဖွင့်ချိန်တွင် ဖျောက်ထားမည်
    if (stickyTitle) stickyTitle.textContent = p.name || '';
    if (stickyPrice) stickyPrice.textContent = Number(p.price || 0).toLocaleString() + ' MMK';
    if (stickyImg) {
      const sImg = (Array.isArray(p.images) && p.images.length > 0) ? p.images[0] : (p.image || 'logo.png');
      stickyImg.src = sImg;
    }
    if (stickyAddBtn) {
      stickyAddBtn.disabled = isOutOfStock;
      stickyAddBtn.style.opacity = isOutOfStock ? '0.5' : '1';
      stickyAddBtn.innerHTML = isOutOfStock ? '<i class="fas fa-ban"></i> ပစ္စည်းကုန်ပြီ' : '<i class="fas fa-cart-plus"></i> ခြင်းတောင်းထဲထည့်မည်';
    }
  }

  // Mobile & Desktop Scroll Support for Sticky Quick Buy Bar
  const scrollTarget = document.querySelector('#productDetailModal .detail-scrollable-body') || modalContentBox;
  if (scrollTarget) {
    scrollTarget.onscroll = () => {
      const addBtn = document.getElementById('detailAddToCartBtn');
      if (stickyBar && addBtn) {
        const btnRect = addBtn.getBoundingClientRect();
        // မူလခလုတ် မြင်ကွင်းမှ အပေါ်သို့ ကျော်လွန်သွားပါက Sticky Bar ကို ပြပေးမည်
        if (btnRect.bottom <= 0 || btnRect.top < 60) {
          stickyBar.style.display = 'block';
        } else {
          stickyBar.style.display = 'none';
        }
      }
    };
  }
      document.getElementById('detailTitle').textContent = isDiscreetMaskActive ? getDiscreetMaskName(p.name) : p.name;
      renderProductReviews(p);
      document.getElementById('detailSku').textContent = 'SKU: ' + (p.sku || 'N/A');
      
      const detPriceBox = document.getElementById('detailPrice');
      if (Number(p.originalPrice) > Number(p.price)) {
        const diff = p.originalPrice - p.price;
        const pct = Math.round((diff / p.originalPrice) * 100);
        detPriceBox.innerHTML = `
          <div style="display:flex; align-items:baseline; gap:8px; flex-wrap:wrap;">
            <span style="font-size:1.25rem; font-weight:700; color:var(--gold);">${Number(p.price).toLocaleString()} MMK</span>
            <span style="font-size:0.85rem; color:#94a3b8; text-decoration:line-through; text-decoration-color:#ef4444;">${Number(p.originalPrice).toLocaleString()} MMK</span>
            <span class="save-discount-badge" style="font-size:0.68rem; padding:2px 6px;">-${pct}% OFF (သက်သာ ${diff.toLocaleString()} Ks)</span>
          </div>
          ${p.discountReason ? `<div style="font-size:0.75rem; color:#fca5a5; margin-top:2px;"><i class="fas fa-tag"></i> <b>အကြောင်းပြချက်:</b> ${(typeof window.escapeHtml==='function'?window.escapeHtml(p.discountReason):String(p.discountReason).replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>'))}</div>` : ''}
        `;
      } else {
        detPriceBox.textContent = Number(p.price).toLocaleString() + ' MMK';
      }

      const isNonCodItem = p.isNonCod === true || 
        (Array.isArray(p.categories) && p.categories.some(c => c.includes('ငွေချေမရ') || c.includes('COD မရ'))) ||
        (p.category && (p.category.includes('ငွေချေမရ') || p.category.includes('COD မရ')));

      const stockBadge = document.getElementById('detailStock');
      const urgencyDiv = document.getElementById('detailStockUrgency');
      
      if (isOutOfStock) {
        stockBadge.className = 'badge-stock'; stockBadge.style.color = '#ef4444'; stockBadge.style.border = '1px solid #ef4444';
        stockBadge.textContent = '❌ ပစ္စည်းကုန်ပါပြီ';
        stockBadge.style.display = 'inline-block';
      } else if (isLowStock) {
        stockBadge.style.display = 'none';
      } else {
        stockBadge.className = 'badge-stock in-stock'; stockBadge.textContent = '● Stock ရှိ';
        stockBadge.style.display = 'inline-block';
      }

      if (urgencyDiv) {
        let noticeHtml = '';
        if (isNonCodItem && !isOutOfStock) {
          noticeHtml += `
            <div style="background: rgba(239, 68, 68, 0.15); border: 1.5px solid #ef4444; color: #fca5a5; font-size: 0.74rem; padding: 7px 10px; border-radius: 8px; margin-bottom: 8px; font-weight: 600; line-height: 1.4;">
              <i class="fas fa-exclamation-triangle" style="color: #ef4444;"></i> <b>သတိပြုရန်:</b> ဤပစ္စည်းသည် အိမ်အရောက်ငွေချေ (COD) ဖြင့် ပို့ဆောင်မရပါ။ KPay / WavePay ဖြင့် ငွေကြိုလွှဲပေးရပါမည်ခင်ဗျာ။
            </div>
          `;
        }
        if (isLowStock) {
          noticeHtml += `<div class="low-stock-urgency" style="margin-bottom:6px;"><i class="fas fa-fire"></i> လက်ကျန် ${stockNum} ခုသာ ကျန်ပါတော့သည်! အမြန်ဝယ်ယူပါ</div>`;
        }
        urgencyDiv.innerHTML = noticeHtml;
      }

      // အတိုင်းအတာ တန်ဖိုးရှိမှသာ သက်ဆိုင်ရာ Box ကို ပြသပြီး မရှိလျှင် ဖျောက်ထားမည့် Logic
function setSpecDisplay(boxId, valId, val) {
  const box = document.getElementById(boxId);
  const valEl = document.getElementById(valId);
  const clean = (val !== null && val !== undefined) ? String(val).trim() : '';

  if (clean && clean !== '-' && clean !== 'undefined' && clean !== 'null') {
    if (box) box.style.display = 'block';
    if (valEl) valEl.textContent = clean;
    return true;
  } else {
    if (box) box.style.display = 'none';
    return false;
  }
}

const hasLen = setSpecDisplay('specLengthBox', 'specLengthVal', p.length);
    const hasWid = setSpecDisplay('specWidthBox', 'specWidthVal', p.width);
    const hasGir = setSpecDisplay('specGirthBox', 'specGirthVal', p.girth);
    const hasWgt = setSpecDisplay('specWeightBox', 'specWeightVal', p.weight);

    // Expired Date စစ်ဆေးပြီး DD/MM/YYYY ဖြင့် ပြသခြင်း
    const rawExpiry = p.expiryDate || p.expiredDate || p.expDate || p.expiry;
    const formattedExpiry = typeof formatToDMY === 'function' ? formatToDMY(rawExpiry) : (rawExpiry || '');
    const hasExp = setSpecDisplay('specExpiryBox', 'specExpiryVal', formattedExpiry);

    // ၅ ခုထဲမှ အနည်းဆုံး ၁ ခု ရှိမှသာ Grid ဘောင်ကို ပြသမည်
    const specsGrid = document.getElementById('detailSpecsGrid');
    if (specsGrid) {
      specsGrid.style.display = (hasLen || hasWid || hasGir || hasWgt || hasExp) ? 'grid' : 'none';
    }

      // --- Multi-Color Quantities Setup ---
      window.detailColorQuantities = {};
      // Build stock map from colorVariants
      const variantStockMap = {};
      if (Array.isArray(p.colorVariants)) {
        p.colorVariants.forEach(v => {
          if (v && v.color) variantStockMap[v.color] = Number(v.qty) || 0;
        });
      }
      let colors = Array.isArray(p.colors) ? p.colors.filter(c => c && c.trim() !== '') : [];
      // Filter out colors with stock <= 0 (if stock info exists)
      if (Object.keys(variantStockMap).length > 0) {
        colors = colors.filter(c => (variantStockMap[c] || 0) > 0);
      }
      if (colors.length > 0) {
        colors.forEach((c, idx) => {
          window.detailColorQuantities[c] = (idx === 0) ? 1 : 0;
        });
        renderColorVariantRows(colors);
      } else if (Object.keys(variantStockMap).length === 0) {
        window.detailColorQuantities['ပုံမှန်'] = 1;
        renderColorVariantRows(['ပုံမှန်']);
      }

      const socBox = document.getElementById('detailSocialLinks');
if (socBox) {
  const currentUrl = window.location.origin + '/api/share?product=' + encodeURIComponent(p.id);
  const shareTitle = encodeURIComponent(`${p.name} - ${Number(p.price || 0).toLocaleString()} MMK`);
  const encodedUrl = encodeURIComponent(currentUrl);

  // ၁။ လူမှုကွန်ရက် လင့်ခ်များ (YouTube, Telegram, TikTok, Facebook) စစ်ဆေးဖော်ပြခြင်း
    const socialLinks = [
      { name: 'YouTube', icon: 'fa-youtube', bg: '#FF0000', link: p.youtube || p.yt || p.pYtLink || p.ytLink },
      { name: 'Telegram', icon: 'fa-telegram', bg: '#229ED9', link: p.telegram || p.tg || p.pTgLink || p.tgLink },
      { name: 'TikTok', icon: 'fa-tiktok', bg: '#000000', link: p.tiktok || p.tt || p.pTtLink || p.ttLink },
      { name: 'Facebook', icon: 'fa-facebook', bg: '#1877F2', link: p.facebook || p.fb || p.pFbLink || p.fbLink }
    ];

    const galleryHasVideo = (Array.isArray(p.videos) && p.videos.some(v => String(v || '').trim()))
      || !!(p.video && String(p.video).trim());
    let socialButtonsHtml = '';
    socialLinks.forEach(item => {
      if (!(item.link && String(item.link).trim())) return;
      // The gallery Video thumb already plays this clip. A second full-width YouTube bar duplicates it.
      if (item.name === 'YouTube' && galleryHasVideo) return;
      socialButtonsHtml += `
          <a class="tlm-social-chip" href="${String(item.link).trim()}" target="_blank" rel="noopener noreferrer" style="flex:0 1 auto; display:inline-flex; align-items:center; justify-content:center; gap:5px; padding:6px 12px; background:${item.bg}; color:#fff; border-radius:999px; font-size:11px; text-decoration:none; font-weight:600;">
            <i class="fab ${item.icon}"></i> ${item.name}
          </a>
        `;
    });

    const socialSectionHtml = socialButtonsHtml ? `
      <div style="width:100%; margin-bottom:8px;">
        <div style="font-size:11px; color:#94a3b8; margin-bottom:6px; display:flex; align-items:center; gap:5px;">
          <i class="fas fa-play-circle"></i> လူမှုကွန်ရက်တွင် ကြည့်ရှုလေ့လာရန် -
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${socialButtonsHtml}
        </div>
      </div>
    ` : '';

    // ၂။ ပစ္စည်းမျှဝေရန် (Share) ခလုတ်များနှင့် ပေါင်းစပ်ဖော်ပြခြင်း
    socBox.innerHTML = `
      ${socialSectionHtml}
      <div style="width:100%; margin-top:4px;">
        <div style="font-size:11px; color:#94a3b8; margin-bottom:6px; display:flex; align-items:center; gap:5px;">
          <i class="fas fa-share-alt"></i> ပစ္စည်းမျှဝေရန် (Share):
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <a href="https://t.me/share/url?url=${encodedUrl}&text=${shareTitle}" target="_blank" style="flex:1; min-width:70px; display:inline-flex; align-items:center; justify-content:center; gap:4px; padding:6px 8px; background:#229ED9; color:#fff; border-radius:6px; font-size:11px; text-decoration:none;">
            <i class="fab fa-telegram-plane"></i> Telegram
          </a>
          <a href="viber://forward?text=${encodedUrl}" target="_blank" style="flex:1; min-width:70px; display:inline-flex; align-items:center; justify-content:center; gap:4px; padding:6px 8px; background:#7360f2; color:#fff; border-radius:6px; font-size:11px; text-decoration:none;">
            <i class="fab fa-viber"></i> Viber
          </a>
          <a href="https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}" target="_blank" style="flex:1; min-width:70px; display:inline-flex; align-items:center; justify-content:center; gap:4px; padding:6px 8px; background:#1877F2; color:#fff; border-radius:6px; font-size:11px; text-decoration:none;">
            <i class="fab fa-facebook-f"></i> Share
          </a>
          <button type="button" onclick="copyTextToClipboard('${currentUrl}', this, 'ပစ္စည်း Link ကို Copy ကူးပြီးပါပြီ!')" style="flex:1; min-width:70px; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); color:#fff; padding:6px 10px; border-radius:6px; font-size:0.74rem; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px; transition:all 0.2s ease;">
            <i class="fas fa-copy"></i> Copy Link
          </button>
        </div>
      </div>
    `;
  }

      const descEl = document.getElementById('detailDescription');
      if (descEl) {
        const rawDesc = String(p.description || '').trim();
        descEl.textContent = rawDesc;
        const descHead = document.getElementById('detailDescriptionHeading')
          || (descEl.previousElementSibling && descEl.previousElementSibling.tagName === 'H4' ? descEl.previousElementSibling : null);
        descEl.style.display = rawDesc ? '' : 'none';
        if (descHead) descHead.style.display = rawDesc ? '' : 'none';
        let descFallback = document.getElementById('tlmDescFallback');
        if (!rawDesc) {
          if (!descFallback) {
            descFallback = document.createElement('p');
            descFallback.id = 'tlmDescFallback';
            descFallback.className = 'tlm-desc-fallback';
            descFallback.textContent = 'ဤပစ္စည်းအတွက် ဖော်ပြချက် မထည့်ရသေးပါ။ အသေးစိတ်ကို Chat မှ မေးနိုင်ပါသည်။';
            descEl.insertAdjacentElement('afterend', descFallback);
          }
          descFallback.style.display = '';
        } else if (descFallback) {
          descFallback.style.display = 'none';
        }
      }
      
      let imgList = [];
      if (Array.isArray(p.images) && p.images.length > 0) {
        imgList = p.images.filter(x => x && x.trim() !== '');
      }
      if (imgList.length === 0) imgList = [p.image || 'logo.png'];

      const mediaBox = document.getElementById('detailMediaContainer');
      const thumbsBox = document.getElementById('detailGalleryThumbs');
      const videoBox = document.getElementById('detailVideoSection');

      if (mediaBox) mediaBox.innerHTML = `<img id="detailMainImgView" src="${imgList[0]}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">`;

      const videoList = (Array.isArray(p.videos) && p.videos.length > 0)
          ? p.videos.map(v => String(v || '').trim()).filter(Boolean)
          : (p.video && String(p.video).trim() ? [String(p.video).trim()] : []);
        const hasVideo = videoList.length > 0;

        window.renderDetailVideoAt = function(idx, shouldScroll) {
          if (!videoBox || !hasVideo) return;
          const safeIdx = Math.max(0, Math.min(idx, videoList.length - 1));
          let vidUrl = videoList[safeIdx];
          const iframeSrcMatch = vidUrl.match(/src=["']([^"']+)["']/i);
          if (iframeSrcMatch) vidUrl = iframeSrcMatch[1];
          const isVertical = vidUrl.includes('#vertical') || vidUrl.includes('/shorts/');
          vidUrl = vidUrl.replace(/#vertical/gi, '').trim();

          const wrapStyle = isVertical
            ? 'position:relative; width:auto; height:100%; max-width:100%; aspect-ratio:9/16; max-height:clamp(220px, 34vh, 270px); min-width:165px; margin:0 auto; background:#000; border-radius:12px; overflow:hidden; border:1px solid rgba(242,204,122,0.45); box-shadow:0 6px 18px rgba(0,0,0,0.45);'
            : 'position:relative; width:100%; max-width:100%; aspect-ratio:16/9; max-height:clamp(190px, 32vh, 250px); margin:0 auto; background:#000; border-radius:10px; overflow:hidden; border:1px solid rgba(242,204,122,0.35);';

          let playerHtml = '';
          if (vidUrl.includes('mediadelivery.net')) {
            vidUrl = vidUrl.replace('/play/', '/embed/');
            if (!vidUrl.includes('autoplay=')) {
              vidUrl += (vidUrl.includes('?') ? '&' : '?') + 'autoplay=false&preload=true&responsive=true';
            }
            playerHtml = `<div style="${wrapStyle}"><iframe src="${vidUrl}" loading="lazy" style="border:0; position:absolute; top:0; left:0; width:100%; height:100%;" allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;" allowfullscreen="true"></iframe></div>`;
          } else if (vidUrl.includes('youtube.com') || vidUrl.includes('youtu.be')) {
            const ytMatch = vidUrl.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/);
            const ytEmbed = ytMatch ? `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1` : vidUrl;
            playerHtml = `<div style="${wrapStyle}"><iframe src="${ytEmbed}" loading="lazy" style="border:0; position:absolute; top:0; left:0; width:100%; height:100%;" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen></iframe></div>`;
          } else {
            const vidStyle = isVertical
              ? 'width:100%; max-width:190px; aspect-ratio:9/16; display:block; margin:0 auto; object-fit:cover; background:#000; border-radius:10px; border:1px solid rgba(212,175,55,0.35);'
              : 'width:100%; max-width:100%; max-height:170px; display:block; margin:0 auto; object-fit:contain; background:#000; border-radius:8px; border:1px solid rgba(212,175,55,0.25);';
            playerHtml = `<video controls playsinline autoplay muted preload="metadata" src="${vidUrl}" style="${vidStyle}"></video>`;
          }

          const partsBar = videoList.length > 1
            ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">${videoList.map((_, i) => `<button type="button" onclick="renderDetailVideoAt(${i}, true)" style="padding:4px 10px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer; border:1px solid ${i === safeIdx ? 'var(--gold)' : 'rgba(255,255,255,0.18)'}; background:${i === safeIdx ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.04)'}; color:${i === safeIdx ? 'var(--gold)' : '#cbd5e1'};">အပိုင်း ${i + 1}</button>`).join('')}</div>`
            : '';

          videoBox.style.display = 'block';
          videoBox.style.cssText = "padding-top:10px; margin-top:8px; clear:both;";
          const _fsBtn = `<button type="button" onclick="window.tlmOpenVideoFullscreen && window.tlmOpenVideoFullscreen(this)" data-vid-src="${(function(u){ var m = u && u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? 'https://www.youtube.com/embed/' + m[1] + '?autoplay=1&rel=0&modestbranding=1&playsinline=1' : (u || ''); })(vidUrl).replace(/"/g, '&quot;')}" style="background:rgba(255,193,7,0.16); color:var(--gold); border:1px solid var(--gold); border-radius:6px; padding:4px 10px; font-size:0.74rem; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;"><i class="fas fa-expand"></i> အကြီးချဲ့ကြည့်မည်</button>`;
          let _enhancedPlayer = playerHtml.replace(/<iframe /g, '<iframe loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen ');
          videoBox.innerHTML = '';
          videoBox.style.display = 'none';
          if (shouldScroll && mediaBox) {
            const totalSlides = imgList.length + videoList.length;
            const slideNum = imgList.length + safeIdx + 1;
            const luxuryFsBtn = _fsBtn.replace(
              /style="[^"]*"/,
              'style="background:linear-gradient(135deg,rgba(212,175,55,0.22),rgba(250,204,21,0.08)); backdrop-filter:blur(8px); color:#fde047; border:1px solid rgba(212,175,55,0.65); border-radius:999px; padding:6px 16px; font-size:0.75rem; font-weight:700; letter-spacing:normal; cursor:pointer; display:inline-flex; align-items:center; gap:6px; white-space:nowrap; box-shadow:0 4px 15px rgba(212,175,55,0.18); transition:all 0.2s ease;"'
            );
            const arrowsHtml = totalSlides > 1 ? `
              <button type="button" class="tlm-stage-arrow prev" aria-label="Previous" onclick="event.stopPropagation(); window._tlmNavigateDetailMedia(${slideNum - 2});" style="position:absolute; left:10px; top:50%; transform:translateY(-50%); z-index:10; width:34px; height:34px; border-radius:50%; border:1px solid rgba(212,175,55,0.45); background:rgba(15,23,42,0.72); backdrop-filter:blur(6px); color:#fde047; font-size:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 12px rgba(0,0,0,0.45);">&#10094;</button>
              <button type="button" class="tlm-stage-arrow next" aria-label="Next" onclick="event.stopPropagation(); window._tlmNavigateDetailMedia(${slideNum});" style="position:absolute; right:10px; top:50%; transform:translateY(-50%); z-index:10; width:34px; height:34px; border-radius:50%; border:1px solid rgba(212,175,55,0.45); background:rgba(15,23,42,0.72); backdrop-filter:blur(6px); color:#fde047; font-size:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 12px rgba(0,0,0,0.45);">&#10095;</button>
            ` : '';
            const counterHtml = totalSlides > 1 ? `<div style="position:absolute; right:10px; bottom:10px; z-index:10; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); border:1px solid rgba(212,175,55,0.35); color:#fde047; font-size:11px; font-weight:700; padding:3px 9px; border-radius:999px;">${slideNum}/${totalSlides}</div>` : '';

            window._tlmNavigateDetailMedia = function(targetIdx) {
              const thumbs = Array.from(document.querySelectorAll('#detailGalleryThumbs > *'));
              if (!thumbs.length) return;
              const wrapped = ((targetIdx % thumbs.length) + thumbs.length) % thumbs.length;
              thumbs[wrapped].click();
            };

            mediaBox.innerHTML = `
              <div style="position:relative; width:100%; padding:14px 12px 12px; box-sizing:border-box; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:280px; background:radial-gradient(circle at center, rgba(212,175,55,0.12) 0%, rgba(15,15,28,0.96) 72%); border-radius:14px;">
                ${arrowsHtml}
                ${partsBar}
                <div style="width:100%; max-width:${isVertical ? '210px' : '360px'}; border-radius:16px; overflow:hidden; border:1.5px solid rgba(212,175,55,0.55); box-shadow:0 12px 32px rgba(0,0,0,0.6), 0 0 24px rgba(212,175,55,0.16); background:#000;">
                  ${_enhancedPlayer}
                </div>
                <div style="margin-top:12px;">${luxuryFsBtn}</div>
                ${counterHtml}
              </div>`;
            document.querySelectorAll('#detailGalleryThumbs .gallery-thumb-item').forEach(el => el.classList.remove('active'));
          }

          document.querySelectorAll('#detailGalleryThumbs .gallery-video-thumb').forEach((btn, i) => {
            btn.classList.toggle('active', i === safeIdx);
          });

          if (shouldScroll) {
            /* scrollIntoView disabled for clean MM Online-style layout */
          }
        };

        if (thumbsBox) {
          if (imgList.length > 1 || hasVideo) {
            thumbsBox.style.display = 'flex';
            let thumbsHtml = imgList.map((src, i) => `
              <img src="${src}" class="gallery-thumb-item ${i===0?'active':''}" onclick="selectDetailGalleryImage('${src}', this)" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
            `).join('');
            if (hasVideo) {
              thumbsHtml += videoList.map((_, i) => {
                const lbl = videoList.length > 1 ? `Video ${i + 1}` : 'Video';
                return `<button type="button" class="gallery-video-thumb" onclick="window.renderDetailVideoAt(${i}, true);"><i class="fas fa-play-circle" style="font-size:14px;"></i><span>${lbl}</span></button>`;
              }).join('');
            }
            thumbsBox.innerHTML = thumbsHtml;
          } else {
            thumbsBox.style.display = 'none';
          }
        }

        if (videoBox) {
          if (hasVideo) {
            renderDetailVideoAt(0, false);
          } else {
            videoBox.style.display = 'none';
            videoBox.innerHTML = '';
          }
        }

        const crossBox = document.getElementById('detailCrossSellBox');
      const relatedProducts = products.filter(x => x.id !== p.id).slice(0, 4);
      if (relatedProducts.length > 0 && crossBox) {
        crossBox.innerHTML = `
          <div class="cross-sell-title"><i class="fas fa-link"></i> ဒီပစ္စည်းနှင့် တွဲဖက်ဝယ်ယူလေ့ရှိသော ပစ္စည်းများ:</div>
          <div class="cross-sell-grid">
            ${relatedProducts.map(rp => `
              <div class="cross-sell-card" onclick="openProductDetail('${rp.id}')">
                <img src="${(Array.isArray(rp.images)&&rp.images[0])||rp.image||'logo.png'}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
                <div class="cross-sell-name">${rp.name}</div>
                <div class="cross-sell-price">${Number(rp.price).toLocaleString()} Ks</div>
              </div>
            `).join('')}
          </div>
        `;
        crossBox.style.display = 'block';
      } else if (crossBox) {
        crossBox.style.display = 'none';
      }

      const addBtn = document.getElementById('detailAddToCartBtn');
      if (isOutOfStock) {
      addBtn.disabled = true; addBtn.innerHTML = '<i class="fas fa-ban"></i> ပစ္စည်းကုန်ပါပြီ';
      // Back in stock notification UI ပြသပေးခြင်း
      renderBackInStockNotifyUI(p);
    } else {
      addBtn.disabled = false; addBtn.innerHTML = '<i class="fas fa-cart-plus"></i> ခြင်းတောင်းထဲထည့်မည်';
      addBtn.onclick = () => { addSelectedVariantsToCart(p.id); };
      const notifyBox = document.getElementById('detailBackInStockNotifyBox');
      if (notifyBox) notifyBox.style.display = 'none';
    }
      
    // Smart Product Recommendations တွက်ချက်ပြသခြင်း
  renderRecommendedProducts(p);
  (function syncRelatedEmpty() {
    const pane = document.getElementById('tlmPaneRelated');
    if (!pane) return;
    const rec = document.getElementById('detailRecommendedContainer');
    const crossNow = document.getElementById('detailCrossSellBox');
    const recOn = !!(rec && rec.style.display !== 'none' && rec.querySelectorAll('#detailRecommendedList > *').length);
    const crossOn = !!(crossNow && crossNow.style.display !== 'none' && crossNow.children.length);
    let emptyNote = document.getElementById('tlmRelatedEmpty');
    if (!recOn && !crossOn) {
      if (!emptyNote) {
        emptyNote = document.createElement('p');
        emptyNote.id = 'tlmRelatedEmpty';
        emptyNote.className = 'tlm-desc-fallback';
        emptyNote.textContent = 'ဆက်စပ်ပစ္စည်း မရှိသေးပါ။';
        pane.appendChild(emptyNote);
      }
      emptyNote.style.display = '';
    } else if (emptyNote) {
      emptyNote.style.display = 'none';
    }
  })();
  openModal('productDetailModal');
  if (typeof window.__tlmAfterProductOpen === 'function') {
    window.__tlmAfterProductOpen(__tlmPrevDetailId, id, __tlmDetailWasOpen);
  }
}

// ==========================================
// BACK-IN-STOCK ALERT SYSTEM
// ==========================================
function renderBackInStockNotifyUI(prod) {
  let box = document.getElementById('detailBackInStockNotifyBox');
  if (!box) {
    const addBtn = document.getElementById('detailAddToCartBtn');
    if (!addBtn || !addBtn.parentNode) return;
    box = document.createElement('div');
    box.id = 'detailBackInStockNotifyBox';
    addBtn.parentNode.insertBefore(box, addBtn.nextSibling);
  }

  box.style.display = 'block';
  box.style.marginTop = '10px';
  box.style.background = 'rgba(245, 158, 11, 0.08)';
  box.style.border = '1px dashed #f59e0b';
  box.style.borderRadius = '8px';
  box.style.padding = '10px';

  box.innerHTML = `
    <div style="font-size:11.5px; color:#f59e0b; font-weight:bold; margin-bottom:6px;">
      <i class="fas fa-bell"></i> ပစ္စည်းပြန်ရောက်ပါက အသိပေးချက် ရယူမည်
    </div>
    <div style="font-size:10.5px; color:#cbd5e1; margin-bottom:8px;">
      ဤပစ္စည်း stock ပြန်ရောက်သည်နှင့် Telegram/Viber မှတစ်ဆင့် အရင်ဆုံး ဆက်သွယ်ပေးပါမည်။
    </div>
    <div style="display:flex; gap:6px;">
      <input type="tel" id="backInStockPhoneInput" placeholder="ဆက်သွယ်ရမည့် ဖုန်းနံပါတ် (09...)" style="flex:1; background:#0f172a; border:1px solid #334155; color:#fff; font-size:11px; padding:6px 8px; border-radius:6px; outline:none;">
      <button type="button" onclick="submitBackInStockAlert('${prod ? prod.id : ''}', '${(prod && prod.name ? prod.name : '').replace(/'/g, "\\'")}')" style="background:#f59e0b; border:none; color:#000; font-size:11px; font-weight:bold; padding:6px 12px; border-radius:6px; cursor:pointer; white-space:nowrap;">
        မှတ်သားမည်
      </button>
    </div>
  `;
}

function submitBackInStockAlert(prodId, prodName) {
  const phoneInput = document.getElementById('backInStockPhoneInput');
  const phone = phoneInput ? phoneInput.value.trim() : '';

  if (!phone || phone.length < 8) {
    return alert('ကျေးဇူးပြု၍ မှန်ကန်သော ဆက်သွယ်ရမည့် ဖုန်းနံပါတ် ရိုက်ထည့်ပေးပါခင်ဗျာ။');
  }

  let alertList = [];
  try {
    alertList = JSON.parse(localStorage.getItem('tm_back_in_stock_requests')) || [];
  } catch(e) { alertList = []; }

  alertList.push({
    productId: prodId,
    productName: prodName,
    phone: phone,
    requestedAt: new Date().toISOString()
  });

  localStorage.setItem('tm_back_in_stock_requests', JSON.stringify(alertList));

  {
    const msg = `🔔 <b>[Back-in-Stock တောင်းဆိုချက်]</b>\n` +
      `📦 ပစ္စည်း: <b>${prodName}</b>\n` +
      `📞 ဖုန်းနံပါတ်: <code>${phone}</code>\n` +
      `ပစ္စည်း Stock ပြန်ရောက်ပါက အကြောင်းကြားပေးရန် စာရင်းသွင်းထားပါသည်။`;

    fetch('/api/telegram-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sendOrderNotification', messageText: msg })
    }).catch(err => console.log('Back-in-stock telegram notify failed:', err));
  }

  alert(`🎉 မှတ်သားပြီးပါပြီ!\n"${prodName}" ပစ္စည်း stock ပြန်ရောက်ပါက ဖုန်းနံပါတ် ${phone} သို့ အမြန်ဆုံး အသိပေးဆက်သွယ်ပေးပါမည်ခင်ဗျာ။`);
  const box = document.getElementById('detailBackInStockNotifyBox');
  if (box) box.style.display = 'none';
}


    function selectDetailGalleryImage(src, el) {
      const mediaBox = document.getElementById('detailMediaContainer');
      let main = document.getElementById('detailMainImgView');
      if (main) {
        main.src = src;
      } else if (mediaBox) {
        mediaBox.innerHTML = `<img id="detailMainImgView" src="${src}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">`;
      }
      document.querySelectorAll('#detailGalleryThumbs img, #detailGalleryThumbs .gallery-video-thumb').forEach(node => node.classList.remove('active'));
      if (el) el.classList.add('active');
    }
function addToCart(productId, chosenColor) {
  const p = products.find(x => x.id === productId);
  if (!p || (Number(p.stock) || 0) <= 0) return showToast('ပစ္စည်းလက်ကျန် မရှိတော့ပါခင်ဗျာ', 'error');
  const cartKey = productId + (chosenColor ? ('_' + chosenColor) : '');
  const exist = cart.find(c => c.cartKey === cartKey);
  const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
  if (exist) {
    if (exist.qty >= p.stock) return showToast('လက်ကျန်ထက်ကျော်လွန်၍ မရနိုင်ပါ', 'warning');
    exist.qty++;
  } else {
    cart.push({ cartKey, id: p.id, sku: p.sku || '', name: p.name, color: chosenColor || '', price: p.price, cost: p.cost || 0, image: thumb, thumb, qty: 1 });
  }
  saveCart();
  localStorage.setItem('tm_cart_last_activity', Date.now().toString());
  showToast(p.name + ' ကို ခြင်းတောင်းထဲ ထည့်ပြီးပါပြီ', 'success');
}

    // 🛒 ခြင်းတောင်းဖွင့်သည့် ပင်မ Function (၁၀၀% တန်းပွင့်စေရန် Error-Proof လုပ်ထားသော စနစ်)
window.openCartModal = function() {
  try {
    // ၁။ Modal ကို ချက်ချင်း အရင်ဆုံး ဖော်ပြပေးခြင်း
    const modal = document.getElementById('cartModal');
    if (modal) {
      modal.classList.add('active');
      modal.style.setProperty('display', 'flex', 'important');
      modal.style.setProperty('z-index', '2147483640', 'important');
      modal.style.setProperty('opacity', '1', 'important');
      modal.style.setProperty('visibility', 'visible', 'important');
    }
    document.body.classList.add('modal-open');

    // ၂။ Background Bars များ ယာယီဖျောက်ထားခြင်း
    const header = document.querySelector('header');
    if (header) header.style.setProperty('display', 'none', 'important');
    const bottomBar = document.querySelector('.mobile-bottom-bar');
    if (bottomBar) bottomBar.style.setProperty('display', 'none', 'important');
    const socialTier = document.querySelector('.fixed-social-call-tier');
    if (socialTier) socialTier.style.setProperty('display', 'none', 'important');
    const floatActions = document.querySelector('.floating-action-container');
    if (floatActions) floatActions.style.setProperty('display', 'none', 'important');

    // ၃။ Cart ထဲရှိ ပစ္စည်းများနှင့် အချက်အလက်များ ဆွဲတင်ခြင်း
    if (typeof renderCartUI === 'function') {
      renderCartUI();
    }

    // ၄။ VIP နှင့် မြို့နယ် အချက်အလက်များ ပြန်စစ်ဆေးခြင်း (Error မတက်စေရန် Safe Call)
    if (typeof checkVipBenefitsOnPhoneInput === 'function') {
      checkVipBenefitsOnPhoneInput();
    }

    const savedTown = localStorage.getItem('tm_saved_township');
    const input = document.getElementById('custTownshipInput');
    if (savedTown && input && !input.value) {
      input.value = savedTown;
    }
    if (input && input.value && typeof handleTownshipSelect === 'function') {
      handleTownshipSelect();
    }
  } catch (err) {
    console.warn('Open Cart Modal Safe Catch:', err);
    // အကယ်၍ အပေါ်က Function တစ်ခုခု Error ဖြစ်ခဲ့လျှင်တောင် Modal ကို အတင်းဖွင့်ပေးမည်
    const modal = document.getElementById('cartModal');
    if (modal) {
      modal.classList.add('active');
      modal.style.setProperty('display', 'flex', 'important');
    }
  }
};
    // ==========================================
// ABANDONED CART RECOVERY WITH VOUCHER POPUP
// ==========================================
function checkAbandonedCartRecovery() {
  try {
    const rawCart = localStorage.getItem('cart') || localStorage.getItem('tm_cart');
    const currentCart = rawCart ? JSON.parse(rawCart) : (typeof cart !== 'undefined' ? cart : []);

    // ခြင်းတောင်းထဲ ပစ္စည်းမရှိပါက ရပ်တန့်မည်
    if (!Array.isArray(currentCart) || currentCart.length === 0) {
      if (typeof dismissAbandonedCartBar === 'function') dismissAbandonedCartBar();
      return;
    }

    // အောက်ခြေ Sticky Bar ပြသခြင်း
    const totalQty = currentCart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    if (typeof showAbandonedCartBar === 'function') showAbandonedCartBar(totalQty);

    // Cart Modal ပွင့်မနေသည့် အချိန်တွင် Voucher Popup ပေါ်စေခြင်း
    const cartModal = document.getElementById('cartModal');
    const isCartOpen = cartModal && (cartModal.style.display === 'flex' || cartModal.style.display === 'block' || cartModal.classList.contains('active'));

    const popupShown = sessionStorage.getItem('tm_cart_voucher_shown');
    
    // ပစ္စည်းရှိနေပြီး Cart ပိတ်ထားပါက စက္ကန့် ၆၀ စောင့်စရာမလိုဘဲ တိုက်ရိုက် ပြသပေးခြင်း
    if (!popupShown && !isCartOpen) {
      if (typeof showAbandonedCartVoucherModal === 'function') {
        showAbandonedCartVoucherModal();
      }
    }
  } catch (err) {
    console.log('Abandoned Cart Check Error:', err);
  }
}

function showAbandonedCartBar(itemCount) {
  let bar = document.getElementById('tmAbandonedCartBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'tmAbandonedCartBar';
    bar.style.position = 'fixed';
    bar.style.bottom = '16px';
    bar.style.left = '50%';
    bar.style.transform = 'translateX(-50%)';
    bar.style.zIndex = '9998';
    bar.style.background = '#1a1f2c';
    bar.style.border = '1px solid var(--gold, #d4af37)';
    bar.style.borderRadius = '30px';
    bar.style.padding = '8px 16px';
    bar.style.boxShadow = '0 6px 20px rgba(0,0,0,0.4)';
    bar.style.display = 'flex';
    bar.style.alignItems = 'center';
    bar.style.gap = '10px';
    document.body.appendChild(bar);
  }

  bar.innerHTML = `
    <span style="color:#fff; font-size:12px; font-weight:500;">🛒 ခြင်းတောင်းထဲ ပစ္စည်း (${itemCount}) ခု ကျန်ရှိနေပါသည်</span>
    <button type="button" onclick="openCartModal()" style="background:var(--gold, #d4af37); color:#000; border:none; border-radius:20px; padding:4px 12px; font-size:11px; font-weight:bold; cursor:pointer;">အော်ဒါတင်မည်</button>
    <button type="button" onclick="dismissAbandonedCartBar()" style="background:transparent; color:#888; border:none; font-size:14px; cursor:pointer; padding:0 4px;">&times;</button>
  `;
  bar.style.display = 'flex';
}

function dismissAbandonedCartBar() {
  const bar = document.getElementById('tmAbandonedCartBar');
  if (bar) bar.style.display = 'none';
}

// --- ဖွင့်/ပိတ် အားလုံးကို Cloud (Firebase) တွင် အမြဲ အတည်မှတ်သားသည့် စနစ် ---
function getAbandonedCartVoucherConfig() {
  try {
    const saved = localStorage.getItem('tm_cfg_abandoned_voucher');
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return {
    enabled: false, // မူလတန်ဖိုးကို ပိတ်ထားမည် (Clear Data လုပ်သော်လည်း အလိုလို မပွင့်စေရန်)
    code: 'COMEBACK5',
    percent: 5,
    message: 'ခြင်းတောင်းထဲရှိ ပစ္စည်းများကို ယခုချက်ချင်း အော်ဒါတင်ပါက သီးသန့် လျှော့စျေး ရရှိပါမည်ခင်ဗျာ။'
  };
}

function initAbandonedCartVoucherAdminUI() {
  const cfg = getAbandonedCartVoucherConfig();
  const chk = document.getElementById('cfgAbandonedCartEnabled');
  const lbl = document.getElementById('cfgAbandonedCartStatusLabel');
  const codeInp = document.getElementById('cfgAbandonedVoucherCode');
  const pctInp = document.getElementById('cfgAbandonedDiscountPercent');
  const msgInp = document.getElementById('cfgAbandonedVoucherMsg');

  if (chk) chk.checked = !!cfg.enabled;
  if (lbl) {
    lbl.textContent = cfg.enabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
    lbl.style.color = cfg.enabled ? '#10b981' : '#ef4444';
  }
  if (codeInp) codeInp.value = cfg.code || 'COMEBACK5';
  if (pctInp) pctInp.value = cfg.percent || 5;
  if (msgInp) msgInp.value = cfg.message || '';
}

function saveAbandonedCartVoucherConfig() {
  const chk = document.getElementById('cfgAbandonedCartEnabled');
  const codeInp = document.getElementById('cfgAbandonedVoucherCode');
  const pctInp = document.getElementById('cfgAbandonedDiscountPercent');
  const msgInp = document.getElementById('cfgAbandonedVoucherMsg');

  const newCfg = {
    enabled: chk ? chk.checked : false,
    code: (codeInp && codeInp.value.trim().toUpperCase()) || 'COMEBACK5',
    percent: (pctInp && Number(pctInp.value)) || 5,
    message: (msgInp && msgInp.value.trim()) || 'ခြင်းတောင်းထဲရှိ ပစ္စည်းများကို ယခုချက်ချင်း အော်ဒါတင်ပါက သီးသန့် လျှော့စျေး ရရှိပါမည်ခင်ဗျာ။'
  };

  localStorage.setItem('tm_cfg_abandoned_voucher', JSON.stringify(newCfg));

  // Firebase Cloud ပေါ်သို့ တိုက်ရိုက် သိမ်းဆည်းခြင်း (Clear Data လုပ်သော်လည်း မပျောက်စေရန်)
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('shop_promo_status/abandonedVoucher').set(newCfg);
  }

  const lbl = document.getElementById('cfgAbandonedCartStatusLabel');
  if (lbl) {
    lbl.textContent = newCfg.enabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
    lbl.style.color = newCfg.enabled ? '#10b981' : '#ef4444';
  }

  if (typeof showToast === 'function') {
    showToast('Abandoned Cart Voucher ပြင်ဆင်မှု သိမ်းဆည်းပြီးပါပြီ!', 'success');
  } else {
    alert('Abandoned Cart Voucher ပြင်ဆင်မှု သိမ်းဆည်းပြီးပါပြီ!');
  }
}
// ==================== LOGISTICS & DELIVERY MANAGEMENT SYSTEM ====================

// ၁။ ပို့ဆောင်ရေး သတ်မှတ်ချက်များကို သိမ်းဆည်းသည့် Function
function saveLogisticsSettingsToCloud() {
  const multiCityOn = document.getElementById('cfgToggleMultiCity') ? document.getElementById('cfgToggleMultiCity').checked : false;
  const freeDeliveryOn = document.getElementById('cfgToggleFreeDelivery') ? document.getElementById('cfgToggleFreeDelivery').checked : false;
  const smartGateOn = document.getElementById('cfgToggleSmartGate') ? document.getElementById('cfgToggleSmartGate').checked : false;
  const estimatedDateOn = document.getElementById('cfgToggleEstimatedDate') ? document.getElementById('cfgToggleEstimatedDate').checked : false;
  const smartGateNames = document.getElementById('cfgSmartGateNames')?.value.trim() || 'အောင်မင်္ဂလာအဝေးပြေးဂိတ်၊ ဒဂုံဧရာအဝေးပြေးဂိတ်';
  const etaCity = document.getElementById('cfgEtaCity')?.value.trim() || '၁ ရက် မှ ၂ ရက်အတွင်း';
  const etaGate = document.getElementById('cfgEtaGate')?.value.trim() || '၂ ရက် မှ ၃ ရက်အတွင်း';

  const feeYangon = Number(document.getElementById('cfgFeeYangonCOD')?.value) || 3000;
  const feeMandalay = Number(document.getElementById('cfgFeeMandalayCOD')?.value) || 3500;
  const feeGateBase = Number(document.getElementById('cfgFeeGateBase')?.value) || 2000;
  const freeMinAmount = Number(document.getElementById('cfgFreeDeliveryMinAmount')?.value) || 50000;

  const logisticsConfig = {
    multiCity: {
      enabled: multiCityOn,
      feeYangon: feeYangon,
      feeMandalay: feeMandalay,
      feeGateBase: feeGateBase
    },
    mysteryGift: {
      enabled: !!(document.getElementById('cfgToggleMysteryGift')?.checked),
      minAmount: Number(document.getElementById('cfgMysteryGiftMinAmount')?.value) || 80000
    },
    freeDelivery: {
      enabled: freeDeliveryOn,
      minAmount: freeMinAmount
    },
    smartGate: {
      enabled: smartGateOn,
      gateNames: smartGateNames
    },
    estimatedDate: {
      enabled: estimatedDateOn,
      etaCity: etaCity,
      etaGate: etaGate
    },
    updatedAt: new Date().toISOString()
  };

  // LocalStorage တွင် အမြန်သိမ်းဆည်းခြင်း
  localStorage.setItem('tm_logistics_config', JSON.stringify(logisticsConfig));

  // Firebase Realtime Database သို့ သိမ်းဆည်းခြင်း
  try {
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_delivery_config/logisticsRules').set(logisticsConfig);
    }
  } catch (err) {
    console.warn('Logistics Cloud Save:', err);
  }

  // အသိပေး Toast စာတန်း ထုတ်ပြခြင်း
  if (typeof showToast === 'function') {
    showToast('🚚 ပို့ဆောင်ရေး သတ်မှတ်ချက်များ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ!', 'success');
  } else {
    alert('🚚 ပို့ဆောင်ရေး သတ်မှတ်ချက်များ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ!');
  }
}

// ၂။ ပို့ဆောင်ရေး သတ်မှတ်ချက်များကို Admin UI သို့ ပြန်လည်ဆွဲတင်သည့် Function
function initLogisticsSettingsUI() {
  let cfg = null;
  const saved = localStorage.getItem('tm_logistics_config');
  if (saved) {
    try { cfg = JSON.parse(saved); } catch(e) {}
  }

  if (cfg) {
    if (document.getElementById('cfgToggleMultiCity')) {
      document.getElementById('cfgToggleMultiCity').checked = !!cfg.multiCity?.enabled;
    }
    if (document.getElementById('cfgFeeYangonCOD')) {
      document.getElementById('cfgFeeYangonCOD').value = cfg.multiCity?.feeYangon || 3000;
    }
    if (document.getElementById('cfgFeeMandalayCOD')) {
      document.getElementById('cfgFeeMandalayCOD').value = cfg.multiCity?.feeMandalay || 3500;
    }
    if (document.getElementById('cfgFeeGateBase')) {
      document.getElementById('cfgFeeGateBase').value = cfg.multiCity?.feeGateBase || 2000;
    }

    if (false && (document.getElementById('cfgToggleFreeDelivery'))) {
      document.getElementById('cfgToggleFreeDelivery').checked = !!cfg.freeDelivery?.enabled;
    }
    if (false && (document.getElementById('cfgFreeDeliveryMinAmount'))) {
      document.getElementById('cfgFreeDeliveryMinAmount').value = cfg.freeDelivery?.minAmount || 50000;
    }

    if (document.getElementById('cfgToggleSmartGate')) {
      document.getElementById('cfgToggleSmartGate').checked = !!cfg.smartGate?.enabled;
    }
    if (document.getElementById('cfgToggleEstimatedDate')) {
      document.getElementById('cfgToggleEstimatedDate').checked = !!cfg.estimatedDate?.enabled;
    }
    if (document.getElementById('cfgSmartGateNames')) {
      document.getElementById('cfgSmartGateNames').value = cfg.smartGate?.gateNames || 'အောင်မင်္ဂလာအဝေးပြေးဂိတ်၊ ဒဂုံဧရာအဝေးပြေးဂိတ်';
    }
    if (document.getElementById('cfgEtaCity')) {
      document.getElementById('cfgEtaCity').value = cfg.estimatedDate?.etaCity || '၁ ရက် မှ ၂ ရက်အတွင်း';
    }
    if (document.getElementById('cfgEtaGate')) {
      document.getElementById('cfgEtaGate').value = cfg.estimatedDate?.etaGate || '၂ ရက် မှ ၃ ရက်အတွင်း';
    }
  }
}

// Page Load ချိန်တွင် UI setting များကို အဆင်သင့် ဆွဲတင်ခြင်း
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLogisticsSettingsUI);
} else {
  initLogisticsSettingsUI();
}

function showAbandonedCartVoucherModal() {
  const cfg = getAbandonedCartVoucherConfig();
  if (!cfg.enabled) return; // Admin က ပိတ်ထားပါက မပြပါ

  sessionStorage.setItem('tm_cart_voucher_shown', 'true');
  let modal = document.getElementById('tmCartVoucherModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'tmCartVoucherModal';
    modal.style.position = 'fixed';
    modal.style.top = '0';
    modal.style.left = '0';
    modal.style.width = '100vw';
    modal.style.height = '100vh';
    modal.style.background = 'rgba(0,0,0,0.7)';
    modal.style.zIndex = '10005';
    modal.style.display = 'flex';
    modal.style.alignItems = 'center';
    modal.style.justifyContent = 'center';
    modal.style.padding = '15px';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div style="background:#1e2433; border:2px solid var(--gold, #d4af37); border-radius:14px; max-width:380px; width:100%; padding:20px; text-align:center; box-shadow:0 10px 30px rgba(0,0,0,0.6); position:relative;">
      <button type="button" onclick="closeCartVoucherModal()" style="position:absolute; top:8px; right:12px; background:none; border:none; color:#bbb; font-size:20px; cursor:pointer;">&times;</button>
      <div style="font-size:36px; margin-bottom:8px;">🎁</div>
      <h3 style="color:var(--gold, #d4af37); font-size:1.15rem; margin-bottom:8px;">အထူးလက်ဆောင် ကူပွန်!</h3>
      <p style="color:#ddd; font-size:12px; line-height:1.5; margin-bottom:14px;">
        ${cfg.message} (<strong>${cfg.percent}% OFF</strong>)
      </p>
      <div style="background:rgba(212,175,55,0.15); border:1px dashed var(--gold, #d4af37); border-radius:8px; padding:10px; margin-bottom:15px;">
        <span style="font-size:16px; font-weight:bold; letter-spacing:1px; color:var(--gold, #d4af37);">${cfg.code}</span>
      </div>
      <div style="display:flex; gap:8px;">
        <button type="button" onclick="applyCartVoucherAndCheckout('${cfg.code}')" style="flex:1; background:var(--gold, #d4af37); color:#000; border:none; border-radius:8px; padding:10px; font-size:12px; font-weight:bold; cursor:pointer;">ကူပွန်ယူပြီး Checkout ဆင်းမည်</button>
      </div>
    </div>
  `;
  modal.style.display = 'flex';
}

function closeCartVoucherModal() {
  const modal = document.getElementById('tmCartVoucherModal');
  if (modal) modal.style.display = 'none';
}

function applyCartVoucherAndCheckout(code) {
  closeCartVoucherModal();
  if (typeof openCartModal === 'function') openCartModal();

  const cfg = getAbandonedCartVoucherConfig();
  const vCode = (code || cfg.code || 'COMEBACK5').toUpperCase();
  const vPct = Number(cfg.percent) || 5;

  // ဆိုင်၏ မူလ discounts array ထဲသို့ dynamic တိုက်ရိုက် ထည့်သွင်းမှတ်ပုံတင်ခြင်း
  if (typeof discounts !== 'undefined' && Array.isArray(discounts)) {
    const idx = discounts.findIndex(d => (d.code || '').toUpperCase() === vCode);
    if (idx > -1) {
      discounts[idx].val = vPct;
      discounts[idx].type = 'percent';
    } else {
      discounts.push({
        code: vCode,
        val: vPct,
        type: 'percent'
      });
    }
  }

  // ကူပွန် Input ထဲသို့ ကုဒ်ထည့်သွင်းပြီး မူလ applyDiscountCoupon function ကို တိုက်ရိုက် ခေါ်ယူတွက်ချက်ခြင်း
  setTimeout(() => {
    const couponInp = document.getElementById('couponCodeInput');
    if (couponInp) {
      couponInp.value = vCode;
    }
    if (typeof applyDiscountCoupon === 'function') {
      applyDiscountCoupon();
    }
  }, 300);
}


// Page load ပြီးနောက် ၂ စက္ကန့်အကြာတွင် စစ်ဆေးပြသခြင်း
setTimeout(() => {
  checkAbandonedCartRecovery();
}, 2000);

    function checkVipBenefitsOnPhoneInput() {
      const pInput = document.getElementById('custPhone');
      const phone = pInput ? (typeof window.normalizeMyanmarPhone === 'function' ? window.normalizeMyanmarPhone(pInput.value) : pInput.value.replace(/[^0-9]/g, '')) : '';
      const noticeBox = document.getElementById('custVipNotice');

      if ((window.tlmIsVipSystemEnabled && !window.tlmIsVipSystemEnabled()) || !phone || phone.length < 8) {
        currentVipStatus = { isFreeDelivery: false, isVip: false, discountAmount: 0 };
        if (noticeBox) noticeBox.innerHTML = '';
        renderCartUI();
        return;
      }

        const userPoints = calculateCustomerPoints(phone);
  const pBox = document.getElementById('custPointsBox');
  const pCountSpan = document.getElementById('availPointsCount');
  const pRateLabel = document.getElementById('pointsDiscountLabel');
  if (loyaltyConfig.enabled && userPoints > 0 && pBox && pCountSpan) {
    pCountSpan.innerText = userPoints;
    if (pRateLabel) pRateLabel.innerText = `(၁ မှတ် = ${Number(loyaltyConfig.redeemRate || 10).toLocaleString()} Ks လျှော့ပေးပါသည်)`;
    pBox.style.display = 'block';
  } else if (pBox) {
    pBox.style.display = 'none';
    const chkPts = document.getElementById('chkUsePoints');
    if (chkPts) chkPts.checked = false;
    currentRedeemedPointsDiscount = 0;
    window.currentRedeemedPointsUsedCount = 0;
  }
      const pastOrders = orders.filter(o => {
        if (!o || !o.phone) return false;
        const op = String(o.phone).replace(/[^0-9]/g, '');
        return op === phone && !String(o.status).includes('Returned') && !String(o.status).includes('Cancelled');
      });

      const count = pastOrders.length;
      const totalPastSpent = pastOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
      const mCfg = window.tlmMemberConfig || {};

      const sOrd = Number(mCfg.silverOrders ?? 2), sTgt = Number(mCfg.silverTarget ?? 100000), sPct = Number(mCfg.silverPct ?? 2), sDeli = Boolean(mCfg.silverFreeDeli);
      const gOrd = Number(mCfg.goldOrders ?? 5), gTgt = Number(mCfg.goldTarget ?? 250000), gPct = Number(mCfg.goldPct ?? 3), gDeli = mCfg.goldFreeDeli !== false;
      const pOrd = Number(mCfg.platinumOrders ?? 10), pTgt = Number(mCfg.platinumTarget ?? 500000), pPct = Number(mCfg.platinumPct ?? 5), pDeli = mCfg.platinumFreeDeli !== false;

      let matchedTierName = '';
      let matchedPct = 0;
      let matchedFreeDeli = false;

      if ((pOrd > 0 && count >= pOrd) || (pTgt > 0 && totalPastSpent >= pTgt)) {
        matchedTierName = 'Platinum VIP';
        matchedPct = pPct;
        matchedFreeDeli = pDeli;
      } else if ((gOrd > 0 && count >= gOrd) || (gTgt > 0 && totalPastSpent >= gTgt)) {
        matchedTierName = 'Gold VIP';
        matchedPct = gPct;
        matchedFreeDeli = gDeli;
      } else if ((sOrd > 0 && count >= sOrd) || (sTgt > 0 && totalPastSpent >= sTgt)) {
        matchedTierName = 'Silver Member';
        matchedPct = sPct;
        matchedFreeDeli = sDeli;
      } else {
        matchedFreeDeli = count >= (vipConfig.freeDeliveryThreshold || 3);
        if (count >= (vipConfig.vipThreshold || 5)) {
          matchedTierName = 'VIP Member';
          matchedPct = Number(vipConfig.vipDiscountPercent || 5);
          matchedFreeDeli = true;
        }
      }

      const isFreeDelivery = matchedFreeDeli;
      const isVip = matchedPct > 0;

      currentVipStatus.isFreeDelivery = isFreeDelivery;
      currentVipStatus.isVip = isVip;
      currentVipStatus.tierName = matchedTierName;
      currentVipStatus.discountPercent = matchedPct;

      let msgHtml = '';
      if (isVip) {
        msgHtml = `<span style="color:#00ff88; font-weight:bold;"><i class="fas fa-crown"></i> ${matchedTierName} (${count} ကြိမ် / ${totalPastSpent.toLocaleString()} Ks): ${matchedPct}% လျှော့စျေး${isFreeDelivery ? ' + အခမဲ့ ပို့ဆောင်ခ' : ''} ရရှိပါသည်!</span>`;
      } else if (false && (isFreeDelivery)) {
        msgHtml = `<span style="color:#38bdf8; font-weight:bold;"><i class="fas fa-truck"></i> Repeat Customer (${count} ကြိမ်ဝယ်ယူဖူးသူ): အခမဲ့ ပို့ဆောင်ခ (Free Delivery) ရရှိပါသည်!</span>`;
      }

      if (noticeBox) noticeBox.innerHTML = msgHtml;
      
      if (false && (isFreeDelivery && currentDeliveryFee > 0)) {
        const feeText = document.getElementById('cartDeliveryFeeText');
        if (feeText) feeText.innerText = '0 Ks (Free)';
      }
      renderCartUI();
    }

    function updateCartProgressBar(subTotal, isFreeDeliveryEnabled, minFreeAmount, isFreeDeliveryApplied) { return;
  const box = document.getElementById('cartProgressContainer');
  if (!box) return;
  if (!subTotal || subTotal <= 0) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  box.style.setProperty('display', 'block', 'important');
  const vipPct = (typeof vipConfig !== 'undefined' && vipConfig.vipDiscountPercent) ? vipConfig.vipDiscountPercent : 5;

  if (false && (typeof currentVipStatus !== 'undefined' && currentVipStatus?.isFreeDelivery)) {
    box.innerHTML = `
      <div style="background:linear-gradient(135deg, rgba(212,175,55,0.16), rgba(16,185,129,0.16)); border:1px solid rgba(212,175,55,0.45); border-radius:10px; padding:8px 10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.74rem; color:#f7e7a9; font-weight:600; margin-bottom:5px;">
          <span><i class="fas fa-crown" style="color:#d4af37;"></i> VIP အထူးအခွင့်အရေးဖြင့် ပို့ဆောင်ခ အခမဲ့ ရရှိပါပြီ!</span>
          <span style="color:#10b981; font-weight:700;">100%</span>
        </div>
        <div style="width:100%; height:6px; background:rgba(255,255,255,0.1); border-radius:99px; overflow:hidden;">
          <div style="width:100%; height:100%; background:linear-gradient(90deg, #d4af37, #10b981); border-radius:99px;"></div>
        </div>
      </div>`;
    return;
  }

  if (false && (isFreeDeliveryEnabled && minFreeAmount > 0)) {
    const remaining = Math.max(0, minFreeAmount - subTotal);
    const pct = Math.min(100, Math.round((subTotal / minFreeAmount) * 100));
    if (false && (remaining === 0 || isFreeDeliveryApplied)) {
      box.innerHTML = `
        
        </div>`;
    } else {
      box.innerHTML = `
        <div style="background:rgba(212,175,55,0.1); border:1px solid rgba(212,175,55,0.35); border-radius:10px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:0.73rem; color:#f7e7a9; margin-bottom:5px;">
            <span>🚚 နောက်ထပ် <b style="color:#fff;">${remaining.toLocaleString()} Ks</b> ထပ်ဝယ်လျှင် <b style="color:#10b981;">ပို့ဆောင်ခ အခမဲ့</b> ရပါမည်</span>
            <span style="color:#d4af37; font-weight:700; white-space:nowrap;">${pct}%</span>
          </div>
          <div style="width:100%; height:6px; background:rgba(255,255,255,0.1); border-radius:99px; overflow:hidden;">
            <div style="width:${pct}%; height:100%; background:linear-gradient(90deg, #d4af37, #10b981); border-radius:99px; transition:width 0.35s ease;"></div>
          </div>
        </div>`;
    }
    return;
  }

  box.innerHTML = `
    <div style="background:rgba(212,175,55,0.08); border:1px solid rgba(212,175,55,0.25); border-radius:10px; padding:7px 10px; font-size:0.72rem; color:#f7e7a9;">
      <i class="fas fa-crown" style="color:#d4af37;"></i> VIP အဖွဲ့ဝင်ဖြစ်ပါက အော်ဒါတိုင်း <b>${vipPct}% Discount</b> နှင့် ပို့ဆောင်ခ အခမဲ့ ရရှိပါမည်
    </div>`;
}

function renderCartUI() {
      const list = document.getElementById('cartItemsList');
      if (!list) return;
      if (cart.length === 0) {
        list.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding:12px; font-size:0.8rem;">ခြင်းတောင်းထဲတွင် ပစ္စည်းမရှိသေးပါ</p>';
        const emptySubtotal=document.getElementById('cartSubTotal'),emptyTotal=document.getElementById('cartTotalPrice');
        if(emptySubtotal)emptySubtotal.innerText = '0 Ks';
        if(emptyTotal)emptyTotal.innerText = '0 MMK';
  const _stTot = document.getElementById('stickyCartTotalPrice');
  if (_stTot) _stTot.innerText = '0 MMK';
  const _stBadge = document.getElementById('stickyDeliBadge');
  if (_stBadge) {
    _stBadge.innerText = '(မြို့နယ် ရွေးပါ)';
    _stBadge.style.color = '#f59e0b';
  }
  if (typeof window.syncAllCheckoutDisplays === 'function') window.syncAllCheckoutDisplays();
        return;
      }

      let subTotal = 0;
      list.innerHTML = cart.map((it, idx) => {
    const itemTot = it.price * it.qty;
    subTotal += itemTot;
    const origProd = (typeof products !== 'undefined' && Array.isArray(products)) ? products.find(p => p && p.id === it.id) : null;
    const itemImg = it.image || it.img || it.imageUrl || (Array.isArray(it.images) && it.images[0]) || (origProd && (origProd.image || origProd.img || origProd.imageUrl || (Array.isArray(origProd.images) && origProd.images[0]))) || 'logo.png';
    const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
    const safeName = esc(it.name);
    const safeSku = it.sku ? esc(it.sku) : '-';
    const safeColor = it.color ? esc(it.color) : '';
    const safeImg = esc(itemImg);
    return `
      <div class="cart-item">
        <img src="${safeImg}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
            <div style="flex:1;">
              <h4 style="font-size:0.8rem; color:#fff;">${safeName}</h4>
              <div style="font-size:0.68rem; color:#38bdf8;">SKU: ${safeSku} ${safeColor ? '| ' + safeColor : ''}</div>
              <div style="font-size:0.75rem; color:var(--gold);">${Number(it.price).toLocaleString()} Ks</div>
              ${(typeof window.isItemNoCod === 'function' && window.isItemNoCod(it)) ? '<div style="display:inline-block; margin-top:3px; padding:2px 7px; border-radius:5px; background:rgba(239,68,68,0.22); border:1px solid rgba(239,68,68,0.55); color:#fca5a5; font-size:0.65rem; font-weight:700;">🚫 COD မရ (ငွေကြိုလွှဲသီးသန့်)</div>' : ''}
              <div class="qty-controls">
                <button class="qty-btn" onclick="changeCartQty(${idx}, -1)">-</button>
                <span style="font-size:0.75rem;">${it.qty}</span>
                <button class="qty-btn" onclick="changeCartQty(${idx}, 1)">+</button>
                <button class="qty-btn" onclick="cart.splice(${idx},1); saveCart(); renderCartUI();" style="margin-left:auto; background:#ef4444;"><i class="fas fa-trash"></i></button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      const cartSubEl = document.getElementById('cartSubTotal');
  if (cartSubEl) cartSubEl.innerText = subTotal.toLocaleString() + ' Ks';

      let vipDiscountAmount = 0;
      if (currentVipStatus.isVip) {
        const pct = Number(currentVipStatus.discountPercent || vipConfig.vipDiscountPercent || 5);
        vipDiscountAmount = (typeof currentAppliedDiscount !== 'undefined' && Number(currentAppliedDiscount) > 0) ? 0 : Math.round((subTotal * pct) / 100);
      }
      currentVipStatus.discountAmount = vipDiscountAmount;

      const totalDiscount = currentAppliedDiscount + vipDiscountAmount + (currentRedeemedPointsDiscount || 0);
      // Checkout UI ပေါ်ရှိ လျှော့စျေး (Promo/VIP) စာတန်းကို အချိန်နှင့်တပြေးညီ တိုက်ရိုက် ပြောင်းလဲပြသခြင်း
    const cartDiscountEl = document.getElementById('cartDiscountText');
    if (cartDiscountEl) {
      cartDiscountEl.innerText = '- ' + totalDiscount.toLocaleString() + ' Ks';
    }
      // ==========================================
    // 🚚 INTEGRATED LOGISTICS & MULTI-CITY ENGINE
    // ==========================================
    let actualDeliveryFee = 0;
    let isFreeDeliveryApplied = false;

    // ၁။ စနစ်သစ် Config အချက်အလက်များ ဖတ်ယူခြင်း
    let logisticsConfig = null;
    try {
      const savedConfig = localStorage.getItem('tm_logistics_config');
      if (savedConfig) logisticsConfig = JSON.parse(savedConfig);
    } catch(e) {}

    const isMultiCityEnabled = !!logisticsConfig?.multiCity?.enabled;
    const isFreeDeliveryEnabled = !!logisticsConfig?.freeDelivery?.enabled;
    const minFreeAmount = Number(logisticsConfig?.freeDelivery?.minAmount) || 50000;
    const _discountVal = (typeof currentAppliedDiscount !== 'undefined' ? Number(currentAppliedDiscount) : 0)
      + (typeof currentRedeemedPointsDiscount !== 'undefined' ? Number(currentRedeemedPointsDiscount) : 0)
      + (typeof currentVipStatus !== 'undefined' && currentVipStatus?.discountAmount ? Number(currentVipStatus.discountAmount) : 0);
    const netSubTotal = Math.max(0, (Number(subTotal) || 0) - _discountVal);

    const selectedTownship = (document.getElementById('custTownshipInput')?.value || '').trim();
    const isYgn = /ရန်ကုန်|yangon|ygn/i.test(selectedTownship);
    const isMdy = /မန္တလေး|mandalay|mdy/i.test(selectedTownship);

    // (က) ပို့ခ/ဂိတ်ချခ သတ်မှတ်ခြင်း (စနစ်သစ် vs စနစ်ဟောင်း)
    if (isMultiCityEnabled && selectedTownship) {
      if (isYgn) {
        actualDeliveryFee = Number(logisticsConfig.multiCity.feeYangon) || 3000;
      } else if (isMdy) {
        actualDeliveryFee = Number(logisticsConfig.multiCity.feeMandalay) || 3500;
      } else {
        actualDeliveryFee = Number(logisticsConfig.multiCity.feeGateBase) || 2000;
      }
    } else {
      actualDeliveryFee = Number(currentDeliveryFee) || 0;
    }

    // (ခ) Free Delivery စစ်ဆေးခြင်း (Discount နှုတ်ပြီးမှ Net Subtotal ဖြင့် စစ်မည်)
    if (isFreeDeliveryEnabled && (currentVipStatus?.isFreeDelivery)) {
      isFreeDeliveryApplied = true;
      actualDeliveryFee = 0;
    } else if (isFreeDeliveryEnabled && netSubTotal >= minFreeAmount) {
      isFreeDeliveryApplied = true;
      actualDeliveryFee = 0;
    }

    // (ဂ) Checkout UI Dynamic Badge ဖော်ပြချက် အသစ်ပြင်ဆင်ခြင်း
    const badge = document.getElementById('logisticsDynamicBadge');
    const badgeType = document.getElementById('logisticsDeliveryTypeText');
    const badgeFee = document.getElementById('logisticsFeeBreakdownText');
    const badgeEta = document.getElementById('logisticsEtaText');

    // The original template can have an empty badge until its optional
    // children are mounted. Never abort cart rendering on a missing badge.
    if (badge && badgeType && badgeFee && selectedTownship) {
      badge.style.display = 'none';

      if (isYgn || isMdy) {
        const cityName = isYgn ? 'ရန်ကုန်' : 'မန္တလေး';
        const deliName = typeof currentDeliveryService !== 'undefined' && currentDeliveryService ? ` (${currentDeliveryService})` : '';
        
        badgeType.innerHTML = `<i class="fas fa-home"></i> အိမ်အရောက် ပို့ဆောင်မှု${deliName} (${cityName})`;
        badgeFee.innerHTML = isFreeDeliveryApplied
          ? `<span style="color:#10b981;">➤ ပို့ဆောင်ခ အခမဲ့ (Free Delivery ရရှိပါသည်)</span>`
          : `ပို့ဆောင်ခ: <b>${actualDeliveryFee.toLocaleString()}</b> ကျပ် (COD အိမ်ရောက်ငွေချေ)`;

        if (logisticsConfig?.estimatedDate?.enabled && badgeEta) {
          const etaText = logisticsConfig.estimatedDate.etaCity || '၁ ရက် မှ ၂ ရက်အတွင်း';
          badgeEta.innerHTML = `<i class="fas fa-clock"></i> ပစ္စည်းရောက်ရှိမည့်ကြာချိန်: ${etaText}`;
        } else if (badgeEta) {
          badgeEta.innerHTML = '';
        }
      } else {
        const busLineText = typeof currentBusLineName !== 'undefined' && currentBusLineName ? ` (${currentBusLineName})` : '';

        badgeType.innerHTML = `<i class="fas fa-shuttle-van"></i> နယ်မြို့ ကားဂိတ်ပို့ဆောင်မှု${busLineText} (${selectedTownship})`;
        badgeFee.innerHTML = isFreeDeliveryApplied
          ? `<span style="color:#10b981;">➤ ကားဂိတ်ချခ အခမဲ့</span> + ကားတန်ဆာခ (ဂိတ်ရောက်မှ ပေးချေရန်)`
          : `ရန်ကုန်ကားဂိတ်ချခ: <b>${actualDeliveryFee.toLocaleString()}</b> ကျပ် + ကားတန်ဆာခ (ဂိတ်ရောက်မှ ပေးချေရန်)`;

        if (logisticsConfig?.estimatedDate?.enabled && badgeEta) {
          const etaText = logisticsConfig.estimatedDate.etaGate || '၂ ရက် မှ ၃ ရက်အတွင်း';
          badgeEta.innerHTML = `<i class="fas fa-clock"></i> ခန့်မှန်းကြာချိန်: ${etaText} (ဂိတ်သို့ရောက်ရှိမည်)`;
        } else if (badgeEta) {
          badgeEta.innerHTML = '';
        }
      }
    } else if (badge) {
      badge.style.display = 'none';
    }

      // ပို့ဆောင်ခ စာသားနှင့် Total စုစုပေါင်း တွက်ချက်မှု (Smart Delivery Fee ချိတ်ဆက်ခြင်း)
    const effectiveFee = Number(typeof currentDeliveryFee !== 'undefined' && currentDeliveryFee > 0 ? currentDeliveryFee : actualDeliveryFee) || 0;

    const subTotalEl = document.getElementById('cartSubTotal');
    if (subTotalEl) subTotalEl.innerText = subTotal.toLocaleString() + ' Ks';

    const discEl = document.getElementById('cartDiscountText');
    if (discEl) discEl.innerText = '- ' + totalDiscount.toLocaleString() + ' Ks';

    const feeEl = document.getElementById('cartDeliveryFeeText');
    if (feeEl) {
      if (false && (isFreeDeliveryApplied)) {
        const reasonTag = currentVipStatus?.isFreeDelivery ? ' (VIP Free)' : ` (${minFreeAmount.toLocaleString()} Ks ပြည့် Free)`;
        feeEl.innerHTML = `<span style="color:#10b981; font-weight:700;">0 Ks${reasonTag}</span>`;
      } else {
        feeEl.innerText = effectiveFee.toLocaleString() + ' Ks';
      }
    }


   // subTotal (cart ထဲမှ တကယ့်ပစ္စည်းဖိုး) မှ တိုက်ရိုက် တွက်ချက်ခြင်း
  const discEl2 = document.getElementById('cartDiscountText');
  const feeEl2 = document.getElementById('cartDeliveryFeeText');

  const baseSubTotal = Number(typeof subTotal !== 'undefined' ? subTotal : 0) || 0;
  let activeDisc = 0;
  if (typeof currentAppliedDiscount !== 'undefined') activeDisc += Number(currentAppliedDiscount) || 0;
  if (typeof currentVipStatus !== 'undefined' && currentVipStatus.discountAmount) activeDisc += Number(currentVipStatus.discountAmount) || 0;
  if (typeof currentRedeemedPointsDiscount !== 'undefined') activeDisc += Number(currentRedeemedPointsDiscount) || 0;
  if (activeDisc === 0 && discEl2) {
    activeDisc = Number(discEl2.innerText.replace(/[^0-9]/g, '')) || 0;
  }

  const deliAmount = Number(typeof currentDeliveryFee !== 'undefined' && currentDeliveryFee > 0 ? currentDeliveryFee : (feeEl2 ? (Number(feeEl2.innerText.replace(/[^0-9]/g, '')) || 0) : 0)) || 0;

  const _isDeliCpn = (window.currentAppliedCouponCategory === 'deli') ||
    (typeof window.currentAppliedCouponCode === 'string' && (window.currentAppliedCouponCode.startsWith('DE') || window.currentAppliedCouponCode.includes('DELI')));
  const _promoPart = Number(typeof currentAppliedDiscount !== 'undefined' ? currentAppliedDiscount : 0) || 0;
  const _nonPromoDisc = Math.max(0, activeDisc - _promoPart);
  const grandTotal = _isDeliCpn
    ? Math.max(0, baseSubTotal - _nonPromoDisc + Math.max(0, deliAmount - _promoPart))
    : Math.max(0, baseSubTotal - activeDisc) + deliAmount;
  window.currentCheckoutTotalAmount = grandTotal;

  const _exactSubFinal = Array.isArray(cart) ? cart.reduce((s, c) => s + ((Number(c.price) || 0) * (Number(c.qty) || 1)), 0) : baseSubTotal;
  const _exactDiscFinal = Number(currentAppliedDiscount || 0) + Number(currentVipStatus?.discountAmount || 0) + Number(currentRedeemedPointsDiscount || 0);
  const _freeGoalFinal = 0;
  const _vipAllowedFinal = (!window.tlmIsVipSystemEnabled || window.tlmIsVipSystemEnabled());
  const _isFreeFinal = Boolean(_vipAllowedFinal && currentVipStatus?.isFreeDelivery);
  const _exactDeliFinal = _isFreeFinal ? 0 : (Number(currentDeliveryFee) || 0);
  const _exactGrandFinal = Math.max(0, _exactSubFinal - _exactDiscFinal) + _exactDeliFinal;

  const totalEl = document.getElementById('cartTotalPrice');
  if (totalEl) totalEl.innerText = _exactGrandFinal.toLocaleString() + ' MMK';
  const _stEl = document.getElementById('stickyCartTotalPrice');
  if (_stEl) _stEl.innerText = _exactGrandFinal.toLocaleString() + ' MMK';
  if (typeof updateCartProgressBar === 'function') {
    updateCartProgressBar(_exactSubFinal, _freeGoalFinal > 0, _freeGoalFinal, _isFreeFinal);
  }
  if (typeof syncStickyCheckoutFooter === 'function') syncStickyCheckoutFooter();
  if (typeof renderQrBoxContent === 'function') renderQrBoxContent();
  if (typeof window.syncAllCheckoutDisplays === 'function') window.syncAllCheckoutDisplays();

    }
    // မြို့နယ်ရွေးချယ်ချိန်တွင် စနစ်ဟောင်း Deli / ဂိတ်များနှင့် စနစ်သစ်ကို ပေါင်းစပ်ပေးသည့် Function
function handleTownshipSelectionIntegration(townshipInputVal) {
  if (typeof handleTownshipSelect === 'function') {
    handleTownshipSelect();
    return;
  }
  const township = (townshipInputVal || '').trim();
  if (!township) return;

  const isYgn = /ရန်ကုန်|yangon|ygn/i.test(township);
  const isMdy = /မန္တလေး|mandalay|mdy/i.test(township);

  const deliContainer = document.getElementById('dynamicDeliOptionsContainer');
  const gateContainer = document.getElementById('stationDirectoryContainer') || document.getElementById('smartGateSuggestionBox');

  // ၁။ ရန်ကုန် သို့မဟုတ် မန္တလေး ဖြစ်ပါက -> Deli ရွေးချယ်မှု ပြသမည်
  if (isYgn || isMdy) {
    if (deliContainer) deliContainer.style.display = 'block';
    if (gateContainer) gateContainer.style.display = 'none';

    if (typeof renderAvailableDeliCompanies === 'function') {
      renderAvailableDeliCompanies(township);
    }
  } 
  // ၂။ နယ်မြို့ ဖြစ်ပါက -> Stations Directory (ကားဂိတ်စာရင်း) ပြသမည်
  else {
    if (deliContainer) deliContainer.style.display = 'none';
    if (gateContainer) gateContainer.style.display = 'block';

    if (typeof filterStationsByTownship === 'function') {
      filterStationsByTownship(township);
    } else if (typeof renderStationDirectoryOptions === 'function') {
      renderStationDirectoryOptions(township);
    }
  }

  // တွက်ချက်မှုနှင့် UI Badge ကို တစ်ပြိုင်နက် Update လုပ်ခြင်း
  renderCartUI();
}
    function changeCartQty(idx, delta) {
      const it = cart[idx];
      const prod = products.find(p => p.id === it.id);
      if (delta > 0 && prod && it.qty >= prod.stock) return alert('လက်ကျန်ထက် ကျော်လွန်၍မရပါ');
      it.qty += delta;
      if (it.qty <= 0) cart.splice(idx, 1);
      saveCart();
      renderCartUI();
    }

    function updateCartBadge() {
      const cnt = cart.reduce((acc, c) => acc + c.qty, 0);
      const b1 = document.getElementById('cartCount'); if (b1) b1.textContent = cnt;
      const b2 = document.getElementById('cartCountBottom'); if (b2) b2.textContent = cnt;
  const b3 = document.getElementById('cartCountTier'); if (b3) b3.textContent = cnt;
  const b4 = document.getElementById('tlmCartBadge'); if (b4) { b4.textContent = cnt; if (typeof window.tlmBumpCartBadge === 'function') window.tlmBumpCartBadge(); }
    }

    function selectPayment(m, el) {
  if (window._isCodBlockedByGuard && String(m || '').toUpperCase() === 'COD') return;
  selectedPaymentMethod = m;
  document.querySelectorAll('.payment-card').forEach(c => c.classList.remove('selected'));
  if (el) el.classList.add('selected');
  
  // Slip တင်ရမည့် အပိုင်း
  const slipSec = document.getElementById('slipUploadSection');
  if (slipSec) slipSec.style.display = (m === 'COD') ? 'none' : 'block';

  // Use the same checkout total for the prepaid QR and order.
  const price = readCheckoutOrderPrice();
  if (price && typeof renderDynamicPaymentQR === 'function') {
    renderDynamicPaymentQR(m.toLowerCase(), price.grandTotal);
  }
}

    // --- SLIP FRAUD GUARD & TELEGRAM PHOTO FORWARDING (UPDATED) ---
    async function submitOrder() {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      const bridge=window.tlmLegacyCheckoutUi;
      if(window.tlmLegacyCheckoutFixture)return bridge?.checkout?bridge.checkout(window.tlmLegacyCheckoutFixture):{ok:false,reason:'test_bridge_missing'};
      return bridge?.checkoutFromStorefront?bridge.checkoutFromStorefront({doc:document,cart,display:readCheckoutOrderPrice(),deliveryConfig,deliveryName:currentDeliveryService,member:window.tlmActiveMember,couponCode:window.currentAppliedCouponCode,pointsUsed:window.currentRedeemedPointsUsedCount||0,gift:window.tlmSelectedFreeGift||currentCustomerSelectedFocGift,selectedPayment:(window.selectedPaymentMethod||window.currentPaymentMethod||selectedPaymentMethod),taxi:window._isTaxiDeliverySelected===true}):{ok:false,reason:'test_bridge_missing'};
    }
      // The isolated release Test cannot use legacy stock, order, slip or notification writers.
      if (window.location.origin === 'https://tolimoli-release.test.invalid') {
        const qa = window.tlmReleaseTestUi;
        return qa?.checkout ? qa.checkout(window.tlmReleaseTestCart) : {ok:false,reason:'test_bridge_missing'};
      }
      if (cart.length === 0) return alert('ခြင်းတောင်းထဲတွင် ပစ္စည်းမရှိပါ');
      const name = document.getElementById('custName').value.trim();
      const rawPhone = document.getElementById('custPhone').value.trim();
      const phone = (typeof window.normalizeMyanmarPhone === 'function') ? window.normalizeMyanmarPhone(rawPhone) : rawPhone;
      const address = document.getElementById('custAddress').value.trim();
      const township = document.getElementById('custTownshipInput')?.value.trim() || '';
    
    // Dynamic Logistics Info ဖတ်ယူခြင်း
    let logisticsInfoText = '';
    const badgeType = document.getElementById('logisticsDeliveryTypeText')?.innerText || '';
    const badgeFee = document.getElementById('logisticsFeeBreakdownText')?.innerText || '';
    const badgeEta = document.getElementById('logisticsEtaText')?.innerText || '';
    if (township && badgeType) {
      logisticsInfoText = `${badgeType} | ${badgeFee} ${badgeEta ? '(' + badgeEta + ')' : ''}`;
    }
      const specialNote = document.getElementById('custSpecialNote')?.value.trim() || '';
      const trxId = document.getElementById('slipTrxIdInput')?.value.trim();
      const file = document.getElementById('slipFileInput')?.files[0];

      // 🚚 မြို့နယ် မရွေးဘဲ ကျော်သွားခြင်း စစ်ဆေးတားမြစ်ချက်
    const townInput = document.getElementById('custTownshipInput');
    const townAlert = document.getElementById('townshipRequiredAlert');
    const isFreeDeliVip = (typeof currentVipStatus !== 'undefined' && currentVipStatus && currentVipStatus.isFreeDelivery);
  const hasValidDelivery = (typeof currentDeliveryService !== 'undefined' && currentDeliveryService.trim().length > 0) && (Boolean(window._isTaxiDeliverySelected) || isFreeDeliVip || (typeof currentDeliveryFee !== 'undefined' && currentDeliveryFee >= 0));

    if (!township || !hasValidDelivery) {
      if (townAlert) townAlert.style.display = 'block';
      if (townInput) {
        townInput.style.border = '1px solid #ef4444';
        townInput.style.boxShadow = '0 0 8px rgba(239, 68, 68, 0.4)';
        townInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        townInput.focus();
      }
      return; // အော်ဒါ ဆက်မတက်အောင် ရပ်တန့်မည်
    } else {
      if (townAlert) townAlert.style.display = 'none';
      if (townInput) {
        townInput.style.border = '';
        townInput.style.boxShadow = '';
      }
    }
      if (!name || !phone || !address) return alert('ကျေးဇူးပြု၍ လိုအပ်သော အချက်အလက်များ အားလုံး ဖြည့်ပါ');

    // 🚍 ကားဂိတ်ရွေးချယ်မှု စစ်ဆေးခြင်းနှင့် အချက်အလက်ဖတ်ယူခြင်း
    let busGateDetails = '';
    const busSec = document.getElementById('customerBusGateSection');
    if (busSec && busSec.style.display !== 'none') {
      const gateSelect = document.getElementById('checkoutBusGateSelect');
      const gateVal = gateSelect ? gateSelect.value : '';

      if (!gateVal) {
        alert('⚠️ ကျေးဇူးပြု၍ ပို့ဆောင်လိုသော ကားဂိတ် သို့မဟုတ် "ဆိုင်မှ အဆင်ပြေရာဂိတ်ဖြင့်ပို့ပါ" ကို ရွေးချယ်ပေးပါခင်ဗျာ။');
        if (gateSelect) gateSelect.focus();
        return;
      }

      if (gateVal === 'CUSTOM_OTHER' || gateVal === 'CUSTOM_OTHER_GATE') {
        const customNote = document.getElementById('customGateNoteInput')?.value.trim();
        if (!customNote) {
          alert('⚠️ ပို့ဆောင်လိုသော ကားဂိတ်အမည်နှင့် မှတ်ချက်ကို ရေးသားပေးပါခင်ဗျာ။');
          document.getElementById('customGateNoteInput')?.focus();
          return;
        }
        busGateDetails = `အခြားကားဂိတ်: ${customNote}`;
      } else if (gateVal === 'AUTO_SHOP_DELI') {
        busGateDetails = 'ဆိုင်မှ အဆင်ပြေရာ ကားဂိတ်ဖြင့် ပို့ရန်';
      } else {
        busGateDetails = `${gateVal} ကားဂိတ်`;
      }
    }
      // ဖုန်းနံပါတ် တိကျစွာ စစ်ဆေးခြင်း
      const cleanPhoneDigits = phone.replace(/[^0-9]/g, '');
      if (cleanPhoneDigits.length < 8 || cleanPhoneDigits.length > 12) {
        return alert('ကျေးဇူးပြု၍ မှန်ကန်သော ဖုန်းနံပါတ် (ဥပမာ- 09xxxxxxxxx) ရိုက်ထည့်ပေးပါခင်ဗျာ');
      }

      // အနည်းဆုံး မှာယူမှု ပမာဏ စစ်ဆေးခြင်း
      const curSubTot = cart.reduce((acc, c) => acc + (c.price * c.qty), 0);
      const minRequired = Number(botConfig.minOrderAmount) || 0;
      if (minRequired > 0 && curSubTot < minRequired) {
        return alert(`အနည်းဆုံး ${minRequired.toLocaleString()} Ks ဖိုး ပြည့်မှ အော်ဒါတင်နိုင်ပါမည်ခင်ဗျာ။ (လက်ရှိ ပစ္စည်းတန်ဖိုး: ${curSubTot.toLocaleString()} Ks)`);
      }

      // 🛡️ SLIP FRAUD GUARD (စလစ်ဟောင်း/TrxID တူညီမှု တားဆီးခြင်း)
// COD ဟုတ်/မဟုတ် စစ်ဆေးခြင်း (Variable နာမည်အားလုံးနှင့် UI Active အခြေအနေပါ တိုက်ရိုက် စစ်ဆေးခြင်း)
  const codCard = document.getElementById('payMethod_cod');
  const isCodActive = codCard && (codCard.classList.contains('active') || codCard.classList.contains('selected'));
  const currentPay = String((typeof currentPaymentMethod !== 'undefined' ? currentPaymentMethod : '') || 
                            (typeof selectedPaymentMethod !== 'undefined' ? selectedPaymentMethod : '')).trim().toLowerCase();

  const isCOD = isCodActive || currentPay === 'cod';

  // COD မဟုတ်မှသာ Slip ပုံနှင့် TrxID ကို စစ်ဆေးမည်
  if (!isCOD) {
          if (!file) return alert('KBZPay / WavePay / Banking ဖြင့် ငွေပေးချေရာတွင် ငွေလွှဲပြေစာ (Screenshot) ဓာတ်ပုံ မဖြစ်မနေ တင်ပေးရပါမည်');
          // Transaction ID စစ်ဆေးချက်ကို ဖြုတ်ထားပြီး ဝယ်သူထည့်ထားပါကသာ Duplicate ရှိ/မရှိ စစ်ဆေးခြင်း
          if (trxId && orders.some(o => o.trxId && o.trxId.toLowerCase() === trxId.toLowerCase())) {
            return alert('⚠️ ဤ Transaction ID သည် ယခင်အော်ဒါတွင် အသုံးပြုပြီးသား ဖြစ်နေပါသည်');
          }
        }

      const btn = document.getElementById('btnSubmitOrder');
      if (!btn || checkoutOrderSubmitting) return;
      const price = readCheckoutOrderPrice();
      if (!checkoutPricesMatch(price, checkoutShownPrice)) {
        window.syncAllCheckoutDisplays();
        return alert('ကျသင့်ငွေ ပြောင်းလဲထားပါသည်။ ငွေပမာဏကို ပြန်စစ်ပြီး အော်ဒါတင်ပါ။');
      }
      checkoutOrderSubmitting = true;
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> အော်ဒါတင်နေပါသည်...';

      try {
      let slipUrl = '';
      if (file) {
        try { slipUrl = await uploadToImgBB(file); } catch (_) { slipUrl = ''; }
      }

      // Benefits or carrier price may refresh while the payment slip uploads.
      if (!checkoutPricesMatch(price, readCheckoutOrderPrice())) {
        window.syncAllCheckoutDisplays();
        return alert('ကျသင့်ငွေ ပြောင်းလဲထားပါသည်။ ငွေပမာဏကို ပြန်စစ်ပြီး အော်ဒါတင်ပါ။');
      }

     // Stock လျှော့ချခြင်း (ID / SKU / Combo အားလုံး ကိုက်ညီအောင် ရှာပြီး Firebase နှင့် Sync လုပ်ခြင်း)
  cart.forEach(it => {
    const qty = Number(it.qty) || 1;
    if (it.isCombo && Array.isArray(it.bundleItems)) {
      it.bundleItems.forEach(bIt => {
        const bp = products.find(prod => String(prod.id) === String(bIt.id) || (bIt.sku && prod.sku === bIt.sku));
        if (bp) bp.stock = Math.max(0, (Number(bp.stock) || 0) - qty);
      });
    } else {
      const p = products.find(prod =>
        String(prod.id) === String(it.id) ||
        (it.sku && prod.sku && String(prod.sku).trim() === String(it.sku).trim()) ||
        (it.name && prod.name && String(prod.name).trim() === String(it.name).trim())
      );
      if (p) {
        p.stock = Math.max(0, (Number(p.stock) || 0) - qty);
      }
    }
  });

  if (currentCustomerSelectedFocGift && !currentCustomerSelectedFocGift.isManualGift) {
    const focProd = products.find(prod => String(prod.id) === String(currentCustomerSelectedFocGift.id));
    if (focProd) focProd.stock = Math.max(0, (Number(focProd.stock) || 0) - 1);
  }

  saveProducts();
  renderCatalog();
  if (typeof renderStockTable === 'function') renderStockTable();
  if (typeof renderAdminProducts === 'function') renderAdminProducts();

      const now = new Date();
      const orderId = 'ORD-' + now.getFullYear() + String(now.getMonth()+1).padStart(2,'0') + String(now.getDate()).padStart(2,'0') + '-' + Math.floor(1000 + Math.random()*9000);
    // Active ဖြစ်နေသော Payment Method ကို UI Class နှင့် Variable နှစ်မျိုးစလုံးမှ တိကျစွာ ရယူခြင်း
    const codCardEl = document.getElementById('payMethod_cod');
    const isCodSelected = (
      (codCardEl && (codCardEl.classList.contains('active') || codCardEl.classList.contains('selected'))) ||
      String(window.selectedPaymentMethod || '').toLowerCase() === 'cod' ||
      String(window.currentPaymentMethod || '').toLowerCase() === 'cod'
    );

    let activePayment = 'KBZPay';
    const rawPayStr = String(window.selectedPaymentMethod || window.currentPaymentMethod || '').toLowerCase();
    if (isCodSelected) {
      activePayment = 'COD';
    } else if (rawPayStr.includes('wave')) {
      activePayment = 'WavePay';
    } else if (rawPayStr.includes('cb')) {
      activePayment = 'CB Pay';
    } else if (rawPayStr.includes('aya')) {
      activePayment = 'AYA Pay';
    } else if (rawPayStr.includes('uab')) {
      activePayment = 'UAB Pay';
    } else if (rawPayStr.includes('bank')) {
      activePayment = (typeof selectedBankType !== 'undefined' && typeof PAYMENT_ACCOUNTS !== 'undefined' && PAYMENT_ACCOUNTS[selectedBankType])
        ? PAYMENT_ACCOUNTS[selectedBankType].title
        : 'Banking';
    } else {
      activePayment = 'KBZPay';
    }

    const newOrder = {
      id: orderId,
      customer: name,
      phone: phone,
      address: address,
      township: township,
      trxId: trxId || '',
      slipUrl: slipUrl || '',
      items: cart.slice(),
      subTotal: price.sub,
      subtotal: price.sub,
      discount: price.discount,
      discountAmount: price.discount,
      deliveryFee: price.rawDeli,
      deliFee: price.rawDeli,
      deliveryService: (function() {
      if (window.currentDeliveryService) return window.currentDeliveryService;
      if (typeof currentDeliveryService !== 'undefined' && currentDeliveryService) return currentDeliveryService;
      const activeCard = document.querySelector('#deliServiceCardsList .active-selected, #deliServiceCardsList .active');
      if (activeCard) {
        const titleSpan = activeCard.querySelector('span');
        if (titleSpan) return titleSpan.innerText.replace(/^[🚚🚌📦✈️\s]+/, '').trim();
      }
      return localStorage.getItem('tm_saved_deliservice') || 'ရန်ကုန်မြို့တွင်း Deli';
    })(),
    deliveryType: (function() {
      if (window.currentDeliveryService) return window.currentDeliveryService;
      if (typeof currentDeliveryService !== 'undefined' && currentDeliveryService) return currentDeliveryService;
      const activeCard = document.querySelector('#deliServiceCardsList .active-selected, #deliServiceCardsList .active');
      if (activeCard) {
        const titleSpan = activeCard.querySelector('span');
        if (titleSpan) return titleSpan.innerText.replace(/^[🚚🚌📦✈️\s]+/, '').trim();
      }
      return localStorage.getItem('tm_saved_deliservice') || 'ရန်ကုန်မြို့တွင်း Deli';
    })(),
    busGate: busGateDetails || '',
    busGateDetails: busGateDetails || '',
    specialNote: specialNote || '',
      total: price.grandTotal,
      payment: activePayment,
      focGift: currentCustomerSelectedFocGift,
      status: 'အော်ဒါလက်ခံရရှိ (Pending)',
      date: new Date().toISOString(),
      createdAtFormatted: formatExactDateTime(new Date())
    };

      try {
        // ✈️ Telegram သို့ စလစ်ဓာတ်ပုံ တိုက်ရိုက်ပို့ခြင်း
        sendTelegramNotificationWithExactTime(newOrder);
        if (typeof window.tlmShowOrderReceipt === 'function') {
          try {
            window.tlmShowOrderReceipt({
              orderId: newOrder.id || orderId,
              date: new Date().toLocaleString(),
              customerName: newOrder.customerName || newOrder.name || '-',
              customerPhone: newOrder.customerPhone || newOrder.phone || '',
              address: newOrder.address || newOrder.township || '-',
              paymentMethod: newOrder.paymentMethod || newOrder.payment || 'COD',
              items: (newOrder.items || []).map(it => ({
                name: it.name || it.title || 'Item',
                qty: it.qty || it.quantity || 1,
                price: (Number(it.price || 0) * Number(it.qty || it.quantity || 1)).toLocaleString() + ' Ks'
              })),
              subtotal: (Number(newOrder.subtotal || 0)).toLocaleString() + ' Ks',
              delivery: (Number(newOrder.deliveryFee || newOrder.deliFee || 0)).toLocaleString() + ' Ks',
              deliName: newOrder.deliName || newOrder.courier || '',
              total: (Number(newOrder.total || newOrder.grandTotal || 0)).toLocaleString() + ' MMK'
            });
          } catch (rcptErr) { console.warn('Receipt hook skipped:', rcptErr); }
        }

        // ပစ္စည်းလက်ကျန်နည်းပါက Telegram သို့ သတိပေးချက်ပို့ခြင်း
        if (typeof checkAndTriggerLowStockAlert === 'function') {
          checkAndTriggerLowStockAlert(newOrder.items);
        }

        // Voucher ဓာတ်ပုံ Auto-Download ပြုလုပ်ခြင်း
        try { autoDownloadVoucherCapture(newOrder); } catch (vErr) { console.warn('Voucher capture note:', vErr); }

        const exists = orders.some(o => o.id === newOrder.id);
        if (!exists) {
          orders.unshift(newOrder);
        }
        try { saveOrders(); } catch (soErr) { console.warn('saveOrders note:', soErr); }

        const apiOrderRes = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newOrder)
        });
        if (!apiOrderRes.ok) {
          const errJson = await apiOrderRes.json().catch(() => ({}));
          if (errJson.error) {
            alert('⚠️ ' + errJson.error);
          }
        }

        lastSubmittedOrder = newOrder;
        cart = [];
        currentAppliedDiscount = 0;
        window.currentAppliedCouponCode = '';
        window.currentAppliedCouponCategory = '';
        currentDeliveryFee = 0;
        currentSelectedTownship = '';
        currentDeliveryService = '';
        currentEstimatedDays = '';
        currentCustomerSelectedFocGift = null;

        if (window.currentRedeemedPointsUsedCount > 0 && newOrder?.phone && typeof database !== 'undefined') {
          const usedPhone = String(newOrder.phone).replace(/[^0-9]/g, '');
          const prevAdj = Number(customerPointsAdjustments[usedPhone]) || 0;
          database.ref('customer_points_adjustments/' + usedPhone).set(prevAdj - Number(window.currentRedeemedPointsUsedCount)).catch(() => {});
          window.currentRedeemedPointsUsedCount = 0;
        }
        if (typeof currentRedeemedPointsDiscount !== 'undefined') currentRedeemedPointsDiscount = 0;

        // Promo Code နှင့် ဖောင်အကွက်အဟောင်းများ အားလုံးကို အလိုအလျောက် ပြန်ရှင်းလင်းခြင်း
        const clearIds = ['couponCodeInput', 'couponInput', 'custName', 'custPhone', 'custAddress', 'custTownshipInput', 'custBusGate', 'custSpecialNote', 'slipTrxIdInput', 'slipFileInput'];
        clearIds.forEach(elId => {
          const el = document.getElementById(elId);
          if (el) el.value = '';
        });
        const couponNotice = document.getElementById('couponNotice');
        if (couponNotice) couponNotice.innerHTML = '';
        const slipPreview = document.getElementById('slipPreviewImg') || document.getElementById('paymentSlipPreview');
        if (slipPreview) { slipPreview.src = ''; slipPreview.style.display = 'none'; }
        const deliBox = document.getElementById('dynamicDeliOptionsContainer');
        if (deliBox) deliBox.style.setProperty('display', 'none', 'important');
        const gateBox = document.getElementById('customerBusGateSection');
        if (gateBox) gateBox.style.display = 'none';
        const chkPoints = document.getElementById('chkUsePoints');
        if (chkPoints) chkPoints.checked = false;

        saveCart();
        if (typeof renderCartUI === 'function') renderCartUI();
        closeModal('cartModal');
        showOrderSuccessScreen(newOrder);
      } catch (submitErr) {
        console.error('Submit order post-step error:', submitErr);
        closeModal('cartModal');
        if (typeof showOrderSuccessScreen === 'function') {
          try { showOrderSuccessScreen(newOrder); } catch (_) {}
        }
      }
      } finally {
        checkoutOrderSubmitting = false;
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fas fa-check-circle"></i> အော်ဒါ တင်လိုက်မည်';
        }
      }
}

// စာမျက်နှာ Refresh လုပ်တိုင်း ဖောင်အကွက်အဟောင်းများ မကျန်စေရန် အလိုအလျောက် ရှင်းလင်းခြင်း
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    ['couponCodeInput', 'custName', 'custPhone', 'custAddress', 'custTownshipInput', 'custBusGate', 'custSpecialNote', 'slipTrxIdInput', 'slipFileInput'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    currentAppliedDiscount = 0;
    window.currentAppliedDiscount = 0;
    currentDeliveryFee = 0;
    if (typeof renderCartUI === 'function') renderCartUI();
  }, 300);
});

    function autoDownloadVoucherCapture(o) {
  if (typeof html2canvas === 'undefined') { if (typeof window.tlmEnsureHtml2Canvas === 'function') { window.tlmEnsureHtml2Canvas(ok => { if (ok) { /* ready on next click */ } }); } return; }

  // hiddenVoucherCaptureBox မရှိလျှင် (သို့မဟုတ် Modal ထဲရောက်နေလျှင်) document.body ထဲသို့ တိုက်ရိုက်ထုတ်ခြင်း
  let box = document.getElementById('hiddenVoucherCaptureBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'hiddenVoucherCaptureBox';
  }
  if (box.parentElement !== document.body) {
    document.body.appendChild(box);
  }

  let itemsHtml = (o.items || []).map(it => `
    <tr style="border-bottom:1px dashed #bbb;">
      <td style="padding:4px 0; color:#000;">${it.name} ${it.sku ? '(' + it.sku + ')' : ''}</td>
      <td style="text-align:center; color:#000;">${it.qty}</td>
      <td style="text-align:right; color:#000;">${(Number(it.price || 0) * Number(it.qty || 1)).toLocaleString()} Ks</td>
    </tr>
  `).join('');

  box.innerHTML = `
    <div style="text-align:center; border-bottom:1px dashed #000; padding-bottom:6px; margin-bottom:6px;">
      <h3 style="margin:0; font-size:15px; font-weight:bold; color:#000;">TOLIMOLI STORE</h3>
      <div style="font-size:10px; color:#333;">ဖုန်း: 09-768124433 | ရန်ကုန်မြို့</div>
    </div>
    <div style="line-height:1.45; margin-bottom:6px; font-size:11px; color:#000;">
      <div><b>အော်ဒါအမှတ်:</b> ${o.id}</div>
      <div><b>ရက်စွဲ/အချိန်:</b> ${o.createdAtFormatted || (typeof formatExactDateTime === 'function' ? formatExactDateTime(o.date) : o.date)}</div>
      <div><b>ဝယ်သူ:</b> ${o.customer} (${o.phone})</div>
      <div><b>လိပ်စာ:</b> ${o.address} (${o.township})</div>
      ${o.specialNote ? `<div style="color:#b45309; font-weight:bold;">မှတ်ချက်: ${o.specialNote}</div>` : ''}
      <div><b>ငွေပေးချေမှု:</b> ${o.payment}</div>
    </div>
    <table style="width:100%; border-collapse:collapse; border-top:1px dashed #000; border-bottom:1px dashed #000; margin-bottom:6px; font-size:11px; color:#000;">
      <thead>
        <tr style="border-bottom:1px solid #ddd;">
          <th style="text-align:left; padding:3px 0; color:#000;">ပစ္စည်း</th>
          <th style="text-align:center; color:#000;">အရေအတွက်</th>
          <th style="text-align:right; color:#000;">သင့်ငွေ</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <div style="font-size:11px; line-height:1.5; text-align:right; color:#000;">
      <div>ပစ္စည်းကျသင့်ငွေ: ${(Number(o.subTotal || o.total)).toLocaleString()} Ks</div>
      ${o.discountAmount ? `<div>လျှော့ဈေး: -${Number(o.discountAmount).toLocaleString()} Ks</div>` : ''}
      <div>ပို့ဆောင်ခ (${o.deliveryService || 'Deli'}): ${(Number(o.deliveryFee || 0)).toLocaleString()} Ks</div>
      <div style="font-size:13px; font-weight:bold; border-top:1px dashed #000; padding-top:4px; margin-top:4px; color:#000;">
        စုစုပေါင်း: ${Number(o.total).toLocaleString()} MMK
      </div>
    </div>
    <div style="text-align:center; margin-top:8px; font-size:10px; color:#555;">Tolimoli Myanmar ကို အားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်</div>
  `;

  // မျက်နှာပြင်ပေါ်တွင် အမှန်တကယ် Render ဖြစ်စေရန် document.body အောက်၌ ထားရှိခြင်း
  box.style.cssText = 'display:block !important; position:fixed; left:-9999px; top:0; width:340px; background:#ffffff; color:#000000; padding:14px; z-index:-1; opacity:1; visibility:visible;';

  setTimeout(() => {
    html2canvas(box, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false
    }).then(cvs => {
      box.style.display = 'none';
      const dataUrl = cvs.toDataURL('image/png');
      const a = document.createElement('a');
      a.download = `Voucher-${o.id}.png`;
      a.href = dataUrl;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }).catch(e => {
      box.style.display = 'none';
      console.error('Auto voucher download error:', e);
    });
  }, 250);
}
    
    function showOrderSuccessScreen(o) {
      // (Telegram notification is already dispatched once inside submitOrder)
  
      const ownerPhone = botConfig.ownerPhone || '09000000000';
      const shareText = `Tolimoli Order: ${o.id} | ဝယ်သူ: ${o.customer} (${o.phone}) | စုစုပေါင်း: ${Number(o.total).toLocaleString()} MMK`;
      const encoded = encodeURIComponent(shareText);

      document.getElementById('succModalOrderId').innerText = o.id;
      document.getElementById('succModalCallBtn').href = `tel:${ownerPhone}`;
      document.getElementById('succModalViberBtn').href = `viber://chat?number=%2B95${ownerPhone.replace(/^0/, '')}`;
      document.getElementById('succModalSmsBtn').href = `sms:${ownerPhone}?body=${encoded}`;
      
      const tgBtnContainer = document.getElementById('telegramVoucherBtnContainer');
      if (tgBtnContainer) {
        tgBtnContainer.innerHTML = `
          <a href="https://t.me/tolimolimyanmar_bot?start=voucher_${o.id}" target="_blank" style="display:flex; align-items:center; justify-content:center; gap:6px; background:#0088cc; color:#fff; text-decoration:none; padding:8px; border-radius:8px; font-size:0.8rem; font-weight:bold;">
            <i class="fab fa-telegram-plane"></i> Telegram ဖြင့် ဘောင်ချာ ရယူမည်
          </a>
        `;
      }

      document.getElementById('custFeedbackNote').value = '';
      openModal('orderSuccessModal');
      
    }

    var selectedQuickRatingVal = 'ကျေနပ်သည်';
    function selectQuickRating(val) {
      selectedQuickRatingVal = val;
      alert(`သင် ရွေးချယ်လိုက်သော အဆင့်အတန်း: ${val}`);
    }

    function submitOrderFeedback() {
      const note = document.getElementById('custFeedbackNote')?.value.trim();
      const oId = lastSubmittedOrder ? lastSubmittedOrder.id : 'N/A';
      
      const fbMsg = `⭐ <b>ဝယ်သူ အကြံပြုချက် (Feedback) ရောက်ရှိပါပြီ!</b>\n` +
        `🆔 <b>Order ID:</b> <code>${oId}</code>\n` +
        `🌟 <b>အဆင့်သတ်မှတ်ချက်:</b> ${selectedQuickRatingVal}\n` +
        `📝 <b>အကြံပြုချက်စာတို:</b> ${note || 'အထူးမှတ်ချက် မရှိပါ'}`;

      fetch('/api/telegram-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sendOrderNotification', messageText: fbMsg })
      }).then(() => {
        alert('တန်ဖိုးရှိသော အကြံပြုချက် ပေးပို့မှုအတွက် အထူးကျေးဇူးတင်ရှိပါသည်ခင်ဗျာ!');
        closeModal('orderSuccessModal');
      }).catch(() => {
        closeModal('orderSuccessModal');
      });
    }
    // ==========================================
// LOW-STOCK ALERT VIA TELEGRAM BOT
// ==========================================
function checkAndTriggerLowStockAlert(purchasedItems) {
  if (!Array.isArray(purchasedItems) || typeof products === 'undefined') return;

  const targetChatId = (typeof botConfig !== 'undefined' && botConfig.tgChatId && botConfig.tgChatId.trim()) ? botConfig.tgChatId.trim() : null;
  const targetTopicId = (typeof botConfig !== 'undefined' && botConfig.tgTopicId) ? botConfig.tgTopicId : null;

  purchasedItems.forEach(item => {
    // လက်ရှိ ပစ္စည်းစာရင်းထဲတွင် အဆိုပါ ပစ္စည်း၏ Stock ကို ရှာဖွေခြင်း
    const prod = products.find(p => p.id === item.id || p.name === item.name);
    if (!prod) return;

    // submitOrder() တွင် Stock နှုတ်ပြီးသားဖြစ်သဖြင့် လက်ရှိ prod.stock ကိုသာ တိုက်ရိုက်စစ်မည်
    const remainingStock = Math.max(0, (typeof prod.stock !== 'undefined') ? Number(prod.stock) : 0);

    if (remainingStock <= 3) {
      const alertMsg = `⚠️ <b>[LOW-STOCK ALERT] ပစ္စည်းလက်ကျန် နည်းနေပါပြီ!</b> ⚠️\n` +
        `──────────────────\n` +
        `📦 <b>ပစ္စည်းအမည်:</b> ${prod.name}\n` +
        `🏷️ <b>SKU:</b> <code>${prod.sku || item.sku || '-'}</code>\n` +
        `🚨 <b>လက်ကျန်အရေအတွက်:</b> <b>${remainingStock} ခုသာ ကျန်ပါတော့သည်</b>\n` +
        `──────────────────\n` +
        `💡 <i>ပစ္စည်းပြတ်လပ်မှု မဖြစ်စေရန် ကျေးဇူးပြု၍ Stock ပြန်လည်ဖြည့်တင်းပေးပါခင်ဗျာ။</i>`;

      // Backend Telegram Webhook API သို့ လှမ်းပို့ခြင်း
      fetch('/api/telegram-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sendOrderNotification',
          chatId: targetChatId,
          topicId: targetTopicId,
          messageText: alertMsg
        })
      }).catch(err => console.warn('Low-stock alert error:', err));
    }
  });
}
    function sendTelegramNotificationWithExactTime(o) {
  if (!o) return;
  const targetChatId = (typeof botConfig !== 'undefined' && botConfig.tgChatId && botConfig.tgChatId.trim()) ? botConfig.tgChatId.trim() : null;
  const targetTopicId = (typeof botConfig !== 'undefined' && botConfig.tgTopicId) ? botConfig.tgTopicId : null;

  // Backend Webhook API (/api/telegram-webhook) မှ Vercel ORDER_CHAT_ID နှင့် escapeTgHtml ဖြင့် လုံခြုံစွာ ပေးပို့ခြင်း
  const payload = {
    action: 'sendOrderNotification',
    orderData: {
      id: o.id || '',
      customer: o.customer || '',
      phone: o.phone || '',
      address: o.address || '',
      township: o.township || '',
      deliveryService: o.deliveryService || o.deliveryType || 'ရန်ကုန်မြို့တွင်း Deli',
      deliveryType: o.deliveryType || o.deliveryService || 'ရန်ကုန်မြို့တွင်း Deli',
      busGate: o.busGate || o.busGateDetails || '',
      busGateDetails: o.busGateDetails || o.busGate || '',
      subTotal: Number(o.subTotal || o.subtotal || 0),
      discount: Number(o.discount || o.discountAmount || 0),
      discountAmount: Number(o.discountAmount || o.discount || 0),
      deliveryFee: Number(o.deliveryFee || o.deliFee || 0),
      deliFee: Number(o.deliFee || o.deliveryFee || 0),
      total: Number(o.total || 0),
      payment: o.payment || 'COD',
      specialNote: o.specialNote || '',
      slipUrl: o.slipUrl || '',
      items: o.items || []
    },
    slipUrl: o.slipUrl || null
  };
  if (targetChatId) payload.chatId = targetChatId;
  if (targetTopicId) payload.topicId = targetTopicId;

  fetch('/api/telegram-webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  .then(res => res.json())
  .then(data => {
    console.log('Order notification sent via backend webhook:', data);
  })
  .catch(err => {
    console.error('Failed to send order notification:', err);
  });
}

    // [Lazy-loaded via js/admin.js: Stock & Orders Management]

async function openTrackModal() { openModal('orderTrackModal'); }
    function trackOrder() {
      const val = (document.getElementById('trackOrderIdInput')?.value || '').trim();
      const resBox = document.getElementById('trackResultArea');
      if (!val) return alert('အော်ဒါနံပါတ် သို့မဟုတ် ဖုန်းနံပါတ် ရိုက်ထည့်ပါ');

      const cleanVal = val.toLowerCase().replace(/[^0-9a-z-]/g, '');
      const cleanPhone = val.replace(/[^0-9]/g, '');

      const matched = orders.filter(o => {
        if (!o) return false;
        const oId = String(o.id || '').toLowerCase().replace(/[^0-9a-z-]/g, '');
        const phone = String(o.phone || '').replace(/[^0-9]/g, '');
        return (cleanPhone && phone.includes(cleanPhone)) || (cleanVal && oId.includes(cleanVal));
      });

      if (matched.length === 0) {
        resBox.innerHTML = '<div style="background:#1e293b; color:#f87171; padding:10px; border-radius:6px; text-align:center; font-size:0.8rem;">အချက်အလက် ကိုက်ညီသည့် အော်ဒါ မတွေ့ရှိပါ</div>';
        return;
      }

      resBox.innerHTML = matched.map((order, idx) => {
        let itemsHtml = (order.items || []).map(it => `
          <tr style="border-bottom:1px dashed #ddd;">
            <td style="padding:3px 0;">${it.name} ${it.sku ? '('+it.sku+')' : ''}</td>
            <td style="text-align:center;">${it.qty}</td>
            <td style="text-align:right;">${(it.price * it.qty).toLocaleString()} Ks</td>
          </tr>
        `).join('');

        let deliveryVoucherHtml = order.voucherImgUrl ? `
          <div style="margin-top:10px; padding:8px; background:#0b1329; border-radius:6px; text-align:center;">
            <div style="font-size:11px; color:#38bdf8; font-weight:bold; margin-bottom:3px;">📦 ပို့ဆောင်ရေး ဘောင်ချာပြေစာ</div>
            <div style="font-size:10px; color:#94a3b8; margin-bottom:4px;">နံပါတ်: <b>${order.voucherNo || '-'}</b></div>
            <img src="${order.voucherImgUrl}" crossorigin="anonymous" style="max-width:100%; max-height:160px; border-radius:4px; object-fit:contain; margin-bottom:6px;">
            <a href="${order.voucherImgUrl}" download="Voucher-${order.id}.jpg" target="_blank" style="display:block; background:#10b981; color:#fff; text-decoration:none; padding:6px; border-radius:6px; font-size:11px; font-weight:bold;">
              <i class="fas fa-download"></i> Delivery ဘောင်ချာပုံ သိမ်းဆည်းမည်
            </a>
          </div>
        ` : '';

        // Timeline အဆင့် တွက်ချက်ခြင်း
    const st = String(order.status || '').toLowerCase();
    let currentStep = 1;
    if (st.includes('confirm') || st.includes('အတည်ပြု')) currentStep = 2;
    else if (st.includes('ship') || st.includes('ပို့') || st.includes('transit') || st.includes('ကားဂိတ်') || st.includes('deli')) currentStep = 3;
    else if (st.includes('deliver') || st.includes('ရောက်') || st.includes('ပြီးဆုံး') || st.includes('အောင်မြင်')) currentStep = 4;
    else if (st.includes('cancel') || st.includes('ပယ်ဖျက်') || st.includes('return')) currentStep = 0;

    const isCanceled = (currentStep === 0);
    const progressWidth = isCanceled ? '0%' : ((currentStep - 1) / 3 * 100) + '%';

    const stepsDef = [
      { num: 1, label: 'အော်ဒါလက်ခံ', icon: 'fa-clipboard-check' },
      { num: 2, label: 'အတည်ပြုပြီး', icon: 'fa-check-circle' },
      { num: 3, label: 'ပို့ဆောင်နေဆဲ', icon: 'fa-truck-fast' },
      { num: 4, label: 'ရောက်ရှိပြီး', icon: 'fa-box-open' }
    ];

    const timelineHtml = isCanceled ? `
      <div style="background:rgba(239,68,68,0.15); border:1px solid #ef4444; border-radius:8px; padding:10px; text-align:center; margin-bottom:12px;">
        <span style="color:#ef4444; font-weight:bold; font-size:13px;"><i class="fas fa-times-circle"></i> အော်ဒါပယ်ဖျက်ထားပါသည်</span>
        ${order.cancelRemark ? `<div style="color:#fca5a5; font-size:11px; margin-top:3px;">အကြောင်းပြချက်: ${order.cancelRemark}</div>` : ''}
      </div>
    ` : `
      <div style="background:#0b1329; border:1px solid #1e293b; border-radius:10px; padding:12px 8px; margin-bottom:14px;">
        <div style="position:relative; display:flex; justify-content:space-between; align-items:center; margin:0 15px 8px 15px;">
          <!-- Progress Line Background -->
          <div style="position:absolute; top:14px; left:0; right:0; height:3px; background:#1e293b; z-index:1;"></div>
          <!-- Active Progress Line -->
          <div style="position:absolute; top:14px; left:0; width:${progressWidth}; height:3px; background:#10b981; z-index:2; transition:width 0.4s ease;"></div>
          
          ${stepsDef.map(s => {
            const isDone = currentStep >= s.num;
            const isCurrent = currentStep === s.num;
            const bg = isDone ? '#10b981' : '#1e293b';
            const color = isDone ? '#ffffff' : '#64748b';
            const ring = isCurrent ? 'box-shadow: 0 0 10px rgba(16,185,129,0.7); border:2px solid #ffffff;' : 'border:2px solid #0f172a;';
            return `
              <div style="position:relative; z-index:3; display:flex; flex-direction:column; align-items:center; width:60px;">
                <div style="width:28px; height:28px; border-radius:50%; background:${bg}; color:${color}; ${ring} display:flex; align-items:center; justify-content:center; font-size:11px;">
                  <i class="fas ${s.icon}"></i>
                </div>
                <span style="font-size:10px; margin-top:5px; color:${isDone ? '#38bdf8' : '#64748b'}; font-weight:${isCurrent ? 'bold' : 'normal'}; text-align:center; line-height:1.2;">
                  ${s.label}
                </span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    return `
      <div style="background:#0f172a; border-radius:12px; padding:12px; margin-bottom:15px; border:1px solid #334155; box-shadow:0 4px 15px rgba(0,0,0,0.4);">
        <!-- အပေါ်စီး အော်ဒါနံပါတ် နှင့် လက်ရှိအခြေအနေ -->
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; padding-bottom:6px; border-bottom:1px solid #1e293b;">
          <div>
            <span style="font-size:11px; color:#94a3b8;">Order ID:</span>
            <b style="color:#f59e0b; font-size:13px; margin-left:4px;">${order.id}</b>
          </div>
          <span style="background:${isCanceled ? '#ef4444' : '#10b981'}; color:#fff; font-size:10px; font-weight:bold; padding:3px 8px; border-radius:12px;">
            ${order.status || 'အော်ဒါလက်ခံရရှိ'}
          </span>
        </div>

        <!-- အဆင့်ဆင့်ပြ Timeline UI -->
        ${timelineHtml}

        <!-- ဂိတ် / Deli ပို့ဆောင်ရေး အချက်အလက်များ -->
        ${(order.busLineName || order.voucherNo || order.stationPhone) ? `
          <div style="background:#131f38; border-left:3px solid #f59e0b; padding:8px 10px; border-radius:4px; margin-bottom:10px; font-size:11.5px; line-height:1.4;">
            ${order.busLineName ? `<div><i class="fas fa-truck" style="color:#f59e0b; width:16px;"></i> ပို့ဆောင်ရေး/ဂိတ်: <b>${order.busLineName}</b></div>` : ''}
            ${order.voucherNo ? `<div><i class="fas fa-receipt" style="color:#38bdf8; width:16px;"></i> ဘောက်ချာ/Track နံပါတ်: <b style="color:#38bdf8;">${order.voucherNo}</b></div>` : ''}
            ${order.stationPhone ? `
              <div style="margin-top:3px;">
                <i class="fas fa-phone-alt" style="color:#10b981; width:16px;"></i> ဂိတ်ဖုန်း: <b>${order.stationPhone}</b>
                <a href="tel:${order.stationPhone.split(/[,/ ]/)[0]}" class="btn-call-gate" style="display:inline-block; padding:2px 8px; margin-left:6px; background:#10b981; color:#fff; border-radius:4px; text-decoration:none; font-size:10px;">
                  <i class="fas fa-phone"></i> ဖုန်းခေါ်မည်
                </a>
              </div>
            ` : ''}
            ${order.stationAddress ? `<div style="color:#94a3b8; font-size:10.5px; margin-top:2px;">📍 ထုတ်ယူရမည့်နေရာ: ${order.stationAddress}</div>` : ''}
          </div>
        ` : ''}

        <!-- ကုန်ပစ္စည်းများနှင့် ဘောက်ချာသိမ်းဆည်းရန် -->
        <div id="trackStoreCard_${idx}" style="background:#fff; color:#000; padding:10px; border-radius:6px; font-family:monospace; margin-bottom:10px;">
          <div style="text-align:center; border-bottom:1px dashed #000; padding-bottom:4px; margin-bottom:6px;">
            <b style="font-size:12px; font-family:sans-serif;">TOLIMOLI STORE</b>
            <div style="font-size:10px; color:#444;">ရက်စွဲ: ${formatExactDateTime(order.date)}</div>
            <div style="font-size:10px; color:#444;">ဝယ်သူ: ${order.customer || ''} (${order.phone || ''})</div>
          </div>
          <table style="width:100%; border-collapse:collapse; font-size:10px;">
            <thead><tr style="border-bottom:1px dashed #000; text-align:left;"><th>ပစ္စည်း</th><th style="text-align:center;">ခုရေ</th><th style="text-align:right;">သင့်ငွေ</th></tr></thead>
            <tbody>${itemsHtml}</tbody>
          </table>
          <div style="text-align:right; font-size:10px; margin-top:4px; border-top:1px dashed #000; padding-top:4px;">
            <div>ပို့ဆောင်ခ: ${(order.deliveryFee || 0).toLocaleString()} Ks</div>
            <div style="font-weight:bold; font-size:11px;">စုစုပေါင်း: ${Number(order.total || 0).toLocaleString()} Ks</div>
          </div>
        </div>

        <button onclick="downloadCustomerInvoicePNG('trackStoreCard_${idx}', '${order.id}')" style="width:100%; padding:7px; background:#334155; color:#fff; border:none; border-radius:6px; font-size:11px; cursor:pointer; margin-bottom:6px;">
          <i class="fas fa-file-download"></i> အရောင်းဘောင်ချာ သိမ်းဆည်းမည်
        </button>
       ${deliveryVoucherHtml}
      </div>
    `;
  }).join('');
}

    function downloadCustomerInvoicePNG(elemId, oId) {
      const card = document.getElementById(elemId);
      if (!card || typeof html2canvas === 'undefined') return alert('ခဏစောင့်ပေးပါ...');
      html2canvas(card, { scale: 2, useCORS: true, allowTaint: true }).then(cvs => {
        const a = document.createElement('a');
        a.download = `Voucher-${oId}.png`;
        a.href = cvs.toDataURL('image/png');
        a.click();
      });
    }

    function openCustomerOrderHistory(phone) {
      const matchOrders = orders.filter(o => String(o.phone).trim() === String(phone).trim());
      if (matchOrders.length === 0) return;

      document.getElementById('custHistoryHeader').innerHTML = `<b>ဝယ်သူ:</b> ${matchOrders[0].customer} | <b>ဖုန်း:</b> ${phone} (${matchOrders.length} ခု)`;
      
      const list = document.getElementById('custHistoryList');
      list.innerHTML = matchOrders.map(o => {
        let itemsStr = (o.items || []).map(i => `${i.name} (x${i.qty})`).join(', ');
        return `
          <div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; border:1px solid #334155; font-size:0.75rem;">
            <div style="display:flex; justify-content:space-between; color:var(--gold); font-weight:bold;">
              <span>${o.id}</span><span>${Number(o.total).toLocaleString()} Ks</span>
            </div>
            <div style="color:#94a3b8; font-size:0.7rem; margin:2px 0;">📅 ${formatExactDateTime(o.date)}</div>
            <div style="color:#ddd; margin:3px 0;">📦 ${itemsStr}</div>
            <div style="color:#38bdf8;">ငွေချေမှု: ${o.payment} | အခြေအနေ: ${o.status || 'Pending'}</div>
            ${o.cancelRemark ? `<div style="color:#ef4444; font-size:0.7rem;">Remark: ${o.cancelRemark}</div>` : ''}
          </div>
        `;
      }).join('');

      openModal('custHistoryModal');
    }


    function sendDailySalesSummaryTelegram() {
      const today = new Date().toDateString();
      const todayOrders = orders.filter(o => {
        if (!o || !o.date) return false;
        return new Date(o.date).toDateString() === today && !String(o.status).includes('Returned') && !String(o.status).includes('Cancelled');
      });

      const totalSales = todayOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
      const totalCount = todayOrders.length;

      const reportMsg = `📊 <b>[TOLIMOLI MYANMAR - တစ်နေ့တာ အရောင်းအစီရင်ခံစာ]</b>\n` +
        `📅 <b>ရက်စွဲ:</b> ${new Date().toLocaleDateString()}\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `📦 <b>ယနေ့ အော်ဒါစုစုပေါင်း:</b> ${totalCount} ခု\n` +
        `💰 <b>ယနေ့ ရောင်းရငွေ:</b> <b>${totalSales.toLocaleString()} MMK</b>\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `အသေးစိတ် စာရင်းဇယားကို Tolimoli Admin Dashboard တွင် ကြည့်ရှုနိုင်ပါသည်။`;

      fetch('/api/telegram-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sendOrderNotification', messageText: reportMsg })
      }).then(() => {
        alert('တစ်နေ့တာ အရောင်းအစီရင်ခံစာကို Telegram သို့ အောင်မြင်စွာ ပို့ဆောင်ပြီးပါပြီ!');
      }).catch(err => {
        alert('Telegram သို့ ပို့ဆောင်ရာတွင် အမှားဖြစ်ပေါ်ခဲ့ပါသည်: ' + err.message);
      });
    }

    function calculateProfitMargin() {
      const price = Number(document.getElementById('pPrice').value) || 0;
      const origPrice = Number(document.getElementById('pOriginalPrice')?.value) || 0;
      const cost = Number(document.getElementById('pCost').value) || 0;
      const profit = price - cost;
      const margin = price > 0 ? Math.round((profit / price) * 100) : 0;
      
      const profitElem = document.getElementById('pProfitVal');
      if (profitElem) profitElem.value = profit.toLocaleString() + ' Ks (' + margin + '%)';
      const marginElem = document.getElementById('pMarginVal');
      if (marginElem) marginElem.value = margin + ' %';

      // Auto calculate discount percentage
      const dBadge = document.getElementById('discountCalcBadge');
      if (dBadge) {
        if (origPrice > price && price > 0) {
          const saveAmount = origPrice - price;
          const pct = Math.round((saveAmount / origPrice) * 100);
          dBadge.innerText = `🔥 လျှော့ဈေး: -${pct}% OFF (သက်သာငွေ: ${saveAmount.toLocaleString()} Ks)`;
        } else {
          dBadge.innerText = '';
        }
      }
    }

    async function handleSaveProduct(e) {
    if(typeof window!=='undefined'&&window.location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      e.preventDefault();
      return window.tlmLegacyFullProductUi?.saveFull?.({doc:document,categories:selectedAdminCategories,variants:adminProductVariants,images:adminProductImages,videos:typeof getAdminVideosList==='function'?getAdminVideosList():[document.getElementById('pVideoUrl')?.value||''].filter(Boolean)})??{ok:false,reason:'test_bridge_missing'};
    }
      e.preventDefault();
      const editId = document.getElementById('editProductId').value.trim();
      const name = document.getElementById('pName').value.trim();
      const name_en = (document.getElementById('pNameEn')?.value || '').trim();
      const sku = document.getElementById('pSku').value.trim();
      if (!selectedAdminCategories || selectedAdminCategories.length === 0) {
        alert('ကျေးဇူးပြု၍ အနည်းဆုံး အမျိုးအစား (Category) ၁ ခု နှိပ်ရွေးချယ်ပေးပါခင်ဗျာ');
        return;
      }
      const primaryCat = selectedAdminCategories[0];
      const allCats = [...selectedAdminCategories];
      const price = Number(document.getElementById('pPrice').value) || 0;
      const originalPrice = Number(document.getElementById('pOriginalPrice')?.value) || 0;
      const discountReason = document.getElementById('pDiscountReason')?.value.trim() || '';
      const isPromo = document.getElementById('pIsPromoCheck')?.checked || false;
      const isHidden = document.getElementById('pIsHiddenCheck')?.checked || false;
      const isNonCod = document.getElementById('pIsNonCodCheck') ? document.getElementById('pIsNonCodCheck').checked : false;
      const cost = Number(document.getElementById('pCost').value) || 0;
      const stock = Number(document.getElementById('pStock').value) || 0;
      const weight = document.getElementById('pWeight').value.trim();
      const expiryDate = document.getElementById('pExpiryDate')?.value || '';
      const length = document.getElementById('pLength').value.trim();
      const width = document.getElementById('pWidth').value.trim();
      const girth = document.getElementById('pGirth').value.trim();
      
      // Description စာသားကို တိတိကျကျ ရယူခြင်း
      const descEl = document.getElementById('pDesc');
      const desc = descEl ? descEl.value.trim() : '';

      function tlmCountEditorPhotos() {
        const box = document.getElementById('adminImagesListContainer');
        const cards = box ? box.querySelectorAll('.dynamic-image-card') : [];
        if (cards.length) {
          let count = 0;
          cards.forEach((card) => {
            const file = card.querySelector('input[type="file"]');
            const url = card.querySelector('input[type="text"]');
            const hasFile = !!(file && file.files && file.files[0]);
            const hasUrl = !!(url && String(url.value || '').trim());
            if (hasFile || hasUrl) count += 1;
          });
          return count;
        }
        return (Array.isArray(adminProductImages) ? adminProductImages : []).filter((url) => String(url || '').trim()).length;
      }

      const photoCount = tlmCountEditorPhotos();
      const needPhotos = photoCount < 2;
      const needDesc = !desc;
      if (needPhotos || needDesc) {
        let msg = 'ပစ္စည်း သိမ်းဆည်း၍ မရပါ။ ';
        if (needPhotos && needDesc) {
          msg += 'ဓာတ်ပုံ အနည်းဆုံး ၂ ပုံနှင့် ပစ္စည်းအကြောင်း ဖော်ပြချက် လိုအပ်ပါသည်။';
        } else if (needPhotos) {
          msg += 'ဓာတ်ပုံ အနည်းဆုံး ၂ ပုံ လိုအပ်ပါသည်။ (ယခု ' + photoCount + ' ပုံ)';
        } else {
          msg += 'ပစ္စည်းအကြောင်း ဖော်ပြချက် လိုအပ်ပါသည်။';
        }
        const err = document.getElementById('tlmProductSaveError');
        if (err) {
          err.hidden = false;
          err.textContent = msg;
        }
        alert(msg);
        return;
      }
      const saveErr = document.getElementById('tlmProductSaveError');
      if (saveErr) {
        saveErr.hidden = true;
        saveErr.textContent = '';
      }

      const yt = document.getElementById('pYtLink').value.trim();
      const fb = document.getElementById('pFbLink').value.trim();
      const tg = document.getElementById('pTgLink').value.trim();
      const tt = document.getElementById('pTtLink').value.trim();

      // Read Dynamic Colors & Variants
      const colors = (adminProductVariants || []).map(v => (v.color || '').trim()).filter(Boolean);
      const colorVariants = (adminProductVariants || []).filter(v => v.color && v.color.trim() !== '');

      const btn = document.getElementById('btnSubmitProduct');
      if (btn) {
        btn.disabled = true;
        btn.innerText = 'သိမ်းဆည်းနေပါသည်...';
      }

      // Read Dynamic Images & upload files if chosen
      const numImages = adminProductImages.length;
      const imgUploadPromises = adminProductImages.map((urlVal, idx) => {
        const file = document.getElementById(`dynImgFile_${idx}`)?.files[0];
        const textUrl = (document.getElementById(`dynImgUrl_${idx}`)?.value || urlVal || '').trim();
        if (file) {
          return uploadToImgBB(file);
        } else if (textUrl) {
          return Promise.resolve(textUrl);
        } else {
          return Promise.resolve('');
        }
      });

      const videoFile = document.getElementById('pVideoFile')?.files[0];
          const adminVideos = typeof getAdminVideosList === 'function' ? getAdminVideosList() : [document.getElementById('pVideoUrl')?.value || ''].filter(Boolean);
          const videoPromise = videoFile ? readFileAsBase64(videoFile) : Promise.resolve(adminVideos[0] || '');

          Promise.all([...imgUploadPromises, videoPromise]).then(results => {
            const uploadedImgs = results.slice(0, numImages).filter(x => x && x.trim() !== '');
            const finalVideo = results[numImages] || '';
            const finalVideos = finalVideo ? [finalVideo, ...adminVideos.slice(1)] : adminVideos.slice(1);
        const primaryImg = uploadedImgs.length > 0 ? uploadedImgs[0] : 'logo.png';

        const productData = {
          sku: sku || '',
          name: name || '',
          name_en: name_en || '',
          category: primaryCat || 'တုန်စက်',
          categories: allCats,
          price: price,
          originalPrice: originalPrice,
          cost: cost,
          stock: stock,
          discountReason: discountReason,
          isPromo: isPromo,
          isHidden: isHidden,
          isNonCod: isNonCod,
          weight: weight,
          expiryDate: expiryDate,
          length: length,
          width: width,
          girth: girth,
          description: desc, // ပင်မ Description
          desc: desc,        // အရန် Desc Key (မည်သည့်နေရာမှ ဖတ်ဖတ် မပျောက်စေရန်)
          image: primaryImg,
          images: uploadedImgs.length > 0 ? uploadedImgs : ['logo.png'],
          video: finalVideo,
            videos: finalVideos,
          colors: colors,
          colorVariants: colorVariants,
          youtube: yt,
          facebook: fb,
          telegram: tg,
          tiktok: tt
        };

        if (editId) {
          const p = products.find(x => x.id === editId);
          if (p) {
            Object.assign(p, productData);
            alert('ပစ္စည်း ပြင်ဆင်ပြီးပါပြီ');
          }
        } else {
          products.unshift(Object.assign({
            id: 'p_' + Date.now(),
            rating: 5.0
          }, productData));
          alert('ပစ္စည်းအသစ် ထည့်သွင်းပြီးပါပြီ');
        }

        if (btn) btn.disabled = false;
        saveProducts();
        renderCatalog();
        if (typeof renderAdminProducts === 'function') renderAdminProducts();
        if (typeof renderStockTable === 'function') renderStockTable();
        if (typeof resetProductForm === 'function') resetProductForm();
      }).catch(err => {
        if (btn) btn.disabled = false;
        alert('ပစ္စည်းသိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်ခဲ့ပါသည်: ' + err.message);
      });
    }

    
    // --- CATEGORY REORDERING SYSTEM ---
    function openCategoryReorderModal() {
      renderCategoryReorderList();
      openModal('categoryReorderModal');
    }

    function renderCategoryReorderList() {
      const box = document.getElementById('categoryReorderListContainer');
      if (!box) return;

      box.innerHTML = categories.map((cat, idx) => `
        <div style="display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:8px; padding:6px 10px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="background:rgba(212,175,55,0.15); color:var(--gold); font-weight:bold; font-size:0.75rem; width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; border:1px solid var(--gold);">
              ${idx + 1}
            </span>
            <b style="font-size:0.8rem; color:#fff;">${cat}</b>
          </div>
          <div style="display:flex; align-items:center; gap:4px;">
            <button type="button" class="btn-secondary" style="padding:4px 8px; font-size:0.75rem; background:#1e293b; color:#fff;" onclick="moveCategoryOrder(${idx}, -1)" ${idx === 0 ? 'disabled style="opacity:0.3;"' : ''} title="အပေါ်သို့ ရွှေ့မည်">
              <i class="fas fa-arrow-up"></i>
            </button>
            <button type="button" class="btn-secondary" style="padding:4px 8px; font-size:0.75rem; background:#1e293b; color:#fff;" onclick="moveCategoryOrder(${idx}, 1)" ${idx === categories.length - 1 ? 'disabled style="opacity:0.3;"' : ''} title="အောက်သို့ ရွှေ့မည်">
              <i class="fas fa-arrow-down"></i>
            </button>
            <button type="button" class="btn-row-del" style="width:26px; height:26px; margin-left:4px;" onclick="deleteCategoryFromAdmin(event, '${cat}')" title="ဖျက်မည်">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </div>
      `).join('');
    }

    function moveCategoryOrder(idx, delta) {
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= categories.length) return;
      if (navigator.vibrate) navigator.vibrate(30);

      // Swap elements
      const temp = categories[idx];
      categories[idx] = categories[targetIdx];
      categories[targetIdx] = temp;

      saveCategories();
      renderCategoryUI();
      renderAdminCategoryChips();
      renderCategoryReorderList();
    }

    function saveCategories() {
      localStorage.setItem('tm_categories', JSON.stringify(categories));
      if (typeof fbDb !== 'undefined') {
        fbDb.ref('shop_categories').set(categories);
      }
    }

    function addNewCategoryFromAdmin() {
      const inp = document.getElementById('newCategoryQuickInput');
      const val = inp ? inp.value.trim() : '';
      if (!val) return alert('ကျေးဇူးပြု၍ အမျိုးအစားအသစ် အမည်ရိုက်ထည့်ပါခင်ဗျာ');
      if (categories.includes(val)) return alert('ဤအမျိုးအစား ရှိပြီးသားဖြစ်ပါသည်ခင်ဗျာ');

      categories.push(val);
      saveCategories();
      renderCategoryUI();
      renderAdminCategoryChips();
      // Auto select the new category
      toggleAdminCategoryChip(val);
      if (inp) inp.value = '';
      alert(`အမျိုးအစားသစ် [ ${val} ] ကို အောင်မြင်စွာ ထည့်သွင်းပြီးပါပြီခင်ဗျာ!`);
    }

    function deleteCategoryFromAdmin(event, catName) {
      if (event) event.stopPropagation();
      if (confirm(`အမျိုးအစား [ ${catName} ] ကို စာရင်းမှ ဖျက်ရန် သေချာပါသလား?`)) {
        const idx = categories.indexOf(catName);
        if (idx > -1) {
          categories.splice(idx, 1);
          const selIdx = selectedAdminCategories.indexOf(catName);
          if (selIdx > -1) selectedAdminCategories.splice(selIdx, 1);
          saveCategories();
          renderCategoryUI();
          renderAdminCategoryChips();
        }
      }
    }


   function renderAdminCategoryChips() {
      const container = document.getElementById('adminCategoryChipsContainer');
      const badge = document.getElementById('selectedCatCountBadge');
      if (!container) return;

      container.innerHTML = categories.map(c => {
        const isSelected = selectedAdminCategories.includes(c);
        const safeCat = String(c).replace(/'/g, "\\'");
        return `
          <div class="admin-cat-chip ${isSelected ? 'active' : ''}" onclick="toggleAdminCategoryChip('${safeCat}')">
            <span>${isSelected ? '✓ ' : ''}${c}</span>
            <span class="chip-del-icon" onclick="renameCategoryFromAdmin(event, '${safeCat}')" title="နာမည်ပြင်မည်" style="opacity:0.85; font-size:0.7rem;">✏️</span>
            <span class="chip-del-icon" onclick="deleteCategoryFromAdmin(event, '${safeCat}')" title="ဖျက်မည်">&times;</span>
          </div>
        `;
      }).join('');

      if (badge) {
        badge.innerText = `${selectedAdminCategories.length} ခု ရွေးထားသည်`;
        badge.style.color = selectedAdminCategories.length > 0 ? '#10b981' : '#f87171';
      }

      const adminSel = document.getElementById('adminProductCategoryFilterSelect');
      if (adminSel && Array.isArray(categories)) {
        const curAdminVal = adminSel.value || 'All';
        adminSel.innerHTML = '<option value="All">အမျိုးအစား အားလုံး</option>' +
          categories.map(c => `<option value="${c}" ${curAdminVal === c ? 'selected' : ''}>${c}</option>`).join('');
      }
    }

    function renameCategoryFromAdmin(event, oldName) {
      if (event) event.stopPropagation();

      // ရှိပြီးသား Modal ဟောင်းရှိလျှင် ဖယ်ရှားမည်
      const existing = document.getElementById('tmModernRenameCatModal');
      if (existing) existing.remove();

      const overlay = document.createElement('div');
      overlay.id = 'tmModernRenameCatModal';
      overlay.style.cssText = `
        position: fixed; inset: 0; z-index: 2147483647;
        background: rgba(7, 5, 18, 0.78); backdrop-filter: blur(8px);
        display: flex; align-items: center; justify-content: center; padding: 16px;
        animation: fadeIn 0.18s ease;
      `;

      overlay.innerHTML = `
        <div style="
          width: 100%; max-width: 390px;
          background: linear-gradient(160deg, #1b1433 0%, #110c22 100%);
          border: 1.5px solid rgba(212, 175, 55, 0.65);
          border-radius: 16px; padding: 20px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75), 0 0 24px rgba(212, 175, 55, 0.15);
          color: #fff; font-family: inherit;
        ">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="width:32px; height:32px; border-radius:10px; background:rgba(212,175,55,0.16); border:1px solid rgba(212,175,55,0.45); display:flex; align-items:center; justify-content:center; color:#fde047; font-size:0.9rem;">
                <i class="fas fa-pen"></i>
              </span>
              <div>
                <div style="font-size:0.92rem; font-weight:700; color:#fde047;">Category အမည် ပြင်ဆင်ရန်</div>
                <div style="font-size:0.7rem; color:#94a3b8;">ဆက်စပ်ပစ္စည်းအားလုံး အလိုအလျောက် ပြောင်းမည်</div>
              </div>
            </div>
            <button type="button" id="tmRenameCloseBtn" style="background:rgba(255,255,255,0.08); border:none; color:#cbd5e1; width:28px; height:28px; border-radius:50%; cursor:pointer; font-size:0.85rem;">✕</button>
          </div>

          <div style="font-size:0.72rem; color:#cbd5e1; margin-bottom:6px;">
            လက်ရှိအမည်: <span style="color:#a855f7; font-weight:600;">${oldName}</span>
          </div>

          <input type="text" id="tmRenameCatInput" value="${String(oldName).replace(/"/g, '&quot;')}" placeholder="Category အမည်အသစ် ရိုက်ထည့်ပါ..." style="
            width: 100%; box-sizing: border-box;
            padding: 10px 12px; border-radius: 10px;
            background: #0b0818; border: 1.5px solid rgba(168, 85, 247, 0.5);
            color: #fff; font-size: 0.86rem; outline: none;
            transition: border-color 0.2s;
          ">

          <div id="tmRenameCatError" style="display:none; color:#f87171; font-size:0.73rem; margin-top:6px;"></div>

          <div style="display:flex; gap:8px; margin-top:16px;">
            <button type="button" id="tmRenameCancelBtn" style="
              flex: 1; padding: 9px; border-radius: 10px;
              background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14);
              color: #cbd5e1; font-size: 0.8rem; font-weight: 600; cursor: pointer;
            ">မပြင်တော့ပါ</button>
            <button type="button" id="tmRenameSaveBtn" style="
              flex: 1.4; padding: 9px; border-radius: 10px;
              background: linear-gradient(135deg, #f59e0b, #d4af37); border: none;
              color: #12091f; font-size: 0.82rem; font-weight: 700; cursor: pointer;
              box-shadow: 0 4px 14px rgba(212, 175, 55, 0.35);
            "><i class="fas fa-check"></i> အတည်ပြု သိမ်းမည်</button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);

      const inputEl = document.getElementById('tmRenameCatInput');
      const errEl = document.getElementById('tmRenameCatError');
      const closeModalFn = () => overlay.remove();

      const submitRename = () => {
        const newName = (inputEl.value || '').trim();
        if (!newName) {
          errEl.textContent = '⚠️ Category အမည် ရိုက်ထည့်ပေးပါ';
          errEl.style.display = 'block';
          inputEl.focus();
          return;
        }
        if (newName === oldName) {
          closeModalFn();
          return;
        }
        if (categories.includes(newName)) {
          errEl.textContent = `⚠️ "${newName}" အမည် ရှိပြီးသားဖြစ်နေပါသည်`;
          errEl.style.display = 'block';
          inputEl.focus();
          return;
        }

        // ၁။ categories စာရင်းထဲတွင် နာမည်ပြောင်းခြင်း
        const idx = categories.indexOf(oldName);
        if (idx > -1) categories[idx] = newName;

        // ၂။ ရွေးထားသော Category state များကို update လုပ်ခြင်း
        const selIdx = selectedAdminCategories.indexOf(oldName);
        if (selIdx > -1) selectedAdminCategories[selIdx] = newName;
        if (selectedCategory === oldName) selectedCategory = newName;

        // ၃။ ဤ Category သုံးထားသော ပစ္စည်းအားလုံးကို အလိုအလျောက် နာမည်ပြောင်းပေးခြင်း
        let updatedCount = 0;
        (products || []).forEach(p => {
          let changed = false;
          if (p.category === oldName) {
            p.category = newName;
            changed = true;
          }
          if (Array.isArray(p.categories) && p.categories.includes(oldName)) {
            p.categories = p.categories.map(c => c === oldName ? newName : c);
            changed = true;
          }
          if (changed) updatedCount++;
        });

        saveCategories();
        if (updatedCount > 0) saveProducts();

        renderCategoryUI();
        renderAdminCategoryChips();
        if (typeof renderCategoryReorderList === 'function') renderCategoryReorderList();
        renderCatalog();
        if (typeof renderAdminProducts === 'function') renderAdminProducts();

        closeModalFn();
        if (typeof showToast === 'function') {
          showToast(`✅ "${oldName}" ➔ "${newName}" ပြောင်းလဲပြီး (ပစ္စည်း ${updatedCount} မျိုး Update)`);
        }
      };

      document.getElementById('tmRenameCloseBtn').onclick = closeModalFn;
      document.getElementById('tmRenameCancelBtn').onclick = closeModalFn;
      document.getElementById('tmRenameSaveBtn').onclick = submitRename;
      overlay.addEventListener('click', e => { if (e.target === overlay) closeModalFn(); });
      inputEl.addEventListener('keydown', e => {
        if (e.key === 'Enter') submitRename();
        if (e.key === 'Escape') closeModalFn();
      });

      setTimeout(() => { inputEl.focus(); inputEl.select(); }, 30);
    }
function toggleAdminCategoryChip(catName) {
  if (navigator.vibrate) navigator.vibrate(30);
  const idx = selectedAdminCategories.indexOf(catName);
  if (idx > -1) {
    selectedAdminCategories.splice(idx, 1);
  } else {
    selectedAdminCategories.push(catName);
  }
  renderAdminCategoryChips();
}

    function setAdminSelectedCategories(catList) {
      selectedAdminCategories = Array.isArray(catList) ? [...catList] : (catList ? [catList] : []);
      renderAdminCategoryChips();
    }

    
    // [Lazy-loaded via js/admin.js: Product Variants, Images & Delivery Towns CRUD]

function openModal(id) {
  const m = document.getElementById(id);
  if (m) {
    document.body.appendChild(m);
    m.classList.add('active');
    // Push history state so browser back closes the modal
    if (!window.__tlmModalHistory) window.__tlmModalHistory = [];
    if (!window.__tlmStepNav && window.__tlmModalHistory[window.__tlmModalHistory.length - 1] !== id) {
      window.__tlmModalHistory.push(id);
      history.pushState({ modal: id }, '', window.location.href);
    } else if (window.__tlmStepNav && window.__tlmModalHistory[window.__tlmModalHistory.length - 1] !== id) {
      // In-memory only. Browser history is owned by customer-nav.js (one entry per screen).
      window.__tlmModalHistory.push(id);
    }
    const isCart = (id === 'cartModal');
    const isDetail = (id === 'productDetailModal');
    const zVal = isCart ? '2147483640' : (isDetail ? '10000' : '2147483647');
    m.style.setProperty('display', 'flex', 'important');
    m.style.setProperty('position', 'fixed', 'important');
    m.style.setProperty('inset', '0', 'important');
    m.style.setProperty('opacity', '1', 'important');
    m.style.setProperty('visibility', 'visible', 'important');
    m.style.setProperty('z-index', zVal, 'important');
    document.body.classList.add('modal-open');

    const topHeader = document.querySelector('header');
    if (topHeader) topHeader.style.setProperty('display', 'none', 'important');
    const catWrapper = document.querySelector('.category-bar-wrapper') || document.querySelector('.category-wrapper');
    if (catWrapper) catWrapper.style.setProperty('display', 'none', 'important');
    const bottomBar = document.querySelector('.mobile-bottom-bar');
    if (bottomBar) bottomBar.style.setProperty('display', 'none', 'important');
    const socialTier = document.querySelector('.fixed-social-call-tier');
    if (socialTier) socialTier.style.setProperty('display', 'none', 'important');
    const floatContainer = document.querySelector('.floating-action-container');
    if (floatContainer) floatContainer.style.setProperty('display', 'none', 'important');
  } else {
    console.warn("Modal not found:", id);
  }
}
window.openModal = openModal;

async function closeModal(id) {
  const m = document.getElementById(id);
  if (m) {
    // Modal ပိတ်လိုက်တာနဲ့ အထဲက Video / YouTube အသံအားလုံးကို ရပ်ပစ်ခြင်း
    try {
      m.querySelectorAll('video').forEach(v => {
        try { v.pause(); v.currentTime = 0; } catch (_) {}
      });
      m.querySelectorAll('iframe').forEach(f => {
        try { f.src = ''; } catch (_) {}
      });
    } catch (_) {}
    m.classList.remove('active');
    m.style.setProperty('display', 'none', 'important');
  }
  // Remove from history stack without triggering popstate
  if (window.__tlmModalHistory && window.__tlmModalHistory.length > 0) {
    const last = window.__tlmModalHistory[window.__tlmModalHistory.length - 1];
    if (last === id) {
      window.__tlmModalHistory.pop();
      // Do NOT call history.back() here — prevents async double-pop flicker closing the previous modal
    }
  }
  // Restore previous modal in stack with !important so it never drops straight to Main Menu
  const restoreId = (window.__tlmModalHistory && window.__tlmModalHistory.length > 0)
    ? window.__tlmModalHistory[window.__tlmModalHistory.length - 1]
    : ((id === 'adminOrderDetailModal' || id === 'orderEditModal') ? 'adminModal' : null);

  if (restoreId) {
    const prevM = document.getElementById(restoreId);
    if (prevM) {
      prevM.classList.add('active');
      prevM.style.setProperty('display', 'flex', 'important');
      prevM.style.setProperty('opacity', '1', 'important');
      prevM.style.setProperty('visibility', 'visible', 'important');
      if (restoreId === 'adminModal') {
        prevM.style.setProperty('z-index', '2147483640', 'important');
      }
    }
  }
  const stillOpen = document.querySelector('.modal-overlay.active, #cartModal.active, #adminModal.active');
  if (!stillOpen) {
    document.body.classList.remove('modal-open');
    const topHeader = document.querySelector('header');
    if (topHeader) topHeader.style.removeProperty('display');
    const catWrapper = document.querySelector('.category-bar-wrapper') || document.querySelector('.category-wrapper');
    if (catWrapper) catWrapper.style.removeProperty('display');
    const bottomBar = document.querySelector('.mobile-bottom-bar');
    if (bottomBar) bottomBar.style.removeProperty('display');
    const socialTier = document.querySelector('.fixed-social-call-tier');
    if (socialTier) socialTier.style.removeProperty('display');
    const floatContainer = document.querySelector('.floating-action-container');
    if (floatContainer) floatContainer.style.removeProperty('display');
  }
}
window.closeModal = closeModal;

   function switchAdminTab(tId, btn) {
      // အရင် Tab အဟောင်းအားလုံးကို ဖျောက်ပြီး active ဖြုတ်မည်
      document.querySelectorAll('.admin-tab').forEach(t => {
        t.classList.remove('active');
        t.style.display = 'none';
      });
      document.querySelectorAll('.admin-nav-btn').forEach(b => b.classList.remove('active'));

      // ရွေးချယ်လိုက်သော Tab ကို active ပေးပြီး ပြသမည်
      const targetTab = document.getElementById(tId);
      if (targetTab) {
        targetTab.classList.add('active');
        targetTab.style.display = 'block';
      }
      if (btn) btn.classList.add('active');

      // သက်ဆိုင်ရာ Tab အလိုက် Function များ ခေါ်ယူခြင်း
      if (tId === 'ordersTab' && typeof renderAdminOrders === 'function') {
        if (typeof renderAdminOrders === 'function') renderAdminOrders();
      }
      if (tId === 'customersTab' && typeof renderAdminCustomers === 'function') {
        if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
      }
      if (tId === 'analyticsTab' && typeof renderAnalytics === 'function') {
        if (typeof renderAnalytics === 'function') renderAnalytics();
      }
      if (tId === 'stockTab' && typeof renderStockTable === 'function') {
        if (typeof renderStockTable === 'function') renderStockTable();
      }
      if (tId === 'liveChatAdminTab' && typeof renderAdminChatSessionsList === 'function') {
        renderAdminChatSessionsList();
      }
      if ((tId === 'discountsTab' || tId === 'discountTab') && typeof loadComboDealsFromRTDB === 'function') {
        loadComboDealsFromRTDB();
      }
      if (tId === 'logisticsTab' || tId === 'settingsTab') {
        if (typeof updateFocAdminUI === 'function') updateFocAdminUI();
        if (typeof initAbandonedCartVoucherAdminUI === 'function') initAbandonedCartVoucherAdminUI();
      }
      if (tId === 'productsTab' && typeof syncSearchCategoryDropdown === 'function') {
        syncSearchCategoryDropdown();
      }
      if (tId === 'articleTab' && typeof renderAdminArticleList === 'function') {
        renderAdminArticleList();
      }
      if (tId === 'newsTab' && typeof window.tlmSyncTrustBarEditor === 'function') {
        window.tlmSyncTrustBarEditor();
      }
    }

    // ========================================================
    // 👥 CUSTOMER DIRECTORY RENDERER (DATE & TIME အလိုက် အစဉ်လိုက်ပြသခြင်း)
    // ========================================================
    function renderAdminCustomers() {
  const container = document.getElementById('adminCustomerContainer');
  if (!container) return;

  const searchInputEl = document.getElementById('adminCustomerSearchInput');
  const searchVal = (searchInputEl?.value || '').toLowerCase().trim();

  // Inject Modern CRM Filter & Monthly KPI Toolbar right below search input if not present
  let crmToolbar = document.getElementById('tmCustomerCrmToolbar');
  if (!crmToolbar && searchInputEl && searchInputEl.parentElement) {
    crmToolbar = document.createElement('div');
    crmToolbar.id = 'tmCustomerCrmToolbar';
    crmToolbar.style.cssText = 'margin: 8px 0 12px 0; display: flex; flex-direction: column; gap: 8px;';
    searchInputEl.insertAdjacentElement('afterend', crmToolbar);
  }

  function parseOrderTimestamp(o) {
    if (o.timestamp && !isNaN(Number(o.timestamp))) return Number(o.timestamp);
    if (o.createdAt && !isNaN(Number(o.createdAt))) return Number(o.createdAt);
    if (o.date) {
      const parsed = Date.parse(o.date);
      if (!isNaN(parsed)) return parsed;
      const m = String(o.date).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:.*?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);
      if (m) {
        let day = parseInt(m[1], 10);
        let month = parseInt(m[2], 10) - 1;
        let year = parseInt(m[3], 10);
        let hr = m[4] ? parseInt(m[4], 10) : 0;
        let min = m[5] ? parseInt(m[5], 10) : 0;
        let sec = m[6] ? parseInt(m[6], 10) : 0;
        const ampm = m[7] ? m[7].toUpperCase() : '';
        if (ampm === 'PM' && hr < 12) hr += 12;
        if (ampm === 'AM' && hr === 12) hr = 0;
        return new Date(year, month, day, hr, min, sec).getTime();
      }
    }
    return 0;
  }

  function getMonthKeyFromTs(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthLabel(ym) {
    if (!ym || !ym.includes('-')) return ym;
    const [y, m] = ym.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mName = months[parseInt(m, 10) - 1] || m;
    return `${mName} ${y}`;
  }

  // Load saved Admin Private Notes & Risk Flags
  let adminCustNotesMap = {};
  try {
    adminCustNotesMap = tlmBoundedTestHost ? (window.tlmQaCustomerNotes || {}) : JSON.parse(localStorage.getItem('tm_admin_cust_notes') || '{}');
  } catch (_) {}

  // Collect all unique months & first-ever order timestamp per customer
  const allMonthsSet = new Set();
  const globalFirstOrderTs = {};
  const globalOrderCountMap = {};

  (orders || []).forEach(o => {
    if (!o) return;
    const phoneKey = String(o.phone || '').replace(/[^0-9]/g, '') || (o.customer || 'Unknown');
    const oTime = parseOrderTimestamp(o);
    const ym = getMonthKeyFromTs(oTime);
    if (ym) allMonthsSet.add(ym);

    const statusStr = String(o.status || '');
    const isCancelled = statusStr.includes('Cancel') || statusStr.includes('Returned') || statusStr.includes('ပယ်ဖျက်');
    if (!isCancelled) {
      globalOrderCountMap[phoneKey] = (globalOrderCountMap[phoneKey] || 0) + 1;
      if (!globalFirstOrderTs[phoneKey] || (oTime > 0 && oTime < globalFirstOrderTs[phoneKey])) {
        globalFirstOrderTs[phoneKey] = oTime;
      }
    }
  });

  const sortedMonths = Array.from(allMonthsSet).sort((a, b) => b.localeCompare(a));
  const selectedMonth = window._custFilterMonth || 'all';
  const selectedType = window._custFilterType || 'all';
  const selectedSort = window._custSortBy || 'latest';

  // Build customer map scoped to selectedMonth (or all time)
  const custMap = {};
  const nowTs = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

  (orders || []).forEach(o => {
    if (!o) return;
    const phoneKey = String(o.phone || '').replace(/[^0-9]/g, '') || (o.customer || 'Unknown');
    const oTime = parseOrderTimestamp(o);
    const ym = getMonthKeyFromTs(oTime);

    if (selectedMonth !== 'all' && ym !== selectedMonth) return;

    if (!custMap[phoneKey]) {
      custMap[phoneKey] = {
        phoneKey,
        name: o.customer || 'အမည်မသိ',
        phone: o.phone || '-',
        address: o.address || '-',
        township: o.township || '',
        orderCount: 0,
        cancelCount: 0,
        totalSpent: 0,
        lastDate: o.date || '',
        lastTimestamp: oTime,
        ordersList: [],
        catCounts: {}
      };
    }

    const statusStr = String(o.status || '');
    const isCancelled = statusStr.includes('Cancel') || statusStr.includes('Returned') || statusStr.includes('ပယ်ဖျက်');
    custMap[phoneKey].orderCount += 1;
    if (isCancelled) {
      custMap[phoneKey].cancelCount += 1;
    } else {
      custMap[phoneKey].totalSpent += (Number(o.total) || 0);
    }

    // Track favorite product category
    if (Array.isArray(o.items)) {
      o.items.forEach(it => {
        const prod = (typeof products !== 'undefined' && Array.isArray(products))
          ? products.find(p => p.id === it.id || p.sku === it.sku || p.name === it.name)
          : null;
        const cat = (prod && (Array.isArray(prod.categories) && prod.categories[0] ? prod.categories[0] : prod.category)) || '';
        if (cat) {
          custMap[phoneKey].catCounts[cat] = (custMap[phoneKey].catCounts[cat] || 0) + (Number(it.qty) || 1);
        }
      });
    }

    if (oTime >= custMap[phoneKey].lastTimestamp) {
      custMap[phoneKey].lastTimestamp = oTime;
      custMap[phoneKey].lastDate = o.date || formatExactDateTime(oTime);
      if (o.customer) custMap[phoneKey].name = o.customer;
      if (o.address) custMap[phoneKey].address = o.address;
      if (o.township) custMap[phoneKey].township = o.township;
    }

    custMap[phoneKey].ordersList.push(o);
  });

  let custList = Object.values(custMap).map(c => {
    const firstTs = globalFirstOrderTs[c.phoneKey] || c.lastTimestamp;
    const firstYm = getMonthKeyFromTs(firstTs);
    const totalAllTimeOrders = globalOrderCountMap[c.phoneKey] || c.orderCount;
    const isNewInPeriod = selectedMonth !== 'all'
      ? (firstYm === selectedMonth)
      : (totalAllTimeOrders <= 1);
    const isRepeat = !isNewInPeriod && totalAllTimeOrders >= 2;
    const isInactive30d = c.lastTimestamp > 0 && (nowTs - c.lastTimestamp) > thirtyDaysMs;
    if ((!Array.isArray(window.adminMembersCache) || window.adminMembersCache.length === 0) && !window._tlmCustMembersFetching) {
      window._tlmCustMembersFetching = true;
      const pin = localStorage.getItem('tm_admin_pin') || sessionStorage.getItem('tlm_verified_pin') || '';
      if (pin) {
        fetch('/api/members?all=1', { headers: (typeof window.getAdminAuthHeader === 'function' ? window.getAdminAuthHeader() : { 'x-admin-pin': pin }) })
          .then(r => r.ok ? r.json() : null)
          .then(d => {
            if (d && Array.isArray(d.members)) {
              window.adminMembersCache = d.members;
              if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
            }
          })
          .catch(() => {})
          .finally(() => { window._tlmCustMembersFetching = false; });
      } else {
        window._tlmCustMembersFetching = false;
      }
    }

    const matchedVipMember = (Array.isArray(window.adminMembersCache) ? window.adminMembersCache : []).find(m => {
      if (!m || !m.phone || !c.phoneKey) return false;
      const mp = String(m.phone).replace(/[^0-9]/g, '');
      return mp && (mp === c.phoneKey || mp.endsWith(c.phoneKey.slice(-8)) || c.phoneKey.endsWith(mp.slice(-8)));
    });

    const mCfg = window.tlmMemberConfig || {};
    const sAmt = Number(mCfg.silverTarget || 50000), sOrd = Number(mCfg.silverOrders || 2);
    const qualifiesBySpendOrOrders = (sAmt > 0 && c.totalSpent >= sAmt) || (sOrd > 0 && totalAllTimeOrders >= sOrd);
    const isVip = Boolean(matchedVipMember) || qualifiesBySpendOrOrders || (totalAllTimeOrders >= (vipConfig?.vipThreshold || 5));
    const vipBadgeLabel = matchedVipMember ? `${matchedVipMember.code} • ${matchedVipMember.tier || matchedVipMember.manualTier || 'VIP'}` : 'VIP';

    let favCategory = '';
    let maxCatQty = 0;
    Object.entries(c.catCounts).forEach(([catName, q]) => {
      if (q > maxCatQty) { maxCatQty = q; favCategory = catName; }
    });

    const noteObj = adminCustNotesMap[c.phoneKey] || {};
    const isRiskFlagged = Boolean(noteObj.isRisk) || c.cancelCount >= 2;

    return {
      ...c,
      totalAllTimeOrders,
      isNewInPeriod,
      isRepeat,
      isInactive30d,
      isVip,
      vipBadgeLabel,
      favCategory,
      adminNote: noteObj.note || '',
      isRiskFlagged
    };
  });

  // Calculate KPI Summary before type/search filter for accurate monthly overview
  const kpiTotalCust = custList.length;
  const kpiNewCust = custList.filter(c => c.isNewInPeriod).length;
  const kpiRepeatCust = custList.filter(c => !c.isNewInPeriod).length;
  const kpiTotalOrders = custList.reduce((s, c) => s + c.orderCount, 0);
  const kpiTotalSpent = custList.reduce((s, c) => s + c.totalSpent, 0);

  // Filter by Customer Type
  if (selectedType === 'vip') custList = custList.filter(c => c.isVip);
  else if (selectedType === 'new') custList = custList.filter(c => c.isNewInPeriod);
  else if (selectedType === 'repeat') custList = custList.filter(c => c.isRepeat);
  else if (selectedType === 'inactive') custList = custList.filter(c => c.isInactive30d);
  else if (selectedType === 'risk') custList = custList.filter(c => c.isRiskFlagged);

  // Filter by Search Query
  if (searchVal) {
    custList = custList.filter(c =>
      (c.name || '').toLowerCase().includes(searchVal) ||
      (c.phone || '').toLowerCase().includes(searchVal) ||
      (c.address || '').toLowerCase().includes(searchVal) ||
      (c.township || '').toLowerCase().includes(searchVal) ||
      (c.favCategory || '').toLowerCase().includes(searchVal) ||
      (c.adminNote || '').toLowerCase().includes(searchVal)
    );
  }

  // Sort Customer List
  if (selectedSort === 'spent') {
    custList.sort((a, b) => b.totalSpent - a.totalSpent);
  } else if (selectedSort === 'freq') {
    custList.sort((a, b) => b.orderCount - a.orderCount || b.totalSpent - a.totalSpent);
  } else {
    custList.sort((a, b) => b.lastTimestamp - a.lastTimestamp);
  }

  window._latestAdminCustList = custList;

  // Render CRM Toolbar (Month Select + Type Filter + Sort + Monthly KPI Cards)
  if (crmToolbar) {
    const monthOptionsHtml = `<option value="all" ${selectedMonth === 'all' ? 'selected' : ''}>📅 လအားလုံး (All Months)</option>` +
      sortedMonths.map(ym => `<option value="${ym}" ${selectedMonth === ym ? 'selected' : ''}>🗓️ ${formatMonthLabel(ym)}</option>`).join('');

    crmToolbar.innerHTML = `
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap:6px;">
        <select onchange="window._custFilterMonth = this.value; renderAdminCustomers();" style="padding:7px 9px; background:#0f172a; border:1.5px solid #38bdf8; color:#e0f2fe; border-radius:8px; font-size:0.75rem; font-weight:700; outline:none; cursor:pointer;">
          ${monthOptionsHtml}
        </select>
        <select onchange="window._custFilterType = this.value; renderAdminCustomers();" style="padding:7px 9px; background:#0f172a; border:1px solid #475569; color:#fde047; border-radius:8px; font-size:0.75rem; font-weight:600; outline:none; cursor:pointer;">
          <option value="all" ${selectedType === 'all' ? 'selected' : ''}>👥 ဝယ်သူအားလုံး</option>
          <option value="vip" ${selectedType === 'vip' ? 'selected' : ''}>👑 VIP Members</option>
          <option value="new" ${selectedType === 'new' ? 'selected' : ''}>🆕 ဝယ်သူအသစ် (New)</option>
          <option value="repeat" ${selectedType === 'repeat' ? 'selected' : ''}>🔁 ပြန်ဝယ်သူ (Repeat)</option>
          <option value="inactive" ${selectedType === 'inactive' ? 'selected' : ''}>💤 ရက် ၃၀ ကျော် မဝယ်သေးသူ</option>
          <option value="risk" ${selectedType === 'risk' ? 'selected' : ''}>⚠️ COD သတိပြုရန်</option>
        </select>
        <select onchange="window._custSortBy = this.value; renderAdminCustomers();" style="padding:7px 9px; background:#0f172a; border:1px solid #475569; color:#a7f3d0; border-radius:8px; font-size:0.75rem; font-weight:600; outline:none; cursor:pointer;">
          <option value="latest" ${selectedSort === 'latest' ? 'selected' : ''}>🕒 နောက်ဆုံးဝယ်ယူမှု</option>
          <option value="spent" ${selectedSort === 'spent' ? 'selected' : ''}>💰 ဝယ်ငွေ အများဆုံး</option>
          <option value="freq" ${selectedSort === 'freq' ? 'selected' : ''}>🔢 အကြိမ်ရေ အများဆုံး</option>
        </select>
      </div>

      <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; background:rgba(15,23,42,0.85); border:1px solid rgba(56,189,248,0.3); border-radius:10px; padding:8px;">
        <div style="text-align:center; border-right:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.64rem; color:#94a3b8;">စုစုပေါင်း ဝယ်သူ</div>
          <div style="font-size:0.88rem; font-weight:800; color:#38bdf8;">${kpiTotalCust} ဦး</div>
        </div>
        <div style="text-align:center; border-right:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.64rem; color:#94a3b8;">အသစ် / ပြန်ဝယ်</div>
          <div style="font-size:0.82rem; font-weight:800; color:#fde047;">${kpiNewCust} / ${kpiRepeatCust}</div>
        </div>
        <div style="text-align:center; border-right:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.64rem; color:#94a3b8;">အော်ဒါအကြိမ်</div>
          <div style="font-size:0.88rem; font-weight:800; color:#c084fc;">${kpiTotalOrders} ခု</div>
        </div>
        <div style="text-align:center;">
          <div style="font-size:0.64rem; color:#94a3b8;">စုစုပေါင်း ဝယ်ငွေ</div>
          <div style="font-size:0.82rem; font-weight:800; color:#34d399;">${kpiTotalSpent.toLocaleString()} Ks</div>
        </div>
      </div>
    `;
  }

  if (custList.length === 0) {
    container.innerHTML = '<div style="text-align:center; padding:28px; color:var(--text-muted); font-size:0.84rem;">ရွေးချယ်ထားသော အချက်အလက်နှင့် ကိုက်ညီသည့် Customer မတွေ့ရှိပါ</div>';
    return;
  }

  const avatarGradients = [
    'linear-gradient(135deg,#3b82f6,#1d4ed8)',
    'linear-gradient(135deg,#10b981,#047857)',
    'linear-gradient(135deg,#8b5cf6,#6d28d9)',
    'linear-gradient(135deg,#ec4899,#be185d)',
    'linear-gradient(135deg,#f59e0b,#b45309)',
    'linear-gradient(135deg,#06b6d4,#0e7490)'
  ];

  container.innerHTML = custList.map((c, idx) => {
    const rowNum = custList.length - idx;
    const formattedDateTime = c.lastDate ? formatExactDateTime(c.lastDate) : '-';
    const sortedOrders = (c.ordersList || []).slice().sort((a, b) => parseOrderTimestamp(b) - parseOrderTimestamp(a));
    const latestOrder = sortedOrders[0];
    const custPoints = tlmBoundedTestHost ? (window.tlmQaCustomerBalances?.[c.phoneKey] ?? '—') : (typeof calculateCustomerPoints === 'function' ? calculateCustomerPoints(c.phone) : 0);

    const cleanName = String(c.name || 'U').trim();
    const parts = cleanName.split(/\s+/);
    const initials = parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : cleanName.slice(0, 2).toUpperCase();
    const avatarBg = c.isVip
      ? 'linear-gradient(135deg,#f59e0b,#d97706)'
      : avatarGradients[idx % avatarGradients.length];

    let chipsHtml = '';
    if (latestOrder && Array.isArray(latestOrder.items) && latestOrder.items.length > 0) {
      chipsHtml = latestOrder.items.map(it =>
        `<span style="display:inline-flex; align-items:center; gap:4px; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.28); color:#e0f2fe; font-size:0.7rem; padding:3px 8px; border-radius:999px; max-width:100%;">
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:190px;">${it.name}</span>
          <b style="color:#38bdf8;">×${it.qty || 1}</b>
        </span>`
      ).join('');
    } else if (latestOrder && latestOrder.itemsSummary) {
      chipsHtml = `<span style="display:inline-block; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.28); color:#e0f2fe; font-size:0.7rem; padding:3px 9px; border-radius:999px;">${latestOrder.itemsSummary}</span>`;
    }

    const fullAddr = `${c.address || '-'}${c.township ? ' (' + c.township + ')' : ''}`;
    const safeAddrAttr = fullAddr.replace(/'/g, "\\'");
    const safeNameAttr = (c.name || '').replace(/'/g, "\\'");
    const safePhoneAttr = (c.phone || '').replace(/'/g, "\\'");
    const cleanPhoneDigits = String(c.phone || '').replace(/[^0-9]/g, '');
    const viberPhone = cleanPhoneDigits.startsWith('09') ? ('95' + cleanPhoneDigits.slice(1)) : cleanPhoneDigits;
    const expandId = `custPeek_${idx}`;
    const chevId = `custChev_${idx}`;

    return `
      <div style="background:linear-gradient(180deg,rgba(30,41,59,0.78),rgba(15,23,42,0.88)); border:1px solid ${c.isRiskFlagged ? 'rgba(239,68,68,0.65)' : c.isVip ? 'rgba(245,158,11,0.55)' : 'rgba(148,163,184,0.18)'}; border-radius:14px; margin-bottom:8px; overflow:hidden; transition:border-color 0.2s;">
        <!-- 1. COMPACT CRM ROW WITH ROW NUMBERING -->
        <div onclick="toggleCustomerPeek('${expandId}','${chevId}')" style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px 12px; cursor:pointer;">
          <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
            <span style="min-width:26px; height:22px; padding:0 5px; border-radius:6px; background:rgba(212,175,55,0.15); border:1px solid rgba(212,175,55,0.4); color:#fde047; font-size:0.68rem; font-weight:800; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">#${rowNum}</span>
            <div style="width:36px; height:36px; border-radius:50%; background:${avatarBg}; color:${c.isVip ? '#000' : '#fff'}; font-weight:800; font-size:0.78rem; display:flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 3px 10px rgba(0,0,0,0.25);">
              ${initials}
            </div>
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                <span style="font-weight:700; color:#f8fafc; font-size:0.85rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${c.name}</span>
                ${c.isVip ? `<span style="background:var(--gold); color:#000; font-size:0.58rem; font-weight:800; padding:1px 6px; border-radius:999px;">👑 ${c.vipBadgeLabel || 'VIP'}</span>` : ''}
                ${c.isNewInPeriod ? '<span style="background:rgba(16,185,129,0.2); border:1px solid #10b981; color:#6ee7b7; font-size:0.58rem; font-weight:700; padding:0px 5px; border-radius:999px;">NEW</span>' : ''}
                ${c.isRiskFlagged ? '<span style="background:rgba(239,68,68,0.22); border:1px solid #ef4444; color:#fca5a5; font-size:0.58rem; font-weight:700; padding:0px 5px; border-radius:999px;">⚠️ COD သတိ</span>' : ''}
              </div>
              <div style="font-size:0.72rem; color:#94a3b8; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                <span style="color:#38bdf8; font-weight:600;">${c.phone}</span>${c.township ? ` • <span>${c.township}</span>` : ''}
              </div>
              ${(c.favCategory || c.adminNote) ? `
                <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:3px;">
                  ${c.favCategory ? `<span style="background:rgba(168,85,247,0.16); border:1px solid rgba(168,85,247,0.35); color:#d8b4fe; font-size:0.62rem; padding:1px 6px; border-radius:6px;">❤️ ${c.favCategory}</span>` : ''}
                  ${c.adminNote ? `<span style="background:rgba(245,158,11,0.14); border:1px solid rgba(245,158,11,0.35); color:#fde68a; font-size:0.62rem; padding:1px 6px; border-radius:6px;">📝 ${c.adminNote}</span>` : ''}
                </div>
              ` : ''}
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:7px; flex-shrink:0;">
            <div style="text-align:right;">
              <div style="font-size:0.84rem; font-weight:800; color:#34d399;">${c.totalSpent.toLocaleString()} Ks</div>
              <div style="display:flex; align-items:center; justify-content:flex-end; gap:4px; margin-top:3px;">
                <span style="background:rgba(148,163,184,0.14); color:#cbd5e1; font-size:0.65rem; font-weight:600; padding:1px 6px; border-radius:999px;">${c.orderCount}x</span>
                <span style="background:rgba(245,158,11,0.14); border:1px solid rgba(245,158,11,0.35); color:#fbbf24; font-size:0.65rem; font-weight:700; padding:1px 6px; border-radius:999px;">${custPoints} pts</span>
              </div>
            </div>
            <i id="${chevId}" class="fas fa-chevron-down" style="color:#64748b; font-size:0.72rem; transition:transform 0.2s;"></i>
          </div>
        </div>

        <!-- 2. INLINE QUICK-PEEK DRAWER -->
        <div id="${expandId}" style="display:none; padding:10px 12px 12px; border-top:1px solid rgba(148,163,184,0.12); background:rgba(9,13,24,0.55);">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px; background:rgba(30,41,59,0.55); border:1px solid rgba(148,163,184,0.14); border-radius:10px; padding:8px 10px;">
            <div style="font-size:0.74rem; color:#cbd5e1; line-height:1.45; flex:1;">
              <i class="fas fa-map-marker-alt" style="color:#f43f5e; margin-right:4px;"></i>${fullAddr}
            </div>
            <button type="button" onclick="event.stopPropagation(); copyCustomerText('${safeAddrAttr}', 'လိပ်စာ Copy ကူးပြီးပါပြီ')" style="background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.3); color:#38bdf8; border-radius:7px; padding:4px 8px; font-size:0.68rem; font-weight:600; cursor:pointer; flex-shrink:0;">
              <i class="far fa-copy"></i> Copy
            </button>
          </div>

          <div style="margin-top:8px;">
            <div style="display:flex; align-items:center; justify-content:space-between; font-size:0.69rem; color:#94a3b8; margin-bottom:5px;">
              <span><i class="fas fa-shopping-bag" style="color:#a78bfa; margin-right:4px;"></i>နောက်ဆုံးဝယ်ယူမှု</span>
              <span style="color:#fde047;"><i class="far fa-clock"></i> ${formattedDateTime}</span>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:5px;">
              ${chipsHtml || '<span style="font-size:0.7rem; color:#64748b;">-</span>'}
            </div>
          </div>

          <!-- 1-Click Follow-up Action Bar (Call, Viber, SMS, Note/Risk, Points, Timeline) -->
          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-top:10px;" onclick="event.stopPropagation();">
            <a href="tel:${c.phone}" style="display:flex; align-items:center; justify-content:center; gap:4px; background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.35); color:#34d399; text-decoration:none; border-radius:8px; padding:7px 5px; font-size:0.71rem; font-weight:700;">
              <i class="fas fa-phone-alt"></i> ဖုန်းခေါ်
            </a>
            <a href="viber://chat?number=%2B${viberPhone}" style="display:flex; align-items:center; justify-content:center; gap:4px; background:rgba(139,92,246,0.16); border:1px solid rgba(139,92,246,0.4); color:#c4b5fd; text-decoration:none; border-radius:8px; padding:7px 5px; font-size:0.71rem; font-weight:700;">
              <i class="fab fa-viber"></i> Viber
            </a>
            <a href="sms:${c.phone}" style="display:flex; align-items:center; justify-content:center; gap:4px; background:rgba(56,189,248,0.14); border:1px solid rgba(56,189,248,0.35); color:#7dd3fc; text-decoration:none; border-radius:8px; padding:7px 5px; font-size:0.71rem; font-weight:700;">
              <i class="fas fa-sms"></i> SMS
            </a>
            <button type="button" onclick="editAdminCustomerNote('${c.phoneKey}', '${safeNameAttr}')" style="display:flex; align-items:center; justify-content:center; gap:4px; background:rgba(244,63,94,0.14); border:1px solid rgba(244,63,94,0.38); color:#fda4af; border-radius:8px; padding:7px 5px; font-size:0.71rem; font-weight:700; cursor:pointer;">
              <i class="fas fa-tag"></i> မှတ်ချက်/သတိ
            </button>
            <button type="button" onclick="openAdminPointAdjustModal('${safePhoneAttr}', '${safeNameAttr}')" style="display:flex; align-items:center; justify-content:center; gap:4px; background:rgba(245,158,11,0.14); border:1px solid rgba(245,158,11,0.38); color:#fbbf24; border-radius:8px; padding:7px 5px; font-size:0.71rem; font-weight:700; cursor:pointer;">
              <i class="fas fa-coins"></i> +/- Pts
            </button>
            <button type="button" onclick="openCustomerTimelineSheet('${safePhoneAttr}')" style="display:flex; align-items:center; justify-content:center; gap:4px; background:linear-gradient(135deg,rgba(56,189,248,0.22),rgba(99,102,241,0.22)); border:1px solid rgba(56,189,248,0.45); color:#e0f2fe; border-radius:8px; padding:7px 5px; font-size:0.71rem; font-weight:700; cursor:pointer;">
              <i class="fas fa-history"></i> မှတ်တမ်း (${c.orderCount})
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

window.editAdminCustomerNote = function(phoneKey, custName) {
  let notesMap = {};
  try { notesMap = JSON.parse(localStorage.getItem('tm_admin_cust_notes') || '{}'); } catch (_) {}
  const existing = notesMap[phoneKey] || { note: '', isRisk: false };

  const newNote = prompt(`📝 [${custName}] အတွက် Admin သီးသန့် မှတ်ချက် ရေးထည့်ပါ (ဖျက်လိုပါက အလွတ်ထားပါ):`, existing.note || '');
  if (newNote === null) return;

  const isRisk = confirm(`⚠️ [${custName}] ကို "COD သတိပြုရန် (Risk Flag)" အဖြစ် သတ်မှတ်ထားလိုပါသလား?
(OK = သတိပြုရန် မှတ်မည် / Cancel = ပုံမှန်ထားမည်)`);

  if (!newNote.trim() && !isRisk) {
    delete notesMap[phoneKey];
  } else {
    notesMap[phoneKey] = { note: newNote.trim(), isRisk, updatedAt: Date.now() };
  }
  localStorage.setItem('tm_admin_cust_notes', JSON.stringify(notesMap));
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('admin_customer_notes').set(notesMap).catch(() => {});
  }
  renderAdminCustomers();
};
    // ========================================================
    // 📊 MODERN SALES ANALYTICS ENGINE (CHARTS, FILTERS, KPIs)
    // ========================================================
    var currentAnalyticsDateFilter = 'all';
    var salesTrendChartInstance = null;
    var paymentSplitChartInstance = null;

    function setAnalyticsDateFilter(mode) {
      currentAnalyticsDateFilter = mode;
      ['all', 'today', 'yesterday', '7days', 'month'].forEach(m => {
        const btn = document.getElementById('anFilter_' + m);
        if (btn) btn.classList.toggle('active', m === mode);
      });
      if (mode !== 'custom') {
        const fInp = document.getElementById('anDateFrom');
        const tInp = document.getElementById('anDateTo');
        if (fInp) fInp.value = '';
        if (tInp) tInp.value = '';
      }
      if (typeof renderAnalytics === 'function') renderAnalytics();
    }

    function parseAnalyticsOrderDate(o) {
      if (o.timestamp && !isNaN(Number(o.timestamp))) return new Date(Number(o.timestamp));
      if (o.createdAt && !isNaN(Number(o.createdAt))) return new Date(Number(o.createdAt));
      if (o.date) {
        const parsed = Date.parse(o.date);
        if (!isNaN(parsed)) return new Date(parsed);
        const m = String(o.date).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:.*?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);
        if (m) {
          let day = parseInt(m[1], 10);
          let month = parseInt(m[2], 10) - 1;
          let year = parseInt(m[3], 10);
          let hr = m[4] ? parseInt(m[4], 10) : 0;
          let min = m[5] ? parseInt(m[5], 10) : 0;
          let sec = m[6] ? parseInt(m[6], 10) : 0;
          const ampm = m[7] ? m[7].toUpperCase() : '';
          if (ampm === 'PM' && hr < 12) hr += 12;
          if (ampm === 'AM' && hr === 12) hr = 0;
          return new Date(year, month, day, hr, min, sec);
        }
      }
      return null;
    }

    function renderAnalytics() {
      const searchVal = (document.getElementById('adminAnalyticsSearchInput')?.value || '').toLowerCase().trim();
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const startOfYesterday = startOfToday - 86400000;
      const startOf7Days = startOfToday - (6 * 86400000);
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

      const customFromVal = document.getElementById('anDateFrom')?.value;
      const customToVal = document.getElementById('anDateTo')?.value;
      const customFromTs = customFromVal ? new Date(customFromVal + 'T00:00:00').getTime() : 0;
      const customToTs = customToVal ? new Date(customToVal + 'T23:59:59').getTime() : Infinity;

      let grossSales = 0;
      let refunds = 0;
      let totalDiscounts = 0;
      let totalCost = 0;
      let totalDeliveryFees = 0;
      let activeOrderCount = 0;

      const dailyMap = {};
      const paymentMap = { KBZPay: 0, WavePay: 0, COD: 0, Other: 0 };
      const productSalesMap = {};
      const locationMap = {};

      const validOrders = (orders || []).filter(o => {
        if (!o) return false;
        const dObj = parseAnalyticsOrderDate(o);
        const ts = dObj ? dObj.getTime() : 0;

        if (currentAnalyticsDateFilter === 'today' && ts < startOfToday) return false;
        if (currentAnalyticsDateFilter === 'yesterday' && (ts < startOfYesterday || ts >= startOfToday)) return false;
        if (currentAnalyticsDateFilter === '7days' && ts < startOf7Days) return false;
        if (currentAnalyticsDateFilter === 'month' && ts < startOfMonth) return false;
        if (currentAnalyticsDateFilter === 'custom') {
          if (customFromTs && ts < customFromTs) return false;
          if (customToTs !== Infinity && ts > customToTs) return false;
        }

        if (!searchVal) return true;
        const itemsMatch = Array.isArray(o.items) && o.items.some(i => (i.name || '').toLowerCase().includes(searchVal));
        return (o.id || '').toLowerCase().includes(searchVal) ||
               (o.customer || '').toLowerCase().includes(searchVal) ||
               (o.phone || '').toLowerCase().includes(searchVal) ||
               (o.township || '').toLowerCase().includes(searchVal) ||
               itemsMatch;
      });

      validOrders.forEach(o => {
        const statusStr = String(o.status || '');
        const isCancelled = statusStr.includes('Cancel') || statusStr.includes('Returned') || statusStr.includes('ငြင်းပယ်');
        const orderTotal = Number(o.total) || 0;
        const orderDisc = Number(o.discountAmount || o.discount || 0) || 0;
        const orderDeli = Number(o.deliveryFee || o.deliFee || 0) || 0;

        grossSales += (orderTotal + orderDisc);

        if (isCancelled) {
          refunds += orderTotal;
        } else {
          activeOrderCount++;
          totalDiscounts += orderDisc;
          totalDeliveryFees += orderDeli;

          let orderCost = 0;
          if (Array.isArray(o.items)) {
            o.items.forEach(item => {
              const qty = Number(item.qty) || 1;
              const price = Number(item.price) || 0;
              let itemCost = Number(item.cost) || 0;
              if (!itemCost && Array.isArray(products)) {
                const foundP = products.find(p => p.id === item.id || p.sku === item.sku);
                if (foundP) itemCost = Number(foundP.cost) || 0;
              }
              orderCost += (itemCost * qty);

              const pKey = item.name || 'ပစ္စည်း';
              if (!productSalesMap[pKey]) {
                productSalesMap[pKey] = { name: pKey, qty: 0, revenue: 0, profit: 0 };
              }
              productSalesMap[pKey].qty += qty;
              productSalesMap[pKey].revenue += (price * qty);
              productSalesMap[pKey].profit += ((price - itemCost) * qty);
            });
          }
          totalCost += orderCost;

          // Daily Chart Grouping
          const dObj = parseAnalyticsOrderDate(o);
          const dayLabel = dObj
            ? `${String(dObj.getDate()).padStart(2, '0')}/${String(dObj.getMonth() + 1).padStart(2, '0')}`
            : 'Other';
          if (!dailyMap[dayLabel]) dailyMap[dayLabel] = { sales: 0, profit: 0, sortTs: dObj ? dObj.getTime() : 0 };
          dailyMap[dayLabel].sales += orderTotal;
          dailyMap[dayLabel].profit += Math.max(0, orderTotal - orderDeli - orderCost);

          // Payment Split Grouping
          const payRaw = String(o.payment || '').toLowerCase();
          if (payRaw.includes('kbz') || payRaw.includes('kpay')) paymentMap.KBZPay += orderTotal;
          else if (payRaw.includes('wave')) paymentMap.WavePay += orderTotal;
          else if (payRaw.includes('cod')) paymentMap.COD += orderTotal;
          else paymentMap.Other += orderTotal;

          // Location Grouping
          const locName = (o.township || o.address || 'မဖော်ပြထားပါ').split(',')[0].trim();
          if (!locationMap[locName]) locationMap[locName] = { name: locName, count: 0, amount: 0 };
          locationMap[locName].count += 1;
          locationMap[locName].amount += orderTotal;
        }
      });

      const netSales = Math.max(0, grossSales - refunds - totalDiscounts);
      const netProfit = Math.max(0, netSales - totalDeliveryFees - totalCost);
      const marginPct = netSales > 0 ? ((netProfit / netSales) * 100).toFixed(1) : '0.0';
      const aovVal = activeOrderCount > 0 ? Math.round(netSales / activeOrderCount) : 0;

      // Update KPI Cards
      if (document.getElementById('statGrossSales')) document.getElementById('statGrossSales').textContent = 'Ks ' + grossSales.toLocaleString();
      if (document.getElementById('statOrderCountSub')) document.getElementById('statOrderCountSub').textContent = `အောင်မြင်သောအော်ဒါ ${activeOrderCount} ခု`;
      if (document.getElementById('statNetSales')) document.getElementById('statNetSales').textContent = 'Ks ' + netSales.toLocaleString();
      if (document.getElementById('statDiscRefSub')) document.getElementById('statDiscRefSub').textContent = `လျှော့ငွေ/Cancel: Ks ${(totalDiscounts + refunds).toLocaleString()}`;
      if (document.getElementById('statNetProfit')) document.getElementById('statNetProfit').textContent = 'Ks ' + netProfit.toLocaleString();
      if (document.getElementById('statProfitMarginPct')) document.getElementById('statProfitMarginPct').textContent = `အမြတ်ရာခိုင်နှုန်း (Margin): ${marginPct}%`;
      if (document.getElementById('statAovVal')) document.getElementById('statAovVal').textContent = 'Ks ' + aovVal.toLocaleString();
      if (document.getElementById('statDeliCostSub')) document.getElementById('statDeliCostSub').textContent = `ပို့ဆောင်ခစုစုပေါင်း: Ks ${totalDeliveryFees.toLocaleString()}`;

      if (document.getElementById('statRefunds')) document.getElementById('statRefunds').textContent = 'Ks ' + refunds.toLocaleString();
      if (document.getElementById('statDiscounts')) document.getElementById('statDiscounts').textContent = 'Ks ' + totalDiscounts.toLocaleString();

      // Render Chart.js Graphs
      if (typeof Chart !== 'undefined') {
        // 1. Sales & Profit Trend Line Chart
        const trendCtx = document.getElementById('salesTrendChartCanvas')?.getContext('2d');
        if (trendCtx) {
          if (salesTrendChartInstance) salesTrendChartInstance.destroy();
          const sortedDays = Object.entries(dailyMap).sort((a, b) => a[1].sortTs - b[1].sortTs).slice(-14);
          salesTrendChartInstance = new Chart(trendCtx, {
            type: 'line',
            data: {
              labels: sortedDays.length > 0 ? sortedDays.map(d => d[0]) : ['No Data'],
              datasets: [
                {
                  label: 'ရောင်းရငွေ (Net Sales)',
                  data: sortedDays.length > 0 ? sortedDays.map(d => d[1].sales) : [0],
                  borderColor: '#38bdf8',
                  backgroundColor: 'rgba(56, 189, 248, 0.15)',
                  fill: true,
                  tension: 0.35
                },
                {
                  label: 'အမြတ်ငွေ (Profit)',
                  data: sortedDays.length > 0 ? sortedDays.map(d => d[1].profit) : [0],
                  borderColor: '#00ff88',
                  backgroundColor: 'rgba(0, 255, 136, 0.12)',
                  fill: true,
                  tension: 0.35
                }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 10 } } } },
              scales: {
                x: { ticks: { color: '#94a3b8', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
                y: { ticks: { color: '#94a3b8', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.05)' } }
              }
            }
          });
        }

        // 2. Payment Method Doughnut Chart
        const payCtx = document.getElementById('paymentSplitChartCanvas')?.getContext('2d');
        if (payCtx) {
          if (paymentSplitChartInstance) paymentSplitChartInstance.destroy();
          paymentSplitChartInstance = new Chart(payCtx, {
            type: 'doughnut',
            data: {
              labels: [
                `KBZPay (${paymentMap.KBZPay.toLocaleString()} Ks)`,
                `WavePay (${paymentMap.WavePay.toLocaleString()} Ks)`,
                `COD (${paymentMap.COD.toLocaleString()} Ks)`,
                `Banking/Other (${paymentMap.Other.toLocaleString()} Ks)`
              ],
              datasets: [{
                data: [paymentMap.KBZPay, paymentMap.WavePay, paymentMap.COD, paymentMap.Other],
                backgroundColor: ['#0284c7', '#eab308', '#f97316', '#8b5cf6'],
                borderColor: '#0f172a',
                borderWidth: 2
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'right', labels: { color: '#e2e8f0', font: { size: 10 }, boxWidth: 12 } } }
            }
          });
        }
      }

      // Render Top 5 Selling Products
      const topProdBox = document.getElementById('analyticsTopProductsList');
      if (topProdBox) {
        const topProds = Object.values(productSalesMap).sort((a, b) => b.qty - a.qty).slice(0, 5);
        const maxQty = topProds.length > 0 ? topProds[0].qty : 1;
        topProdBox.innerHTML = topProds.length === 0
          ? '<div style="color:#64748b; font-size:0.74rem; text-align:center; padding:12px;">အရောင်းမှတ်တမ်း မရှိသေးပါ</div>'
          : topProds.map((tp, idx) => `
              <div style="margin-bottom:8px;">
                <div style="display:flex; justify-content:space-between; font-size:0.73rem; color:#fff;">
                  <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:65%;">${idx + 1}. ${tp.name}</span>
                  <span style="color:#00ff88; font-weight:bold;">${tp.qty} ခု (${tp.revenue.toLocaleString()} Ks)</span>
                </div>
                <div class="visual-stat-bar">
                  <div class="visual-stat-fill" style="width:${Math.round((tp.qty / maxQty) * 100)}%;"></div>
                </div>
              </div>
            `).join('');
      }

      // Render Top 5 Locations / Townships
      const topLocBox = document.getElementById('analyticsTopLocationsList');
      if (topLocBox) {
        const topLocs = Object.values(locationMap).sort((a, b) => b.amount - a.amount).slice(0, 5);
        const maxAmt = topLocs.length > 0 ? topLocs[0].amount : 1;
        topLocBox.innerHTML = topLocs.length === 0
          ? '<div style="color:#64748b; font-size:0.74rem; text-align:center; padding:12px;">ဒေသအချက်အလက် မရှိသေးပါ</div>'
          : topLocs.map((loc, idx) => `
              <div style="margin-bottom:8px;">
                <div style="display:flex; justify-content:space-between; font-size:0.73rem; color:#fff;">
                  <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:60%;">${idx + 1}. ${loc.name}</span>
                  <span style="color:#fbbf24; font-weight:bold;">${loc.count} ကြိမ် (${loc.amount.toLocaleString()} Ks)</span>
                </div>
                <div class="visual-stat-bar">
                  <div class="visual-stat-fill" style="width:${Math.round((loc.amount / maxAmt) * 100)}%; background:linear-gradient(90deg, #f59e0b, #fbbf24);"></div>
                </div>
              </div>
            `).join('');
      }

      // Render Recent Orders Breakdown (Modern Top-5 Preview + Smart Auto-Expand + Badges + Copy ID)
  const breakdownBox = document.getElementById('analyticsOrdersBreakdown');
  if (breakdownBox) {
    if (!document.getElementById('tmAnOrdersModernStyle')) {
      const st = document.createElement('style');
      st.id = 'tmAnOrdersModernStyle';
      st.textContent = `
        .tm-an-order-row {
          display: flex; justify-content: space-between; align-items: center; gap: 10px;
          padding: 9px 12px; margin-bottom: 6px; border-radius: 10px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.07);
          transition: all 0.18s ease;
        }
        .tm-an-order-row:hover {
          background: rgba(212, 175, 55, 0.08);
          border-color: rgba(212, 175, 55, 0.45);
          transform: translateY(-1px);
        }
        .tm-an-order-id {
          font-weight: 700; color: #f8fafc; cursor: pointer;
          padding: 2px 6px; border-radius: 6px; background: rgba(255,255,255,0.06);
          transition: background 0.15s;
        }
        .tm-an-order-id:hover { background: rgba(212, 175, 55, 0.25); color: #fde047; }
        .tm-an-pay-badge {
          display: inline-block; font-size: 0.67rem; font-weight: 700;
          padding: 2px 8px; border-radius: 999px; letter-spacing: 0.2px;
        }
        .tm-an-scroll-box {
          max-height: 360px; overflow-y: auto; padding-right: 4px;
        }
        .tm-an-scroll-box::-webkit-scrollbar { width: 5px; }
        .tm-an-scroll-box::-webkit-scrollbar-thumb {
          background: rgba(212, 175, 55, 0.35); border-radius: 999px;
        }
      `;
      document.head.appendChild(st);
    }

    window._tmCopyAnOrderId = function(id) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(id).catch(() => {});
      }
      if (typeof showToast === 'function') showToast(`📋 Order ID (${id}) ကို Copy ကူးပြီးပါပြီ`);
      else if (typeof showClipboardToast === 'function') showClipboardToast(`📋 ${id} Copy ကူးပြီးပါပြီ`);
    };

    const getPayBadgeStyle = (payRaw) => {
      const p = String(payRaw || 'COD').toLowerCase();
      if (p.includes('kbz') || p.includes('kpay')) return 'background:rgba(59,130,246,0.18); color:#60a5fa; border:1px solid rgba(59,130,246,0.4);';
      if (p.includes('wave')) return 'background:rgba(234,179,8,0.18); color:#facc15; border:1px solid rgba(234,179,8,0.4);';
      if (p.includes('cod') || p.includes('cash')) return 'background:rgba(249,115,22,0.18); color:#fb923c; border:1px solid rgba(249,115,22,0.4);';
      return 'background:rgba(168,85,247,0.18); color:#c084fc; border:1px solid rgba(168,85,247,0.4);';
    };

    const isSearching = Boolean(searchVal && searchVal.length > 0);
    const isExpanded = isSearching || Boolean(window._tmAnOrdersExpanded);
    const currentLimit = isExpanded ? (window._tmAnOrdersLimit || 20) : 5;
    const shownOrders = validOrders.slice(0, currentLimit);
    const remainingCount = Math.max(0, validOrders.length - shownOrders.length);

    window._tmToggleAnOrders = function(expand) {
      window._tmAnOrdersExpanded = expand;
      window._tmAnOrdersLimit = expand ? 20 : 5;
      if (typeof renderAnalytics === 'function') renderAnalytics();
    };
    window._tmLoadMoreAnOrders = function() {
      window._tmAnOrdersExpanded = true;
      window._tmAnOrdersLimit = (window._tmAnOrdersLimit || 20) + 20;
      if (typeof renderAnalytics === 'function') renderAnalytics();
    };

    breakdownBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
        <div style="font-size:0.82rem; color:var(--gold); font-weight:700;">
          📋 စစ်ထုတ်ထားသော အော်ဒါစာရင်း (${validOrders.length} ခု | အရင်းစုစုပေါင်း: ${totalCost.toLocaleString()} Ks)
          ${isSearching ? '<span style="margin-left:6px; font-size:0.7rem; color:#38bdf8;">(Search Auto-Expanded)</span>' : ''}
        </div>
        ${(!isSearching && validOrders.length > 5) ? `
          <button type="button" onclick="window._tmToggleAnOrders(${!isExpanded})" style="
            background: rgba(212,175,55,0.12); color: #fde047;
            border: 1px solid rgba(212,175,55,0.35); border-radius: 999px;
            padding: 4px 12px; font-size: 0.72rem; font-weight: 600; cursor: pointer;">
            ${isExpanded ? '▲ ၅ ခုသာ ပြန်ပြမည်' : `▼ အားလုံးကြည့်မည် (${validOrders.length} ခု)`}
          </button>
        ` : ''}
      </div>

      <div class="${isExpanded ? 'tm-an-scroll-box' : ''}">
        ${shownOrders.length === 0 ? `
          <div style="text-align:center; padding:18px; color:#94a3b8; font-size:0.78rem;">
            ကိုက်ညီသော အော်ဒါမတွေ့ရှိပါ
          </div>
        ` : shownOrders.map((o, idx) => {
          if (typeof window.renderSalesAnalyticsPro === 'function') { try { window.renderSalesAnalyticsPro(); } catch(_) {} }
          if (typeof window.renderSupplierSalesAnalyticsCard === 'function' && !window._tlmAnSupRendered) { window._tlmAnSupRendered = true; setTimeout(() => { window._tlmAnSupRendered = false; window.renderSupplierSalesAnalyticsCard(validOrders); }, 20); }
          const payLabel = o.payment || o.paymentMethod || 'COD';
          const anRowNum = validOrders.length - idx;
          return `
            <div class="tm-an-order-row">
              <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px; font-size:0.76rem;">
                <span style="background:rgba(212,175,55,0.16); border:1px solid rgba(212,175,55,0.45); color:#fde047; font-size:0.68rem; font-weight:800; padding:2px 6px; border-radius:5px;">#${anRowNum}</span>
                <span class="tm-an-order-id" title="နှိပ်ပြီး Copy ကူးရန်" onclick="window._tmCopyAnOrderId('${String(o.id || '').replace(/'/g, '')}')">
                  ${o.id || '-'}
                </span>
                <span style="color:#e2e8f0; font-weight:500;">${o.customer || '-'}</span>
                <span class="tm-an-pay-badge" style="${getPayBadgeStyle(payLabel)}">${payLabel}</span>
              </div>
              <div style="color:#00ff88; font-weight:700; font-size:0.8rem; white-space:nowrap;">
                ${Number(o.total || 0).toLocaleString()} Ks
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${(isExpanded && remainingCount > 0) ? `
        <button type="button" onclick="window._tmLoadMoreAnOrders()" style="
          width: 100%; margin-top: 8px; padding: 8px; border-radius: 10px;
          background: rgba(255,255,255,0.04); border: 1px dashed rgba(212,175,55,0.4);
          color: #fde047; font-size: 0.75rem; font-weight: 600; cursor: pointer;">
          ➕ နောက်ထပ် ၂၀ ခု ထပ်ကြည့်မည် (ကျန် ${remainingCount} ခု)
        </button>
      ` : ''}
    `;
  }
    }
    // ========================================================
    // 🛍 CUSTOM MINIMUM ORDER PRESETS & STOCK VISIBILITY LOGIC
    // ========================================================
    var minOrderPresets = [0, 10000, 20000, 30000];
    try {
      const savedPresets = JSON.parse(localStorage.getItem('tm_min_order_presets'));
      if (Array.isArray(savedPresets) && savedPresets.length > 0) {
        minOrderPresets = savedPresets;
      }
    } catch(e) {}

    function renderMinOrderPresetButtons() {
      const box = document.getElementById('minOrderPresetsContainer');
      if (!box) return;
      const curVal = Number(document.getElementById('cfgMinOrderAmount')?.value || botConfig.minOrderAmount || 0);

      box.innerHTML = minOrderPresets.map((amt, idx) => {
        const isSelected = curVal === amt;
        const label = amt === 0 ? '0 (မကန့်သတ်)' : amt.toLocaleString() + ' Ks';
        return `
          <span style="display:inline-flex; align-items:center; gap:4px; background:${isSelected ? 'rgba(0,255,136,0.18)' : 'rgba(255,255,255,0.07)'}; border:1px solid ${isSelected ? '#00ff88' : '#475569'}; color:${isSelected ? '#00ff88' : '#e2e8f0'}; font-size:10.5px; padding:3px 7px; border-radius:5px; cursor:pointer; font-weight:${isSelected ? '700' : '500'};" onclick="selectMinOrderPreset(${amt})">
            ${label}
            ${amt !== 0 ? `<i class="fas fa-times" onclick="deleteMinOrderPreset(event, ${idx})" style="color:#f87171; font-size:9px; margin-left:2px; padding:1px 2px;" title="ခလုတ်ဖျက်မည်"></i>` : ''}
          </span>
        `;
      }).join('');
    }

    function selectMinOrderPreset(amt) {
      const inp = document.getElementById('cfgMinOrderAmount');
      if (inp) inp.value = amt;
      renderMinOrderPresetButtons();
    }

    function addMinOrderPresetButton() {
      const inp = document.getElementById('newMinOrderPresetInput');
      const val = Number(inp?.value);
      if (isNaN(val) || val <= 0) {
        return alert('ကျေးဇူးပြု၍ မှန်ကန်သော ငွေပမာဏ ရိုက်ထည့်ပေးပါခင်ဗျာ');
      }
      if (minOrderPresets.includes(val)) {
        selectMinOrderPreset(val);
        if (inp) inp.value = '';
        return;
      }
      minOrderPresets.push(val);
      minOrderPresets.sort((a, b) => a - b);
      localStorage.setItem('tm_min_order_presets', JSON.stringify(minOrderPresets));
      if (typeof fbDb !== 'undefined') {
        fbDb.ref('shop_min_order_presets').set(minOrderPresets);
      }
      selectMinOrderPreset(val);
      if (inp) inp.value = '';
    }

    function deleteMinOrderPreset(event, idx) {
      if (event) event.stopPropagation();
      minOrderPresets.splice(idx, 1);
      localStorage.setItem('tm_min_order_presets', JSON.stringify(minOrderPresets));
      if (typeof fbDb !== 'undefined') {
        fbDb.ref('shop_min_order_presets').set(minOrderPresets);
      }
      renderMinOrderPresetButtons();
    }

    function saveStockAndMinOrderQuickSettings() {
      const mode = document.getElementById('cfgStockOutMode')?.value || 'hide';
      const minAmt = Number(document.getElementById('cfgMinOrderAmount')?.value) || 0;
      const lowThreshold = Number(document.getElementById('cfgLowStockAlertThreshold')?.value) || 3;

      botConfig.stockOutMode = mode;
      botConfig.autoHideOutOfStock = (mode === 'hide');
      botConfig.minOrderAmount = minAmt;
      botConfig.lowStockThreshold = lowThreshold;

      localStorage.setItem('tm_bot_config', JSON.stringify(botConfig));
      if (typeof fbDb !== 'undefined') {
        fbDb.ref('shop_stock_config').set({
          stockOutMode: mode,
          autoHideOutOfStock: (mode === 'hide'),
          minOrderAmount: minAmt
        });
      }
      renderMinOrderPresetButtons();
      if (typeof renderCatalog === 'function') renderCatalog();
      alert('✅ Stock ပြသမှုစနစ်နှင့် အနည်းဆုံးမှာယူငွေ သတ်မှတ်ချက်ကို သိမ်းဆည်းပြီးပါပြီ!');
    }

    // UI ကို botConfig တန်ဖိုးများနှင့် တိုက်ရိုက် ချိတ်ဆက်ပြသပေးခြင်း
    function syncStockAndMinOrderUI() {
      const modeSel = document.getElementById('cfgStockOutMode');
      if (modeSel) {
        modeSel.value = botConfig.stockOutMode || (botConfig.autoHideOutOfStock ? 'hide' : 'bottom');
      }
      const minInp = document.getElementById('cfgMinOrderAmount');
      if (minInp) {
        minInp.value = botConfig.minOrderAmount || 0;
      }
      renderMinOrderPresetButtons();
    }

    syncStockAndMinOrderUI();

    // Clear Data လုပ်ပြီး ပြန်ဝင်ချိန်တွင် Firebase Cloud မှ ဒေတာများကို ချက်ချင်း ပြန်ဆွဲယူခြင်း
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_stock_config').on('value', snap => {
        const val = snap.val();
        if (val) {
          botConfig = Object.assign({}, botConfig, val);
          localStorage.setItem('tm_bot_config', JSON.stringify(botConfig));
          syncStockAndMinOrderUI();
          if (typeof renderCatalog === 'function') renderCatalog();
        }
      });

      fbDb.ref('shop_min_order_presets').on('value', snap => {
        const val = snap.val();
        if (Array.isArray(val) && val.length > 0) {
          minOrderPresets = val;
          localStorage.setItem('tm_min_order_presets', JSON.stringify(minOrderPresets));
          renderMinOrderPresetButtons();
        }
      });
    }

    function loadCentralSettings() {
      document.getElementById('cfgTgBotToken').value = botConfig.tgToken || '';
      document.getElementById('cfgTgChatId').value = botConfig.tgChatId || '';
      document.getElementById('cfgImgbbApiKey').value = botConfig.imgbbKey || '';
      document.getElementById('cfgOwnerPhone').value = botConfig.ownerPhone || '09000000000';
      document.getElementById('cfgKpayPhone').value = botConfig.kpayPhone || '09000000000';
      document.getElementById('cfgKpayName').value = botConfig.kpayName || 'TEST ONLY - DO NOT PAY';
      document.getElementById('cfgWavePhone').value = botConfig.wavePhone || '09000000000';
      document.getElementById('cfgWaveName').value = botConfig.waveName || 'TEST ONLY - DO NOT PAY';
      document.getElementById('cfgPromoText').value = botConfig.promoText || '';
      document.getElementById('cfgPromoEnable').checked = !!botConfig.promoEnable;
      const minInp = document.getElementById('cfgMinOrderAmount');
      if (minInp) minInp.value = botConfig.minOrderAmount || 0;
      const nTitle = document.getElementById('cfgNewsTitle'); if (nTitle) nTitle.value = botConfig.newsTitle || '';
      const nBody = document.getElementById('cfgNewsBody'); if (nBody) nBody.value = botConfig.newsBody || '';
      const nEn = document.getElementById('cfgNewsEnable'); if (nEn) nEn.checked = !!botConfig.newsEnable;
      const autoHideBox = document.getElementById('cfgAutoHideOutOfStock');
      if (autoHideBox) autoHideBox.checked = botConfig.autoHideOutOfStock !== false;
      if (typeof syncStockAndMinOrderUI === 'function') syncStockAndMinOrderUI();
    }

    // ==========================================
    // 🎁 DYNAMIC FOC & GIFT CAMPAIGN MANAGEMENT (BUG-FREE & AUTO-SYNC)
    // ==========================================
    var focConfig = {
      enabled: false,
      mode: 'auto', // 'auto' သို့မဟုတ် 'choice'
      minAmount: 0,
      tier2Amount: 0,
      title: 'အထူးလက်ဆောင်',
      selectedGifts: [] // [{ id, name, sku, image, price, tier }]
    };
    var currentCustomerSelectedFocGift = null;

  
    // ၁။ Firebase & LocalStorage မှ FOC Settings ဖတ်ယူခြင်း (အမှားကင်းစင်သော Auto-Sync)
    function initFocSettingsListener() {
  // ၁။ ဖုန်း LocalStorage မှ အရင်ဆုံး ဖတ်ယူပြသပေးခြင်း
  try {
    const localFoc = JSON.parse(localStorage.getItem('tm_foc_config'));
    if (localFoc && Array.isArray(localFoc.selectedGifts)) {
      focConfig = Object.assign(focConfig, localFoc);
      updateFocAdminUI();
      if (typeof renderCheckoutFocSection === 'function') renderCheckoutFocSection();
    }
  } catch(e) {
    console.warn('FOC LocalStorage Load Note:', e);
  }

  // ၂။ Firebase Realtime Cloud Listener
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('foc_campaign_settings').on('value', snap => {
      const val = snap.val();
      if (val) {
        // Firebase ထဲတွင် selectedGifts ရှိမှသာ အစားထိုးမည် (Data အလွတ်များ override မဖြစ်စေရန်)
        if (Array.isArray(val.selectedGifts) && val.selectedGifts.length > 0) {
          focConfig = Object.assign(focConfig, val);
        } else {
          // Cloud တွင် အလွတ်ဖြစ်နေပါက settings အထွေထွေကိုသာ sync လုပ်ပြီး gifts များကို ထိန်းသိမ်းမည်
          focConfig.enabled = val.enabled;
          focConfig.mode = val.mode;
          focConfig.minAmount = val.minAmount;
          focConfig.tier2Amount = val.tier2Amount;
          focConfig.title = val.title;
        }

        localStorage.setItem('tm_foc_config', JSON.stringify(focConfig));
        updateFocAdminUI();
        if (typeof renderAdminDeliverySettings === 'function') renderAdminDeliverySettings();
    
        if (typeof renderCheckoutFocSection === 'function') renderCheckoutFocSection();
      }
    });
  }
}

    // ၂။ Admin UI သို့ FOC အချက်အလက်များ ဖြည့်ပေးခြင်း
    function updateFocAdminUI() {
      const chk = document.getElementById('cfgFocEnabled');
      const lbl = document.getElementById('cfgFocStatusLabel');
      const mode = document.getElementById('cfgFocMode');
      const minAmt = document.getElementById('cfgFocMinAmount');
      const t2 = document.getElementById('cfgFocTier2Amount');
      const title = document.getElementById('cfgFocTitle');

      if (chk) chk.checked = !!focConfig.enabled;
      if (lbl) {
        lbl.textContent = focConfig.enabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
        lbl.style.color = focConfig.enabled ? '#10b981' : '#ef4444';
      }
      if (mode) mode.value = focConfig.mode || 'auto';
      if (minAmt) minAmt.value = focConfig.minAmount || '';
      if (t2) t2.value = focConfig.tier2Amount || '';
      if (title) title.value = focConfig.title || '';

      populateFocProductDropdown();
      renderFocSelectedGiftChips();
    }

    // ၃။ Admin Dropdown ထဲသို့ ပစ္စည်းစာရင်း ထည့်ပေးခြင်း
    function populateFocProductDropdown() {
      const sel = document.getElementById('cfgFocProductSelect');
      if (!sel) return;
      if (!Array.isArray(products) || products.length === 0) {
        sel.innerHTML = '<option value="">-- ကုန်ပစ္စည်းစာရင်း တင်နေပါသည်... --</option>';
        return;
      }
      sel.innerHTML = '<option value="">-- ကုန်ပစ္စည်းစာရင်းမှ လက်ဆောင်ပစ္စည်းရွေးပါ --</option>' +
        products.map(p => `<option value="${p.id}">📦 ${p.name} (လက်ကျန်: ${p.stock !== undefined ? p.stock : 0})</option>`).join('');
    }

    // ၄။ Dropdown မှ ပစ္စည်းကို လက်ဆောင်စာရင်းထဲ ထည့်ခြင်း (Auto-Save အပြည့်အစုံ)
    function addFocGiftItem() {
  const sel = document.getElementById('cfgFocProductSelect');
  if (!sel || !sel.value) {
    alert('လက်ဆောင်ပေးမည့် ပစ္စည်းကို အရင်ရွေးချယ်ပေးပါ');
    return;
  }
  const prodId = sel.value;
  const prod = products.find(p => p.id === prodId);
  if (!prod) return;

  if (!Array.isArray(focConfig.selectedGifts)) focConfig.selectedGifts = [];
  if (focConfig.selectedGifts.some(g => g.id === prodId)) {
    alert('ဤပစ္စည်းသည် လက်ဆောင်စာရင်းထဲတွင် ထည့်ပြီးသားဖြစ်ပါသည်');
    return;
  }

  // ပုံ URL သေချာတိကျစွာ ဆွဲယူသိမ်းဆည်းခြင်း
  let itemImg = 'logo.png';
  if (Array.isArray(prod.images) && prod.images.length > 0 && prod.images[0]) {
    itemImg = prod.images[0];
  } else if (prod.image) {
    itemImg = prod.image;
  }

  const newGift = {
    id: prod.id,
    name: prod.name,
    sku: prod.sku || '',
    image: itemImg,
    price: 0,
    tier: 1
  };

      focConfig.selectedGifts.push(newGift);
      renderFocSelectedGiftChips();
      sel.value = '';

      // LocalStorage ထဲ အရင်သိမ်းမည်
      localStorage.setItem('tm_foc_config', JSON.stringify(focConfig));

      // Firebase Cloud ပေါ်သို့ ချက်ချင်း Auto Sync သိမ်းဆည်းမည် (Refresh ပြုလုပ်ပါက မပျောက်စေရန်)
      if (typeof fbDb !== 'undefined') {
        (typeof database !== 'undefined' ? database : fbDb).ref('foc_campaign_settings').set(focConfig).catch(err => {
          console.warn('FOC Sync Error:', err);
        });
      }
    }

    // ၅။ သီးသန့်လက်ဆောင် (Custom Gift With Photo) ထည့်သွင်းခြင်း (Auto-Save ပါဝင်)
    async function addCustomManualFocGiftWithMedia() {
      const name = (document.getElementById('customFocGiftName')?.value || '').trim();
      const tier = Number(document.getElementById('customFocGiftTier')?.value) || 1;
      const urlInput = (document.getElementById('customFocGiftUrl')?.value || '').trim();
      const file = document.getElementById('customFocGiftFile')?.files[0];
      const btn = document.getElementById('btnAddCustomFocGift');

      if (!name) return alert('ကျေးဇူးပြု၍ လက်ဆောင်အမည် ရိုက်ထည့်ပါခင်ဗျာ');

      if (btn) { btn.disabled = true; btn.innerText = 'ပုံတင်နေပါသည်...'; }

      let finalImg = urlInput || 'logo.png';
      if (file && typeof uploadToImgBB === 'function') {
        const uploaded = await uploadToImgBB(file);
        if (uploaded) finalImg = uploaded;
      }

      if (!Array.isArray(focConfig.selectedGifts)) focConfig.selectedGifts = [];
      focConfig.selectedGifts.push({
        id: 'gift_custom_' + Date.now(),
        name: name,
        sku: 'CUSTOM-GIFT',
        image: finalImg,
        price: 0,
        tier: tier,
        isManualGift: true
      });

      renderFocSelectedGiftChips();

      if (document.getElementById('customFocGiftName')) document.getElementById('customFocGiftName').value = '';
      if (document.getElementById('customFocGiftUrl')) document.getElementById('customFocGiftUrl').value = '';
      if (document.getElementById('customFocGiftFile')) document.getElementById('customFocGiftFile').value = '';
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-gift"></i> သီးသန့်လက်ဆောင်ပစ္စည်း ထည့်သွင်းမည်'; }

      localStorage.setItem('tm_foc_config', JSON.stringify(focConfig));
      if (typeof fbDb !== 'undefined') {
        (typeof database !== 'undefined' ? database : fbDb).ref('foc_campaign_settings').set(focConfig);
      }
      alert('သီးသန့်လက်ဆောင်ပစ္စည်းကို အောင်မြင်စွာ ထည့်သွင်းသိမ်းဆည်းပြီးပါပြီ!');
    }

    // ၆။ လက်ဆောင်စာရင်းမှ ပစ္စည်းပြန်ဖျက်ခြင်း (Auto-Save ပါဝင်)
    function removeFocGiftItem(prodId) {
      if (!Array.isArray(focConfig.selectedGifts)) return;
      focConfig.selectedGifts = focConfig.selectedGifts.filter(g => g.id !== prodId);
      renderFocSelectedGiftChips();

      localStorage.setItem('tm_foc_config', JSON.stringify(focConfig));
      if (typeof fbDb !== 'undefined') {
        (typeof database !== 'undefined' ? database : fbDb).ref('foc_campaign_settings').set(focConfig);
      }
    }

    // ၇။ ရွေးထားသော လက်ဆောင် Chips လေးများ ပြသခြင်း (အမြဲတမ်း ပေါ်စေမည့် ကုဒ်)
    function renderFocSelectedGiftChips() {
      const box = document.getElementById('cfgFocSelectedItemsContainer');
      if (!box) return;

      // focConfig ထဲတွင် မရှိသေးပါက LocalStorage မှ အရင်ဆွဲယူခြင်း
      if (!focConfig.selectedGifts || focConfig.selectedGifts.length === 0) {
        try {
          const saved = JSON.parse(localStorage.getItem('tm_foc_config'));
          if (saved && Array.isArray(saved.selectedGifts) && saved.selectedGifts.length > 0) {
            focConfig.selectedGifts = saved.selectedGifts;
          }
        } catch(e) {}
      }

      if (!Array.isArray(focConfig.selectedGifts) || focConfig.selectedGifts.length === 0) {
        box.innerHTML = '<span style="color:#64748b; font-size:0.75rem;">လက်ဆောင်ပစ္စည်း မရွေးရသေးပါ</span>';
        return;
      }

      box.innerHTML = focConfig.selectedGifts.map(g => `
        <div style="display:flex; align-items:center; justify-content:space-between; background:rgba(212,175,55,0.18); border:1.5px solid var(--gold); border-radius:8px; padding:6px 10px; margin:3px 0; color:#fff; width:100%;">
          <div style="display:flex; align-items:center; gap:8px;">
            <img src="${g.image || 'logo.png'}" style="width:28px; height:28px; border-radius:4px; object-fit:cover;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.png';}else{this.onerror=null;}">
            <span style="font-size:0.78rem; font-weight:600;">🎁 ${g.name} ${g.tier === 2 ? '<b style="color:#38bdf8;">(Tier 2)</b>' : ''}</span>
          </div>
          <button type="button" onclick="removeFocGiftItem('${g.id}')" style="background:#ef4444; border:none; color:#fff; font-weight:bold; cursor:pointer; font-size:0.75rem; padding:3px 8px; border-radius:4px;">
            <i class="fas fa-trash"></i> ဖျက်မည်
          </button>
        </div>
      `).join('');
    }

    // ၈။ FOC ဖွင့်/ပိတ် Toggle
    function toggleFocCampaignState(enabled) {
      focConfig.enabled = enabled;
      const lbl = document.getElementById('cfgFocStatusLabel');
      if (lbl) {
        lbl.textContent = enabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
        lbl.style.color = enabled ? '#10b981' : '#ef4444';
      }
    }

    function handleCustomerFocSelection(giftId) {
      if (!focConfig || !Array.isArray(focConfig.selectedGifts)) return;
      const found = focConfig.selectedGifts.find(g => g.id === giftId);
      if (found) currentCustomerSelectedFocGift = found;
    }

    function uploadToImgBB(file) {
  return new Promise(async (resolve) => {
    if (!file) return resolve('');
    try {
      let base64Data = '';
      if (typeof window.compressImageFile === 'function') {
        base64Data = await window.compressImageFile(file, 1280, 0.8);
      } else {
        base64Data = await new Promise((res) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result || '');
          reader.onerror = () => res('');
          reader.readAsDataURL(file);
        });
      }
      if (!base64Data) return resolve('');
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Data })
      });
      const result = await res.json();
      resolve(result.url || '');
    } catch (err) {
      console.error('Upload error:', err);
      resolve('');
    }
  });
}

    
    // --- CATEGORY SLUG MAPPING (CLEAN & SHORT URLS) ---
    function isProductPromo(p) {
      if (!p) return false;
      const hasOrig = Number(p.originalPrice) > Number(p.price);
      const hasReason = p.discountReason && p.discountReason.trim() !== '';
      const isMarked = p.isPromo === true;
      const isFlash = typeof flashSales !== 'undefined' && flashSales[p.id];
      const hasCat = Array.isArray(p.categories) && p.categories.some(c => String(c).toLowerCase().includes('promo') || String(c).includes('ပရိုမိုးရှင်း'));
      return hasOrig || hasReason || isMarked || isFlash || hasCat;
    }

    const CATEGORY_SLUGS = {
      'all': 'All',
      'promotion': 'Promotion',
      'promo': 'Promotion',
      'deals': 'Promotion',
      'hot': 'Promotion',
      'vibrator': 'တုန်စက်',
      'dildo': 'ကျားတု',
      'lube': 'ချောဆီ',
      'lubricant': 'ချောဆီ',
      'masturbator': 'မတု',
      'pump': 'ကြီးရှည်ကျင့်ပြောင်း',
      'condom': 'စီလီကွန်အစွပ်',
      'sleeve': 'စီလီကွန်အစွပ်',
      'bdsm': 'BDSM ပစ္စည်းများ',
      'anal': 'နောက်ပေါက်သုံးပစ္စည်း',
      'delay': 'ကြာဆေး',
      'enlarge': 'ကြီးဆေး',
      'female': 'အမျိုးသမီးသုံးဖီးဆေး',
      'ring': 'သုတ်ထိန်းကွင်း'
    };

    function getSlugForCategory(catName) {
      for (const [slug, name] of Object.entries(CATEGORY_SLUGS)) {
        if (name === catName) return slug;
      }
      return encodeURIComponent(catName);
    }

    function getCategoryFromSlugOrText(val) {
      if (!val) return 'All';
      const cleanVal = val.toLowerCase().trim();
      if (CATEGORY_SLUGS[cleanVal]) return CATEGORY_SLUGS[cleanVal];
      // Check exact match in categories array
      const exact = categories.find(c => c.toLowerCase() === cleanVal || c === val);
      return exact || 'All';
    }

    // (copyTextToClipboard & fallbackCopyText defined below)

    // --- CATEGORY SELECTION & SHARING ---
    function selectCategoryByName(catName, updateUrl = true) {
      const __tlmPrevCategory = selectedCategory;
      selectedCategory = catName;
      renderCategoryUI();
      renderAdminCategoryChips();
      if (typeof renderAdminColorInputs === "function") renderAdminColorInputs();
      if (typeof renderAdminImageInputs === 'function') renderAdminImageInputs();
      renderCatalog();

      if (updateUrl) {
        const slug = getSlugForCategory(catName);
        const newUrl = (catName === 'All') 
          ? window.location.pathname 
          : window.location.pathname + '?cat=' + slug;
        window.history.replaceState({ cat: catName }, '', newUrl);
      }

      // Smooth scroll the category bar so active item is centered
      setTimeout(() => {
        const activeBtn = document.querySelector('.cat-pill-btn.active');
        if (activeBtn) {
          activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }, 100);
      if (typeof window.__tlmAfterCategory === 'function') {
        window.__tlmAfterCategory(__tlmPrevCategory, catName, updateUrl);
      }
    }

    function copyCategoryLink(event, catName) {
  if (event) event.stopPropagation();
  const slug = getSlugForCategory(catName);
  const url = (catName === 'All')
    ? `${window.location.origin}/`
    : `${window.location.origin}/api/share?cat=${encodeURIComponent(slug)}&v=5`;
  copyTextToClipboard(url, `[${catName}] Link ကူးယူပြီးပါပြီ! Viber/Messenger တွင် ပို့နိုင်ပါပြီ`);
}
function copyProductLink(productId) {
  const p = products.find(x => x.id === productId);
  if (!p) return;
  const key = p.sku ? encodeURIComponent(p.sku) : p.id;
  const url = `${window.location.origin}/api/share?product=${encodeURIComponent(key)}`;
  copyTextToClipboard(url, `"${p.name.substring(0, 20)}..." Link ကူးယူပြီးပါပြီ!`);
}

    function getCategoryMetaInfo(catName) {
      const visibleProds = (products || []).filter(p => p && !p.isHidden);
      const matched = visibleProds.filter(p => {
        const pCats = Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : (p.category ? [p.category] : []);
        return pCats.includes(catName) || (p.category && p.category.includes(catName));
      });
      const inStockFirst = matched.find(p => Number(p.stock !== undefined ? p.stock : 0) > 0) || matched[0];
      const autoImg = inStockFirst
        ? ((Array.isArray(inStockFirst.images) && inStockFirst.images[0]) || inStockFirst.image || '/original/logo.png')
        : '/original/logo.png';
      return { count: matched.length, img: autoImg };
    }

    function renderCategoryUI() {
      const cont = document.getElementById('categoryContainer');
      if (cont) {
        const visibleProds = (products || []).filter(p => p && !p.isHidden);
        const totalCount = visibleProds.length;
        const promoCount = visibleProds.filter(p => isProductPromo(p)).length;
        const isAllActive = selectedCategory === 'All';
        const isPromoActive = selectedCategory === 'Promotion';

        const allItemHtml = `
          <div class="story-cat-item ${isAllActive ? 'active' : ''}" onclick="selectCategoryByName('All')">
            <div class="story-ring-outer">
              <div class="story-ring-inner">
                <div class="story-ring-icon">✨</div>
              </div>
              <span class="story-count-badge">${totalCount}</span>
            </div>
            <span class="story-cat-label">အားလုံး</span>
          </div>
        `;

        const promoItemHtml = `
          <div class="story-cat-item promo-ring ${isPromoActive ? 'active' : ''}" onclick="selectCategoryByName('Promotion')">
            <div class="story-ring-outer">
              <div class="story-ring-inner">
                <div class="story-ring-icon">🔥</div>
              </div>
              ${promoCount > 0 ? `<span class="story-count-badge">${promoCount}</span>` : ''}
            </div>
            <span class="story-cat-label">ပရိုမိုးရှင်း</span>
          </div>
        `;

        const catItemsHtml = (categories || []).map(c => {
          const isActive = selectedCategory === c;
          const safeCat = String(c).replace(/'/g, "\\'");
          const meta = getCategoryMetaInfo(c);
          return `
            <div class="story-cat-item ${isActive ? 'active' : ''}" onclick="selectCategoryByName('${safeCat}')">
              <div class="story-ring-outer">
                <div class="story-ring-inner">
                  <img class="story-ring-img" src="${meta.img}" alt="${c}" loading="lazy" decoding="async" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/original/logo.webp';}else{this.onerror=null;}">
                </div>
                ${meta.count > 0 ? `<span class="story-count-badge">${meta.count}</span>` : ''}
              </div>
              <span class="story-cat-label">${c}</span>
            </div>
          `;
        }).join('');

        cont.innerHTML = allItemHtml + promoItemHtml + catItemsHtml;
      }
      renderAdminCategoryChips();
      updateAdminPromoCountBadge();
      syncSearchCategoryDropdown();
    }

    function syncSearchCategoryDropdown() {
  const sel = document.getElementById('searchCategoryFilterSelect');
  if (sel && Array.isArray(categories)) {
    sel.innerHTML = '<option value="All">အမျိုးအစား အားလုံး</option>' +
      categories.map(c => `<option value="${c}" ${selectedCategory === c ? 'selected' : ''}>${c}</option>`).join('');
  }

  // Admin Dashboard Search Bar အတွက် Category စာရင်း ဖြည့်ပေးခြင်း
  const adminSel = document.getElementById('adminProductCategoryFilterSelect');
  if (adminSel && Array.isArray(categories)) {
    const curAdminVal = adminSel.value || 'All';
    adminSel.innerHTML = '<option value="All">အမျိုးအစား အားလုံး</option>' +
      categories.map(c => `<option value="${c}" ${curAdminVal === c ? 'selected' : ''}>${c}</option>`).join('');
  }
}
    function handleSearchCategoryDropdownChange(catName) {
      selectCategoryByName(catName);
    }
    function updateAdminPromoCountBadge() {
      const bAll = document.getElementById('adminAllCountBadge');
      const bIn = document.getElementById('adminInStockCountBadge');
      const bOut = document.getElementById('adminOutStockCountBadge');
      const bPromo = document.getElementById('adminPromoCountBadge');

      const allList = products || [];
      const totalCount = allList.length;
      let inCount = 0, outCount = 0, promoCount = 0;

      allList.forEach(p => {
        const stockNum = Number(p.stock !== undefined ? p.stock : 0);
        if (stockNum <= 0 || p.isHidden) outCount++;
        else inCount++;
        if (isProductPromo(p)) promoCount++;
      });

      if (bAll) bAll.innerText = totalCount;
      if (bIn) bIn.innerText = inCount;
      if (bOut) bOut.innerText = outCount;
      if (bPromo) bPromo.innerText = promoCount;
    }

    function handleSearch() { renderCatalog(); }

    window.addEventListener('DOMContentLoaded', () => {
      // --- DEEP LINKING INITIALIZATION (CATEGORY & PRODUCT) ---
      const urlParams = new URLSearchParams(window.location.search);
      const catParam = urlParams.get('cat') || (window.location.hash ? window.location.hash.replace('#', '') : null);
      if (catParam) {
        selectedCategory = getCategoryFromSlugOrText(decodeURIComponent(catParam));
      }

      const itemParam = urlParams.get('item') || urlParams.get('sku') || urlParams.get('id');
      if (itemParam) {
        const cleanItem = decodeURIComponent(itemParam).toLowerCase().trim();
        const found = products.find(p => (p.sku && p.sku.toLowerCase() === cleanItem) || p.id.toLowerCase() === cleanItem);
        if (found) {
          setTimeout(() => openProductDetail(found.id), 250);
        }
      }
      applyDiscreetMaskUI();
      updateWishlistBadges();
      renderCategoryUI();
      renderCatalog();
      updateCartBadge();
      initTownshipDatalist();
      if (typeof window.tlmRenderPromoBanner === 'function') window.tlmRenderPromoBanner();
      if (typeof window.tlmRenderTrustBar === 'function') window.tlmRenderTrustBar();
      if (typeof applyCentralSettingsUI === 'function') applyCentralSettingsUI();
      if (typeof initFocSettingsListener === 'function') {
        initFocSettingsListener();
      }
    });
    function renderColorVariantRows(colorList) {
      const colorBox = document.getElementById('detailColorContainer');
      if (!colorBox) return;
      colorBox.innerHTML = colorList.map(c => `
        <div class="color-variant-row">
          <div class="color-variant-name">
            <span style="color:var(--gold);">🎨</span> ${c}
          </div>
          <div class="color-qty-controls">
            <button type="button" class="color-qty-btn" onclick="changeDetailColorQty('${c}', -1)">-</button>
            <span class="color-qty-num" id="colorQty_${c}">${window.detailColorQuantities[c] || 0}</span>
            <button type="button" class="color-qty-btn" onclick="changeDetailColorQty('${c}', 1)">+</button>
          </div>
        </div>
      `).join('');
    }

    function changeDetailColorQty(color, delta) {
      if (!window.detailColorQuantities) window.detailColorQuantities = {};
      let cur = window.detailColorQuantities[color] || 0;
      cur = Math.max(0, cur + delta);
      window.detailColorQuantities[color] = cur;
      const numElem = document.getElementById(`colorQty_${color}`);
      if (numElem) numElem.innerText = cur;
    }

    function addSelectedVariantsToCart(productId) {
      const p = products.find(x => x.id === productId);
      if (!p || (Number(p.stock) || 0) <= 0) return alert('ပစ္စည်းလက်ကျန် မရှိတော့ပါခင်ဗျာ');
      const selected = window.detailColorQuantities || {};
      let totalAdded = 0;
      let addedSummary = [];

      Object.keys(selected).forEach(color => {
        const qty = selected[color];
        if (qty > 0) {
          const colorLabel = (color === 'ပုံမှန်') ? '' : color;
          const cartKey = productId + (colorLabel ? ('_' + colorLabel) : '');
          const exist = cart.find(c => c.cartKey === cartKey);
          const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';

          if (exist) {
            exist.qty += qty;
          } else {
            cart.push({
              cartKey, id: p.id, sku: p.sku || '', name: p.name, color: colorLabel,
              price: p.price, cost: p.cost || 0, image: thumb, thumb, qty: qty
            });
          }
          totalAdded += qty;
          addedSummary.push(`${colorLabel ? colorLabel + ' ' : ''}(${qty}) ခု`);
        }
      });

      if (totalAdded === 0) {
        return alert('ကျေးဇူးပြု၍ အနည်းဆုံး အရောင် ၁ မျိုးအတွက် အရေအတွက် (၁) ခု ရွေးချယ်ပေးပါခင်ဗျာ');
      }

      if (navigator.vibrate) { navigator.vibrate(50); }
      saveCart();
      alert(`${p.name} \n👉 ${addedSummary.join('၊ ')} ကို ခြင်းတောင်းထဲ ထည့်ပြီးပါပြီ!`);
      /* keep detail open after add-to-cart */
    }
  
    // =========================================================================
    // MASTER 17 ULTIMATE FEATURES LOGIC (LUXURY E-COMMERCE SUITE)
    // =========================================================================

    // 1. DYNAMIC TOWN & DELI CHOOSER WITH SELECTION CARDS
    var currentChosenDeliCompany = null;
    var isDeliPickerExpanded = false;

    function renderDynamicDeliCardsForTownship(matchedComps, townshipName) {
      const container = document.getElementById('dynamicDeliOptionsContainer');
      const list = document.getElementById('deliServiceCardsList');
      if (!container || !list) return;

      if (!matchedComps || matchedComps.length === 0) {
        container.style.display = 'none';
        return;
      }

      container.style.display = 'block';

      if (!currentChosenDeliCompany || !matchedComps.some(c => c.id === currentChosenDeliCompany.id)) {
        currentChosenDeliCompany = matchedComps[0];
      }

      // ၁။ Deli ရွေးချယ်မှု ချုံ့ထားသော အနေအထား (ရွေးထားသည် ၁ ခုတည်းသာ ပြသခြင်း)
      if (!isDeliPickerExpanded && matchedComps.length > 1) {
        const comp = currentChosenDeliCompany;
        const fee = currentVipStatus.isFreeDelivery ? 0 : Number(comp.fee || 0);
        const estDays = comp.days || '1 - 3 ရက်';
        const isCod = comp.isCod !== false;

        list.innerHTML = `
          <div style="background:rgba(212, 175, 55, 0.1); border:1.5px solid var(--gold); border-radius:8px; padding:10px 12px; margin-bottom:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-weight:700; font-size:0.84rem; color:var(--gold-light);">
                  <i class="fas fa-check-circle" style="color:#00ff88;"></i> ${comp.name}
                </div>
                <div style="font-size:0.72rem; color:#cbd5e1; margin-top:2px;">
                  <i class="fas fa-clock"></i> ကြာချိန်: <b style="color:#fde047;">${estDays}</b> | 
                  ${isCod ? '<span style="color:#00ff88; font-weight:bold;">COD ရရှိ</span>' : '<span style="color:#f87171; font-weight:bold;">ငွေကြိုလွှဲ</span>'}
                </div>
              </div>
              <div style="text-align:right;">
                <b style="color:var(--gold); font-size:0.9rem; display:block;">${fee === 0 ? 'Free' : fee.toLocaleString() + ' Ks'}</b>
                <button type="button" onclick="handleExpandDeliPicker()" 
                        style="background:rgba(255,255,255,0.08); border:1px solid var(--gold); color:var(--gold-light); font-size:10.5px; padding:3px 10px; border-radius:12px; cursor:pointer; margin-top:3px;">
                  🔄 ပြောင်းမည်
                </button>
              </div>
            </div>
          </div>
        `;
      } 
      // ၂။ Deli အားလုံးကို ဖြန့်ပြထားသော အနေအထား (ဝယ်သူ ပြောင်းလိုသည့်အခါ)
      else {
        list.innerHTML = matchedComps.map((comp) => {
          const isSelected = currentChosenDeliCompany && currentChosenDeliCompany.id === comp.id;
          const fee = currentVipStatus.isFreeDelivery ? 0 : Number(comp.fee || 0);
          const estDays = comp.days || '1 - 3 ရက်';
          const isCod = comp.isCod !== false;

          return `
            <div onclick="selectDeliOptionCard('${comp.id}')"
                 style="cursor:pointer; margin-bottom:6px; padding:8px 12px; border-radius:8px;
                        background:${isSelected ? 'rgba(212, 175, 55, 0.15)' : 'rgba(255, 255, 255, 0.03)'};
                        border: 1.5px solid ${isSelected ? 'var(--gold)' : '#334155'};">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <div style="font-weight:700; font-size:0.8rem; color:${isSelected ? 'var(--gold-light)' : '#fff'};">
                    ${isSelected ? '✔ ' : ''}${comp.name}
                  </div>
                  <div style="font-size:0.68rem; color:#94a3b8; margin-top:2px;">
                    ${estDays} | ${isCod ? 'COD ရရှိ' : 'ငွေကြိုလွှဲ'}
                  </div>
                </div>
                <b style="color:var(--gold); font-size:0.85rem;">${fee === 0 ? 'Free' : fee.toLocaleString() + ' Ks'}</b>
              </div>
            </div>
          `;
        }).join('');
      }

      applyChosenDeliSettings(currentChosenDeliCompany, townshipName);
    }

    function handleExpandDeliPicker() {
      isDeliPickerExpanded = true;
      const tInput = document.getElementById('custTownshipInput');
      const val = tInput ? tInput.value.trim() : '';
      const comps = (deliveryConfig && Array.isArray(deliveryConfig.companies)) ? deliveryConfig.companies : [];
      renderDynamicDeliCardsForTownship(comps.filter(c => (c.townships || []).some(t => { const tn = (typeof t === 'string' ? t : t.name || '').replace(/(မြို့နယ်|မြို့)/g, '').trim(); const vn = val.replace(/(မြို့နယ်|မြို့)/g, '').trim(); return tn && (vn.includes(tn) || tn.includes(vn)); })), val);
    }

    function selectDeliOptionCard(compId) {
      const comps = (deliveryConfig && Array.isArray(deliveryConfig.companies)) ? deliveryConfig.companies : [];
      const chosen = comps.find(c => c.id === compId);
      if (chosen) {
        currentChosenDeliCompany = chosen;
        const tInput = document.getElementById('custTownshipInput');
        const tName = tInput ? tInput.value.trim() : '';
        renderDynamicDeliCardsForTownship(comps.filter(c => (c.townships || []).some(t => { const tn = (typeof t === 'string' ? t : t.name || '').replace(/(မြို့နယ်|မြို့)/g, '').trim(); const vn = tName.replace(/(မြို့နယ်|မြို့)/g, '').trim(); return tn && (vn.includes(tn) || tn.includes(vn)); })), tName);
    applyChosenDeliSettings(chosen, tName);
      }
    }

    function applyChosenDeliSettings(comp, townshipName) {
      if (!comp) return;
      currentDeliveryService = comp.name;
      currentDeliveryFee = currentVipStatus.isFreeDelivery ? 0 : (Number(comp.fee) || 0);
      currentEstimatedDays = comp.days || '2 - 3 ရက်';
      currentSelectedTownship = townshipName;
      // 🚍 ကားဂိတ်ချ Deli ဖြစ်ပါက စစ်ကိုင်း/နယ်မြို့ ကားဂိတ်စာရင်းများကို ဖွင့်ပြပေးရန်
    const busSec = document.getElementById('customerBusGateSection');
    if (busSec) {
      const cName = comp && comp.name ? comp.name : '';
      const tName = townshipName || '';
      const isBusGate = cName.includes('ကားဂိတ်') || cName.includes('ဂိတ်ချ') || cName.includes('Gate');
      const isYangonOrHome = tName.includes('လှိုင်') || tName.includes('ကမာရွတ်') || tName.includes('ရန်ကုန်') || cName.includes('ရန်ကုန်') || cName.includes('Royal') || cName.includes('အိမ်အရောက်');

      if (isBusGate && !isYangonOrHome) {
        busSec.style.display = 'block';
        if (typeof filterBusGatesForTownship === 'function') {
          filterBusGatesForTownship(tName);
        }
      } else {
        busSec.style.display = 'none';
      }
    }
    // 💳 COD ရရှိသော မြို့နယ်/Deli ဖြစ်ပါက ငွေပေးချေမှုကို COD သို့ Reset ပြန်ချပြီး QR Code ဖျောက်ရန်
    const isCod = comp && comp.isCod !== false;
    if (isCod) {
      if (typeof selectPayment === 'function') {
        const codCardElem = document.getElementById('payMethod_cod');
        if (codCardElem && typeof selectPaymentMethod === 'function') selectPaymentMethod('cod');
      }
      // QR Code container ရှိပါက ဖျောက်ပေးခြင်း
      const qrBox = document.getElementById('dynamicPaymentQRContainer') || document.querySelector('.payment-qr-container');
      if (qrBox) qrBox.style.display = 'none';
    }
      const feeText = document.getElementById('cartDeliveryFeeText');
      if (feeText) feeText.innerText = currentDeliveryFee.toLocaleString() + ' Ks' + (currentVipStatus.isFreeDelivery ? ' (Free)' : '');

      const notice = document.getElementById('deliveryNotice');
      const isCodAllowed = comp.isCod !== false;
      if (notice) {
        notice.innerHTML = `
          <div style="background:${isCodAllowed ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)'}; border:1px solid ${isCodAllowed ? '#10b981' : '#f59e0b'}; border-radius:6px; padding:6px 8px; margin-top:4px;">
            <div style="color:${isCodAllowed ? '#00ff88' : '#f87171'}; font-weight:bold; font-size:0.75rem;">
              <i class="fas fa-${isCodAllowed ? 'check-circle' : 'exclamation-triangle'}"></i> ${comp.name} (${currentDeliveryFee.toLocaleString()} Ks) - ${isCodAllowed ? 'COD ရရှိပါသည် ' + (currentVipStatus.isFreeDelivery ? '(Free Delivery)' : '') : 'ငွေကြိုရှင်းပေးရပါမည်'}
            </div>
            <div style="color:#38bdf8; font-size:0.72rem; margin-top:2px;">
              <i class="fas fa-clock"></i> ပို့ဆောင်ချိန် ခန့်မှန်းခြေ: <b style="color:#fde047;">${currentEstimatedDays}</b> အတွင်း ပို့ဆောင်ပေးပါမည်
            </div>
            ${comp.customerNotice ? `<div style="color:#fde047; font-size:0.72rem; margin-top:3px; border-top:1px dashed rgba(255,255,255,0.15); padding-top:3px;"><i class="fas fa-bullhorn"></i> <b>အသိပေးချက်:</b> ${comp.customerNotice}</div>` : ''}
          </div>
        `;
      }

      const codCard = document.getElementById('payMethod_cod');
      if (codCard) {
        if (isCodAllowed) {
          codCard.style.opacity = '1'; codCard.style.pointerEvents = 'auto';
        } else {
          codCard.style.opacity = '0.3'; codCard.style.pointerEvents = 'none';
          if (String(selectedPaymentMethod).toUpperCase() === 'COD') {
            alert(`${comp.name} အတွက် KBZPay သို့မဟုတ် WavePay ဖြင့် ငွေကြိုရှင်းပေးရပါမည်ခင်ဗျာ။`);
            if (typeof selectPaymentMethod === 'function') selectPaymentMethod('kpay');
          }
        }
      }
      renderCartUI();
    }


// 🚌 မြို့နယ်အလိုက် သက်ဆိုင်ရာ ကားဂိတ်များကိုသာ တိကျစွာ Filter လုပ်ပြသပေးခြင်း
function filterBusGatesForTownship(selectedTownship) {
  const gateSection = document.getElementById('customerBusGateSection');
  const gateSelect = document.getElementById('checkoutBusGateSelect');
  const previewCard = document.getElementById('busGatePreviewCard');
  const customBox = document.getElementById('customGateInputWrapper');

  if (!gateSelect) return;

  // အစပိုင်းတွင် Dropdown ကို ရှင်းလင်းခြင်း
  gateSelect.innerHTML = `
    <option value="">-- ကားဂိတ် ရွေးချယ်ပါ --</option>
    <option value="AUTO_SHOP_DELI">🚚 ဆိုင်မှ အဆင်ပြေရာ ကားဂိတ်ဖြင့် ပို့ပေးပါ</option>
  `;
  if (previewCard) previewCard.style.display = 'none';
  if (customBox) customBox.style.display = 'none';

  if (!selectedTownship) {
    if (gateSection) gateSection.style.display = 'none';
    return;
  }

  // Admin Stations Directory မှ ဒေတာများ ဆွဲယူခြင်း
  let stations = [];
  try {
    if (typeof deliveryStations !== 'undefined' && Array.isArray(deliveryStations)) {
      stations = deliveryStations;
    } else {
      stations = JSON.parse(localStorage.getItem('tm_delivery_stations') || '[]');
    }
  } catch (e) {
    stations = [];
  }

  const searchTown = selectedTownship.toLowerCase().replace(/(မြို့နယ်|မြို့)/g, '').trim();

  // ဝယ်သူရွေးထားသော မြို့နှင့် Admin တွင် သတ်မှတ်ထားသော ရောက်ရှိနိုင်သော မြို့များ ကိုက်ညီမှု စစ်ဆေးခြင်း
  const matchedGates = stations.filter(st => {
    const isBus = !st.type || st.type === 'bus' || (st.type && st.type.includes('ကားဂိတ်'));
    if (!isBus) return false;

    let destList = [];
    if (Array.isArray(st.destinations) && st.destinations.length > 0) {
      destList = st.destinations;
    } else if (Array.isArray(st.townships) && st.townships.length > 0) {
      destList = st.townships;
    } else if (st.destinations || st.township) {
      destList = String(st.destinations || st.township).split(/[,၊]/).map(s => s.trim());
    }

    // တိုက်ဆိုင်စစ်ဆေးခြင်း (ဥပမာ- ဝယ်သူရွေးတဲ့ "မန္တလေး" သည် Admin ရဲ့ "မန္တလေး, နေပြည်တော်" ထဲ ပါဝင်ခြင်း ရှိမည့်စနစ်)
    const isMatch = destList.some(d => {
      const cleanD = String(d).toLowerCase().replace(/(မြို့နယ်|မြို့)/g, '').trim();
      return cleanD && (searchTown.includes(cleanD) || cleanD.includes(searchTown));
    });

    return isMatch;
  });

  // ကိုက်ညီသော ကားဂိတ်များ မရှိပါက အားလုံးကို မပြဘဲ "ဆိုင်မှ အဆင်ပြေရာဂိတ်ဖြင့်ပို့ရန်" သာ ထားရှိမည် (သို့မဟုတ် လိုအပ်ပါက အားလုံးပြရန် ဖြုတ်နိုင်သည်)
  const finalGatesList = matchedGates.length > 0 ? matchedGates : [];

  finalGatesList.forEach((gate, idx) => {
    const opt = document.createElement('option');
    opt.value = gate.id || ('gate_' + idx);
    opt.textContent = `🚌 ${gate.name} ${gate.duration ? '(' + gate.duration + ')' : ''}`;
    opt.dataset.station = JSON.stringify(gate);
    gateSelect.appendChild(opt);
  });

  // စာရင်းထဲမပါသော အခြားကားဂိတ် ရွေးချယ်စရာ ထည့်ပေးခြင်း
  const customOpt = document.createElement('option');
  customOpt.value = 'CUSTOM_OTHER_GATE';
  customOpt.textContent = '✏️ စာရင်းထဲမပါသော အခြားကားဂိတ် ရိုက်ထည့်မည်';
  gateSelect.appendChild(customOpt);

  if (gateSection) gateSection.style.display = 'block';
}

async function handleCustomerGateSelection(val) {
  const gateSelect = document.getElementById('checkoutBusGateSelect');
  const previewCard = document.getElementById('busGatePreviewCard');
  const customBox = document.getElementById('customGateInputWrapper');

  if (val === 'CUSTOM_OTHER_GATE') {
    if (previewCard) previewCard.style.display = 'none';
    if (customBox) customBox.style.display = 'block';
    const noteInput = document.getElementById('customGateNoteInput');
    if (noteInput) noteInput.focus();
    return;
  }

  // 🚚 ဆိုင်မှ အဆင်ပြေရာ ကားဂိတ်ဖြင့် ပို့ပေးပါ (ကြိုက်တဲ့ကားနဲ့ပို့) ရွေးလျှင် နှစ်ခုစလုံး ဖျောက်ထားမည်
  if (val === 'AUTO_SHOP_DELI') {
    if (previewCard) previewCard.style.display = 'none';
    if (customBox) customBox.style.display = 'none';
    return;
  }

  if (customBox) customBox.style.display = 'none';

  if (!val) {
    if (previewCard) previewCard.style.display = 'none';
    return;
  }

  const selectedOption = gateSelect.options[gateSelect.selectedIndex];
  if (selectedOption && selectedOption.dataset.station) {
    const data = JSON.parse(selectedOption.dataset.station);
    const pName = document.getElementById('previewGateName');
    const pDur = document.getElementById('previewGateDuration');
    const pPhone = document.getElementById('previewGatePhones');
    const pAddr = document.getElementById('previewGateAddress');

    if (pName) pName.textContent = '🚌 ' + (data.name || '');
    if (pDur) pDur.textContent = data.duration || '၁ မှ ၂ ရက်အတွင်း';
    if (pPhone) pPhone.textContent = data.phone || (Array.isArray(data.phones) ? data.phones.join(', ') : 'ဂိတ်ဖုန်း မပါရှိပါ');
    if (pAddr) pAddr.textContent = data.address || 'ဂိတ်လိပ်စာ အပြည့်အစုံ မပါရှိပါ';
    
    if (previewCard) previewCard.style.display = 'block';
  }
}

    // 2. CUSTOMER NEWS & ANNOUNCEMENTS TICKER & MANAGER
    var newsArticles = [];
    try {
      newsArticles = JSON.parse(localStorage.getItem('tm_news_articles')) || [];
    } catch(e) {}
    if (newsArticles.length === 0) {
      newsArticles = [
        {
          id: 'n1',
          title: '🔥 ပရိုမိုးရှင်း အထူးလျှော့ဈေးများ ရရှိနေပါပြီ!',
          desc: 'ကုန်ပစ္စည်းများအားလုံးကို Cosmetics အမည်ဖြင့် ၁၀၀% လျှို့ဝှက်ထုပ်ပိုး ပေးပို့ပါသည်။',
          image: '',
          link: ''
        },
        {
          id: 'n2',
          title: '🚚 ရန်ကုန်နှင့် မန္တလေး အိမ်အရောက် COD စနစ်ဖြင့် ဝယ်ယူနိုင်ပါသည်',
          desc: 'ပစ္စည်းလက်ခံရရှိမှသာ စိတ်အေးချမ်းသာစွာ ငွေချေနိုင်ပါသည်ခင်ဗျာ။',
          image: '',
          link: ''
        }
      ];
    }

    window.tlmApplyHeroImage = function () {
      const hero = document.querySelector('.tlm-hero');
      if (!hero) return;
      const list = Array.isArray(newsArticles) ? newsArticles : [];
      const hit = list.find(function (item) { return item && String(item.image || '').trim(); });
      const url = hit ? String(hit.image).trim() : '';
      if (!url) {
        hero.classList.remove('has-photo');
        hero.style.backgroundImage = '';
        return;
      }
      const probe = new Image();
      probe.onload = function () {
        hero.classList.add('has-photo');
        hero.style.backgroundImage = 'linear-gradient(90deg, rgba(6,16,40,0.9) 0%, rgba(6,16,40,0.55) 46%, rgba(6,16,40,0.15) 100%), url("' + url.replace(/"/g, '') + '")';
      };
      probe.onerror = function () {
        hero.classList.remove('has-photo');
        hero.style.backgroundImage = '';
      };
      probe.src = url;
    };
    window.tlmApplyHeroImage();

    var currentNewsIdx = 0;
    function cycleNewsTicker() {
      if (newsArticles.length === 0) return;
      currentNewsIdx = (currentNewsIdx + 1) % newsArticles.length;
      const el = document.getElementById('newsTickerText');
      if (el) el.innerText = newsArticles[currentNewsIdx].title;
    }
    setInterval(cycleNewsTicker, 5000);

    function addAdminNewsArticle() {
      const title = document.getElementById('adminNewsTitleInput').value.trim();
      const desc = document.getElementById('adminNewsDescInput').value.trim();
      const link = document.getElementById('adminNewsLinkInput').value.trim();
      const imgUrl = document.getElementById('adminNewsImgUrlInput').value.trim();
      const file = document.getElementById('adminNewsImgFileInput')?.files[0];

      if (!title) return alert('သတင်းခေါင်းစဉ် ရိုက်ထည့်ပါ');

      uploadToImgBB(file).then(uploaded => {
        const finalImg = uploaded || imgUrl;
        newsArticles.unshift({
          id: 'news_' + Date.now(),
          title, desc, image: finalImg, link
        });
        localStorage.setItem('tm_news_articles', JSON.stringify(newsArticles));
        if (typeof window.tlmApplyHeroImage === 'function') window.tlmApplyHeroImage();
        renderAdminNewsList();
        alert('သတင်းအသစ် ထည့်သွင်းပြီးပါပြီ!');
        document.getElementById('adminNewsTitleInput').value = '';
        document.getElementById('adminNewsDescInput').value = '';
        document.getElementById('adminNewsLinkInput').value = '';
        document.getElementById('adminNewsImgUrlInput').value = '';
      });
    }

    function renderAdminNewsList() {
      if (typeof window.tlmApplyHeroImage === 'function') window.tlmApplyHeroImage();
      const box = document.getElementById('adminNewsArticlesList');
      if (!box) return;
      box.innerHTML = newsArticles.map((n, i) => `
        <div style="background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:6px; padding:8px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b style="color:var(--gold); font-size:0.8rem;">${n.title}</b>
            <p style="font-size:0.72rem; color:#cbd5e1; margin:2px 0;">${n.desc || '-'}</p>
          </div>
          <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="newsArticles.splice(${i},1); localStorage.setItem('tm_news_articles', JSON.stringify(newsArticles)); renderAdminNewsList();">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      `).join('');
    }

    // 3. FLASH SALE & LIVE COUNTDOWN TIMER
    var flashSales = {};
    try {
      flashSales = JSON.parse(localStorage.getItem('tm_flash_sales')) || {};
    } catch(e) {}

    function saveFlashSaleItem() {
      const pId = document.getElementById('flashSaleProdSelect').value;
      const price = Number(document.getElementById('flashSalePriceInput').value);
      const hours = Number(document.getElementById('flashSaleHoursInput').value) || 12;

      if (!pId || !price) return alert('ပစ္စည်းနှင့် လျှော့ဈေးနှုန်း ဖြည့်သွင်းပါ');

      const endTime = Date.now() + (hours * 3600 * 1000);
      flashSales[pId] = { salePrice: price, endTime: endTime };
      localStorage.setItem('tm_flash_sales', JSON.stringify(flashSales));
      renderAdminFlashSales();
      renderCatalog();
      alert('Flash Sale အောင်မြင်စွာ သတ်မှတ်ပြီးပါပြီ!');
    }

    function renderAdminFlashSales() {
      const sel = document.getElementById('flashSaleProdSelect');
      const box = document.getElementById('adminFlashSalesList');
      if (sel) {
        sel.innerHTML = products.map(p => `<option value="${p.id}">${p.name} (မူရင်း: ${Number(p.price).toLocaleString()} Ks)</option>`).join('');
      }
      if (box) {
        const entries = Object.entries(flashSales);
        if (entries.length === 0) {
          box.innerHTML = '<p style="color:var(--text-muted); font-size:0.75rem;">လက်ရှိ Flash Sale မရှိသေးပါ</p>';
          return;
        }
        box.innerHTML = entries.map(([pId, f]) => {
          const p = products.find(x => x.id === pId);
          return `
            <div style="background:rgba(239,68,68,0.1); border:1px solid #ef4444; border-radius:6px; padding:8px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <b style="color:#fca5a5; font-size:0.8rem;">${p ? p.name : pId}</b>
                <div style="font-size:0.72rem; color:#fff;">Flash ဈေး: <b>${f.salePrice.toLocaleString()} Ks</b></div>
              </div>
              <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="delete flashSales['${pId}']; localStorage.setItem('tm_flash_sales', JSON.stringify(flashSales)); renderAdminFlashSales(); renderCatalog();">ဖျက်မည်</button>
            </div>
          `;
        }).join('');
      }
    }

    setInterval(() => {
      document.querySelectorAll('.flash-timer-val').forEach(el => {
        const end = Number(el.getAttribute('data-endtime'));
        const diff = end - Date.now();
        if (diff <= 0) {
          el.innerText = 'ကုန်ဆုံးပါပြီ';
        } else {
          const hrs = Math.floor(diff / 3600000);
          const mins = Math.floor((diff % 3600000) / 60000);
          const secs = Math.floor((diff % 60000) / 1000);
          el.innerText = `${hrs}h ${mins}m ${secs}s ကျန်`;
        }
      });
    }, 1000);

    // 4. CUSTOMER PHOTO REVIEW SYSTEM
    var productReviews = {};
    try {
      productReviews = JSON.parse(localStorage.getItem('tm_product_reviews')) || {};
    } catch(e) {}

    function submitProductReview() {
      if (!currentDetailProduct) return;
      const pId = currentDetailProduct.id;
      const author = document.getElementById('revAuthorInput').value.trim() || 'Anonymous Buyer';
      const rating = Number(document.getElementById('revRatingInput').value) || 5;
      const comment = document.getElementById('revCommentInput').value.trim();
      const file = document.getElementById('revPhotoInput')?.files[0];

      if (!comment) return alert('ကျေးဇူးပြု၍ သုံးသပ်ချက်စာသား ရေးပေးပါခင်ဗျာ');

      uploadToImgBB(file).then(photoUrl => {
        if (!productReviews[pId]) productReviews[pId] = [];
        productReviews[pId].unshift({
          author, rating, comment, photo: photoUrl || '', date: 'ယနေ့'
        });
        localStorage.setItem('tm_product_reviews', JSON.stringify(productReviews));
        renderProductReviews(currentDetailProduct);
        document.getElementById('revCommentInput').value = '';
        if (document.getElementById('revPhotoInput')) document.getElementById('revPhotoInput').value = '';
        alert('ဝယ်သူကြီး၏ တန်ဖိုးရှိသော သုံးသပ်ချက်အတွက် ကျေးဇူးတင်ရှိပါသည်ခင်ဗျာ!');
      });
    }

    const originalRenderReviews = renderProductReviews;
    renderProductReviews = function(p) {
      if (!p) return;
      const container = document.getElementById('detailReviewsContainer');
      if (!container) return;

      const pReviews = productReviews[p.id] || [];
      const defaultReviews = [
        { author: 'K*** M***', rating: 5, date: 'မနေ့က', comment: 'ထုပ်ပိုးမှု ၁၀၀% လျှို့ဝှက်သေသပ်တယ်၊ အပြင်က ကြည့်ရင် အလှကုန်လိုပဲ။ အရမ်းသဘောကျပါတယ်။', photo: '' },
        { author: 'A*** Z***', rating: 5, date: '၃ ရက်ခန့်က', comment: 'ပစ္စည်း Original အစစ် ရောက်ပါတယ်၊ Deli လည်း မြန်တယ်ဗျာ။', photo: '' }
      ];

      const all = [...pReviews, ...defaultReviews];
      container.innerHTML = all.map(r => `
        <div class="review-item-card">
          <div class="review-user-name">
            <span>👤 ${r.author} (Verified Buyer)</span>
            <span style="color:#fbbf24; font-size:0.7rem;">${'★'.repeat(r.rating || 5)}</span>
          </div>
          <div style="color:#cbd5e1; margin-top:2px; font-size:0.72rem;">${r.comment}</div>
          ${r.photo ? `<img src="${r.photo}" class="review-user-photo" onclick="window.open('${r.photo}')" loading="lazy" decoding="async">` : ''}
          <span style="color:var(--text-muted); font-size:0.62rem; display:block; margin-top:2px;">📅 ${r.date}</span>
        </div>
      `).join('');
    };

    // 5. TIMELINE TRACKING HISTORY IN TRACK MODAL
    function copyTrackText(text, label) {
      if (!text) return;
      const done = () => {
        if (typeof showToast === 'function') showToast(`�� ${label} ကူးယူပြီးပါပြီ!`, 'success');
        else alert(`📋 ${label} ကူးယူပြီးပါပြီ!`);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => {
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); } catch (_) {}
          document.body.removeChild(ta);
          done();
        });
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
        done();
      }
    }

    function buildOrderTimelineHtml(order) {
      if (!order) return '';
      const st = String(order.status || '').toLowerCase();
      const isCancelled = st.includes('returned') || st.includes('cancelled') || st.includes('cancel') || st.includes('ပယ်ဖျက်') || st.includes('ငြင်းပယ်');
      if (isCancelled) {
        const remark = order.cancelRemark ? ` (${order.cancelRemark})` : '';
        return `<div style="margin-top:8px; padding:7px 10px; border-radius:6px; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.4); color:#f87171; font-size:0.72rem; font-weight:600;">❌ အော်ဒါပယ်ဖျက် / ပြန်ပို့ပြီး${remark}</div>`;
      }

      let step = 1;
      if (st.includes('delivered') || st.includes('လက်ခံရရှိပြီး') || st.includes('settled') || st.includes('ရှင်းပြီး') || st.includes('completed')) step = 4;
      else if (st.includes('shipped') || st.includes('ဂိတ်') || st.includes('ပို့ဆောင်') || st.includes('waybill') || order.voucherNo || order.busLineName) step = 3;
      else if (st.includes('packed') || st.includes('ထုပ်ပိုး') || st.includes('confirmed') || st.includes('အတည်ပြု') || st.includes('ready')) step = 2;

      const steps = [
        { n: 1, label: 'Pending' },
        { n: 2, label: 'Packed' },
        { n: 3, label: 'Shipped' },
        { n: 4, label: 'Delivered' }
      ];

      const barHtml = steps.map((s, idx) => {
        const active = step >= s.n;
        const dotColor = active ? '#10b981' : '#334155';
        const txtColor = active ? '#10b981' : '#64748b';
        const line = idx < steps.length - 1
          ? `<div style="flex:1; height:2px; background:${step > s.n ? '#10b981' : '#334155'}; margin:0 4px 12px;"></div>`
          : '';
        return `<div style="display:flex; flex-direction:column; align-items:center; min-width:46px;">
          <div style="width:16px; height:16px; border-radius:50%; background:${dotColor}; color:#fff; font-size:9px; display:flex; align-items:center; justify-content:center; font-weight:bold;">${active ? '✓' : s.n}</div>
          <div style="font-size:9px; color:${txtColor}; margin-top:3px; font-weight:${active ? '700' : '500'};">${s.label}</div>
        </div>${line}`;
      }).join('');

      const busInfo = order.busLineName || order.stationPhone
        ? `<div style="margin-top:6px; font-size:10.5px; color:#cbd5e1; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
            ${order.busLineName ? `<span>🚌 <b>${order.busLineName}</b></span>` : ''}
            ${order.stationPhone ? `<span>📞 ${order.stationPhone} <button type="button" onclick="copyTrackText('${String(order.stationPhone).replace(/'/g, '')}', 'ကားဂိတ်ဖုန်းနံပါတ်')" style="background:rgba(56,189,248,0.15); border:1px solid #38bdf8; color:#38bdf8; border-radius:4px; padding:1px 6px; font-size:9.5px; cursor:pointer;">Copy</button></span>` : ''}
          </div>`
        : '';

      return `<div style="margin-top:8px; padding:8px; border-radius:6px; background:rgba(15,23,42,0.85); border:1px solid #1e293b;">
        <div style="display:flex; align-items:center; justify-content:space-between;">${barHtml}</div>
        ${busInfo}
      </div>`;
    }

    // 6. FREQUENTLY BOUGHT TOGETHER IN DETAIL
    function renderFrequentlyBoughtTogether(product) {
      const box = document.getElementById('detailFbtBox');
      if (!box) return;

      const companions = products.filter(p => p.id !== product.id && (p.category.includes('ချောဆီ') || p.category.includes('စီလီကွန်'))).slice(0, 1);
      if (companions.length === 0) {
        box.style.display = 'none';
        return;
      }
      const comp = companions[0];
      box.style.display = 'block';
      box.innerHTML = `
        <div style="font-weight:700; color:var(--gold); font-size:0.75rem; margin-bottom:4px;">
          ✨ အများဆုံး တွဲဖက်ဝယ်ယူလေ့ရှိသော ပစ္စည်း:
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
          <div style="display:flex; align-items:center; gap:6px;">
            <img src="${comp.image || 'logo.png'}" style="width:36px; height:36px; border-radius:6px; object-fit:cover;">
            <div>
              <b style="font-size:0.75rem; color:#fff;">+ ${comp.name}</b>
              <div style="font-size:0.72rem; color:var(--gold);">${Number(comp.price).toLocaleString()} Ks</div>
            </div>
          </div>
          <button type="button" class="btn-secondary" onclick="addToCart('${comp.id}', '');" style="background:#10b981; color:#fff; font-size:0.72rem; padding:4px 8px; white-space:nowrap;">
            + တွဲထည့်မည်
          </button>
        </div>
      `;
    }

    // 7. ADULT / COSMETICS THEME MODE TOGGLE
    var isCosmeticsThemeMode = localStorage.getItem('tm_cosmetics_theme') === 'true';
    function toggleCosmeticsTheme() {
      isCosmeticsThemeMode = !isCosmeticsThemeMode;
      localStorage.setItem('tm_cosmetics_theme', isCosmeticsThemeMode ? 'true' : 'false');
      applyCosmeticsThemeUI();
    }
    function applyCosmeticsThemeUI() {
      if (isCosmeticsThemeMode) {
        document.body.classList.add('theme-cosmetics-mode');
      } else {
        document.body.classList.remove('theme-cosmetics-mode');
      }
    }

    // 8 & 9. AUTO-COPY ORDER SUMMARY & DIRECT VIBER/TELEGRAM SHARING
    function copyOrderDetailsToClipboard() {
      if (!lastSubmittedOrder) return;
      const o = lastSubmittedOrder;
      const txt = `🛍 TOLIMOLI MYANMAR ORDER
` +
        `အော်ဒါအမှတ်: ${o.id}
` +
        `ဝယ်သူအမည်: ${o.customer}
` +
        `ဖုန်းနံပါတ်: ${o.phone}
` +
        `လိပ်စာ: ${o.address} (${o.township})
` +
        `ကျသင့်ငွေ: ${Number(o.total).toLocaleString()} MMK (${o.payment})
` +
        `ပစ္စည်းများ: ${(o.items||[]).map(i => i.name + ' x' + i.qty).join(', ')}`;
      
      copyTextToClipboard(txt, 'အော်ဒါအချက်အလက်အားလုံး ကူးယူပြီးပါပြီ!');
    }

    const originalShowOrderSuccess = showOrderSuccessScreen;
    showOrderSuccessScreen = function(o) {
      originalShowOrderSuccess(o);
      const ownerPhone = botConfig.ownerPhone || '09000000000';
      const cleanPhone = ownerPhone.replace(/^0/, '');
      const orderTxt = `Tolimoli Order: ${o.id} | ဝယ်သူ: ${o.customer} (${o.phone}) | စုစုပေါင်း: ${Number(o.total).toLocaleString()} MMK`;
      const encoded = encodeURIComponent(orderTxt);

      const viberBtn = document.getElementById('succModalViberBtn');
      if (viberBtn) viberBtn.href = `viber://chat?number=%2B95${cleanPhone}&draft=${encoded}`;

      const tgBtn = document.getElementById('succModalTelegramBtn');
      if (tgBtn) tgBtn.href = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encoded}`;
    };

    // 10. LOW STOCK / OUT OF STOCK QUICK INQUIRY BUTTON
    function quickInquiryStock(pName, pSku) {
      const tgUrl = `https://t.me/tolimolimyanmarchannel`;
      window.open(tgUrl, '_blank');
    }

    // 13. SPIN WHEEL ENGINE (CANVAS)
    var wheelPrizes = [
      { text: '5% Off', code: 'WELCOME5', color: '#9b51e0' },
      { text: 'Free Deli', code: 'FREEDELI', color: '#10b981' },
      { text: '1000 Ks', code: 'VIP1000', color: '#f59e0b' },
      { text: '2000 Ks', code: 'VIP2000', color: '#38bdf8' },
      { text: '10% Off', code: 'SUPER10', color: '#ec4899' },
      { text: 'Gift Box', code: 'MYSTERYGIFT', color: '#d4af37' }
    ];

    function drawSpinWheel() {
      const cvs = document.getElementById('spinWheelCanvas');
      if (!cvs) return;
      const ctx = cvs.getContext('2d');
      const numSlices = wheelPrizes.length;
      const sliceAngle = (2 * Math.PI) / numSlices;
      const radius = cvs.width / 2;

      ctx.clearRect(0, 0, cvs.width, cvs.height);

      for (let i = 0; i < numSlices; i++) {
        const angle = i * sliceAngle;
        ctx.beginPath();
        ctx.fillStyle = wheelPrizes[i].color;
        ctx.moveTo(radius, radius);
        ctx.arc(radius, radius, radius, angle, angle + sliceAngle);
        ctx.lineTo(radius, radius);
        ctx.fill();
        ctx.stroke();

        // Text
        ctx.save();
        ctx.translate(radius, radius);
        ctx.rotate(angle + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px Poppins, sans-serif';
        ctx.fillText(wheelPrizes[i].text, radius - 20, 5);
        ctx.restore();
      }
    }

    var isWheelSpinning = false;
    function startWheelSpin() {
      if (isWheelSpinning) return;
      const phone = document.getElementById('wheelUserPhone').value.trim();
      if (!phone || phone.length < 8) return alert('ကျေးဇူးပြု၍ ဖုန်းနံပါတ် အရင်ရိုက်ထည့်ပါခင်ဗျာ');

      isWheelSpinning = true;
      const cvs = document.getElementById('spinWheelCanvas');
      const prizeIdx = Math.floor(Math.random() * wheelPrizes.length);
      const degree = 3600 + (360 - (prizeIdx * 60) - 30);

      cvs.style.transform = `rotate(${degree}deg)`;

      setTimeout(() => {
        isWheelSpinning = false;
        const prize = wheelPrizes[prizeIdx];
        document.getElementById('wheelFormBox').style.display = 'none';
        const resBox = document.getElementById('wheelPrizeResultBox');
        resBox.style.display = 'block';
        document.getElementById('wheelPrizeTitle').innerText = `ဂုဏ်ယူပါတယ်! [ ${prize.text} ] ကံထူးပါသည်!`;
        document.getElementById('wheelPrizeDesc').innerText = `သင့်လျှော့စျေးကုဒ်မှာ [ ${prize.code} ] ဖြစ်ပါသည်။ ခြင်းတောင်းတွင် ထည့်သွင်းသုံးနိုင်ပါပြီခင်ဗျာ။`;
        
        const cInp = document.getElementById('couponCodeInput');
        if (cInp) cInp.value = prize.code;
      }, 4800);
    }

    // 14. VIP MYSTERY BOX SYSTEM
    var mysteryBoxes = [
      { id: 'mb1', name: '🎁 Gold Luxury Mystery Box', price: 35000, worth: 'တန်ဖိုး ၅၀,၀၀၀ ကျပ်အထက်', desc: 'အရည်အသွေးမြင့် ပစ္စည်း ၁ မျိုး + ချောဆီ လက်ဆောင်' },
      { id: 'mb2', name: '💎 Platinum Surprise Box', price: 65000, worth: 'တန်ဖိုး ၉၀,၀၀၀ ကျပ်အထက်', desc: 'Premium ပစ္စည်း ၂ မျိုး + အထူး Surprise ပစ္စည်းများ' }
    ];
    try {
      const sMb = JSON.parse(localStorage.getItem('tm_mystery_boxes'));
      if (Array.isArray(sMb) && sMb.length > 0) mysteryBoxes = sMb;
    } catch(e) {}

    function renderMysteryBoxesUI() {
      const box = document.getElementById('mysteryBoxListContainer');
      if (!box) return;
      box.innerHTML = mysteryBoxes.map(m => `
        <div class="mystery-hero-box">
          <h4 style="color:var(--gold); font-size:0.9rem; margin-bottom:2px;">${m.name}</h4>
          <span style="background:rgba(212,175,55,0.2); color:#fde047; font-size:0.68rem; padding:2px 8px; border-radius:10px; font-weight:bold;">${m.worth}</span>
          <p style="font-size:0.75rem; color:#cbd5e1; margin:6px 0;">${m.desc}</p>
          <div style="font-size:1.1rem; color:#00ff88; font-weight:bold; margin-bottom:8px;">${Number(m.price).toLocaleString()} MMK</div>
          <button type="button" class="btn-gold" onclick="addMysteryBoxToCart('${m.id}')">
            <i class="fas fa-shopping-bag"></i> သေတ္တာ မှာယူမည်
          </button>
        </div>
      `).join('');
    }

    function addMysteryBoxToCart(mId) {
      const mb = mysteryBoxes.find(x => x.id === mId);
      if (!mb) return;
      cart.push({
        cartKey: 'mb_' + mId, id: 'mb_' + mId, sku: 'MYSTERY-BOX', name: mb.name,
        color: 'Mystery Box', price: mb.price, cost: Math.round(mb.price * 0.6), image: 'logo.png', qty: 1
      });
      saveCart();
      closeModal('mysteryBoxModal');
      openCartModal();
      alert(`${mb.name} ကို ခြင်းတောင်းထဲ ထည့်ပြီးပါပြီ!`);
    }

    function saveMysteryBoxesEverywhere() {
      try { localStorage.setItem('tm_mystery_boxes', JSON.stringify(mysteryBoxes)); } catch(e) {}
      try {
        if (typeof database !== 'undefined' && database) {
          database.ref('shop_settings/mystery_boxes').set(mysteryBoxes);
        } else if (typeof firebase !== 'undefined' && firebase.database) {
          firebase.database().ref('shop_settings/mystery_boxes').set(mysteryBoxes);
        }
      } catch(e) {}
    }

    function loadMysteryBoxesFromFirebase() {
      try {
        const dbRef = (typeof database !== 'undefined' && database)
          ? database.ref('shop_settings/mystery_boxes')
          : ((typeof firebase !== 'undefined' && firebase.database) ? firebase.database().ref('shop_settings/mystery_boxes') : null);
        if (!dbRef) return;
        dbRef.on('value', snap => {
          const val = snap.val();
          if (Array.isArray(val) && val.length > 0) {
            mysteryBoxes = val;
            try { localStorage.setItem('tm_mystery_boxes', JSON.stringify(mysteryBoxes)); } catch(e) {}
          }
          renderAdminMysteryBoxes();
          renderMysteryBoxesUI();
          if (typeof renderCartMysteryBoxes === 'function') renderCartMysteryBoxes();
        });
      } catch(e) {}
    }
    setTimeout(loadMysteryBoxesFromFirebase, 800);

    function addAdminMysteryBox() {
      const name = document.getElementById('mysteryBoxNameInput').value.trim();
      const price = Number(document.getElementById('mysteryBoxPriceInput').value);
      const worth = document.getElementById('mysteryBoxWorthInput').value.trim();
      const desc = document.getElementById('mysteryBoxDescInput').value.trim();
      if (!name || !price) return alert('သေတ္တာအချက်အလက် ဖြည့်ပါ');

      mysteryBoxes.push({ id: 'mb_' + Date.now(), name, price, worth, desc });
      saveMysteryBoxesEverywhere();
      renderAdminMysteryBoxes();
      renderMysteryBoxesUI();
      if (typeof renderCartMysteryBoxes === 'function') renderCartMysteryBoxes();
      document.getElementById('mysteryBoxNameInput').value = '';
      document.getElementById('mysteryBoxPriceInput').value = '';
      document.getElementById('mysteryBoxWorthInput').value = '';
      document.getElementById('mysteryBoxDescInput').value = '';
      alert('Mystery Box အသစ် ထည့်သွင်းပြီးပါပြီ!');
    }

    function deleteAdminMysteryBox(idx) {
      mysteryBoxes.splice(idx, 1);
      saveMysteryBoxesEverywhere();
      renderAdminMysteryBoxes();
      renderMysteryBoxesUI();
      if (typeof renderCartMysteryBoxes === 'function') renderCartMysteryBoxes();
    }

    function renderAdminMysteryBoxes() {
      const box = document.getElementById('adminMysteryBoxesList');
      if (!box) return;
      box.innerHTML = mysteryBoxes.map((m, i) => `
        <div style="background:rgba(255,255,255,0.03); border:1px solid #334155; border-radius:6px; padding:8px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b style="color:var(--gold); font-size:0.8rem;">${m.name}</b>
            <div style="font-size:0.72rem; color:#fff;">${Number(m.price).toLocaleString()} Ks (${m.worth || ''})</div>
          </div>
          <button type="button" class="action-badge" style="background:#ef4444; color:#fff;" onclick="deleteAdminMysteryBox(${i});">ဖျက်မည်</button>
        </div>
      `).join('');
    }

    window.renderCartMysteryBoxes = function() {
      const slot = document.getElementById('tlmTopMilestoneSlot');
      if (!slot) return;
      let wrap = document.getElementById('tlmCartMysteryBoxesWrap');
      const isOn = !!(document.getElementById('cfgToggleMysteryBox')?.checked);
      if (!isOn || !Array.isArray(mysteryBoxes) || mysteryBoxes.length === 0) {
        if (wrap) wrap.remove();
        return;
      }
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'tlmCartMysteryBoxesWrap';
        slot.insertAdjacentElement('afterend', wrap);
      }
      wrap.innerHTML = `
        <div style="margin:6px 0 8px 0; padding:8px 10px; border-radius:10px; background:rgba(245,158,11,0.08); border:1px dashed rgba(245,158,11,0.45);">
          <div style="font-size:0.72rem; font-weight:800; color:#fbbf24; margin-bottom:6px;">🎁 VIP Mystery Boxes ထပ်ထည့်မှာယူမည်</div>
          <div style="display:flex; flex-direction:column; gap:5px;">
            ${mysteryBoxes.map(m => `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:rgba(15,23,42,0.75); padding:6px 8px; border-radius:7px; border:1px solid rgba(255,255,255,0.08);">
                <div style="min-width:0;">
                  <div style="font-size:0.72rem; color:#fff; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${m.name}</div>
                  <div style="font-size:0.65rem; color:#fde047;">${Number(m.price).toLocaleString()} MMK ${m.worth ? '• ' + m.worth : ''}</div>
                </div>
                <button type="button" onclick="addMysteryBoxToCart('${m.id}')" style="flex-shrink:0; background:linear-gradient(135deg,#f59e0b,#d97706); color:#000; border:none; border-radius:6px; padding:4px 9px; font-size:0.68rem; font-weight:800; cursor:pointer;">+ ထည့်မည်</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    };

    // 15 & 16. ANONYMOUS DISCREET LIVE CHAT & FAQ BOT
    function handleFaqClick(faqQuestion) {
      appendChatMessage('user', faqQuestion);
      setTimeout(() => {
        let answer = '';
        if (faqQuestion.includes('ထုပ်ပိုးမှု') || faqQuestion.includes('အပြင်ကနေ')) {
          answer = 'လူကြီးမင်းတို့၏ Privacy ကို အလေးထားသောအားဖြင့် မည်သည့်ပစ္စည်းဖြစ်ကြောင်း အပြင်မှ လုံးဝမသိနိုင်အောင် Cosmetics (အလှကုန်) အမည်ဖြင့် သေချာစွာ လျှို့ဝှက်ထုပ်ပိုး ပေးပို့ပါသည်ခင်ဗျာ။';
        } else if (faqQuestion.includes('COD') || faqQuestion.includes('ငွေပေးချေ')) {
          answer = 'ရန်ကုန်မြို့တွင်းနှင့် မန္တလေးမြို့များ အပါအဝင် မြို့နယ်အများစုတွင် ပစ္စည်းရောက်မှငွေချေ (COD) စနစ်ဖြင့် မှာယူနိုင်ပါသည်ခင်ဗျာ။';
        } else {
          answer = 'ရန်ကုန်မြို့တွင်း ၁ - ၂ ရက်အတွင်း အိမ်အရောက်ပို့ပေးပြီး၊ နယ်မြို့များအတွက် ၂ - ၃ ရက်အတွင်း အိမ်အရောက် (သို့) ကားဂိတ်သို့ ပို့ဆောင်ပေးပါသည်ခင်ဗျာ။';
        }
        appendChatMessage('bot', answer);
      }, 400);
    }

// Dummy sendLiveChatMessage removed in favor of real async sendLiveChatMessage below

    function appendChatMessage(sender, text) {
      const area = document.getElementById('liveChatMessagesArea');
      if (!area) return;
      const b = document.createElement('div');
      b.className = `chat-bubble-msg ${sender}`;
      b.innerText = text;
      area.appendChild(b);
      area.scrollTop = area.scrollHeight;
    }

    // 17. COMMUNITY DISCUSSION BOARD
    var communityPosts = [];
    try {
      communityPosts = JSON.parse(localStorage.getItem('tm_community_posts')) || [];
    } catch(e) {}
    if (communityPosts.length === 0) {
      communityPosts = [
        { id: 'cp1', title: 'ပစ္စည်းလက်ခံရရှိမှု အဆင်ပြေပါသလား?', body: 'အထုပ်အပိုး လုံခြုံသပ်ရပ်ပြီး ပို့ဆောင်ပေးတာ အရမ်းစိတ်ချရပါတယ်ဗျာ။', approved: true, date: 'မနေ့က' },
        { id: 'cp2', title: 'ရေစိုခံ ပစ္စည်းတွေ သန့်ရှင်းရေးလုပ်နည်း', body: 'အသုံးပြုပြီးတိုင်း ရေနွေးနွေးလေးနှင့် သန့်စင်ပေးပြီး ခြောက်သွေ့အောင် ထားသင့်ပါတယ်။', approved: true, date: '၃ ရက်ခန့်က' }
      ];
    }


    const originalOpenDetail = openProductDetail;
    openProductDetail = function(id) {
      originalOpenDetail(id);
      const p = products.find(x => x.id === id);
      if (p) {
        renderFrequentlyBoughtTogether(p);
      }
    };

    const originalTrackOrder = trackOrder;
    trackOrder = function() {
      originalTrackOrder();
      const val = (document.getElementById('trackOrderIdInput')?.value || '').trim();
      const cleanVal = val.toLowerCase().replace(/[^0-9a-z-]/g, '');
      const cleanPhone = val.replace(/[^0-9]/g, '');

      const matched = orders.filter(o => {
        if (!o) return false;
        const oId = String(o.id || '').toLowerCase().replace(/[^0-9a-z-]/g, '');
        const phone = String(o.phone || '').replace(/[^0-9]/g, '');
        return (cleanPhone && phone.includes(cleanPhone)) || (cleanVal && oId.includes(cleanVal));
      });

      if (matched.length > 0) {
        matched.forEach((o, idx) => {
          const card = document.getElementById(`trackStoreCard_${idx}`);
          if (card) {
            const tl = document.createElement('div');
            tl.innerHTML = buildOrderTimelineHtml(o);
            card.parentNode.insertBefore(tl, card);
          }
        });
      }
    };

    // =========================================================================
    // DYNAMIC DISCOUNT REASONS PRESETS MANAGER (လိုသလောက် တိုး/ဖျက် စနစ်)
    // =========================================================================
    var defaultDiscountReasons = [
      '📦 ဗူးဖောက်ပြီးသား လျှော့ဈေး',
      '⚡ Demo စမ်းသပ်ပစ္စည်း',
      '🔥 Clearance အထူးလျှော့ဈေး',
      '🏷️ ဗူးအနည်းငယ်ချိုင့်/ဖိမိ',
      '🎁 အလုံးရေကန့်သတ် လျှော့ဈေး'
    ];
    var discountReasonPresets = defaultDiscountReasons;
    try {
      const sReasons = JSON.parse(localStorage.getItem('tm_discount_reason_presets'));
      if (Array.isArray(sReasons) && sReasons.length > 0) discountReasonPresets = sReasons;
    } catch(e) {}

    function renderAdminDiscountReasonChips() {
      const container = document.getElementById('adminDiscountReasonChips');
      if (!container) return;
      const currentVal = (document.getElementById('pDiscountReason')?.value || '').trim();

      container.innerHTML = discountReasonPresets.map((reason, idx) => {
        const isActive = currentVal === reason;
        return `
          <span class="reason-preset-chip ${isActive ? 'active' : ''}" onclick="selectDiscountReasonChip('${reason.replace(/'/g, "\\'")}')">
            ${reason}
            <span class="chip-del-btn" onclick="deleteDiscountReasonPreset(event, ${idx})" title="ဖျက်မည်">×</span>
          </span>
        `;
      }).join('');
    }

    function selectDiscountReasonChip(reasonText) {
      const input = document.getElementById('pDiscountReason');
      if (input) {
        if (input.value === reasonText) {
          input.value = ''; // Toggle off
        } else {
          input.value = reasonText;
        }
        renderAdminDiscountReasonChips();
      }
    }

    function addNewDiscountReasonPreset() {
      const inp = document.getElementById('newReasonPresetInput');
      const val = inp ? inp.value.trim() : '';
      if (!val) return alert('ကျေးဇူးပြု၍ အကြောင်းပြချက်အသစ် ရိုက်ထည့်ပါ');
      if (discountReasonPresets.includes(val)) return alert('ဤအကြောင်းပြချက် ထည့်ပြီးသားဖြစ်ပါသည်');

      discountReasonPresets.push(val);
      localStorage.setItem('tm_discount_reason_presets', JSON.stringify(discountReasonPresets));
      if (typeof fbDb !== 'undefined') fbDb.ref('shop_discount_reason_presets').set(discountReasonPresets);
      
      selectDiscountReasonChip(val);
      inp.value = '';
    }

    function deleteDiscountReasonPreset(event, idx) {
      if (event) event.stopPropagation();
      if (confirm(`ဤအကြောင်းပြချက် [ ${discountReasonPresets[idx]} ] ကို ဖျက်ရန် သေချာပါသလား?`)) {
        discountReasonPresets.splice(idx, 1);
        localStorage.setItem('tm_discount_reason_presets', JSON.stringify(discountReasonPresets));
        if (typeof fbDb !== 'undefined') fbDb.ref('shop_discount_reason_presets').set(discountReasonPresets);
        renderAdminDiscountReasonChips();
      }
    }

    // Firebase sync for discount reason presets
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_discount_reason_presets').on('value', snap => {
        const val = snap.val();
        if (Array.isArray(val) && val.length > 0) {
          discountReasonPresets = val;
          localStorage.setItem('tm_discount_reason_presets', JSON.stringify(discountReasonPresets));
          renderAdminDiscountReasonChips();
        }
      });
    }

    
    // =========================================================================
    // 1. GLOBAL SOUND NOTIFICATION & MUTE/UNMUTE SYSTEM
    // =========================================================================
    var isSoundMuted = localStorage.getItem('tm_sound_muted') === 'true';

    function playNotificationSound(type = 'bell') {
      if (isSoundMuted) return; // Muted by user or admin
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'chat') {
          // Cheerful chime (D5 -> A5)
          osc.type = 'sine';
          osc.frequency.setValueAtTime(587.33, ctx.currentTime);
          osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
          gain.gain.setValueAtTime(0.18, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
          osc.start();
          osc.stop(ctx.currentTime + 0.35);
        } else if (type === 'order') {
          // Success fanfare
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523.25, ctx.currentTime);
          osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12);
          osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.24);
          gain.gain.setValueAtTime(0.22, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
          osc.start();
          osc.stop(ctx.currentTime + 0.5);
        } else {
          // Soft bell
          osc.type = 'sine';
          osc.frequency.setValueAtTime(659.25, ctx.currentTime);
          gain.gain.setValueAtTime(0.2, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
          osc.start();
          osc.stop(ctx.currentTime + 0.3);
        }
      } catch(e) {}
    }

   // အသံ ဖွင့်/ပိတ် အခြေအနေကို မှတ်သားသည့် ကိန်းရှင်
let isAudioMuted = (localStorage.getItem('tm_sound_muted') === 'true');
function toggleGlobalSoundNotification() {
  // အခြေအနေကို တိုက်ရိုက် ပြောင်းပြန်လှန်ခြင်း
  isAudioMuted = !isAudioMuted;
  localStorage.setItem('tm_sound_muted', isAudioMuted ? 'true' : 'false');
  if (typeof isSoundMuted !== 'undefined') {
    isSoundMuted = isAudioMuted;
  }

  // မျက်နှာပြင် သင်္ကေတနှင့် အရောင်ကို ချက်ချင်း ပြောင်းလဲခြင်း
  applySoundToggleUI(isAudioMuted);

  // အသံမြည်စေခြင်း
  if (!isAudioMuted && typeof playNotificationSound === 'function') {
    playNotificationSound('bell');
  }

  // Toast စာတန်း အသိပေးခြင်း
  if (typeof showClipboardToast === 'function') {
    showClipboardToast(isAudioMuted ? '🔇 အသံ ပိတ်လိုက်ပါပြီ (Muted)' : '🔊 အသံ ဖွင့်လိုက်ပါပြီ (Unmuted)');
  }
}

async function applySoundToggleUI(muted) {
  const btn = document.getElementById('btnGlobalSoundToggle');
  if (!btn) return;

  if (muted) {
    btn.classList.add('muted');
    btn.title = '🔇 အသံ ပိတ်ထားပါသည် (ပြန်ဖွင့်ရန် နှိပ်ပါ)';
    // အနီရောင်နောက်ခံနှင့် အသံပိတ်သင်္ကေတ
    btn.innerHTML = '<span style="font-size: 1.25rem; line-height: 1; display: inline-block;">🔇</span>';
    btn.style.cssText = 'background: #ef4444 !important; border: 2px solid #b91c1c !important; box-shadow: 0 0 14px rgba(239, 68, 68, 0.9) !important; border-radius: 50% !important; width: 38px !important; height: 38px !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; cursor: pointer !important; padding: 0 !important;';
  } else {
    btn.classList.remove('muted');
    btn.title = '🔊 အသံ ဖွင့်ထားပါသည် (အသံပိတ်ရန် နှိပ်ပါ)';
    // အစိမ်းရောင်နောက်ခံနှင့် အသံဖွင့်သင်္ကေတ
    btn.innerHTML = '<span style="font-size: 1.25rem; line-height: 1; display: inline-block;">🔊</span>';
    btn.style.cssText = 'background: #10b981 !important; border: 2px solid #059669 !important; box-shadow: 0 0 14px rgba(16, 185, 129, 0.9) !important; border-radius: 50% !important; width: 38px !important; height: 38px !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; cursor: pointer !important; padding: 0 !important;';
  }
}

// စာမျက်နှာ စဖွင့်ဖွင့်ချင်း လက်ရှိအခြေအနေအတိုင်း UI ဆွဲတင်ခြင်း
applySoundToggleUI(isAudioMuted);

    function showVisualNotificationToast(title, msg, iconClass = 'fa-bell') {
      let toast = document.createElement('div');
      toast.className = 'sound-toast-noti';
      toast.innerHTML = `
        <div style="font-size:1.3rem; color:var(--gold);"><i class="fas ${iconClass}"></i></div>
        <div style="flex:1;">
          <b style="font-size:0.8rem; color:#fff; display:block;">${title}</b>
          <div style="font-size:0.72rem; color:#cbd5e1; margin-top:2px;">${msg}</div>
        </div>
        <button onclick="this.parentElement.remove()" style="background:none; border:none; color:#94a3b8; font-size:0.85rem; cursor:pointer;">×</button>
      `;
      document.body.appendChild(toast);
      playNotificationSound('chat');
      setTimeout(() => { if (toast.parentElement) toast.remove(); }, 5000);
    }

    // =========================================================================
    // 2. LIVE CHAT ENGINE & REALTIME ADMIN INBOX
    // =========================================================================
    var currentGuestSessionId = localStorage.getItem('tm_chat_session_id');
    if (!currentGuestSessionId) {
      currentGuestSessionId = 'guest_' + Math.floor(100000 + Math.random() * 900000);
      localStorage.setItem('tm_chat_session_id', currentGuestSessionId);
    }

    var selectedChatMediaFile = null;
    var selectedChatMediaType = null;
    var currentInquiringProduct = null;
    var adminActiveSelectedSession = null;
    var adminSelectedChatMediaFile = null;

    // Database-driven Auto Reply FAQ Chips & Keywords
    var defaultFaqChips = [
      { id: 'f1', title: '📦 ထုပ်ပိုးမှု လျှို့ဝှက်သလား?', answer: 'လူကြီးမင်းတို့၏ Privacy ကို အလေးထားသောအားဖြင့် မည်သည့်ပစ္စည်းဖြစ်ကြောင်း အပြင်မှ လုံးဝမသိနိုင်အောင် Cosmetics (အလှကုန်) အမည်ဖြင့် သေချာစွာ လျှို့ဝှက်ထုပ်ပိုး ပေးပို့ပါသည်ခင်ဗျာ။' },
      { id: 'f2', title: '💰 COD ရပါသလား?', answer: 'ရန်ကုန်မြို့တွင်းနှင့် မန္တလေးမြို့များ အပါအဝင် မြို့နယ်အများစုတွင် ပစ္စည်းရောက်မှငွေချေ (COD) စနစ်ဖြင့် မှာယူနိုင်ပါသည်ခင်ဗျာ။' },
      { id: 'f3', title: '🚚 ကြာချိန် ဘယ်လောက်လဲ?', answer: 'ရန်ကုန်မြို့တွင်း ၁ - ၂ ရက်အတွင်း အိမ်အရောက်ပို့ပေးပြီး၊ နယ်မြို့များအတွက် ၂ - ၃ ရက်အတွင်း အိမ်အရောက် (သို့) ကားဂိတ်သို့ ပို့ဆောင်ပေးပါသည်ခင်ဗျာ။' }
    ];
    var faqChipsList = defaultFaqChips;
    try {
      const sChips = JSON.parse(localStorage.getItem('tm_faq_chips'));
      if (Array.isArray(sChips) && sChips.length > 0) faqChipsList = sChips;
    } catch(e) {}

    var defaultKeywordRules = [
      { id: 'k1', key: 'ဈေး', answer: 'ပစ္စည်းတစ်ခုချင်းစီ၏ ဈေးနှုန်းကို ပစ္စည်းပုံအောက်တွင် အသေးစိတ် ဖော်ပြထားပါသည်ခင်ဗျာ။' },
      { id: 'k2', key: 'kpay', answer: 'KBZPay နှင့် WavePay နှစ်မျိုးလုံး ရရှိပါသည်ခင်ဗျာ (အကောင့်ဖုန်း: 09000000000)။' },
      { id: 'k3', key: 'deli', answer: 'ရန်ကုန်နှင့် မြို့ကြီးအများစု အိမ်အရောက် ပို့ဆောင်ခ ၃,၀၀၀ ကျပ်မှ ၅,၀၀၀ ကျပ် ဝန်းကျင် ရှိပါသည်ခင်ဗျာ။' }
    ];
    var keywordRulesList = defaultKeywordRules;
    try {
      const sRules = JSON.parse(localStorage.getItem('tm_keyword_rules'));
      if (Array.isArray(sRules) && sRules.length > 0) keywordRulesList = sRules;
    } catch(e) {}

    function renderDynamicFaqChips() {
      const bar = document.getElementById('dynamicFaqChipsBar');
      if (!bar) return;
      bar.innerHTML = faqChipsList.map(f => `
        <span class="chat-faq-pill" onclick="handleFaqChipClick('${f.id}')">${f.title}</span>
      `).join('');
    }

    function handleFaqChipClick(fId) {
      const item = faqChipsList.find(x => x.id === fId);
      if (!item) return;
      sendChatMessageItem('user', item.title);
      setTimeout(() => {
        sendChatMessageItem('bot', item.answer);
      }, 400);
    }

    function sendProductInquiryMessage() {
      if (!currentDetailProduct) return;
      const msg = `📦 [ပစ္စည်းမေးမြန်းမှု] ${currentDetailProduct.name} (SKU: ${currentDetailProduct.sku||'-'}) - ဈေးနှုန်း: ${Number(currentDetailProduct.price).toLocaleString()} MMK အကြောင်း သိရှိလိုပါသည်ခင်ဗျာ။`;
      document.getElementById('chatProductInquiryPreview').innerHTML = '';
      sendChatMessageItem('user', msg);
      setTimeout(() => {
        sendChatMessageItem('bot', `မင်္ဂလာပါခင်ဗျာ! ${currentDetailProduct.name} အတွက် စိတ်ဝင်စားမှုအတွက် ကျေးဇူးတင်ရှိပါသည်။ ဆိုင်ရှင် (Admin) ထံသို့ မေးမြန်းချက် ပို့ထားပေးပြီး မကြာမီ ပစ္စည်းလက်တွေ့ အချက်အလက်နှင့်တကွ ဖြေကြားပေးပါမည်ခင်ဗျာ။`);
      }, 450);
    }

    function restartChatSession() {
      if (confirm('စကားဝိုင်းအသစ် ပြန်လည်စတင်ရန် သေချာပါသလား?')) {
        currentGuestSessionId = 'guest_' + Math.floor(100000 + Math.random() * 900000);
        localStorage.setItem('tm_chat_session_id', currentGuestSessionId);
        const area = document.getElementById('liveChatMessagesArea');
        if (area) {
          area.innerHTML = '<div class="chat-bubble-msg bot">မင်္ဂလာပါခင်ဗျာ! Tolimoli Myanmar မှ ကြိုဆိုပါတယ်။ Auto Bot မှ ချက်ချင်း ကူညီဖြေကြားပေးမည့်အပြင် ဆိုင်ရှင် (Admin) မှလည်း စာသား၊ ဓာတ်ပုံ၊ ဗီဒီယိုများဖြင့် တိုက်ရိုက် ဖြေကြားပေးပါမည်ခင်ဗျာ။</div>';
        }
        initRealtimeChatListener();
        showClipboardToast('စကားဝိုင်းအသစ် စတင်လိုက်ပါပြီ');
      }
    }

    function handleChatMediaFileChosen(e) {
      const file = e.target.files[0];
      if (!file) return;
      selectedChatMediaFile = file;
      selectedChatMediaType = file.type.startsWith('video') ? 'video' : 'image';
      
      const bar = document.getElementById('chatMediaPreviewBar');
      const txt = document.getElementById('chatMediaPreviewText');
      if (bar && txt) {
        bar.style.display = 'flex';
        txt.innerText = `📎 ${selectedChatMediaType === 'video' ? '🎥 ဗီဒီယို' : '📷 ဓာတ်ပုံ'}: ${file.name} (${Math.round(file.size/1024)} KB)`;
      }
    }

    function clearSelectedChatMedia() {
      selectedChatMediaFile = null;
      selectedChatMediaType = null;
      const fInp = document.getElementById('chatMediaFileInput');
      if (fInp) fInp.value = '';
      const bar = document.getElementById('chatMediaPreviewBar');
      if (bar) bar.style.display = 'none';
    }

    async function sendLiveChatMessage() {
      if(location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
        const input=document.getElementById('liveChatUserInput'),text=input?.value?.trim()||'';if(!text&&!selectedChatMediaFile)return;
        await Promise.resolve(window.tlmLegacyBoundedReady);
        const ui=window.tlmLegacyPrivateChatUi,r=selectedChatMediaFile?await ui?.postOwnMedia(selectedChatMediaFile,text):await ui?.postOwn(text);
        if(!r?.ok)return alert('Test စာ/ဖိုင် မသိမ်းရသေးပါ။ မူလစာ/ဖိုင်ဖြင့် ပြန်စမ်းပါ');
        if(input)input.value='';clearSelectedChatMedia();await refreshPrivateGuestChat();return;
      }
      const input = document.getElementById('liveChatUserInput');
      const text = input ? input.value.trim() : '';
      if (!text && !selectedChatMediaFile) return;

      const btn = document.getElementById('btnSendChatMsg');
      if (btn) btn.disabled = true;

      let mediaUrl = '';
    let mType = selectedChatMediaType;

    if (selectedChatMediaFile) {
      if (mType === 'image') {
        mediaUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
              const maxDim = 960;
              let w = img.width, h = img.height;
              if (w > maxDim || h > maxDim) {
                if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
                else { w = Math.round(w * maxDim / h); h = maxDim; }
              }
              const canvas = document.createElement('canvas');
              canvas.width = w; canvas.height = h;
              canvas.getContext('2d').drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL('image/jpeg', 0.78));
            };
            img.onerror = () => resolve(ev.target.result);
            img.src = ev.target.result;
          };
          reader.readAsDataURL(selectedChatMediaFile);
        });
      } else {
        mediaUrl = await readFileAsBase64(selectedChatMediaFile);
      }
    }

      let finalMediaUrl = mediaUrl;
  if (mediaUrl && mType === 'image') {
    const tgLink = await sendTelegramChatAlert(currentGuestSessionId, text, mediaUrl);
    if (tgLink) finalMediaUrl = tgLink;
  } else {
    sendTelegramChatAlert(currentGuestSessionId, text, mediaUrl);
  }

  sendChatMessageItem('user', text, finalMediaUrl, mType);
  clearSelectedChatMedia();
  if (input) input.value = '';
  if (btn) btn.disabled = false;

  // Check Keyword Rules for instant Auto Reply
  checkKeywordAutoReply(text);
    }

    function checkKeywordAutoReply(userText) {
      if (!userText) return;
      const lower = userText.toLowerCase().trim();
      let matchedRule = null;
      for (const rule of keywordRulesList) {
        if (rule.key && lower.includes(rule.key.toLowerCase().trim())) {
          matchedRule = rule;
          break;
        }
      }

      if (matchedRule) {
        setTimeout(() => {
          sendChatMessageItem('bot', matchedRule.answer);
        }, 500);
      }
    }

    function sendChatMessageItem(sender, text, mediaUrl = '', mediaType = '') {
      const msgObj = {
        sender: sender,
        text: text || '',
        mediaUrl: mediaUrl || '',
        mediaType: mediaType || '',
        timestamp: Date.now(),
        timeStr: formatExactDateTime(new Date())
      };

      // Push to Firebase Realtime Database
      if (typeof fbDb !== 'undefined') {
        try { localStorage.setItem('tm_chat_active_' + currentGuestSessionId, '1'); } catch (e) {}
        fbDb.ref(`support_chats/${currentGuestSessionId}/messages`).push(msgObj);
        fbDb.ref(`support_chats/${currentGuestSessionId}/lastUpdate`).set(Date.now());
        fbDb.ref(`support_chats/${currentGuestSessionId}/lastMessage`).set(text || (mediaType === 'video' ? '🎥 ဗီဒီယို' : '📷 ဓာတ်ပုံ'));
      }
    }

    // In-App Media Viewer Controller
    function openInAppMediaViewer(type, src) {
  let modal = document.getElementById('inAppMediaModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'inAppMediaModal';
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
    modal.innerHTML = `<div style="background:#0f172a; border:1px solid rgba(255,255,255,0.15); border-radius:12px; padding:14px; max-width:92vw; max-height:90vh; display:flex; flex-direction:column; gap:10px; box-shadow:0 20px 50px rgba(0,0,0,0.8);">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:16px;">
        <span id="inAppMediaTitle" style="color:#fff; font-weight:600; font-size:14px;"></span>
        <button onclick="document.getElementById('inAppMediaModal').style.display='none'" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 10px; cursor:pointer; font-weight:bold;">✕ ပိတ်မည်</button>
      </div>
      <div id="inAppMediaContainer" style="display:flex; justify-content:center; align-items:center; overflow:auto;"></div>
    </div>`;
    document.body.appendChild(modal);
  }
  const box = document.getElementById('inAppMediaContainer');
  const title = document.getElementById('inAppMediaTitle');
  if (!box) return;

  if (type === 'youtube') {
    if (title) title.innerHTML = '▶️ YouTube Video Player';
    box.innerHTML = `<iframe width="560" height="315" style="max-width:85vw;" src="https://www.youtube.com/embed/${src}?autoplay=1" frameborder="0" allowfullscreen></iframe>`;
  } else if (type === 'video') {
    if (title) title.innerHTML = '🎬 Video Player';
    box.innerHTML = `<video controls autoplay src="${src}" style="max-width:85vw; max-height:75vh; border-radius:8px;"></video>`;
  } else {
    if (title) title.innerHTML = '🖼️ ဓာတ်ပုံ အကြီးချဲ့ကြည့်ရှုခြင်း';
    box.innerHTML = `<img src="${src}" style="max-width:85vw; max-height:75vh; object-fit:contain; border-radius:8px;" loading="lazy" decoding="async">`;
  }

  modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.82); display:flex; justify-content:center; align-items:center; z-index:9999999; padding:16px;';
  modal.classList.add('active');
}

    // Chat Bubble Renderer (Supports YouTube, Videos, Images and Links)
    function renderChatMessageBubble(sender, text, mediaUrl = '', mediaType = '', timeStr = '') {
      const area = document.getElementById('liveChatMessagesArea');
      if (!area) return;

      const bubble = document.createElement('div');
      const isUser = sender === 'user';
      const isAdmin = sender === 'admin';
      bubble.className = `chat-bubble-msg ${isUser ? 'user' : 'bot'}`;
      if (isAdmin) bubble.style.border = '1px solid var(--gold)';

      let mediaHtml = '';
      if (mediaUrl) {
        if (mediaType === 'video') {
          mediaHtml = `<div style="position:relative; margin-top:4px;">
            <video controls src="${esc(mediaUrl || '')}" style="width:100%; max-height:200px; border-radius:6px;"></video>
            <button type="button" onclick="openInAppMediaViewer('video', '${mediaUrl}')" style="position:absolute; top:6px; right:6px; background:rgba(0,0,0,0.7); border:1px solid #fff; color:#fff; font-size:10px; border-radius:4px; padding:2px 6px; cursor:pointer;"><i class="fas fa-expand"></i> ချဲ့ကြည့်မည်</button>
          </div>`;
        } else {
      mediaHtml = `<img src="${esc(mediaUrl || '')}" onclick="openAdminChatPhotoZoom(this.src)" style="max-width:100%; max-height:180px; border-radius:6px; margin-top:4px; cursor:pointer; display:block;" title="ပုံအကြီးချဲ့ကြည့်ရန်" loading="lazy" decoding="async">`;
    }
      }

      const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s ?? '').replace(/&/g,'&').replace(/</g,'<').replace(/>/g,'>').replace(/"/g,'"').replace(/'/g,'&#39;'));
      let formattedText = esc(text || '');
      if (formattedText) {
        // ၁။ YouTube Link ပါလာပါက Chat ထဲတွင် Player ပြသပြီး Click နှိပ်လျှင် App ထဲတွင် တန်းကြည့်စေခြင်း
        const ytRegex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/gi;
        const ytMatch = ytRegex.exec(formattedText);

        if (ytMatch && ytMatch[1]) {
          const videoId = ytMatch[1];
          formattedText = formattedText.replace(ytRegex, () => {
            return `<br>
              <div style="background:#000; border:1px solid #334155; border-radius:8px; padding:6px; margin-top:6px; text-align:center;">
                <iframe loading="lazy" width="100%" height="160" src="https://www.youtube.com/embed/${videoId}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="border-radius:6px; border:none;"></iframe>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
                  <button type="button" onclick="openInAppMediaViewer('youtube', '${videoId}')" style="background:#ff0000; color:#fff; border:none; padding:4px 8px; border-radius:4px; font-size:10.5px; font-weight:bold; cursor:pointer;">
                    <i class="fab fa-youtube"></i> App ထဲတွင် ချဲ့ကြည့်မည်
                  </button>
                  <span style="font-size:10px; color:#94a3b8;">YouTube Video</span>
                </div>
              </div>`;
          });
        }
        // ၂။ Video Direct Link (mp4, webm, mov) ပါလာပါက Video Player တန်းပြပေးခြင်း
        else if (/(https?:\/\/[^\s]+?\.(?:mp4|webm|mov))/gi.test(formattedText)) {
          formattedText = formattedText.replace(/(https?:\/\/[^\s]+?\.(?:mp4|webm|mov))/gi, (url) => {
            return `<br><video controls src="${url}" style="width:100%; max-height:180px; border-radius:6px; margin-top:4px;"></video>
            <button type="button" onclick="openInAppMediaViewer('video', '${url}')" style="background:#0284c7; color:#fff; border:none; padding:3px 7px; border-radius:4px; font-size:10px; margin-top:2px; cursor:pointer;"><i class="fas fa-expand"></i> ဗီဒီယို အကြီးကြည့်မည်</button>`;
          });
        }
        // ၃။ Image Direct Link (png, jpg, jpeg, webp, gif) ပါလာပါက ဓာတ်ပုံ တန်းပြပြီး Click နှိပ်လျှင် ချဲ့ကြည့်စေခြင်း
        else if (/(https?:\/\/[^\s]+?\.(?:png|jpg|jpeg|gif|webp))/gi.test(formattedText)) {
          formattedText = formattedText.replace(/(https?:\/\/[^\s]+?\.(?:png|jpg|jpeg|gif|webp))/gi, (url) => {
            return `<br><img src="${url}" style="max-width:100%; max-height:180px; border-radius:6px; margin-top:4px; cursor:pointer; border:1px solid rgba(255,255,255,0.2);" onclick="openInAppMediaViewer('image', '${url}')" loading="lazy" decoding="async">`;
          });
        }
        // ၄။ အခြား Web Link များဖြစ်ပါက နှိပ်၍ရသော Clickable Link ပြုလုပ်ပေးခြင်း
        else {
          formattedText = formattedText.replace(/(https?:\/\/[^\s]+)/g, (url) => {
            return `<a href="${url}" target="_blank" style="color:#38bdf8; text-decoration:underline; word-break:break-all;">${url}</a>`;
          });
        }
      }

      // Guest Tag
      const guestNumber = currentGuestSessionId ? currentGuestSessionId.replace('guest_', '').replace('cust_', '') : '';
      const guestTagHtml = `<span style="font-size:0.65rem; background:rgba(255,255,255,0.18); color:#fde047; font-weight:700; padding:1px 6px; border-radius:4px; display:inline-block; margin-bottom:3px;"><i class="fas fa-user"></i> Guest #${guestNumber}</span><br>`;

      bubble.innerHTML = `
        ${isAdmin ? '<span class="chat-admin-tag"><i class="fas fa-crown"></i> Admin Official</span><br>' : isUser ? guestTagHtml : ''}
        ${formattedText ? `<span>${formattedText}</span>` : ''}
        ${mediaHtml}
        <span style="font-size:9.5px; opacity:0.6; display:block; margin-top:3px; text-align:right;">${esc(timeStr || '')}</span>
      `;

      area.appendChild(bubble);
      area.scrollTop = area.scrollHeight;
    }

  let _activeLiveChatRef = null;
  let _activeLiveChatCb = null;
  let _lastRenderedAdminMsgTs = 0;

  function renderGuestChatMessagesSnapshot(val) {
    const area = document.getElementById('liveChatMessagesArea');
    if (!area) return;
    area.innerHTML = '<div class="chat-bubble-msg bot">မင်္ဂလာပါခင်ဗျာ! Tolimoli Myanmar မှ ကြိုဆိုပါတယ်။ Auto Bot မှ ချက်ချင်း ကူညီဖြေကြားပေးမည့်အပြင် ဆိုင်ရှင် (Admin) မှလည်း စာသား၊ ဓာတ်ပုံ၊ ဗီဒီယိုများဖြင့် တိုက်ရိုက် ဖြေကြားပေးပါမည်ခင်ဗျာ။</div>';
    if (!val) return;
    let newestAdminTs = _lastRenderedAdminMsgTs;
    const entries = Object.entries(val).sort((a, b) => Number(a[1]?.timestamp || 0) - Number(b[1]?.timestamp || 0));
    entries.forEach(([mKey, m]) => {
      if (!m) return;
      if (typeof renderUpgradedChatMessageBubble === 'function') {
        renderUpgradedChatMessageBubble(m.sender, m.text, m.mediaUrl, m.mediaType, m.timeStr, m.isRead, m.replyTo, mKey, m);
      }
      const ts = Number(m.timestamp || 0);
      if (m.sender === 'admin' && ts > newestAdminTs) newestAdminTs = ts;
    });
    area.scrollTop = area.scrollHeight;
    if (typeof updateMessageReadStatus === 'function') {
      updateMessageReadStatus(currentGuestSessionId, 'user');
    }
    if (newestAdminTs > _lastRenderedAdminMsgTs) {
      if (_lastRenderedAdminMsgTs > 0 && typeof playNotificationSound === 'function') {
        playNotificationSound('chat');
      }
      _lastRenderedAdminMsgTs = newestAdminTs;
    }
  }

  async function refreshPrivateGuestChat(){
    const ui=window.tlmLegacyPrivateChatUi;if(!ui)return;
    const self=await ui.own();if(!self.ok)return;
    const r=await ui.view(self.threadId);if(r.ok)ui.render(document,document.getElementById('liveChatMessagesArea'),r.rows,self.threadId);
  }
  function initRealtimeChatListener() {
    if(location.origin==='https://tolimoli-stock-test-20261222.pages.dev'){
      Promise.resolve(window.tlmLegacyBoundedReady).then(refreshPrivateGuestChat).catch(()=>{});
      if(!window.tlmTestChatTimer)window.tlmTestChatTimer=setInterval(()=>{
        const modal=document.getElementById('liveChatModal');if(!modal||!modal.classList.contains('active')){clearInterval(window.tlmTestChatTimer);window.tlmTestChatTimer=null;return;}
        refreshPrivateGuestChat().catch(()=>{});
      },5000);
      return;
    }
    if (typeof fbDb === 'undefined' || !currentGuestSessionId) return;
    const area = document.getElementById('liveChatMessagesArea');
    if (!area) return;

    const chatHeader = document.getElementById('liveChatHeaderTitle');
    if (chatHeader && currentGuestSessionId) {
      const gNum = currentGuestSessionId.replace('guest_', '').replace('cust_', '');
      chatHeader.innerHTML = `Discreet Live Support <span style="font-size:0.7rem; color:#fde047; font-weight:bold;">(Guest #${gNum})</span>`;
    }

    if (_activeLiveChatRef && _activeLiveChatCb) {
      try { _activeLiveChatRef.off('value', _activeLiveChatCb); } catch (_) {}
    }

    const ref = fbDb.ref(`support_chats/${currentGuestSessionId}/messages`);
    const cb = (snap) => {
      if (snap && snap.exists()) {
        try { localStorage.setItem('tm_chat_active_' + currentGuestSessionId, '1'); } catch (e) {}
      }
      renderGuestChatMessagesSnapshot(snap ? snap.val() : null);
    };
    _activeLiveChatRef = ref;
    _activeLiveChatCb = cb;
    ref.on('value', cb);
  }

  window.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('liveChatModal');
    if (modal) {
      const obs = new MutationObserver(() => {
        const isVisible = modal.classList.contains('active') || (modal.style.display && modal.style.display !== 'none');
        if (isVisible) initRealtimeChatListener();
      });
      obs.observe(modal, { attributes: true, attributeFilter: ['class', 'style'] });
    }
  });

    // ၁။ ဝယ်သူပို့သော စာတိုကို Telegram Topic အခန်းထဲသို့ ပို့ခြင်း
    async function sendTelegramChatAlert(sessionId, text, mediaUrl) {
  const gNum = sessionId ? sessionId.replace('guest_', '').replace('cust_', '') : '';

  try {
    let threadId = localStorage.getItem('tm_tg_topic_' + sessionId);

    if (!threadId) {
      try {
        const topicRes = await fetch('/api/telegram-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'createForumTopic',
            sessionName: `👤 Guest #${gNum}`
          })
        });
        if (topicRes.ok) {
          const topicData = await topicRes.json();
          if (topicData.ok && topicData.result) {
            threadId = topicData.result.message_thread_id;
            localStorage.setItem('tm_tg_topic_' + sessionId, threadId);
            if (typeof fbDb !== 'undefined') {
              fbDb.ref(`support_chats/${sessionId}/telegramThreadId`).set(threadId);
            }
          }
        } else {
          console.warn('Telegram createForumTopic HTTP:', topicRes.status);
        }
      } catch (topicErr) {
        console.warn('Telegram createForumTopic skipped:', topicErr);
      }
    }

    const isBase64Img = mediaUrl && String(mediaUrl).startsWith('data:image');
      const msg = `💬 <b>[မေးမြန်းစာတို အသစ်]</b>\n` +
        `👤 <b>ဝယ်သူ:</b> <code>Guest #${gNum}</code>\n` +
        `📝 <b>စာသား:</b> ${text || (mediaUrl ? '📷 ဓာတ်ပုံ / မီဒီယာ' : '(မီဒီယာဖိုင်)')}\n` +
        (mediaUrl && !isBase64Img ? `📎 <b>ဖိုင်:</b> <a href="${mediaUrl}">မီဒီယာကြည့်ရန် နှိပ်ပါ</a>\n` : '');

    const tgRes = await fetch('/api/telegram-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'sendLiveChat',
        messageText: msg,
        mediaUrl: mediaUrl || '',
        mediaType: mediaUrl ? 'image' : '',
        topicId: threadId || null
      })
    });
    if (!tgRes.ok) {
      console.warn('Telegram sendLiveChat HTTP:', tgRes.status);
      return mediaUrl || '';
    }
    const tgData = await tgRes.json();
    return tgData.streamUrl || mediaUrl || '';
  } catch (err) {
    console.warn('Telegram Chat alert error:', err);
  }
}

  // =========================================================================
    // [Lazy-loaded via js/admin.js: Admin Live Chat Inbox & Auto-Reply Rules]

// [Lazy-loaded via js/admin.js: Admin Delivery Stations Directory]

// GLOBAL ADMIN & CUSTOMER BACKGROUND CHAT NOTIFICATION LISTENER
    function initAdminGlobalChatBackgroundListener() {
      if (typeof fbDb === 'undefined') return;

      // ၁။ ADMIN သီးသန့် NOTI - Admin Modal ဖွင့်ထားမှသာ ဝယ်သူစာပို့သံနှင့် Noti ပေါ်မည်
      const attachAdminChatNoti = () => {
    if (window._adminChatNotiAttached) return;
    window._adminChatNotiAttached = true;
  fbDb.ref('support_chats').on('child_changed', snap => {
        const sId = snap.key;
        const data = snap.val();
        const isAdminLoggedIn = document.getElementById('adminModal')?.classList.contains('active');

        if (isAdminLoggedIn && data && data.lastSender === 'user') {
          showVisualNotificationToast('💬 Live Chat သတင်းအသစ်', `ဝယ်သူ [${sId}] ထံမှ: ${data.lastMessage || 'စာတိုအသစ်'}`, 'fa-comments');
          playNotificationSound('chat');
          if (document.getElementById('liveChatAdminTab')?.classList.contains('active')) {
            renderAdminChatSessionsList();
          }
        }
      });
      };

      // ၂။ CUSTOMER သီးသန့် NOTI - မိမိဖုန်းရှိ Guest Session သို့ Admin က စာပြန်မှသာ အသံမြည်စေခြင်း
      const mySessionId = localStorage.getItem('tm_chat_session_id') || (typeof currentGuestSessionId !== 'undefined' ? currentGuestSessionId : null);
      if (mySessionId) {
        fbDb.ref(`support_chats/${mySessionId}/messages`).on('child_added', snap => {
          const m = snap.val();
          if (m && m.sender === 'admin' && (Date.now() - (m.timestamp || 0)) < 15000) {
            playNotificationSound('chat');
          }
        });
      }
    }

    window.addEventListener('load', () => {
      initAdminGlobalChatBackgroundListener();
      drawSpinWheel();
      renderMysteryBoxesUI();
      if (typeof renderCommunityPostsUI === 'function') renderCommunityPostsUI();
      applyCosmeticsThemeUI();
      renderAdminDiscountReasonChips();
      if (typeof updateSoundToggleUI === 'function') updateSoundToggleUI();
      renderDynamicFaqChips();
      initRealtimeChatListener();
      if (typeof checkCustomerOrderUpdatesOnLoad === 'function') checkCustomerOrderUpdatesOnLoad();
      if (typeof renderAdminStationTypesUI === 'function') renderAdminStationTypesUI();
      if (typeof renderAdminStationsDirectory === "function") renderAdminStationsDirectory();
      if (typeof populateStationSelectOptions === 'function') populateStationSelectOptions();
      initFocSettingsListener();
      if (typeof initPromoModulesToggleState === 'function') initPromoModulesToggleState();
    });

    // =========================================================================
    // 🌟 တိုးချဲ့စနစ်သစ်များနှင့် FIREBASE CLOUD SYNC LOGIC များ
    // =========================================================================

    // ၁။ Discounts & VIP Firebase Realtime Sync (Clear Data ကာကွယ်ရန်)
    fbDb.ref('shop_discounts').on('value', snap => {
      const val = snap.val();
      if (val) {
        discounts = Array.isArray(val) ? val : Object.values(val);
        localStorage.setItem('tm_discounts', JSON.stringify(discounts));
      } else {
        fbDb.ref('shop_discounts').set(discounts);
      }
      if (typeof renderDiscountsList === 'function') renderDiscountsList();
    });

    fbDb.ref('shop_vip_config').on('value', snap => {
      const val = snap.val();
      if (val) {
        vipConfig = Object.assign(vipConfig, val);
        localStorage.setItem('tm_vip_config', JSON.stringify(vipConfig));
        if (typeof renderDiscountsList === 'function') renderDiscountsList();
      }
    });

    // ၃။ ကူပွန်အသုံးပြုမှု စစ်ဆေးခြင်း (Paused, Limit & Expiry Check)
window.applyDiscountCoupon = window.applyDiscountCoupon = applyDiscountCoupon = function() {
  const inputEl = document.getElementById('couponCodeInput');
  const code = (inputEl ? inputEl.value : '').trim().toUpperCase();
  const notice = document.getElementById('couponNotice');
  if (!code) {
    currentAppliedDiscount = 0;
    window.currentAppliedCouponCode = '';
    window.currentAppliedCouponCategory = '';
    if (notice) notice.innerHTML = '<span style="color:#fbbf24;">⚠️ ကူပွန်ကုဒ် အရင်ရိုက်ထည့်ပါ</span>';
    if (typeof updateCheckoutGrandTotal === 'function') updateCheckoutGrandTotal();
    renderCartUI();
    return;
  }

  const list = (typeof discounts !== 'undefined' && Array.isArray(discounts)) ? discounts : [];
  const dObj = list.find(d => (d.code || '').trim().toUpperCase() === code);
  if (!dObj) {
    currentAppliedDiscount = 0;
    window.currentAppliedCouponCode = '';
    window.currentAppliedCouponCategory = '';
    if (notice) notice.innerHTML = '<span style="color:#ef4444;">❌ ကုဒ်နံပါတ် မှားယွင်းနေပါသည် (သို့) စာရင်းထဲ မရှိပါ</span>';
    if (typeof updateCheckoutGrandTotal === 'function') updateCheckoutGrandTotal();
    renderCartUI();
    return;
  }

  if (dObj.paused) {
    currentAppliedDiscount = 0;
    if (notice) notice.innerHTML = '<span style="color:#f59e0b;">⏸️ ဤကူပွန်ကုဒ်ကို ခေတ္တပိတ်ထားပါသည်</span>';
    if (typeof updateCheckoutGrandTotal === 'function') updateCheckoutGrandTotal();
    renderCartUI();
    return;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  if (dObj.expiry && dObj.expiry < todayStr) {
    currentAppliedDiscount = 0;
    if (notice) notice.innerHTML = '<span style="color:#ef4444;">⚠️ ဤကူပွန်ကုဒ် သက်တမ်းကုန်ဆုံးသွားပါပြီ</span>';
    if (typeof updateCheckoutGrandTotal === 'function') updateCheckoutGrandTotal();
    renderCartUI();
    return;
  }

  const usedCnt = dObj.used || dObj.usedCount || 0;
  if (dObj.limit > 0 && usedCnt >= dObj.limit) {
    currentAppliedDiscount = 0;
    if (notice) notice.innerHTML = '<span style="color:#ef4444;">⚠️ ဤကူပွန် အသုံးပြုနိုင်သည့် အကြိမ်ရေ ပြည့်သွားပါပြီ</span>';
    if (typeof updateCheckoutGrandTotal === 'function') updateCheckoutGrandTotal();
    renderCartUI();
    return;
  }

  const subTotal = Array.isArray(cart) ? cart.reduce((acc, c) => acc + ((Number(c.price) || 0) * (Number(c.qty) || 1)), 0) : 0;
  const deliFeeNow = (typeof currentDeliveryFee !== 'undefined') ? (Number(currentDeliveryFee) || 0) : 0;
  const isDeliCoupon = (dObj.category === 'deli') || code.startsWith('DE') || code.includes('DELI');

  let discVal = 0;
  if (dObj.type === 'percent') {
    const baseAmt = isDeliCoupon ? (deliFeeNow > 0 ? deliFeeNow : 5000) : subTotal;
    discVal = Math.round((baseAmt * (Number(dObj.val) || 0)) / 100);
  } else {
    discVal = Number(dObj.val) || 0;
  }

  // Deli ကူပွန်ဖြစ်ပါက ပို့ဆောင်ခထက် ပိုမနုတ်မိစေရန် (မြို့နယ် မရွေးရသေးပါက ကူပွန်တန်ဖိုး မှတ်ထားမည်)
  if (isDeliCoupon && deliFeeNow > 0 && discVal > deliFeeNow) {
    discVal = deliFeeNow;
  }

  currentAppliedDiscount = discVal;
  window.currentAppliedCouponCode = code;
  window.currentAppliedCouponCategory = dObj.category || (isDeliCoupon ? 'deli' : 'discount');
  window.currentAppliedCouponObj = dObj;

  if (notice) {
    if (isDeliCoupon && deliFeeNow === 0) {
      notice.innerHTML = `<span style="color:#10b981; font-weight:600;">✅ Deli ပို့ခ လျှော့ဈေး "${code}" (- ${discVal.toLocaleString()} Ks) အသက်ဝင်ပါပြီ (မြို့နယ် ရွေးလိုက်ပါက Deli ခထဲမှ နုတ်ပေးပါမည်)</span>`;
    } else {
      const labelTxt = isDeliCoupon ? 'Deli ပို့ခ လျှော့ဈေး' : 'Promo Code';
      notice.innerHTML = `<span style="color:#10b981; font-weight:600;">✅ ${labelTxt} "${code}" အသုံးပြုပြီးပါပြီ (- ${currentAppliedDiscount.toLocaleString()} Ks)</span>`;
    }
  }
  if (typeof updateCheckoutGrandTotal === 'function') updateCheckoutGrandTotal();
  renderCartUI();
};
async function checkCartStockReservation() {
      const hasLowStockItem = cart.some(item => {
        const p = products.find(prod => prod.id === item.id);
        return p && Number(p.stock) <= 2;
      });

      const banner = document.getElementById('cartReservationBanner');
      if (hasLowStockItem && cart.length > 0) {
        if (banner) banner.style.display = 'flex';
        if (!cartReservationTimer) {
          cartReservationSeconds = 600;
          cartReservationTimer = setInterval(() => {
            cartReservationSeconds--;
            const mins = Math.floor(cartReservationSeconds / 60);
            const secs = cartReservationSeconds % 60;
            const timerVal = document.getElementById('cartReservationTimerVal');
            if (timerVal) timerVal.innerText = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

            if (cartReservationSeconds <= 0) {
              clearInterval(cartReservationTimer);
              cartReservationTimer = null;
              cart = [];
              saveCart();
              renderCartUI();
              alert('⏰ မှာယူချိန် ၁၀ မိနစ် ကျော်လွန်သွားသဖြင့် အခြားဝယ်သူများ ဝယ်ယူနိုင်ရန် လက်ကျန်ပစ္စည်းကို ပြန်လွှတ်ပေးလိုက်ပါပြီခင်ဗျာ။');
              closeModal('cartModal');
            }
          }, 1000);
        }
      } else {
        if (banner) banner.style.display = 'none';
        if (cartReservationTimer) {
          clearInterval(cartReservationTimer);
          cartReservationTimer = null;
        }
      }
    }

    // မူရင်း renderCartUI အား Timer & Progress Bar ချိတ်ဆက်ခြင်း
    const baseRenderCartUI = renderCartUI;
    renderCartUI = function() {
      baseRenderCartUI();
      checkCartStockReservation();
      renderCheckoutFocSection();
      if (typeof checkCartNonCodRestriction === 'function') checkCartNonCodRestriction();
    };

    // ၅။ Tiered FOC, Milestone Progress Bar & Custom Photo Gift
    renderCheckoutFocSection = function() {
      const container = document.getElementById('checkoutFocContainer');
      const progressBox = document.getElementById('focProgressBarContainer');
      if (!container) return;

      const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
      const min1 = focConfig.minAmount || 30000;
      const min2 = focConfig.tier2Amount || 60000;

      // Milestone Progress Bar ပြသခြင်း
      if (progressBox && focConfig.enabled && cart.length > 0) {
        progressBox.style.display = 'block';
        let pct = 0;
        let msg = '';
        if (subtotal < min1) {
          pct = Math.min(100, (subtotal / min1) * 100);
          msg = `နောက်ထပ် <b>${(min1 - subtotal).toLocaleString()} Ks</b> ဖိုး ထပ်ဝယ်ပါက 🎁 အဆင့် ၁ အခမဲ့လက်ဆောင် ရရှိပါမည်!`;
        } else if (subtotal < min2) {
          pct = Math.min(100, ((subtotal - min1) / (min2 - min1)) * 100);
          msg = `🎉 အဆင့် ၁ လက်ဆောင် ရရှိပါပြီ! နောက်ထပ် <b>${(min2 - subtotal).toLocaleString()} Ks</b> ဖိုး ထပ်ဝယ်ပါက 👑 VIP လက်ဆောင်ကြီး ထပ်မံရရှိပါမည်!`;
        } else {
          pct = 100;
          msg = `🔥 ဂုဏ်ယူပါသည်! အဆင့် ၂ VIP အထူးလက်ဆောင် ရရှိပြီးဖြစ်ပါသည်!`;
        }
        progressBox.innerHTML = `
          <div style="font-size:0.75rem; color:#fde047;">${msg}</div>
          <div style="height:10px; background:rgba(255,255,255,0.1); border-radius:5px; overflow:hidden; margin-top:5px;">
            <div style="height:100%; width:${pct}%; background:linear-gradient(90deg, #10b981, #00ff88); transition:width 0.3s ease;"></div>
          </div>
        `;
      } else if (progressBox) {
        progressBox.style.display = 'none';
      }

      if (!focConfig.enabled || subtotal < min1 || !focConfig.selectedGifts || focConfig.selectedGifts.length === 0) {
        container.style.display = 'none';
        currentCustomerSelectedFocGift = null;
        return;
      }

      container.style.display = 'block';
      const availableGifts = focConfig.selectedGifts.filter(g => subtotal >= min2 ? true : (g.tier != 2));

      if (focConfig.mode === 'auto') {
        currentCustomerSelectedFocGift = availableGifts[0] || focConfig.selectedGifts[0];
        container.innerHTML = `
          <div style="background:rgba(16,185,129,0.1); border:1px solid #10b981; border-radius:8px; padding:10px; margin:8px 0; display:flex; align-items:center; gap:8px;">
            <img src="${currentCustomerSelectedFocGift.image || 'logo.png'}" style="width:40px; height:40px; border-radius:6px; object-fit:cover;">
            <div>
              <div style="color:#00ff88; font-weight:bold; font-size:0.78rem;">🎁 ${focConfig.title || 'အထူးလက်ဆောင် (FOC)'}</div>
              <div style="font-size:0.75rem; color:#fff;">ရရှိမည့်လက်ဆောင်: <b>${currentCustomerSelectedFocGift.name}</b> (အခမဲ့ - 0 Ks)</div>
            </div>
          </div>
        `;
      } else {
        if (!currentCustomerSelectedFocGift) currentCustomerSelectedFocGift = availableGifts[0];
        container.innerHTML = `
          <div style="background:rgba(212,175,55,0.1); border:1px solid var(--gold); border-radius:8px; padding:10px; margin:8px 0;">
            <div style="color:var(--gold); font-weight:bold; font-size:0.8rem; margin-bottom:4px;">🎁 လက်ဆောင်ပစ္စည်း ရွေးချယ်ပါ (FOC):</div>
            <select onchange="handleCustomerFocSelection(this.value)" style="width:100%; padding:6px; background:#0f172a; border:1px solid #475569; color:#fde047; font-size:0.78rem; border-radius:6px;">
              ${availableGifts.map(g => `<option value="${g.id}">🎁 ${g.name} (${g.tier == 2 ? 'VIP Gift' : 'Gift'}) - 0 Ks</option>`).join('')}
            </select>
          </div>
        `;
      }
    };


    // ၆။ Account-Free Auto OTP & Tracking
    var currentTrackPhone = '';
    async function trackOrderAccountFree() {
  const val = document.getElementById('trackOrderIdInput')?.value.trim();
  const otpBox = document.getElementById('trackOtpVerificationBox');
  const resBox = document.getElementById('trackResultArea');
  if (otpBox) otpBox.style.display = 'none';
  if (!val) return alert('ဖုန်းနံပါတ် သို့မဟုတ် အော်ဒါနံပါတ် ရိုက်ထည့်ပါ');

  const cleanDigits = (typeof window.normalizeMyanmarPhone === 'function')
    ? window.normalizeMyanmarPhone(val)
    : val.replace(/[^0-9]/g, '');
  const isPhone = /^[0-9]{8,12}$/.test(cleanDigits);

  let matched = [];
  if (isPhone) {
    matched = (orders || []).filter(o => o && o.phone && ((typeof window.normalizeMyanmarPhone === 'function' ? window.normalizeMyanmarPhone(o.phone) : String(o.phone).replace(/[^0-9]/g, '')) === cleanDigits));
  } else {
    matched = (orders || []).filter(o => o && o.id && String(o.id).toLowerCase().includes(val.toLowerCase()));
  }

  if (matched.length === 0) {
    if (resBox) resBox.innerHTML = '<div style="text-align:center; padding:12px; color:#38bdf8; font-size:0.8rem;"><i class="fas fa-spinner fa-spin"></i> အော်ဒါမှတ်တမ်း ရှာဖွေနေပါသည်...</div>';
    try {
      const qParam = isPhone ? `phone=${encodeURIComponent(cleanDigits)}` : `id=${encodeURIComponent(val)}`;
      const res = await fetch(`/api/orders?${qParam}`);
      if (res.ok) {
        const remoteData = await res.json();
        if (Array.isArray(remoteData)) matched = remoteData;
        else if (remoteData && remoteData.id) matched = [remoteData];
      }
    } catch (_) {}
  }
  renderTrackedOrdersList(matched);
}
    function confirmTrackOtp() {
      const otp = document.getElementById('trackOtpInput')?.value.trim();
      if (otp === '1234') {
        document.getElementById('trackOtpVerificationBox').style.display = 'none';
        const matched = orders.filter(o => o.phone && o.phone.replace(/[^0-9]/g, '') === currentTrackPhone);
        renderTrackedOrdersList(matched);
      } else {
        alert('အတည်ပြုကုဒ် မှားယွင်းနေပါသည်');
      }
    }

    function renderTrackedOrdersList(matched) {
      const resBox = document.getElementById('trackResultArea');
      if (!resBox) return;
      if (matched.length === 0) {
        resBox.innerHTML = '<div style="color:#f87171; text-align:center; padding:15px; font-size:0.8rem;">အော်ဒါမှတ်တမ်း မတွေ့ရှိပါ</div>';
        return;
      }
      resBox.innerHTML = matched.map((order) => `
        <div style="background:#0f172a; border-radius:8px; padding:10px; margin-bottom:10px; border:1px solid #334155;">
          <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12px;">
            <b style="color:var(--gold);">${order.id}</b>
            <span style="color:#00ff88; font-weight:bold;">${order.status || 'Pending'}</span>
          </div>
          <div style="font-size:11px; color:#cbd5e1;">ပစ္စည်းများ: ${(order.items||[]).map(i => i.name + ' x' + i.qty).join(', ')}</div>
          <div style="font-size:11px; color:var(--gold); margin-top:2px;">စုစုပေါင်း: ${Number(order.total).toLocaleString()} Ks (${order.payment})</div>
          ${order.voucherNo ? `<div style="font-size:11px; color:#38bdf8; margin-top:3px;">📦 ဘောင်ချာနံပါတ်: <b>${order.voucherNo}</b> <button type="button" onclick="copyTrackText('${String(order.voucherNo).replace(/'/g, '')}', 'ဘောင်ချာနံပါတ်')" style="background:rgba(56,189,248,0.15); border:1px solid #38bdf8; color:#38bdf8; border-radius:4px; padding:1px 6px; font-size:9.5px; cursor:pointer; margin-left:4px;">Copy</button></div>` : ''}
          ${typeof buildOrderTimelineHtml === 'function' ? buildOrderTimelineHtml(order) : ''}
        </div>
      `).join('');
    }

    // =========================================================================
    // 🚫 NON-COD (အိမ်အရောက်ငွေချေမရသော ပစ္စည်းများ) စစ်ဆေးခြင်း LOGIC (SAFE FIX)
    // =========================================================================
    function isProductNonCod(p) {
      if (!p) return false;
      if (p.isNonCod === true) return true;
      const cats = Array.isArray(p.categories) ? p.categories : (p.category ? [p.category] : []);
      return cats.some(c => String(c).includes('အိမ်အရောက်ငွေချေမရ') || String(c).includes('CODမရ') || String(c).toLowerCase().includes('non-cod'));
    }

    function checkCartNonCodRestriction() {
      const codCard = document.getElementById('payMethod_cod');
      const warningBox = document.getElementById('cartNonCodWarningBox');
      
      const hasNonCodItem = (cart || []).some(item => {
        const p = products.find(prod => prod.id === item.id);
        return isProductNonCod(p);
      });

      if (hasNonCodItem) {
        if (warningBox) warningBox.style.display = 'block';
        if (codCard) {
          codCard.style.opacity = '0.3';
          codCard.style.pointerEvents = 'none';
          codCard.style.filter = 'grayscale(100%)';
        }
        if (String(selectedPaymentMethod).toUpperCase() === 'COD') {
          if (typeof selectPaymentMethod === 'function') selectPaymentMethod('kpay');
        }
      } else {
        if (warningBox) warningBox.style.display = 'none';
        if (codCard && (!currentDeliveryService || !currentDeliveryService.includes('ကားဂိတ်'))) {
          codCard.style.opacity = '1';
          codCard.style.pointerEvents = 'auto';
          codCard.style.filter = 'none';
        }
      }
    }

    // =========================================================================
    // 🌟 MASTER FIREBASE REALTIME SYNC (DISCOUNTS, VIP & FOC CLOUD RESTORE)
    // =========================================================================
    function fetchCloudDiscountsAndFoc() {
      if (typeof fbDb === 'undefined') return;

      // ၁။ Discounts Sync
      fbDb.ref('shop_discounts').once('value', snap => {
        const val = snap.val();
        if (val) {
          discounts = Array.isArray(val) ? val : Object.values(val);
          localStorage.setItem('tm_discounts', JSON.stringify(discounts));
          if (typeof renderDiscountsList === 'function') renderDiscountsList();
        }
      });

      // ၂။ VIP Config Sync
      fbDb.ref('shop_vip_config').once('value', snap => {
        const val = snap.val();
        if (val) {
          vipConfig = Object.assign(vipConfig, val);
          localStorage.setItem('tm_vip_config', JSON.stringify(vipConfig));
          if (typeof renderDiscountsList === 'function') renderDiscountsList();
        }
      });

      // ၃။ FOC Settings Sync
      fbDb.ref('foc_campaign_settings').once('value', snap => {
        const val = snap.val();
        if (val) {
          focConfig = Object.assign({
            enabled: false,
            mode: 'auto',
            minAmount: 30000,
            tier2Amount: 60000,
            title: '',
            selectedGifts: []
          }, val);
          if (!Array.isArray(focConfig.selectedGifts)) focConfig.selectedGifts = [];
          localStorage.setItem('tm_foc_config', JSON.stringify(focConfig));
          updateFocAdminUI();
          if (typeof renderCheckoutFocSection === 'function') renderCheckoutFocSection();
        }
      });
    }

    window.deleteDiscountCode = function(index) {
      if (confirm('ဤကူပွန်ကို ဖျက်ရန် သေချာပါသလား?')) {
        discounts.splice(index, 1);
        saveDiscounts();
        if (typeof renderDiscountsList === 'function') renderDiscountsList();
      }
    };


    // =========================================================================
    // 🚀 ပင်မ စာမျက်နှာ စတင်ချိန် အလိုအလျောက် ပစ္စည်းများ ပြသပေးခြင်း
    // =========================================================================
    window.addEventListener('load', () => {
      try {
        fetchCloudDiscountsAndFoc();
        if (typeof renderCategoryUI === 'function') renderCategoryUI();
        if (typeof renderCatalog === 'function') renderCatalog();
        if (typeof initTownshipDatalist === 'function') initTownshipDatalist();
        if (typeof window.tlmRenderPromoBanner === 'function') window.tlmRenderPromoBanner();
        if (typeof window.tlmRenderTrustBar === 'function') window.tlmRenderTrustBar();
        if (typeof applyCentralSettingsUI === 'function') applyCentralSettingsUI();
        if (typeof updateCartBadge === 'function') updateCartBadge();
      } catch (err) {
        console.error('Load initialization error:', err);
      }
    });

    // ==========================================
// 🎛️ PROMO MODULES MASTER TOGGLE (FLASH SALE & MYSTERY BOX)
// ==========================================
function togglePromoModule(moduleType, isEnabled) {
  if (moduleType === 'flashSale') {
    const bodyEl = document.getElementById('flashSaleConfigBody');
    const labelEl = document.getElementById('cfgToggleFlashSaleLabel');
    if (bodyEl) bodyEl.style.display = isEnabled ? 'block' : 'none';
    if (labelEl) {
      labelEl.innerText = isEnabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
      labelEl.style.color = isEnabled ? '#10b981' : '#ef4444';
    }
    localStorage.setItem('tm_flashsale_enabled', isEnabled ? 'true' : 'false');
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_promo_status/flashSaleEnabled').set(isEnabled);
    }
  } else if (moduleType === 'mysteryBox') {
    const bodyEl = document.getElementById('mysteryBoxConfigBody');
    const labelEl = document.getElementById('cfgToggleMysteryBoxLabel');
    if (bodyEl) bodyEl.style.display = isEnabled ? 'block' : 'none';
    if (labelEl) {
      labelEl.innerText = isEnabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
      labelEl.style.color = isEnabled ? '#10b981' : '#ef4444';
    }
    if (typeof renderCartMysteryBoxes === 'function') renderCartMysteryBoxes();
    localStorage.setItem('tm_mysterybox_enabled', isEnabled ? 'true' : 'false');
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_promo_status/mysteryBoxEnabled').set(isEnabled);
    }
  }
}
// Combo Deals Master Toggle ကို Firebase ပေါ်သို့ သိမ်းဆည်းခြင်း
function toggleComboDealsMaster(isEnabled) {
  const lbl = document.getElementById('cfgToggleComboDealsLabel');
  const slider = document.getElementById('cfgToggleComboDealsSlider');
  if (lbl) {
    lbl.innerText = isEnabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
    lbl.style.color = isEnabled ? '#10b981' : '#ef4444';
  }
  if (slider) {
    slider.style.backgroundColor = isEnabled ? '#10b981' : '#4b5563';
  }
  localStorage.setItem('tm_combodeals_master_enabled', isEnabled ? 'true' : 'false');
  
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('shop_promo_status/comboDealsEnabled').set(isEnabled);
  }
  if (typeof showToast === 'function') {
    showToast('Combo Deals ' + (isEnabled ? 'ဖွင့်လိုက်ပါပြီ' : 'ပိတ်လိုက်ပါပြီ'), 'success');
  }
}

// Flash Sale နှင့် Mystery Box အခြေအနေများကို Firebase Cloud မှ တိုက်ရိုက် ဆွဲတင်သည့် စနစ်
function initPromoModulesToggleState() {
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('shop_promo_status').on('value', snap => {
      const val = snap.val() || {};

      // Flash Sale Toggle Sync
      const flashSaleState = val.flashSaleEnabled === true;
      const chkFlash = document.getElementById('cfgToggleFlashSale');
      const lblFlash = document.getElementById('cfgToggleFlashSaleLabel');
      const bodyFlash = document.getElementById('flashSaleConfigBody');
      if (chkFlash) chkFlash.checked = flashSaleState;
      if (lblFlash) {
        lblFlash.innerText = flashSaleState ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
        lblFlash.style.color = flashSaleState ? '#10b981' : '#ef4444';
      }
      if (bodyFlash) bodyFlash.style.display = flashSaleState ? 'block' : 'none';

      // Mystery Box Toggle Sync
      const mysteryState = val.mysteryBoxEnabled === true;
      const chkMystery = document.getElementById('cfgToggleMysteryBox');
      const lblMystery = document.getElementById('cfgToggleMysteryBoxLabel');
      const bodyMystery = document.getElementById('mysteryBoxConfigBody');
      if (chkMystery) chkMystery.checked = mysteryState;
      if (lblMystery) {
        lblMystery.innerText = mysteryState ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
        lblMystery.style.color = mysteryState ? '#10b981' : '#ef4444';
      }
      if (bodyMystery) bodyMystery.style.display = mysteryState ? 'block' : 'none';

      // Abandoned Cart Voucher Toggle Sync (ဒီနေရာလေး ထပ်တိုးထည့်လိုက်ခြင်းဖြစ်ပါသည်)
      if (val.abandonedVoucher) {
        localStorage.setItem('tm_cfg_abandoned_voucher', JSON.stringify(val.abandonedVoucher));
        const chkVoucher = document.getElementById('cfgAbandonedCartEnabled');
        const lblVoucher = document.getElementById('cfgAbandonedCartStatusLabel');
        if (chkVoucher) chkVoucher.checked = val.abandonedVoucher.enabled === true;
        if (lblVoucher) {
          lblVoucher.textContent = val.abandonedVoucher.enabled ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
          lblVoucher.style.color = val.abandonedVoucher.enabled ? '#10b981' : '#ef4444';
        }
      }
      // Combo Deals Master Sync
      const comboState = val.comboDealsEnabled === true;
      const chkCombo = document.getElementById('cfgToggleComboDeals');
      const lblCombo = document.getElementById('cfgToggleComboDealsLabel');
      const sliderCombo = document.getElementById('cfgToggleComboDealsSlider');
      if (chkCombo) chkCombo.checked = comboState;
      if (lblCombo) {
        lblCombo.innerText = comboState ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
        lblCombo.style.color = comboState ? '#10b981' : '#ef4444';
      }
      if (sliderCombo) {
        sliderCombo.style.backgroundColor = comboState ? '#10b981' : '#4b5563';
      }
      localStorage.setItem('tm_combodeals_master_enabled', comboState ? 'true' : 'false');
    });
  } else {
    // Firebase မအားလပ်သေးပါက Fallback အနေဖြင့် ဖတ်ခြင်း
    const flashSaleState = localStorage.getItem('tm_flashsale_enabled') === 'true';
    const chkFlash = document.getElementById('cfgToggleFlashSale');
    if (chkFlash) togglePromoModule('flashSale', flashSaleState);

    const mysteryState = localStorage.getItem('tm_mysterybox_enabled') === 'true';
    const chkMystery = document.getElementById('cfgToggleMysteryBox');
    if (chkMystery) togglePromoModule('mysteryBox', mysteryState);
  }
}
// ==========================================
// 🔍 FLASH SALE PRODUCT SEARCH & SKU FILTER
// ==========================================
function filterFlashSaleProducts(query) {
  const select = document.getElementById('flashSaleProdSelect');
  if (!select) return;
  const q = (query || '').trim().toLowerCase();

  // မူလ ကုန်ပစ္စည်းစာရင်း (products array) မှ ရှာဖွေထုတ်ယူခြင်း
  if (typeof products !== 'undefined' && Array.isArray(products) && products.length > 0) {
    const currentVal = select.value;
    select.innerHTML = '<option value="">-- Flash Sale ပစ္စည်း ရွေးပါ --</option>';
    const filtered = products.filter(p => {
      const name = (p.name || p.title || '').toLowerCase();
      const sku = (p.sku || p.id || '').toLowerCase();
      return name.includes(q) || sku.includes(q);
    });

    filtered.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      const skuText = p.sku ? ` [SKU: ${p.sku}]` : '';
      opt.textContent = `${p.name || p.title} (မူရင်း: ${(p.price || 0).toLocaleString()} Ks)${skuText}`;
      if (p.id === currentVal) opt.selected = true;
      select.appendChild(opt);
    });

    // ရှာတွေ့ပါက ပထမဆုံးပစ္စည်းကို Auto ရွေးချယ်ပေးခြင်း
    if (q && filtered.length > 0) {
      select.value = filtered[0].id;
    }
  } else {
    // Fallback: Dropdown options များကို တိုက်ရိုက် Filter ပြုလုပ်ခြင်း
    Array.from(select.options).forEach(opt => {
      if (!opt.value) return;
      const text = opt.textContent.toLowerCase();
      const val = opt.value.toLowerCase();
      const isMatch = text.includes(q) || val.includes(q);
      opt.style.display = isMatch ? '' : 'none';
    });
  }
}

function clearFlashSaleSearch() {
  const input = document.getElementById('flashSaleSearchInput');
  if (input) input.value = '';
  filterFlashSaleProducts('');
}

    // Firebase Cloud သို့ အပြီးတိုင် သိမ်းဆည်းခြင်း
window.saveFocCampaignSettings = saveFocCampaignSettings = function() {
  const _db = (typeof database !== 'undefined') ? database : ((typeof fbDb !== 'undefined') ? fbDb : (typeof firebase !== 'undefined' ? firebase.database() : null));
  if (!_db) return alert('Firebase ချိတ်ဆက်မထားပါ');

  focConfig.enabled = document.getElementById('cfgFocEnabled')?.checked || false;
  focConfig.mode = document.getElementById('cfgFocMode')?.value || 'auto';
  focConfig.minAmount = Number(document.getElementById('cfgFocMinAmount')?.value) || 0;
  focConfig.tier2Amount = Number(document.getElementById('cfgFocTier2Amount')?.value) || 0;
  focConfig.title = (document.getElementById('cfgFocTitle')?.value || '').trim();
  if (!Array.isArray(focConfig.selectedGifts)) {
    focConfig.selectedGifts = [];
  }

  // LocalStorage ရော Firebase Cloud ပါ လက်ဆောင်ပစ္စည်းစာရင်း (selectedGifts) ကို အပြည့်အစုံ သိမ်းဆည်းပေးခြင်း
  localStorage.setItem('tm_foc_config', JSON.stringify(focConfig));

  (typeof database !== 'undefined' ? database : fbDb).ref('foc_campaign_settings').set(focConfig).then(() => {
    alert('🎁 FOC အချက်အလက်များနှင့် လက်ဆောင်စာရင်းများကို Firebase Cloud ပေါ်သို့ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ!');
  }).catch(err => {
    alert('Firebase သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်ပါသည်: ' + err.message);
  });
  };
  const adminEl = document.getElementById('adminModal');
  if (adminEl) {
    new MutationObserver(() => {
      if (adminEl.classList.contains('active')) attachAdminChatNoti();
    }).observe(adminEl, { attributes: true, attributeFilter: ['class'] });
  }

    // --- CATEGORY BOTTOM SHEET MODAL LOGIC ---
function openCategorySheet() {
  const modal = document.getElementById('categorySheetModal');
  const container = document.getElementById('catSheetGridContainer');
  if (!modal || !container) return;

  // လက်ရှိ Product များအားလုံးထဲမှ Category အမည်များကို စုစည်းထုတ်ယူခြင်း
  let allCats = ['All', 'Promotion'];
  if (Array.isArray(window.products)) {
    window.products.forEach(p => {
      if (Array.isArray(p.categories)) {
        p.categories.forEach(c => { if (c && !allCats.includes(c)) allCats.push(c); });
      } else if (p.category && !allCats.includes(p.category)) {
        allCats.push(p.category);
      }
    });
  }

  // Category အကွက်များ ရေးဆွဲပြသခြင်း
  container.innerHTML = allCats.map(cat => {
    const isSel = (window.selectedCategory === cat);
    let label = cat;
    let icon = '🏷️';
    
    if (cat === 'All') { label = 'ပစ္စည်းအားလုံး'; icon = '🔥'; }
    else if (cat === 'Promotion') { label = 'ပရိုမိုးရှင်းပစ္စည်းများ'; icon = '⚡'; }
    else if (cat.includes('ငွေချေမရ') || cat.includes('COD')) { icon = '💳'; }
    else if (cat.includes('အထည်') || cat.includes('ဝတ်')) { icon = '👙'; }
    else if (cat.includes('တုန်စက်')) { icon = '⚡'; }
    else if (cat.includes('ဂျယ်') || cat.includes('ဆေး')) { icon = '🧴'; }

    return `
      <div class="cat-grid-item ${isSel ? 'active' : ''}" onclick="selectCategoryFromSheet('${cat}')">
        ${icon} ${label}
      </div>
    `;
  }).join('');

  modal.classList.add('active');
}

function closeCategorySheet() {
  const modal = document.getElementById('categorySheetModal');
  if (modal) modal.classList.remove('active');
}

function selectCategoryFromSheet(cat) {
  closeCategorySheet();
  // မူလ Category ရွေးချယ်သည့် Function ကို လှမ်းခေါ်ခြင်း
  if (typeof selectCategory === 'function') {
    selectCategory(cat);
  } else {
    window.selectedCategory = cat;
    if (typeof renderCatalog === 'function') renderCatalog();
  }
}

// --- FULLSCREEN LIGHTBOX & SWIPE LOGIC ---
var currentLightboxImages = [];
var currentLightboxIndex = 0;
var touchStartX = 0;
var touchEndX = 0;

// ပုံကို နှိပ်လိုက်သည့်အခါ မျက်နှာပြင်ပြည့် ဖွင့်ပေးခြင်း
function openImageLightbox(index) {
  if (!currentDetailProduct) return;
  const rawImgs = currentDetailProduct.images;
  currentLightboxImages = (Array.isArray(rawImgs) && rawImgs.length > 0) 
    ? rawImgs 
    : [currentDetailProduct.image || 'logo.png'];
  
  currentLightboxIndex = (index >= 0 && index < currentLightboxImages.length) ? index : 0;
  updateLightboxView();
  const modal = document.getElementById('imageLightboxModal');
  if (modal) {
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
    modal.style.cssText = 'display:flex !important; position:fixed !important; inset:0 !important; z-index:2147483647 !important; background:rgba(0,0,0,0.95) !important; flex-direction:column !important; justify-content:center !important; align-items:center !important;';
    modal.classList.add('active');
    // Add to modal history for step-by-step back
    if (!window.__tlmModalHistory) window.__tlmModalHistory = [];
    if (window.__tlmModalHistory[window.__tlmModalHistory.length - 1] !== 'imageLightboxModal') {
      window.__tlmModalHistory.push('imageLightboxModal');
      if (!window.__tlmStepNav) {
        history.pushState({ modal: 'imageLightboxModal' }, '', window.location.href);
      }
    }
  }
}

function closeImageLightbox() {
  const modal = document.getElementById('imageLightboxModal');
  if (modal) {
    modal.classList.remove('active');
    modal.style.setProperty('display', 'none', 'important');
  }
  // Remove from history stack
  if (window.__tlmModalHistory && window.__tlmModalHistory.length > 0) {
    const last = window.__tlmModalHistory[window.__tlmModalHistory.length - 1];
    if (!window.__tlmStepNav && last === 'imageLightboxModal') {
      window.__tlmModalHistory.pop();
      window.__tlmSkipPop = true;
      history.back();
    } else if (window.__tlmStepNav && last === 'imageLightboxModal') {
      window.__tlmModalHistory.pop();
    }
  }
}

function updateLightboxView() {
  const imgEl = document.getElementById('lightboxActiveImg');
  const countEl = document.getElementById('lightboxCounter');
  if (imgEl && currentLightboxImages[currentLightboxIndex]) {
    imgEl.src = currentLightboxImages[currentLightboxIndex];
  }
  if (countEl) {
    countEl.textContent = `${currentLightboxIndex + 1} / ${currentLightboxImages.length}`;
  }
}

function lightboxNextImage() {
  if (currentLightboxImages.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex + 1) % currentLightboxImages.length;
  updateLightboxView();
}

function lightboxPrevImage() {
  if (currentLightboxImages.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex - 1 + currentLightboxImages.length) % currentLightboxImages.length;
  updateLightboxView();
}

// ဖုန်းတွင် လက်ဖြင့် ဘယ်/ညာ ပွတ်ဆွဲ (Touch Swipe) ဖတ်သည့် စနစ်
document.addEventListener('DOMContentLoaded', function() {
  const touchArea = document.getElementById('lightboxTouchArea');
  if (!touchArea) return;

  touchArea.addEventListener('touchstart', function(e) {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });

  touchArea.addEventListener('touchend', function(e) {
    touchEndX = e.changedTouches[0].screenX;
    handleLightboxSwipe();
  }, { passive: true });
});

function handleLightboxSwipe() {
  const swipeThreshold = 45; // ၄၅ px ထက်ပိုဆွဲလျှင် ပုံပြောင်းမည်
  if (touchEndX < touchStartX - swipeThreshold) {
    lightboxNextImage(); // ဘယ်သို့ဆွဲပါက နောက်တစ်ပုံပြမည်
  } else if (touchEndX > touchStartX + swipeThreshold) {
    lightboxPrevImage(); // ညာသို့ဆွဲပါက ရှေ့တစ်ပုံပြမည်
  }
}

// ၁။ Chat Speed Dial ဖွင့်/ပိတ် ထိန်းချုပ်မှု
function toggleFabDial() {
  const dial = document.getElementById('fabSpeedDial');
  const btn = document.getElementById('fabMainBtn');
  if (dial && btn) {
    dial.classList.toggle('open');
    btn.classList.toggle('active');
  }
}

// အပြင်နေရာတစ်ခုခုကို နှိပ်လိုက်ပါက Speed Dial ကို အလိုအလျောက် ပြန်ပိတ်ပေးခြင်း
document.addEventListener('click', function(e) {
  const dial = document.getElementById('fabSpeedDial');
  const btn = document.getElementById('fabMainBtn');
  if (dial && dial.classList.contains('open') && !dial.contains(e.target)) {
    dial.classList.remove('open');
    if (btn) btn.classList.remove('active');
  }
});

// ၂။ Compact Sticky Header Scroll စနစ်
window.addEventListener('scroll', function() {
  const header = document.querySelector('header');
  if (header) {
    if (window.scrollY > 120) {
      header.classList.add('sticky-scrolled');
    } else {
      header.classList.remove('sticky-scrolled');
    }
  }
});

// ၃။ ကတ်ပေါ်မှ တိုက်ရိုက် အရောင်/နံပါတ် ရွေးချယ်ပြီး ခြင်းထဲထည့်သည့်စနစ် (V247)
window.selectCardVariantChip = function(productId, variantName, btnEl) {
  cardSelectedColors[productId] = variantName;
  const strip = btnEl && btnEl.parentElement;
  if (strip) {
    strip.querySelectorAll('button').forEach(b => {
      const active = b === btnEl;
      b.style.borderColor = active ? '#facc15' : 'rgba(255,255,255,0.22)';
      b.style.background = active ? 'rgba(250,204,21,0.22)' : 'rgba(15,23,42,0.85)';
      b.style.color = active ? '#fde047' : '#e2e8f0';
    });
  }
};

window.openQuickVariantPickerModal = function(p) {
  if (!p) return;
  const rawList = (Array.isArray(p.colors) && p.colors.length > 0)
    ? p.colors
    : (Array.isArray(p.colorVariants) ? p.colorVariants.map(v => v && v.color) : []);
  const variants = rawList.map(c => String(c || '').trim()).filter(Boolean);
  if (variants.length <= 1) {
    if (typeof addToCart === 'function') addToCart(p.id, variants[0] || '');
    return;
  }

  const preselected = cardSelectedColors[p.id] || variants[0];
  window.__tlmQuickVariantQtys = {};
  variants.forEach(v => {
    window.__tlmQuickVariantQtys[v] = (v === preselected) ? 1 : 0;
  });

  let modal = document.getElementById('tlmQuickVariantPickerModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'tlmQuickVariantPickerModal';
    modal.style.cssText = 'position:fixed; inset:0; z-index:2147483647; background:rgba(2,6,23,0.82); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:14px;';
    document.body.appendChild(modal);
  }

  const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
  modal.innerHTML = `
    <div onclick="event.stopPropagation();" style="width:100%; max-width:390px; background:linear-gradient(160deg,#16132b,#0f172a); border:1.5px solid #facc15; border-radius:16px; padding:16px; color:#fff; box-shadow:0 20px 50px rgba(0,0,0,0.8);">
      <div style="display:flex; align-items:center; gap:10px; padding-bottom:10px; border-bottom:1px solid rgba(255,255,255,0.1);">
        <img src="${thumb}" style="width:48px; height:48px; border-radius:8px; object-fit:cover; border:1px solid rgba(250,204,21,0.4);">
        <div style="flex:1; min-width:0;">
          <div style="font-size:0.84rem; font-weight:800; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name}</div>
          <div style="font-size:0.78rem; color:#fde047; font-weight:700; margin-top:2px;">${Number(p.price || 0).toLocaleString()} MMK</div>
        </div>
        <button type="button" onclick="document.getElementById('tlmQuickVariantPickerModal').style.display='none'" style="background:rgba(255,255,255,0.1); border:none; color:#fff; width:28px; height:28px; border-radius:50%; cursor:pointer; font-weight:bold;">✕</button>
      </div>

      <div style="font-size:0.74rem; color:#94a3b8; margin:10px 0 8px;">
        🎨 လိုချင်သော <b style="color:#fde047;">အရောင် / နံပါတ်</b> နှင့် အရေအတွက် ရွေးချယ်ပါ:
      </div>

      <div style="max-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:7px; margin-bottom:14px;">
        ${variants.map((v, idx) => {
          const escV = v.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const initQ = window.__tlmQuickVariantQtys[v] || 0;
          return `
            <div style="display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:10px; padding:7px 10px;">
              <span style="font-size:0.8rem; font-weight:700; color:#f8fafc;">${v}</span>
              <div style="display:flex; align-items:center; gap:8px;">
                <button type="button" onclick="adjustQuickVariantQty('${escV}', ${idx}, -1)" style="width:26px; height:26px; border-radius:7px; border:1px solid #475569; background:#1e293b; color:#fff; font-weight:800; cursor:pointer;">-</button>
                <span id="qvQtyVal_${idx}" style="min-width:18px; text-align:center; font-weight:800; color:#fde047; font-size:0.82rem;">${initQ}</span>
                <button type="button" onclick="adjustQuickVariantQty('${escV}', ${idx}, 1)" style="width:26px; height:26px; border-radius:7px; border:none; background:#facc15; color:#000; font-weight:800; cursor:pointer;">+</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div style="display:flex; gap:8px;">
        <button type="button" onclick="document.getElementById('tlmQuickVariantPickerModal').style.display='none'" style="flex:1; padding:9px; border-radius:10px; border:1px solid #475569; background:transparent; color:#cbd5e1; font-size:0.78rem; font-weight:700; cursor:pointer;">ပိတ်မည်</button>
        <button type="button" onclick="confirmQuickVariantAddToCart('${p.id}')" style="flex:1.7; padding:9px; border-radius:10px; border:none; background:linear-gradient(135deg,#fde047,#f59e0b); color:#000; font-size:0.82rem; font-weight:900; cursor:pointer;">🛒 ခြင်းတောင်းထဲထည့်မည်</button>
      </div>
    </div>
  `;
  modal.onclick = () => { modal.style.display = 'none'; };
  modal.style.display = 'flex';
};

window.adjustQuickVariantQty = function(variantName, idx, delta) {
  if (!window.__tlmQuickVariantQtys) window.__tlmQuickVariantQtys = {};
  const next = Math.max(0, (window.__tlmQuickVariantQtys[variantName] || 0) + delta);
  window.__tlmQuickVariantQtys[variantName] = next;
  const el = document.getElementById('qvQtyVal_' + idx);
  if (el) el.textContent = next;
};

window.confirmQuickVariantAddToCart = function(productId) {
  const p = (typeof products !== 'undefined' && Array.isArray(products)) ? products.find(x => x.id === productId) : null;
  if (!p) return;
  const qtys = window.__tlmQuickVariantQtys || {};
  const chosenEntries = Object.entries(qtys).filter(([, q]) => q > 0);
  if (chosenEntries.length === 0) {
    alert('ကျေးဇူးပြု၍ အနည်းဆုံး အရောင်/နံပါတ် ၁ မျိုးအတွက် အရေအတွက် ရွေးချယ်ပေးပါခင်ဗျာ');
    return;
  }
  const maxStock = Number(p.stock) || 0;
  const totalReq = chosenEntries.reduce((s, [, q]) => s + q, 0);
  if (totalReq > maxStock) {
    alert('လက်ကျန် (' + maxStock + ' ခု) ထက် ကျော်လွန်၍ မရနိုင်ပါခင်ဗျာ');
    return;
  }

  const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
  chosenEntries.forEach(([colorLabel, qty]) => {
    const cartKey = productId + '_' + colorLabel;
    const exist = cart.find(c => c.cartKey === cartKey);
    if (exist) {
      exist.qty = Math.min(maxStock, exist.qty + qty);
    } else {
      cart.push({
        cartKey,
        id: p.id,
        sku: p.sku || '',
        name: p.name,
        color: colorLabel,
        price: p.price,
        cost: p.cost || 0,
        thumb,
        qty
      });
    }
    cardSelectedColors[productId] = colorLabel;
  });

  if (typeof saveCart === 'function') saveCart();
  localStorage.setItem('tm_cart_last_activity', Date.now().toString());
  const modal = document.getElementById('tlmQuickVariantPickerModal');
  if (modal) modal.style.display = 'none';
  const summary = chosenEntries.map(([c, q]) => `${c} (${q})`).join('၊ ');
  if (typeof showToast === 'function') {
    showToast(`${p.name} [${summary}] ကို ခြင်းတောင်းထဲ ထည့်ပြီးပါပြီ`, 'success');
  }
};

function quickAddToCart(productId, event) {
  if (event) event.stopPropagation();
  const p = (typeof products !== 'undefined' && Array.isArray(products)) ? products.find(x => x.id === productId) : null;
  if (!p) return;
  const rawList = (Array.isArray(p.colors) && p.colors.length > 0)
    ? p.colors
    : (Array.isArray(p.colorVariants) ? p.colorVariants.map(v => v && v.color) : []);
  const variants = rawList.map(c => String(c || '').trim()).filter(Boolean);

  if (variants.length > 1) {
    window.openQuickVariantPickerModal(p);
    return;
  }
  const singleColor = variants[0] || '';
  if (typeof addToCart === 'function') {
    addToCart(productId, singleColor);
  }
}

// Sync Sticky Bottom Checkout Total & Deli Badge with Price Breakdown Box
function syncStickyCheckoutFooter() {
  if (typeof window.syncAllCheckoutDisplays === 'function') {
    const t = window.computeUnifiedCheckoutTotals();
    const stickyTotalEl = document.getElementById('stickyCartTotalPrice');
    if (stickyTotalEl) stickyTotalEl.textContent = `${t.grandTotal.toLocaleString()} MMK`;
    const stickyBadgeEl = document.getElementById('stickyDeliBadge');
    if (stickyBadgeEl) {
      if (t.sub <= 0 || !t.hasTownship) {
        stickyBadgeEl.textContent = '(မြို့နယ် ရွေးပါ)';
        stickyBadgeEl.style.color = '#f59e0b';
      } else if (t.isTaxi) {
        stickyBadgeEl.textContent = '(Taxi ခ ပို့ချိန်ရှင်းရန်)';
        stickyBadgeEl.style.color = '#38bdf8';
      } else if (t.isFreeDeli) {
        stickyBadgeEl.textContent = '(Deli ပါပြီး)';
        stickyBadgeEl.style.color = '#10b981';
      } else if (t.rawDeli > 0) {
        stickyBadgeEl.textContent = '(Deli ပါပြီး)';
        stickyBadgeEl.style.color = '#10b981';
      } else {
        stickyBadgeEl.textContent = '';
      }
    }
  }
}
window.syncStickyCheckoutFooter = syncStickyCheckoutFooter;

document.addEventListener('DOMContentLoaded', () => {
  syncStickyCheckoutFooter();
  ['cartTotalPrice', 'cartDeliveryFeeText', 'cartSubTotal'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      new MutationObserver(() => syncStickyCheckoutFooter()).observe(el, { childList: true, characterData: true, subtree: true });
    }
  });
});

// Expose original Admin VIP & FOC functions globally
if (typeof saveVipConfigSettings === 'function') window.saveVipConfigSettings = saveVipConfigSettings;
if (typeof addCustomManualFocGiftWithMedia === 'function') window.addCustomManualFocGiftWithMedia = addCustomManualFocGiftWithMedia;
if (typeof addFocGiftItem === 'function') window.addFocGiftItem = addFocGiftItem;
if (typeof saveFocCampaignSettings === 'function') window.saveFocCampaignSettings = saveFocCampaignSettings;
if (typeof saveLoyaltySettingsToFirebase === 'function') window.saveLoyaltySettingsToFirebase = saveLoyaltySettingsToFirebase;
if (typeof window.__initVipMemberHooks === 'function') window.__initVipMemberHooks();

window.applyNaturalCheckoutLabels = function(isFreeDeli, deliAmt, hasTownship, subAmt) {
  const feeEl = document.getElementById('cartDeliveryFeeText');
  const stickyBadgeEl = document.getElementById('stickyDeliBadge');
  const amt = Number(deliAmt) || 0;

  if (feeEl) {
    if ((subAmt || 0) > 0 && isFreeDeli) {
      feeEl.innerHTML = `<span style="color:#10b981; font-weight:700;">0 Ks (Free Deli)</span>`;
    } else {
      feeEl.textContent = `${amt.toLocaleString()} Ks`;
    }
  }

  if (stickyBadgeEl) {
    if (!hasTownship) {
      stickyBadgeEl.textContent = '(မြို့နယ် ရွေးပါ)';
      stickyBadgeEl.style.color = '#f59e0b';
    } else if ((subAmt || 0) > 0 && isFreeDeli) {
      stickyBadgeEl.textContent = '(Deli ပါပြီး)';
      stickyBadgeEl.style.color = '#10b981';
    } else if (amt > 0) {
      stickyBadgeEl.textContent = `(Deli ${amt.toLocaleString()} Ks)`;
      stickyBadgeEl.style.color = '#38bdf8';
    } else {
      stickyBadgeEl.textContent = '';
    }
  }
};

window.isItemNoCod = function(item) {
  if (!item || typeof item !== 'object') return false;
  const prods = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
  const p = prods.find(x =>
    (item.id !== undefined && x.id !== undefined && String(x.id) === String(item.id)) ||
    (item.sku && x.sku && String(x.sku).toLowerCase() === String(item.sku).toLowerCase()) ||
    (item.name && x.name && String(x.name).trim() === String(item.name).trim())
  );
  const candidates = [item, p].filter(Boolean);
  for (const obj of candidates) {
    if (obj.isNonCod === true || obj.noCod === true || obj.codDisabled === true || obj.cod === false || obj.allowCod === false || obj.prepaidOnly === true) return true;
    const cats = Array.isArray(obj.categories) ? obj.categories : (obj.category ? [obj.category] : []);
    for (const c of cats) {
      if (!c) continue;
      const s = String(c).toLowerCase();
      if (s.includes('no cod') || s.includes('no-cod') || s.includes('non-cod') || s.includes('nocod') || s.includes('cod မရ') || s.includes('codမရ') || s.includes('ငွေချေမရ') || s.includes('ငွေကြိုလွှဲ') || s.includes('prepaid')) {
        return true;
      }
    }
  }
  return false;
};
window.isCartCodRestricted = function() {
  try {
    if (!Array.isArray(window.cart) || window.cart.length === 0) return false;
    for (const item of window.cart) {
      if (item && window.isItemNoCod(item)) return true;
    }
  } catch (_) {}
  return false;
};
window.isPhoneCodRiskFlagged = function(rawPhone) {
  if(tlmBoundedTestHost)return false; // Owner notes are review-only in QA, never exposed to shopper.
  const digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  if (!digits || digits.length < 7) return false;
  try {
    const notesMap = JSON.parse(localStorage.getItem('tm_admin_cust_notes') || '{}');
    for (const [k, v] of Object.entries(notesMap)) {
      const kDigits = String(k || '').replace(/[^0-9]/g, '');
      if (kDigits && (kDigits === digits || kDigits.endsWith(digits.slice(-8)) || digits.endsWith(kDigits.slice(-8)))) {
        if (v && v.isRisk) return true;
      }
    }
  } catch (_) {}
  try {
    if (typeof orders !== 'undefined' && Array.isArray(orders)) {
      let cancelCnt = 0;
      orders.forEach(o => {
        if (!o) return;
        const oDigits = String(o.phone || '').replace(/[^0-9]/g, '');
        if (oDigits && (oDigits === digits || oDigits.endsWith(digits.slice(-8)) || digits.endsWith(oDigits.slice(-8)))) {
          const st = String(o.status || '');
          if (st.includes('Cancel') || st.includes('Returned') || st.includes('ပယ်ဖျက်')) cancelCnt += 1;
        }
      });
      if (cancelCnt >= 2) return true;
    }
  } catch (_) {}
  return false;
};

window.applySmartCodGuard = function() {
  const phoneVal = document.getElementById('custPhone')?.value || '';
  const itemNoCod = window.isCartCodRestricted();
  const phoneNoCod = window.isPhoneCodRiskFlagged(phoneVal);
  const taxiNoCod = Boolean(window._isTaxiDeliverySelected);
  const blockCod = itemNoCod || phoneNoCod || taxiNoCod;
  window._isCodBlockedByGuard = blockCod;

  const cartRoot = document.getElementById('cartModal') || document.getElementById('cartDrawer') || document.querySelector('.cart-modal, .cart-drawer, #checkoutSection') || document.body;

  // Target ONLY payment cards inside the cart/checkout container (never storefront category/filter buttons)
  const payCandidates = Array.from(cartRoot.querySelectorAll('[onclick*="selectPayment"], [onclick*="Payment"], [data-payment], .payment-option, .payment-card, div[onclick*="COD"], button[onclick*="COD"]'));
  const directCodBtn = document.getElementById('payMethod_cod');
  const codCards = (directCodBtn ? [directCodBtn] : []).concat(payCandidates.filter(el => {
    if (el.id === 'tlmCodGuardNotice' || el.id === 'tlmCartTopNoCodNotice') return false;
    if (el.closest('.category-list, .categories-scroll, .filter-bar, #categoryContainer, #filterContainer')) return false;
    const oc = String(el.getAttribute('onclick') || '');
    const txt = String(el.textContent || '').trim();
    if (txt.includes('COD မရပစ္စည်း') || txt.includes('COD ရပစ္စည်း')) return false;
    return el.id !== 'payMethod_cod' && (oc.toUpperCase().includes('COD')) && (txt.toUpperCase().includes('COD') || txt.includes('ပစ္စည်းရောက်မှငွေချေ'));
  }));

  codCards.forEach(card => {
    if (blockCod) {
      card.style.setProperty('opacity', '0.35', 'important');
      card.style.setProperty('pointer-events', 'none', 'important');
      card.style.setProperty('filter', 'grayscale(100%)', 'important');
      card.style.setProperty('cursor', 'not-allowed', 'important');
      card.setAttribute('aria-disabled', 'true');
      if ((card.classList.contains('selected') || card.classList.contains('active')) && typeof selectPaymentMethod === 'function') {
        selectPaymentMethod('kpay');
      }
      card.classList.remove('selected', 'active');
    } else {
      card.style.removeProperty('opacity');
      card.style.removeProperty('pointer-events');
      card.style.removeProperty('filter');
      card.style.removeProperty('cursor');
      card.removeAttribute('aria-disabled');
    }
  });

  let guardBanner = document.getElementById('tlmCodGuardNotice');
  const anchorEl = codCards[0]?.parentElement || document.getElementById('paymentMethodsContainer') || document.getElementById('cartTotalPrice')?.parentElement;
  if (blockCod && anchorEl) {
    if (!guardBanner) {
      guardBanner = document.createElement('div');
      guardBanner.id = 'tlmCodGuardNotice';
      guardBanner.style.cssText = 'margin:8px 0; padding:8px 10px; border-radius:8px; background:rgba(239,68,68,0.14); border:1px solid rgba(239,68,68,0.55); color:#fca5a5; font-size:0.74rem; font-weight:600;';
      anchorEl.insertAdjacentElement('beforebegin', guardBanner);
    }
    guardBanner.style.display = 'block';
    guardBanner.innerHTML = taxiNoCod && !itemNoCod && !phoneNoCod
      ? '<i class="fas fa-taxi"></i> Taxi အမြန်ပို့စနစ်ဖြင့် မှာယူပါက COD မရပါ — ပစ္စည်းဖိုးကို KPay / Wave / Banking ဖြင့် ငွေကြိုလွှဲပေးပါ (Taxi ခကိုသာ ပို့ဆောင်ချိန် ရှင်းရပါမည်)။'
      : (phoneNoCod && !itemNoCod
        ? '<i class="fas fa-shield-alt"></i> ဤဖုန်းနံပါတ်အတွက် COD ခေတ္တပိတ်ထားပါသည် — KPay / Wave / Banking ဖြင့် ငွေကြိုလွှဲပေးပါ။'
        : '<i class="fas fa-ban"></i> ခြင်းတောင်းထဲရှိ ပစ္စည်းအတွက် COD မရပါ — KPay / Wave / Banking ဖြင့်သာ မှာယူနိုင်ပါသည်။');
  } else if (guardBanner) {
    guardBanner.style.display = 'none';
  }

  // Show ⚠️ COD မရ banner & 🚫 COD မရ item badge inside the cart item list
  const emptyMsgEl = Array.from(cartRoot.querySelectorAll('div, p, span')).find(el => (el.textContent || '').trim() === 'ခြင်းတောင်းထဲတွင် ပစ္စည်းမရှိသေးပါ');
  const itemsBox = document.getElementById('cartItemsList') || document.getElementById('cartItemsContainer') || document.getElementById('cartItems') || emptyMsgEl?.parentElement;
  let topItemNotice = document.getElementById('tlmCartTopNoCodNotice');

  if (itemNoCod && itemsBox && Array.isArray(window.cart) && window.cart.length > 0) {
    if (!topItemNotice) {
      topItemNotice = document.createElement('div');
      topItemNotice.id = 'tlmCartTopNoCodNotice';
      topItemNotice.style.cssText = 'width:100%; box-sizing:border-box; margin:0 0 8px 0; padding:7px 10px; border-radius:8px; background:rgba(239,68,68,0.18); border:1px solid rgba(239,68,68,0.55); color:#fca5a5; font-size:0.71rem; font-weight:700; line-height:1.35;';
    }
    itemsBox.prepend(topItemNotice);
    topItemNotice.style.setProperty('display', 'block', 'important');
    topItemNotice.innerHTML = '⚠️ <strong>COD မရ</strong> — ခြင်းတောင်းထဲတွင် COD မရသော ပစ္စည်းပါနေပါသည် (COD ဖြင့် မှာယူလိုပါက ဤပစ္စည်းကို ဖြုတ်ပေးပါ)။';

    document.querySelectorAll('.tlm-item-nocod-tag').forEach(el => el.remove());
  } else if (topItemNotice) {
    topItemNotice.style.setProperty('display', 'none', 'important');
  }
};
window.ensureYangonTaxiOption = function() {
  const oldBox = document.getElementById('tlmYangonTaxiBox');
  if (oldBox) oldBox.remove();
  const townVal = String(document.getElementById('custTownshipInput')?.value || (typeof currentSelectedTownship !== 'undefined' ? currentSelectedTownship : '') || '').trim();
  if (!townVal) window._isTaxiDeliverySelected = false;
};

window.computeUnifiedCheckoutTotals = function() {
  const _liveCart = (typeof cart !== 'undefined' && Array.isArray(cart)) ? cart : (Array.isArray(window.cart) ? window.cart : []);
  const sub = _liveCart.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);

  const vipSystemOn = (typeof window.tlmIsVipSystemEnabled === 'function') ? window.tlmIsVipSystemEnabled() : false;
  const m = vipSystemOn ? window.tlmActiveMember : null;
  const cfg = window.tlmMemberConfig || {};
  const enteredPhone = (document.getElementById('custPhone')?.value || '').replace(/[^0-9]/g, '');
  const phoneValid = Boolean(
    vipSystemOn && m && enteredPhone.length >= 7 &&
    (!m.phone || String(m.phone).replace(/[^0-9]/g, '').endsWith(enteredPhone.slice(-7)))
  );

  let memberDisc = 0;
  if (m && phoneValid) {
    const tier = String(m.tier || '').toLowerCase();
    let pct = 0;
    if (tier.includes('plat')) pct = Number(cfg.platinumPct ?? 5);
    else if (tier.includes('gold')) pct = Number(cfg.goldPct ?? 3);
    else pct = Number(cfg.silverPct ?? 2);
    memberDisc = Math.round((sub * pct) / 100);
  } else if (vipSystemOn && !m && window.tlmActiveReferral) {
    memberDisc = Math.round((sub * (Number(cfg.referralFriendPct ?? 5))) / 100);
  }

  const useWallet = Boolean(document.getElementById('chkUseMemberWallet')?.checked);
  const walletAvail = Number(m?.wallet || 0);
  const walletDisc = (useWallet && m && phoneValid && walletAvail > 0)
    ? Math.min(walletAvail, Math.max(0, sub - memberDisc))
    : 0;

  const promoDisc = Number(typeof currentAppliedDiscount !== 'undefined' ? currentAppliedDiscount : 0) || 0;
  const vipPhoneDisc = (vipSystemOn && enteredPhone.length >= 7 && typeof currentVipStatus !== 'undefined' && currentVipStatus?.discountAmount)
    ? Number(currentVipStatus.discountAmount)
    : 0;
  const ptsDisc = Number(typeof currentRedeemedPointsDiscount !== 'undefined' ? currentRedeemedPointsDiscount : 0) || 0;

  const discount = Math.max(memberDisc, vipPhoneDisc) + promoDisc + walletDisc + ptsDisc;

  const hasTownship = Boolean(
    String(document.getElementById('custTownshipInput')?.value || '').trim() ||
    (typeof currentSelectedTownship !== 'undefined' && currentSelectedTownship)
  );

  const isTaxi = Boolean(window._isTaxiDeliverySelected && hasTownship);
  const isDeliCoupon = (window.currentAppliedCouponCategory === 'deli') ||
    (typeof window.currentAppliedCouponCode === 'string' && /^(DE|FREEDELI)/i.test(window.currentAppliedCouponCode.trim()));

  const isFreeDeli = Boolean(
    sub > 0 && hasTownship && !isTaxi && (
      isDeliCoupon ||
      (m && phoneValid && m.freeDelivery) ||
      (vipSystemOn && enteredPhone.length >= 7 && typeof currentVipStatus !== 'undefined' && currentVipStatus?.isFreeDelivery)
    )
  );

  const selectedCarrierFee = Number(window._rawSelectedDeliFee || (typeof currentDeliveryFee !== 'undefined' ? currentDeliveryFee : 0) || 0) || 0;
  const rawDeli = (sub <= 0 || !hasTownship || isFreeDeli || isTaxi) ? 0 : selectedCarrierFee;
  const grandTotal = sub <= 0 ? 0 : Math.max(0, sub - discount) + rawDeli;

  return { sub, discount, rawDeli, isFreeDeli, isTaxi, hasTownship, grandTotal, freeDeliTarget: 0 };
};
// Share the final checkout amount across the screen and the submitted order.
// Older carrier wrappers can adjust grandTotal without updating rawDeli.
let checkoutShownPrice = null;
let checkoutOrderSubmitting = false;
function readCheckoutOrderPrice() {
  if (typeof window.computeUnifiedCheckoutTotals !== 'function') return null;
  const t = window.computeUnifiedCheckoutTotals();
  if (!t || ![t.sub, t.discount, t.grandTotal].every(n => Number.isSafeInteger(n) && n >= 0)) return null;
  const discount = Math.min(t.sub, t.discount);
  const rawDeli = t.grandTotal - (t.sub - discount);
  if (!Number.isSafeInteger(rawDeli) || rawDeli < 0 || (rawDeli !== 0 && (!t.hasTownship || t.isTaxi || t.isFreeDeli))) return null;
  return {...t, discount, rawDeli};
}
function checkoutPricesMatch(a, b) {
  return Boolean(a && b && a.hasTownship && b.hasTownship &&
    ['sub','discount','rawDeli','grandTotal','isTaxi','isFreeDeli'].every(key => a[key] === b[key]));
}
window.syncAllCheckoutDisplays = function() {
  window.ensureYangonTaxiOption();
  window.applySmartCodGuard();

  const t = readCheckoutOrderPrice();
  checkoutShownPrice = t;
  if (!t) return;
  if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = t.rawDeli;
  window.currentCheckoutTotalAmount = t.grandTotal;

  const subEl = document.getElementById('cartSubTotal');
  if (subEl) subEl.textContent = `${t.sub.toLocaleString()} Ks`;

  const discEl = document.getElementById('cartDiscountText');
  if (discEl) discEl.textContent = `- ${t.discount.toLocaleString()} Ks`;

  const feeEl = document.getElementById('cartDeliveryFeeText');
  if (feeEl) {
    if (t.sub <= 0) {
      feeEl.textContent = '0 Ks';
    } else if (t.isTaxi) {
      feeEl.innerHTML = `<span style="color:#38bdf8; font-weight:700;">Taxi ခ ကျသင့်ငွေအတိုင်း (ပို့ဆောင်ချိန် ရှင်းရန်)</span>`;
    } else if (t.isFreeDeli) {
      feeEl.innerHTML = `<span style="color:#10b981; font-weight:700;">0 Ks (Free Deli)</span>`;
    } else if (!t.hasTownship) {
      feeEl.innerHTML = `<span style="color:#f59e0b; font-weight:600;">မြို့နယ် ရွေးပါ</span>`;
    } else {
      feeEl.textContent = `${t.rawDeli.toLocaleString()} Ks`;
    }
  }

  const totalText = `${t.grandTotal.toLocaleString()} MMK`;
  const totEl = document.getElementById('cartTotalPrice');
  if (totEl) totEl.textContent = totalText;

  const stickyTotEl = document.getElementById('stickyCartTotalPrice');
  if (stickyTotEl) stickyTotEl.textContent = totalText;

  const stickyBadgeEl = document.getElementById('stickyDeliBadge');
  if (stickyBadgeEl) {
    const wrap = stickyBadgeEl.parentElement;
    let labelHtml = '';
    if (t.sub <= 0) {
      labelHtml = '';
    } else if (!t.hasTownship) {
      labelHtml = '<span id="stickyDeliBadge" style="color:#f59e0b;">(မြို့နယ် ရွေးပါ)</span>';
    } else if (t.isTaxi) {
      labelHtml = '<span id="stickyDeliBadge" style="color:#38bdf8;">(Taxi ခ ပို့ချိန်ရှင်းရန်)</span>';
    } else if (t.isFreeDeli) {
      labelHtml = '<span id="stickyDeliBadge" style="color:#10b981;">(Free Deli)</span>';
    } else if (t.rawDeli > 0) {
      labelHtml = `<span id="stickyDeliBadge" style="color:#10b981;">(Deli ပါပြီး)</span>`;
    } else {
      labelHtml = '<span id="stickyDeliBadge"></span>';
    }
    if (wrap && wrap.textContent && wrap.textContent.includes('ပါပြီး')) {
      wrap.innerHTML = `စုစုပေါင်းကျသင့်ငွေ ${labelHtml}`;
    } else {
      stickyBadgeEl.outerHTML = labelHtml || '<span id="stickyDeliBadge"></span>';
    }
  }

  if (typeof window.renderStepMilestoneBar === 'function') window.renderStepMilestoneBar(t.sub);
  if (typeof window.renderVipTierProgressBanner === 'function') window.renderVipTierProgressBanner();
  if (typeof window.applySmartCodGuard === 'function') {
    window.applySmartCodGuard();
    setTimeout(() => { if (typeof window.applySmartCodGuard === 'function') window.applySmartCodGuard(); }, 60);
  }
};
document.addEventListener('input', function(e) {
  if (!e || !e.target) return;
  if (e.target.id === 'custPhone' || e.target.id === 'custTownshipInput') {
    if (typeof window.syncAllCheckoutDisplays === 'function') window.syncAllCheckoutDisplays();
  }
});
document.addEventListener('change', function(e) {
  if (!e || !e.target) return;
  if (e.target.id === 'custTownshipInput' || e.target.name === 'paymentMethod') {
    if (typeof window.syncAllCheckoutDisplays === 'function') window.syncAllCheckoutDisplays();
  }
});

window.ensureYangonTaxiOption = function() {
  const oldBox = document.getElementById('tlmYangonTaxiBox');
  if (oldBox) oldBox.remove();
  const townVal = String(document.getElementById('custTownshipInput')?.value || (typeof currentSelectedTownship !== 'undefined' ? currentSelectedTownship : '') || '').trim();
  if (!townVal) window._isTaxiDeliverySelected = false;
};

window.renderStepMilestoneBar = function(subTotal) {
  const host = document.getElementById('tlmTopMilestoneSlot');
  const oldBox = document.getElementById('cartProgressContainer');
  if (oldBox) {
    oldBox.style.setProperty('display', 'none', 'important');
    oldBox.innerHTML = '';
  }
  if (!host) return;

  const deliOn = !!((typeof logisticsConfig !== 'undefined' && logisticsConfig?.freeDelivery?.enabled));
  const giftOn = !!((typeof logisticsConfig !== 'undefined' && logisticsConfig?.mysteryGift?.enabled));

  // ၂ ခုလုံး ပိတ်ထားလျှင် bar တစ်ခုလုံးကို လုံးဝ ဖျောက်မည်
  if (!deliOn && !giftOn) {
    host.style.setProperty('display', 'none', 'important');
    host.innerHTML = '';
    return;
  }

  // Discount နှုတ်ပြီးမှ Net Subtotal ဖြင့် စစ်မည်
  const _disc = (typeof currentAppliedDiscount !== 'undefined' ? Number(currentAppliedDiscount) : 0)
    + (typeof currentRedeemedPointsDiscount !== 'undefined' ? Number(currentRedeemedPointsDiscount) : 0)
    + (typeof currentVipStatus !== 'undefined' && currentVipStatus?.discountAmount ? Number(currentVipStatus.discountAmount) : 0);
  const sub = Math.max(0, (Number(subTotal) || 0) - _disc);

  const deliGoal = Math.max(1000, Number((typeof logisticsConfig !== 'undefined' && logisticsConfig?.freeDelivery?.minAmount) || 50000));
  const giftGoal = Math.max(1000, Number((typeof logisticsConfig !== 'undefined' && logisticsConfig?.mysteryGift?.minAmount) || 80000));
  const maxGoal = (deliOn && giftOn) ? Math.max(deliGoal, giftGoal) : (deliOn ? deliGoal : giftGoal);
  const pct = sub <= 0 ? 0 : Math.min(100, Math.round((sub / maxGoal) * 100));

  const gotDeli = deliOn && sub >= deliGoal;
  const gotGift = giftOn && sub >= giftGoal;

  let bannerMsg = '';
  if (deliOn && giftOn) {
    if (sub <= 0) {
      bannerMsg = `နောက်ထပ် ${deliGoal.toLocaleString()} Ks ဝယ်ယူလျှင် 🚚 Free Deli ရရှိပါမည်`;
    } else if (gotDeli && gotGift) {
      bannerMsg = '🎉 ဂုဏ်ယူပါတယ်! Free Delivery + 🎁 တန်ဖိုးကြီး Mystery Gift ၂ ခုလုံး အခမဲ့ ရရှိပါပြီ!';
    } else if (gotDeli) {
      const remGift = Math.max(0, giftGoal - sub);
      bannerMsg = remGift > 0
        ? `🎉 Free Deli ရရှိပါပြီ! 🎁 Mystery Gift အတွက် ${remGift.toLocaleString()} Ks ထပ်လိုပါသည်`
        : '🎉 ဂုဏ်ယူပါတယ်! Free Delivery + 🎁 တန်ဖိုးကြီး Mystery Gift ၂ ခုလုံး အခမဲ့ ရရှိပါပြီ!';
    } else {
      const remDeli = Math.max(0, deliGoal - sub);
      bannerMsg = `နောက်ထပ် ${remDeli.toLocaleString()} Ks ဝယ်ယူလျှင် 🚚 Free Deli ရရှိပါမည်`;
    }
  } else if (deliOn) {
    const remDeli = Math.max(0, deliGoal - sub);
    bannerMsg = gotDeli
      ? '🎉 ဂုဏ်ယူပါတယ်! 🚚 Free Delivery အခမဲ့ ရရှိပါပြီ!'
      : `နောက်ထပ် ${remDeli.toLocaleString()} Ks ဝယ်ယူလျှင် 🚚 Free Deli ရရှိပါမည်`;
  } else {
    const remGift = Math.max(0, giftGoal - sub);
    bannerMsg = gotGift
      ? '🎉 ဂုဏ်ယူပါတယ်! 🎁 Mystery Gift အခမဲ့ ရရှိပါပြီ!'
      : `နောက်ထပ် ${remGift.toLocaleString()} Ks ဝယ်ယူလျှင် 🎁 Mystery Gift ရရှိပါမည်`;
  }

  const deliLabel = deliOn ? `<span style="color:${gotDeli ? '#4ade80' : '#e2e8f0'}; font-weight:${gotDeli ? '700' : '500'};">🚚 ${Math.round(deliGoal / 1000)}k Free Deli</span>` : '';
  const giftLabel = giftOn ? `<span style="color:${gotGift ? '#facc15' : '#e2e8f0'}; font-weight:${gotGift ? '700' : '500'};">🎁 ${Math.round(giftGoal / 1000)}k Mystery Gift</span>` : '';

  host.style.setProperty('display', 'block', 'important');
  host.innerHTML = `
    <div style="width:100%; box-sizing:border-box; margin:6px 0 8px 0; padding:9px 12px; border-radius:10px; background:linear-gradient(180deg, rgba(16,185,129,0.14), rgba(15,23,42,0.88)); border:1px solid rgba(16,185,129,0.42);">
      <div style="font-size:0.73rem; font-weight:700; color:#86efac; margin-bottom:6px; line-height:1.35;">
        ${bannerMsg}
      </div>
      <div style="width:100%; height:7px; border-radius:999px; background:rgba(255,255,255,0.12); overflow:hidden;">
        <div style="width:${pct}%; height:100%; background:linear-gradient(90deg,#16a34a,#22c55e,#4ade80); transition:width 0.25s ease;"></div>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.65rem; color:#cbd5e1; margin-top:5px;">
        <span>0 Ks</span>
        ${deliLabel}
        ${giftLabel}
      </div>
    </div>
  `;
};
window.renderVipTierProgressBanner = function() {
  const phoneInput = document.getElementById('custPhone');
  if (!phoneInput || !phoneInput.parentElement) return;
  let banner = document.getElementById('tlmVipTierStatusBanner');
  const m = window.tlmActiveMember;
  const st = (typeof currentVipStatus !== 'undefined') ? currentVipStatus : null;

  if (!m && (!st || !st.isVip)) {
    if (banner) banner.style.display = 'none';
    return;
  }

  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'tlmVipTierStatusBanner';
    banner.style.cssText = 'margin-top:6px; padding:7px 10px; border-radius:8px; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.35); color:#fde68a; font-size:0.71rem; line-height:1.45;';
    phoneInput.parentElement.insertAdjacentElement('afterend', banner);
  }

  const cfg = window.tlmMemberConfig || {};
  const tierName = m?.tier || st?.tierName || 'Member';
  let pct = 0;
  let nextHint = '';
  const tLow = String(tierName).toLowerCase();
  if (tLow.includes('plat')) {
    pct = Number(cfg.platinumPct ?? 5);
    nextHint = 'အမြင့်ဆုံး VIP အဆင့် ရရှိထားပါသည်';
  } else if (tLow.includes('gold')) {
    pct = Number(cfg.goldPct ?? 3);
    nextHint = `Platinum (${Number(cfg.platinumPct ?? 5)}% OFF) အတွက် ${Number(cfg.platinumOrders ?? 10)} ကြိမ် / ${Number(cfg.platinumTarget ?? 500000).toLocaleString()} Ks`;
  } else {
    pct = Number(cfg.silverPct ?? 2);
    nextHint = `Gold (${Number(cfg.goldPct ?? 3)}% OFF) အတွက် ${Number(cfg.goldOrders ?? 5)} ကြိမ် / ${Number(cfg.goldTarget ?? 250000).toLocaleString()} Ks`;
  }

  banner.style.display = 'block';
  banner.innerHTML = `<strong>👑 ${tierName}</strong> (${pct}% လျှော့ဈေး) • <span style="color:#cbd5e1;">${nextHint}</span>`;
};

(function ensureRenderCartAlwaysSyncs() {
  if (typeof window.renderCartUI === 'function' && !window.renderCartUI.__alwaysSyncWrapped) {
    const _origRenderCartUI = window.renderCartUI;
    window.renderCartUI = function() {
      const res = _origRenderCartUI.apply(this, arguments);
      if (typeof window.syncAllCheckoutDisplays === 'function') {
        window.syncAllCheckoutDisplays();
      }
      return res;
    };
    window.renderCartUI.__alwaysSyncWrapped = true;
  }
})();


// ============================================================================
// SINGLE-SOURCE-OF-TRUTH DELIVERY & CHECKOUT TOTAL ENGINE (V206)
// ============================================================================
window.tlmHardResetDeliveryState = function(recalc) {
  try {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    const tsInp = cartModal && cartModal.querySelector('input[placeholder*="လှိုင်"], input[placeholder*="မြို့နယ်"], #custTownship, #townshipInput');
    if (tsInp && recalc === 'clearInput') {
      tsInp.value = '';
    }
    if (typeof _rawSelectedDeliFee !== 'undefined') _rawSelectedDeliFee = 0; window._rawSelectedDeliFee = 0;
      if (typeof activeDeliFee !== 'undefined') activeDeliFee = 0; window.activeDeliFee = 0;
      if (typeof actualDeliveryFee !== 'undefined') actualDeliveryFee = 0; window.actualDeliveryFee = 0;
      if (typeof cartDeliveryFee !== 'undefined') cartDeliveryFee = 0; window.cartDeliveryFee = 0;
      if (typeof cartDeliveryFeeText !== 'undefined') cartDeliveryFeeText = 0; window.cartDeliveryFeeText = 0;
      if (typeof currentDeliFee !== 'undefined') currentDeliFee = 0; window.currentDeliFee = 0;
      if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = 0; window.currentDeliveryFee = 0;
      if (typeof deliFee !== 'undefined') deliFee = 0; window.deliFee = 0;
      if (typeof deliFeeNow !== 'undefined') deliFeeNow = 0; window.deliFeeNow = 0;
      if (typeof deliveryFee !== 'undefined') deliveryFee = 0; window.deliveryFee = 0;
      if (typeof invDeliFee !== 'undefined') invDeliFee = 0; window.invDeliFee = 0;
      if (typeof newStationDeliFee !== 'undefined') newStationDeliFee = 0; window.newStationDeliFee = 0;
      if (typeof selectedDeliFee !== 'undefined') selectedDeliFee = 0; window.selectedDeliFee = 0;
      if (typeof selectedDeliveryFee !== 'undefined') selectedDeliveryFee = 0; window.selectedDeliveryFee = 0;
      if (typeof totalDeliveryFees !== 'undefined') totalDeliveryFees = 0; window.totalDeliveryFees = 0;
      if (typeof currentTownship !== 'undefined') currentTownship = ''; window.currentTownship = '';
      if (typeof selectedTownship !== 'undefined') selectedTownship = ''; window.selectedTownship = '';
    try {
      ['tlm_township', 'tlm_delivery_fee', 'selectedTownship', 'deliveryFee', 'currentDeliveryFee'].forEach(k => localStorage.removeItem(k));
    } catch (_) {}
    if (recalc && typeof window.updateCartTotal === 'function') {
      window.updateCartTotal();
    } else if (recalc && typeof window.renderCart === 'function') {
      window.renderCart();
    }
  } catch (_) {}
};

(function() {
  if (window.__tlmSingleSourceCheckoutBound) return;
  window.__tlmSingleSourceCheckoutBound = true;

  function syncBothTotalsFromCore() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;

    const tsInp = cartModal.querySelector('input[placeholder*="လှိုင်"], input[placeholder*="မြို့နယ်"], #custTownship, #townshipInput');
    const isTsEmpty = !!(tsInp && !tsInp.value.trim());
    if (isTsEmpty) {
      if (typeof _rawSelectedDeliFee !== 'undefined') _rawSelectedDeliFee = 0; window._rawSelectedDeliFee = 0;
      if (typeof activeDeliFee !== 'undefined') activeDeliFee = 0; window.activeDeliFee = 0;
      if (typeof actualDeliveryFee !== 'undefined') actualDeliveryFee = 0; window.actualDeliveryFee = 0;
      if (typeof cartDeliveryFee !== 'undefined') cartDeliveryFee = 0; window.cartDeliveryFee = 0;
      if (typeof cartDeliveryFeeText !== 'undefined') cartDeliveryFeeText = 0; window.cartDeliveryFeeText = 0;
      if (typeof currentDeliFee !== 'undefined') currentDeliFee = 0; window.currentDeliFee = 0;
      if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = 0; window.currentDeliveryFee = 0;
      if (typeof deliFee !== 'undefined') deliFee = 0; window.deliFee = 0;
      if (typeof deliFeeNow !== 'undefined') deliFeeNow = 0; window.deliFeeNow = 0;
      if (typeof deliveryFee !== 'undefined') deliveryFee = 0; window.deliveryFee = 0;
      if (typeof invDeliFee !== 'undefined') invDeliFee = 0; window.invDeliFee = 0;
      if (typeof newStationDeliFee !== 'undefined') newStationDeliFee = 0; window.newStationDeliFee = 0;
      if (typeof selectedDeliFee !== 'undefined') selectedDeliFee = 0; window.selectedDeliFee = 0;
      if (typeof selectedDeliveryFee !== 'undefined') selectedDeliveryFee = 0; window.selectedDeliveryFee = 0;
      if (typeof totalDeliveryFees !== 'undefined') totalDeliveryFees = 0; window.totalDeliveryFees = 0;
      if (typeof currentTownship !== 'undefined') currentTownship = ''; window.currentTownship = '';
      if (typeof selectedTownship !== 'undefined') selectedTownship = ''; window.selectedTownship = '';
    }

    const nodes = cartModal.querySelectorAll('div, span, strong, b');
    let paidSubtotal = 0;
    let discountAmt = 0;
    var deliFee = 0;
    let summaryTotalEl = null;

    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.children.length > 0) continue;
      const t = (el.textContent || '').trim();

      if (t.startsWith('ပစ္စည်းကျသင့်ငွေ')) {
        const m = (el.parentElement?.textContent || '').match(/([\d,]+)\s*Ks/);
        if (m) paidSubtotal = parseInt(m[1].replace(/,/g, ''), 10) || 0;
      } else if (t.startsWith('လျှော့ဈေး')) {
        const m = (el.parentElement?.textContent || '').match(/-\s*([\d,]+)\s*Ks/);
        if (m) discountAmt = parseInt(m[1].replace(/,/g, ''), 10) || 0;
      } else if (t === 'ပို့ဆောင်ခ (Delivery Fee):' || t === 'ပို့ဆောင်ခ (Delivery Fee)') {
        const row = el.parentElement;
        if (row) {
          Array.from(row.children).forEach(ch => {
            if (ch === el) return;
            const cTxt = (ch.textContent || '').trim();
            if (isTsEmpty) {
              if (cTxt !== 'မြို့နယ် ရွေးပါ') {
                ch.textContent = 'မြို့နယ် ရွေးပါ';
                ch.style.color = '#fbbf24';
              }
              deliFee = 0;
            } else {
              const dm = cTxt.match(/([\d,]+)\s*Ks/);
              if (dm) deliFee = parseInt(dm[1].replace(/,/g, ''), 10) || 0;
            }
          });
        }
      } else if (t === 'စုစုပေါင်းကုန်ကျငွေ:' || t === 'စုစုပေါင်းကုန်ကျငွေ') {
        const row = el.parentElement;
        if (row) {
          Array.from(row.children).forEach(ch => {
            if (ch !== el && /MMK/.test(ch.textContent || '')) {
              summaryTotalEl = ch;
            }
          });
        }
      }
    }

    const exactTotal = Math.max(0, paidSubtotal - discountAmt + (isTsEmpty ? 0 : deliFee));
    const exactStr = exactTotal.toLocaleString() + ' MMK';

    if (summaryTotalEl && summaryTotalEl.textContent.trim() !== exactStr) {
      summaryTotalEl.textContent = exactStr;
    }

    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.children.length > 0) continue;
      const txt = (el.textContent || '').trim();
      if (/^[\d,]+\s*MMK$/.test(txt) && txt !== exactStr) {
        const box = el.parentElement;
        if (box && (box.textContent || '').includes('စုစုပေါင်းကျသင့်ငွေ')) {
          el.textContent = exactStr;
        }
      }
    }
  }

  window.tlmStabilizeCheckoutNumbers = syncBothTotalsFromCore;

  // Hook township clear button (×) directly
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest('button, [role="button"], span');
    if (!btn) return;
    if ((btn.textContent || '').trim() === '×' && btn.id !== 'tlmMemberClearBtn') {
      window.tlmHardResetDeliveryState('clearInput');
      setTimeout(syncBothTotalsFromCore, 20);
      setTimeout(syncBothTotalsFromCore, 90);
    }
  }, true);

  // Hook post-order reset
  const prevOrderReset = window.tlmResetTownshipAndDelivery;
  window.tlmResetTownshipAndDelivery = function() {
    window.tlmHardResetDeliveryState('clearInput');
    if (typeof prevOrderReset === 'function') prevOrderReset.apply(this, arguments);
    setTimeout(syncBothTotalsFromCore, 30);
  };

  // Wrap core updateCartTotal / renderCart if defined on window
  ['updateCartTotal', 'renderCart', 'calculateTotal'].forEach(fnName => {
    const orig = window[fnName];
    if (typeof orig === 'function' && !orig.__tlmWrappedSingleSource) {
      const wrapped = function() {
        const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
        const tsInp = cartModal && cartModal.querySelector('input[placeholder*="လှိုင်"], input[placeholder*="မြို့နယ်"], #custTownship, #townshipInput');
        if (tsInp && !tsInp.value.trim()) {
          if (typeof _rawSelectedDeliFee !== 'undefined') _rawSelectedDeliFee = 0; window._rawSelectedDeliFee = 0;
      if (typeof activeDeliFee !== 'undefined') activeDeliFee = 0; window.activeDeliFee = 0;
      if (typeof actualDeliveryFee !== 'undefined') actualDeliveryFee = 0; window.actualDeliveryFee = 0;
      if (typeof cartDeliveryFee !== 'undefined') cartDeliveryFee = 0; window.cartDeliveryFee = 0;
      if (typeof cartDeliveryFeeText !== 'undefined') cartDeliveryFeeText = 0; window.cartDeliveryFeeText = 0;
      if (typeof currentDeliFee !== 'undefined') currentDeliFee = 0; window.currentDeliFee = 0;
      if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = 0; window.currentDeliveryFee = 0;
      if (typeof deliFee !== 'undefined') deliFee = 0; window.deliFee = 0;
      if (typeof deliFeeNow !== 'undefined') deliFeeNow = 0; window.deliFeeNow = 0;
      if (typeof deliveryFee !== 'undefined') deliveryFee = 0; window.deliveryFee = 0;
      if (typeof invDeliFee !== 'undefined') invDeliFee = 0; window.invDeliFee = 0;
      if (typeof newStationDeliFee !== 'undefined') newStationDeliFee = 0; window.newStationDeliFee = 0;
      if (typeof selectedDeliFee !== 'undefined') selectedDeliFee = 0; window.selectedDeliFee = 0;
      if (typeof selectedDeliveryFee !== 'undefined') selectedDeliveryFee = 0; window.selectedDeliveryFee = 0;
      if (typeof totalDeliveryFees !== 'undefined') totalDeliveryFees = 0; window.totalDeliveryFees = 0;
      if (typeof currentTownship !== 'undefined') currentTownship = ''; window.currentTownship = '';
      if (typeof selectedTownship !== 'undefined') selectedTownship = ''; window.selectedTownship = '';
        }
        const res = orig.apply(this, arguments);
        syncBothTotalsFromCore();
        return res;
      };
      wrapped.__tlmWrappedSingleSource = true;
      window[fnName] = wrapped;
    }
  });
})();


// ============================================================================
// PERSIST SELECTED SUPPLIER LABELS ON PRODUCT SAVE / EDIT (V215)
// ============================================================================
(function() {
  if (window.__tlmSupplierSaveBridgeInstalled) return;
  window.__tlmSupplierSaveBridgeInstalled = true;

  function applySelectedSuppliersToEditedProduct() {
    const chosen = Array.isArray(window.tlmSelectedFormSuppliers) ? [...window.tlmSelectedFormSuppliers] : [];
    const editId = (document.getElementById('editProductId')?.value || '').trim();
    const skuVal = (document.getElementById('pSku')?.value || '').trim();
    const nameVal = (document.getElementById('pName')?.value || '').trim();
    if (!Array.isArray(window.products)) return;

    let target = null;
    if (editId) {
      target = window.products.find(p => p && String(p.id) === String(editId));
    }
    if (!target && skuVal) {
      target = window.products.find(p => p && String(p.sku || '').trim() === skuVal);
    }
    if (!target && nameVal) {
      target = window.products.find(p => p && String(p.name || '').trim() === nameVal);
    }
    if (target) {
      target.suppliers = chosen;
    }
  }

  const origSaveProducts = window.saveProducts;
  if (typeof origSaveProducts === 'function' && !origSaveProducts.__tlmSupWrapped) {
    const wrapped = function() {
      if (document.getElementById('tlmSupplierFormSection')) {
        applySelectedSuppliersToEditedProduct();
      }
      const res = origSaveProducts.apply(this, arguments);
      if (typeof window.renderSupplierSystemUI === 'function') {
        setTimeout(window.renderSupplierSystemUI, 40);
      }
      return res;
    };
    wrapped.__tlmSupWrapped = true;
    window.saveProducts = wrapped;
  }
})();


(function() {
  if (window.__tlmAdminPinCaptureHooked) return;
  window.__tlmAdminPinCaptureHooked = true;
  const _origF = window.fetch;
  if (typeof _origF === 'function') {
    window.fetch = async function(res, init) {
      const url = typeof res === 'string' ? res : (res && res.url) || '';
      if (url.includes('/api/admin-auth') && init && typeof init.body === 'string') {
        try {
          const b = JSON.parse(init.body);
          const candidate = b.pin || b.adminPin || b.password || '';
          const r = await _origF.apply(this, arguments);
          if (r.ok && candidate) {
            window._tlmCapturedAdminPin = String(candidate).trim();
            try { sessionStorage.setItem('tlm_verified_pin', window._tlmCapturedAdminPin); } catch (_) {}
          }
          return r;
        } catch (_) {}
      }
      return _origF.apply(this, arguments);
    };
  }
})();


// ============================================================================
// INSTANT ABOVE-THE-FOLD IMAGE PRIORITY BOOSTER (V227)
// ============================================================================
(function() {
  if (window.__tlmFastImgPriorityInstalled) return;
  window.__tlmFastImgPriorityInstalled = true;

  function boostVisibleImages() {
    const catImgs = document.querySelectorAll('#categorySlider img, .category-scroll img, .cat-item img');
    catImgs.forEach(img => {
      img.loading = 'eager';
      img.decoding = 'async';
      try { img.fetchPriority = 'high'; } catch (_) {}
    });
    const prodImgs = document.querySelectorAll('#productGrid img, .product-grid img, .product-card img');
    prodImgs.forEach((img, i) => {
      if (i < 12) {
        img.loading = 'eager';
        img.decoding = 'async';
        try { img.fetchPriority = 'high'; } catch (_) {}
      }
    });
  }

  const origRenderCat = window.renderCatalog;
  if (typeof origRenderCat === 'function') {
    window.renderCatalog = function() {
      const r = origRenderCat.apply(this, arguments);
      boostVisibleImages();
      return r;
    };
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boostVisibleImages);
  } else {
    boostVisibleImages();
  }
})();

// Browser back button - simple approach
const origOpenLightbox = window.openImageLightbox;
window.openImageLightbox = function(idx) {
  __lightboxWasOpen = true; window.__flagLog = (window.__flagLog||[]).concat(["SET TRUE at " + Date.now()]);
  return origOpenLightbox.apply(this, arguments);
};
const origCloseLightbox = window.closeImageLightbox;
window.closeImageLightbox = function() {
  __lightboxWasOpen = false;
  return origCloseLightbox.apply(this, arguments);
};

let __popLock = false;
// Override history.back to handle lightbox specially
const __origBack = history.back.bind(history);
history.back = function() {
  // Step-nav must receive the real history pop. Swallowing it here skipped every screen under the lightbox.
  if (window.__tlmStepNav) return __origBack();
  const lightbox = document.getElementById('imageLightboxModal');
  if (lightbox && lightbox.classList.contains('active')) {
    lightbox.classList.remove('active');
    lightbox.style.display = 'none';
    return; // Don't actually go back
  }
  return __origBack();
};


/* === ZERO-CONFIG AUTO BACK & AUTO Z-INDEX ENGINE (MutationObserver) === */
(function() {
  if (window.__tlmAutoBackInstalled) return;
  window.__tlmAutoBackInstalled = true;

  const MODAL_SELECTOR = '.modal, .modal-overlay, .overlay, [id$="Modal"], [id$="modal"]';
  const openStack = [];
  let isPopping = false;

  function isShown(el) {
    if (!el || el.nodeType !== 1) return false;
    const st = window.getComputedStyle(el);
    // Class names alone are not visibility. A hidden modal with "open" left on
    // it used to take a z-index slot and tie with the product detail, so the
    // product (moved to the end of <body>) painted over the chat chooser.
    return !!(st && st.display !== "none" && st.visibility !== "hidden" && parseFloat(st.opacity || "1") > 0);
  }

  function closeElement(el) {
    if (!el) return;
    const id = el.id || "";
    if (id === "imageLightboxModal" && typeof window.closeImageLightbox === "function") {
      try { window.closeImageLightbox(); } catch(_) {}
    } else if (id === "articleDetailModal" && typeof window.closeArticleModal === "function") {
      try { window.closeArticleModal(); } catch(_) {}
    } else if (id === "knowledgeListModal" && typeof window.closeKnowledgeListModal === "function") {
      try { window.closeKnowledgeListModal(); } catch(_) {}
    } else if (id && typeof window.closeModal === "function") {
      try { window.closeModal(id); } catch(_) {}
    }
    el.classList.remove("active", "show", "open");
    el.style.setProperty("display", "none", "important");
  }

  window.TLM_BACK = {
    stack: openStack,
    push: function() {},
    popWithoutHistory: function() {},
    clear: function() { openStack.length = 0; }
  };

  const TOP_LAYER_IDS = {
    imageLightboxModal: 1,
    tlmVideoFullscreenModal: 1,
    tlmLuxLightbox: 1,
    tlmVideoLightbox: 1
  };

  function setZ(el, z) {
    const next = String(z);
    if (el.style.getPropertyValue("z-index") !== next) {
      el.style.setProperty("z-index", next, "important");
    }
  }

  function applyStackZ() {
    let level = 0;
    openStack.forEach((el) => {
      if (!el || !el.isConnected) return;
      if (TOP_LAYER_IDS[el.id]) {
        setZ(el, 2147483647);
        return;
      }
      level += 1;
      setZ(el, 100000 + level * 10);
    });
  }

  let zSyncing = false;
  function syncModals() {
    if (isPopping || zSyncing) return;
    zSyncing = true;
    try {
      const visibleNow = Array.from(document.querySelectorAll(MODAL_SELECTOR)).filter(isShown);

      visibleNow.forEach(el => {
        if (!openStack.includes(el)) {
          openStack.push(el);
          if (el.parentElement !== document.body && el.id !== "imageLightboxModal") {
            try { document.body.appendChild(el); } catch(_) {}
          }
          if (el.id !== "imageLightboxModal") {
            el.style.setProperty("filter", "none", "important");
            el.style.setProperty("backdrop-filter", "none", "important");
          }
          try {
            if (!window.__tlmStepNav) {
              window.history.pushState({ tlmAutoModal: el.id || "modal", depth: openStack.length }, "", window.location.href);
            }
          } catch(_) {}
        }
      });

      for (let i = openStack.length - 1; i >= 0; i--) {
        if (!visibleNow.includes(openStack[i])) {
          openStack.splice(i, 1);
        }
      }
      // Later screens always sit above earlier ones, even when two modals
      // were first shown at the same stack length.
      applyStackZ();
    } finally {
      zSyncing = false;
    }
  }

  const observer = new MutationObserver(syncModals);
  function startObserve() {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });
  }

  if (document.body) startObserve();
  else document.addEventListener("DOMContentLoaded", startObserve);

  window.addEventListener("popstate", function(e) {
    // Disabled - using main modal history handler instead
    return;
    if ((document.getElementById('tlmLuxLightbox') && document.getElementById('tlmLuxLightbox').classList.contains('open')) || (Date.now() - (window.__tlmLastLbClose || 0) < 600)) return;
    const visibleNow = Array.from(document.querySelectorAll(MODAL_SELECTOR)).filter(isShown);
    let top = null;
    for (let i = openStack.length - 1; i >= 0; i--) {
      if (visibleNow.includes(openStack[i])) {
        top = openStack[i];
        break;
      }
    }
    if (!top && visibleNow.length > 0) {
      top = visibleNow.sort((a, b) => (parseInt(window.getComputedStyle(b).zIndex) || 0) - (parseInt(window.getComputedStyle(a).zIndex) || 0))[0];
    }

    if (top) {
      isPopping = true;
      try {
        closeElement(top);
        const idx = openStack.indexOf(top);
        if (idx !== -1) openStack.splice(idx, 1);
      } finally {
        isPopping = false;
      }
      if (typeof e.stopImmediatePropagation === "function") {
        e.stopImmediatePropagation();
      }
    }
  }, true);
})();
/* === END ZERO-CONFIG AUTO BACK & AUTO Z-INDEX ENGINE === */


/* === FULLSCREEN VIDEO LIGHTBOX HELPER === */
window.tlmOpenVideoFullscreen = function(btnOrUrl) {
  const src = typeof btnOrUrl === "string" ? btnOrUrl : (btnOrUrl && btnOrUrl.getAttribute("data-vid-src")) || "";
  if (!src) return;
  let m = document.getElementById("tlmVideoFullscreenModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "tlmVideoFullscreenModal";
    m.className = "modal-overlay";
    m.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.94); display:none; align-items:center; justify-content:center; padding:16px; z-index:2147483646;";
    m.innerHTML = `
      <div style="position:relative; width:100%; max-width:440px; height:85vh; max-height:780px; display:flex; flex-direction:column; align-items:center; justify-content:center;">
        <button type="button" onclick="window.tlmCloseVideoFullscreen()" style="position:absolute; top:-42px; right:0; width:36px; height:36px; border-radius:50%; background:#e53935; color:#fff; border:2px solid #fff; font-size:1.1rem; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center;">&times;</button>
        <div id="tlmVideoFullscreenBody" style="width:100%; height:100%; border-radius:12px; overflow:hidden; background:#000; display:flex; align-items:center; justify-content:center;"></div>
      </div>`;
    m.addEventListener("click", function(e) { if (e.target === m) window.tlmCloseVideoFullscreen(); });
    document.body.appendChild(m);
  }
  const body = document.getElementById("tlmVideoFullscreenBody");
  if (body) {
    body.innerHTML = `<iframe src="${src}" style="width:100%; height:100%; border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  }
  m.classList.add("active");
  m.style.setProperty("display", "flex", "important");
};
window.tlmCloseVideoFullscreen = function() {
  const m = document.getElementById("tlmVideoFullscreenModal");
  if (m) {
    m.classList.remove("active");
    m.style.setProperty("display", "none", "important");
    const body = document.getElementById("tlmVideoFullscreenBody");
    if (body) body.innerHTML = "";
  }
};




// --- Zero-Flicker Product Name EN/MM Switcher ---
window.applyProductLangNames = function(lang) {
  var isEn = (lang === 'en');
  var list = window.products || window.allProducts || [];
  if (!Array.isArray(list)) return;

  var byName = {};
  var byId = {};
  list.forEach(function(item) {
    if (!item) return;
    if (item.id) byId[String(item.id)] = item;
    if (item.name) byName[item.name.trim()] = item;
  });

  // Update Product Card titles
  document.querySelectorAll('.product-card .product-title, .product-card .p-title, .product-card h3, .product-card h4').forEach(function(el) {
    if (!el.dataset.mmName) el.dataset.mmName = el.textContent.trim();
    var orig = el.dataset.mmName;
    var prod = byName[orig];
    if (isEn && prod && prod.name_en) {
      el.textContent = prod.name_en;
    } else {
      el.textContent = orig;
    }
  });

  // Update Product Detail Modal title if open
  var dTitle = document.getElementById('detailTitle') || document.getElementById('detailName');
  if (dTitle) {
    if (!dTitle.dataset.mmName || dTitle.dataset.lastRendered !== dTitle.textContent.trim()) {
      var cur = dTitle.textContent.trim();
      var match = byName[cur];
      if (match) dTitle.dataset.mmName = cur;
    }
    var dOrig = dTitle.dataset.mmName || dTitle.textContent.trim();
    var dProd = byName[dOrig];
    if (isEn && dProd && dProd.name_en) {
      dTitle.textContent = dProd.name_en;
    } else if (!isEn && dTitle.dataset.mmName) {
      dTitle.textContent = dTitle.dataset.mmName;
    }
    dTitle.dataset.lastRendered = dTitle.textContent.trim();
  }
};
