// === Extracted from script [10] ===
function updateSoundToggleUI() { if (typeof applySoundToggleUI === "function") applySoundToggleUI(typeof isAudioMuted !== "undefined" ? isAudioMuted : false); }
    if ('serviceWorker' in navigator) {
      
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

  comps.forEach(comp => {
    const townList = comp.townDetails || (Array.isArray(comp.townships) ? comp.townships.map(t => ({ name: t, fee: comp.fee, duration: comp.days, cod: comp.isCod !== false })) : []);
    
    const matchedTown = townList.find(t => {
      const tName = (typeof t === 'string' ? t : t.name || '').toLowerCase().replace(/(မြို့နယ်|မြို့)/g, '').trim();
      return tName && (cleanVal.includes(tName) || tName.includes(cleanVal));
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
      return `
        <div class="deli-option-card-smart ${idx === defaultIdx ? 'active-selected' : ''}" 
             id="deliSmartCard_${idx}" 
             onclick="selectDeliSmartCard(${idx})"
             style="background:rgba(255,255,255,0.06); border:1.5px solid ${idx === defaultIdx ? '#d4af37' : 'rgba(255,255,255,0.15)'}; border-radius:10px; padding:10px 12px; margin-bottom:8px; cursor:pointer;">
          
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <span style="font-weight:bold; font-size:12.5px; color:#fff;">
              ${isBus ? '🚌' : '🚚'} ${opt.name}
            </span>
            <span style="font-weight:bold; font-size:13px; color:#d4af37;">
              ${Number(opt.fee).toLocaleString()} Ks
            </span>
          </div>

          <div style="font-size:11px; color:#cbd5e1; margin-bottom:4px;">
            <i class="fas fa-clock" style="color:#fbbf24;"></i> ပုံမှန်ကြာချိန်: <b style="color:#fff;">${opt.duration}</b>
          </div>

          <div>
            <span style="background:${opt.cod ? '#10b981' : '#ef4444'}; color:#fff; font-size:10px; padding:2px 6px; border-radius:4px; font-weight:bold;">
              ${opt.cod ? '💵 COD ရရှိသည်' : '💳 ငွေကြိုရှင်းရပါမည်'}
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

  currentDeliveryFee = (typeof currentVipStatus !== 'undefined' && currentVipStatus.isFreeDelivery) ? 0 : chosen.fee;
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
}

// ၄။ ပို့ခနှင့် စုစုပေါင်းငွေကို တိုက်ရိုက်တွက်ချက်ပေးသည့် Function
function getCheckoutAmounts() {
  const subTotal = Array.isArray(cart)
    ? cart.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.qty) || 1)), 0)
    : 0;

  const promoDisc = Number(currentAppliedDiscount) || 0;
  const vipDisc = (typeof currentVipStatus !== 'undefined' && currentVipStatus && currentVipStatus.discountAmount)
    ? Number(currentVipStatus.discountAmount) || 0
    : 0;
  const ptsDisc = Number(currentRedeemedPointsDiscount) || 0;
  const totalDiscount = promoDisc + vipDisc + ptsDisc;

  let deliFee = Number(currentDeliveryFee) || 0;
  if (typeof currentVipStatus !== 'undefined' && currentVipStatus && currentVipStatus.isFreeDelivery) {
    deliFee = 0;
  }

  const grandTotal = Math.max(0, subTotal - totalDiscount) + deliFee;
  return { subTotal, totalDiscount, deliFee, grandTotal };
}

function updateCheckoutGrandTotal(deliFee) {
  if (deliFee !== undefined && deliFee !== null) {
    currentDeliveryFee = Number(deliFee) || 0;
  }

  const { subTotal, totalDiscount, deliFee: actualDeli, grandTotal } = getCheckoutAmounts();

  const subTotalEl = document.getElementById('cartSubTotal');
  if (subTotalEl) subTotalEl.innerText = subTotal.toLocaleString() + ' Ks';

  const discEl = document.getElementById('cartDiscountText');
  if (discEl) discEl.innerText = '- ' + totalDiscount.toLocaleString() + ' Ks';

  const feeText = document.getElementById('cartDeliveryFeeText');
  if (feeText) {
    const isFree = (typeof currentVipStatus !== 'undefined' && currentVipStatus && currentVipStatus.isFreeDelivery);
    feeText.innerText = actualDeli.toLocaleString() + ' Ks' + (isFree ? ' (Free)' : '');
  }

  const totalEl = document.getElementById('cartTotalPrice');
  if (totalEl) totalEl.innerText = grandTotal.toLocaleString() + ' MMK';

  window.currentCheckoutTotalAmount = grandTotal;
  if (typeof renderQrBoxContent === 'function') renderQrBoxContent();
}

    var DEFAULT_CATEGORIES = ['တုန်စက်', 'မတု', 'ချောဆီ', 'ကျားတု', 'ကြီးရှည်ကျင့်ပြောင်း', 'စီလီကွန်အစွပ်', 'BDSM ပစ္စည်းများ', 'နောက်ပေါက်သုံးပစ္စည်း', 'ကြာဆေး', 'ကြီးဆေး', 'အမျိုးသမီးသုံးဖီးဆေး', 'သုတ်ထိန်းကွင်း'];
    var categories = DEFAULT_CATEGORIES;
    try {
      var sc = JSON.parse(localStorage.getItem('tm_categories'));
      if (Array.isArray(sc) && sc.length > 0) categories = sc;
    } catch(e) {}

    var products = [];
    try { products = JSON.parse(localStorage.getItem('tm_products')) || []; } catch(e) {}
    if (!products || products.length === 0) {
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
try { orders = JSON.parse(localStorage.getItem('tm_orders')) || []; } catch(e) {}

// Firebase Realtime Cloud Sync ဖြင့် အော်ဒါများနှင့် Customer စာရင်း အမြဲတမ်း ဆွဲတင်ခြင်း (Safe Delayed Sync)
window.addEventListener('load', function() {
  setTimeout(function() {
    var db = (typeof fbDb !== 'undefined' ? fbDb : (typeof firebase !== 'undefined' && firebase.database ? firebase.database() : null));
    if (db) {
      if (!document.getElementById('adminModal')?.classList.contains('active')) return;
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
  ownerPhone: '09768124433',
  kpayPhone: '09768124433',
  kpayName: 'Ma Win Win Myint',
  wavePhone: '09768124433',
  waveName: 'Nu Nu Htwe',
  promoText: '🔥 Tolimoli Myanmar မှ ကြိုဆိုပါသည်! ကုန်ပစ္စည်းအသစ်များ ရောက်ရှိပါသည်။',
  promoEnable: true,
  minOrderAmount: 0,
  newsTitle: '📢 ဆိုင်သတင်းနှင့် အသိပေးချက်များ',
  newsBody: '• ကုန်ပစ္စည်းများအားလုံးကို Cosmetics အမည်ဖြင့် လျှို့ဝှက်ထုပ်ပိုး ပေးပို့ပါသည်။\n• KPay / WavePay ငွေလွှဲရာတွင် ဖုန်းနံပါတ် 09768124433 သို့သာ လွှဲပေးပါရန် မေတ္တာရပ်ခံအပ်ပါသည်။',
  newsEnable: true,
  autoHideOutOfStock: true
};
    try {
      var sCfg = JSON.parse(localStorage.getItem('tm_bot_config'));
      if (sCfg) botConfig = Object.assign(botConfig, sCfg);
    } catch(e) {}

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

    const firebaseConfig = {
      apiKey: "AIzaSyDu_fj1xyQ2Kg6zh59Ldiaxl0GyMdg-CTA",
      authDomain: "tolimoli-myanmar.firebaseapp.com",
      databaseURL: "https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app",
      projectId: "tolimoli-myanmar",
      storageBucket: "tolimoli-myanmar.firebasestorage.app",
      messagingSenderId: "735927568202",
      appId: "1:735927568202:web:df9ca669990aaa16ebe3b3"
    };
    firebase.initializeApp(firebaseConfig);
    const _rawFbDb = firebase.database();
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
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin },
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
          headers: { 'x-admin-pin': pin }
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
                      headers: { 'x-admin-pin': localStorage.getItem('tm_admin_pin') || '' }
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
                          headers: { 'x-admin-pin': localStorage.getItem('tm_admin_pin') || '' }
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
    if (typeof checkUrlForArticle === 'function') checkUrlForArticle();
  });
}
fetchArticles();

    // Admin PIN is verified securely via /api/admin-auth (not read from client RTDB)

        fbDb.ref('shop_categories').on('value', snap => {
      const val = snap.val();
      if (Array.isArray(val) && val.length > 0) {
        categories = val;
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
        renderAdminDeliverySettings();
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
    fetch('/api/products').then(r => r.ok ? r.json() : null).then(val => {
    if (val) {
      products = Array.isArray(val) ? val.filter(Boolean) : Object.values(val);
      try { localStorage.setItem('tm_products', JSON.stringify(products)); } catch(e) {}
      if (typeof renderCatalog === 'function') renderCatalog();
      if (typeof renderCategoryUI === 'function') renderCategoryUI();
      if (typeof renderAdminProducts === 'function') renderAdminProducts();
      if (typeof renderStockTable === 'function') renderStockTable();
      if (typeof populateFocProductDropdown === 'function') populateFocProductDropdown();
    }
  }).catch(() => {});

    function saveProducts() {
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
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('shop_orders').set(orders);
  }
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
    }

    function saveVipConfigSettings() {
      vipConfig.freeDeliveryThreshold = Number(document.getElementById('cfgFreeDeliveryThreshold').value) || 3;
      vipConfig.vipThreshold = Number(document.getElementById('cfgVipThreshold').value) || 5;
      vipConfig.vipDiscountPercent = Number(document.getElementById('cfgVipDiscountPercent').value) || 5;
      localStorage.setItem('tm_vip_config', JSON.stringify(vipConfig));
      alert('VIP & Repeat Customer စည်းမျဉ်းများကို သိမ်းဆည်းပြီးပါပြီ!');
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
              ${mainP.name.substring(0, 25)} + ${bundleP.name.substring(0, 25)}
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
  const comboContainer = document.getElementById('comboDealBox');
  if (!comboContainer || !mainProduct) return;

  comboContainer.style.display = 'none';

  try {
    if (!comboDeals || comboDeals.length === 0) {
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
          renderAdminOrders();
          renderAdminCustomers();
          renderAnalytics();
          renderStockTable();
        });
      }

      // နည်းလမ်း ၂ - Vercel Serverless API မှ Backup Sync ဆွဲယူခြင်း
      try {
        const res = await fetch('/api/orders', {
          headers: { 'x-admin-pin': currentPin }
        });
        if (res.ok) {
          const data = await res.json();
          if (data) {
            const raw = Array.isArray(data) ? data : Object.values(data);
orders = deduplicateOrders(raw);
            localStorage.setItem('tm_orders', JSON.stringify(orders));
            renderAdminOrders();
            renderAdminCustomers();
            renderAnalytics();
            renderStockTable();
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
        const matchSearch = (p.name || '').toLowerCase().includes(searchVal) || (p.sku || '').toLowerCase().includes(searchVal);
        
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
        const stockNum = Number(p.stock !== undefined ? p.stock : 10);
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
        
        const colors = Array.isArray(p.colors) ? p.colors.filter(c => c && c.trim() !== '') : [];
        if (!cardSelectedColors[p.id] && colors.length > 0) cardSelectedColors[p.id] = colors[0];

        const urgencyMsg = isLowStock ? `<div class="low-stock-urgency"><i class="fas fa-fire"></i> လက်ကျန် ${stockNum} ခုသာ ကျန်ပါတော့သည်! အမြန်ဝယ်ယူပါ</div>` : '';
        const mainImg = (Array.isArray(p.images) && p.images.length > 0) ? p.images[0] : (p.image || 'logo.png');
        const displayName = isDiscreetMaskActive ? getDiscreetMaskName(p.name) : p.name;

        return `
          <div class="product-card ${isOutOfStock ? 'out-of-stock' : ''}" onclick="openProductDetail('${p.id}')" style="cursor: pointer;">
            ${isOutOfStock ? '<div class="out-of-stock-banner">❌ ပစ္စည်းကုန်ပါပြီ</div>' : ''}
            <button class="btn-card-wishlist ${isWishlisted ? 'active' : ''}" onclick="event.stopPropagation(); toggleWishlist('${p.id}')" title="အသဲပုံ (Wishlist)">
              <i class="${isWishlisted ? 'fas' : 'far'} fa-heart"></i>
            </button>
            <div class="img-wrap">
              ${badgeHtml}
              ${nonCodBadge}
              ${(p.discountReason && !isOutOfStock) ? `
                <span class="badge-discount-reason" title="${p.discountReason}">
                  <i class="fas fa-percent"></i> ${p.discountReason}
                </span>
              ` : ''}
              ${p.sku ? `<span class="badge-sku">${p.sku}</span>` : ''}
              <img src="${mainImg}" alt="${displayName}" loading="lazy" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
            </div>
            <div class="card-body">
              <h3 class="product-title">${displayName}</h3>
              <div class="specs-badge-box">
                ${p.weight ? `<span class="spec-mini-tag">⚖️ ${p.weight}</span>` : ''}
                ${p.length ? `<span class="spec-mini-tag">📏 ${p.length}</span>` : ''}
              </div>

              <!-- FLASH SALE COUNTDOWN TIMER (FOR DISCOUNTED ITEMS) -->
    ${(Number(p.originalPrice) > Number(p.price) || (p.discountReason && !isOutOfStock)) ? `
      <div class="flash-sale-timer-wrap" style="background:linear-gradient(90deg, rgba(239,68,68,0.15), rgba(245,158,11,0.15)); border:1px solid rgba(239,68,68,0.3); border-radius:6px; padding:4px 8px; margin:6px 0; display:flex; align-items:center; justify-content:space-between;">
        <span style="font-size:10px; font-weight:bold; color:#ef4444; display:flex; align-items:center; gap:4px;">
          <i class="fas fa-bolt fa-fade"></i> FLASH SALE
        </span>
        <span class="flash-sale-clock" style="font-size:10px; font-weight:bold; font-family:monospace; color:#fbbf24; background:rgba(0,0,0,0.4); padding:2px 6px; border-radius:4px; letter-spacing:0.5px;">
          --:--:--
        </span>
      </div>
    ` : ''}

              <!-- PRICE DISPLAY WITH STRIKETHROUGH ORIGINAL PRICE -->
              <div class="price-container-row">
                <span class="product-price-current">${Number(p.price).toLocaleString()} MMK</span>
                ${(Number(p.originalPrice) > Number(p.price)) ? `
                  <span class="original-price-del">${Number(p.originalPrice).toLocaleString()} MMK</span>
                  <span class="save-discount-badge">-${Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)}%</span>
                ` : ''}
              </div>
              <div class="product-card-actions">
  <!-- ၁။ ခြင်းထဲထည့်မည် (အပေါ်တန်း - အပြည့်) -->
  <button type="button" class="btn-quick-add-cart" ${isOutOfStock ? 'disabled' : ''} onclick="event.stopPropagation(); if(typeof quickAddToCart === 'function'){ quickAddToCart('${p.id}'); } else if(typeof addToCart === 'function'){ addToCart('${p.id}'); }">
  <i class="fas fa-cart-plus"></i> ${isOutOfStock ? 'ကုန်ပြီ' : 'ခြင်းထဲထည့်မည်'}
</button>

  <!-- အောက်တန်း - ဘေးချင်းယှဉ် ၂ ခု -->
  <div class="product-card-actions-sub">
    <!-- ၂။ အသေးစိတ် -->
    <button type="button" class="btn-view-detail" onclick="event.stopPropagation(); if(typeof openProductDetail==='function') openProductDetail('${p.id}');" style="pointer-events: auto !important; cursor: pointer;">
      <i class="fas fa-eye"></i> အသေးစိတ်
    </button>
    <!-- ၃။ Viber -->
    <button type="button" class="btn-viber-direct-order" onclick="event.stopPropagation(); orderViaViberDirect('${String(p.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}', ${Number(p.price) || 0})">
  <i class="fab fa-viber"></i> Viber
</button>
<!-- ၃။ ပစ္စည်းချင်း ယှဉ်ကြည့်မည် -->
<button type="button" class="btn-compare-action" onclick="event.stopPropagation(); toggleProductCompare('${p.id}')">
  <i class="fas fa-balance-scale"></i> ယှဉ်မည်
</button>
  </div>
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
    const isOut = Number(p.stock !== undefined ? p.stock : 10) <= 0;

    return `
      <div onclick="selectSearchSuggestion('${p.id}')" style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px; cursor: pointer; transition: background 0.2s;" onmouseover="this.style.background='rgba(99,102,241,0.2)'" onmouseout="this.style.background='transparent'">
        <img src="${imgUrl}" style="width: 34px; height: 34px; object-fit: cover; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1);" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 11px; font-weight: bold; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.name || ''}</div>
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
        if (val.trim() !== '' && !isSearchPushed) {
          window.history.pushState({ searchActive: true }, '');
          isSearchPushed = true;
        } else if (val.trim() === '' && isSearchPushed) {
          isSearchPushed = false;
        }
      });
    }

    // ဖုန်း၏ Back Button ကို နှိပ်လိုက်ပါက Search Box ကို ရှင်းပြီး မူလပစ္စည်းများ ပြန်ပြမည်
    window.addEventListener('popstate', (e) => {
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
      <img src="${(Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png'}" style="width:55px; height:55px; object-fit:cover; border-radius:8px; margin-bottom:4px;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
      <div style="font-size:11px; color:#fff; line-height:1.2; font-weight:bold; height:28px; overflow:hidden;">${p.name}</div>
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
            <img src="${thumb}" style="width:48px; height:48px; border-radius:6px; object-fit:cover;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
            <div style="flex:1;">
              <h4 style="font-size:0.8rem; color:#fff; margin:0 0 2px;">${p.name}</h4>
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
      if (body) body.innerText = botConfig.newsBody || '• ကုန်ပစ္စည်းများအားလုံးကို Cosmetics အမည်ဖြင့် လျှို့ဝှက်ထုပ်ပိုး ပေးပို့ပါသည်။\n• KPay / WavePay ငွေလွှဲရာတွင် ဖုန်းနံပါတ် 09768124433 သို့သာ လွှဲပေးပါရန် မေတ္တာရပ်ခံအပ်ပါသည်။';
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
              <img src="${img}" style="width:100%; height:75px; object-fit:cover; border-radius:6px; margin-bottom:6px;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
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

  toast.innerHTML = `<i class="fas ${icon}" style="font-size: 15px;"></i> <span>${message}</span>`;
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

  if (related.length === 0) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'block';
  list.innerHTML = related.slice(0, 6).map(item => {
    const thumb = (Array.isArray(item.images) && item.images[0]) || item.image || 'logo.png';
    const priceFormatted = Number(item.price || 0).toLocaleString() + ' MMK';
    return `
      <div onclick="openProductDetail('${item.id}')" style="min-width: 105px; max-width: 105px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 6px; cursor: pointer; text-align: center; flex-shrink: 0; transition: transform 0.2s ease;">
        <img src="${thumb}" style="width: 100%; height: 75px; object-fit: cover; border-radius: 6px; margin-bottom: 4px;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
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
      currentDetailProduct = p;
      if (typeof trackRecentlyViewed === 'function') trackRecentlyViewed(id);
      checkAndRenderProductComboDeal(p);
      
      // Modal ပွင့်တိုင်း အပေါ်ဆုံးမှ အမြဲ စတင်ပြသစေရန်
      const modalContentBox = document.querySelector('#productDetailModal .modal-content');
      if (modalContentBox) modalContentBox.scrollTop = 0;

      const stockNum = Number(p.stock !== undefined ? p.stock : 10);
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
          ${p.discountReason ? `<div style="font-size:0.75rem; color:#fca5a5; margin-top:2px;"><i class="fas fa-tag"></i> <b>အကြောင်းပြချက်:</b> ${p.discountReason}</div>` : ''}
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
      const colors = Array.isArray(p.colors) ? p.colors.filter(c => c && c.trim() !== '') : [];
      if (colors.length > 0) {
        colors.forEach((c, idx) => {
          window.detailColorQuantities[c] = (idx === 0) ? 1 : 0;
        });
        renderColorVariantRows(colors);
      } else {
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

    let socialButtonsHtml = '';
    socialLinks.forEach(item => {
      if (item.link && String(item.link).trim() !== '') {
        socialButtonsHtml += `
          <a href="${String(item.link).trim()}" target="_blank" rel="noopener noreferrer" style="flex:1; min-width:70px; display:inline-flex; align-items:center; justify-content:center; gap:5px; padding:6px 10px; background:${item.bg}; color:#fff; border-radius:6px; font-size:11px; text-decoration:none; font-weight:600;">
            <i class="fab ${item.icon}"></i> ${item.name}
          </a>
        `;
      }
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

      document.getElementById('detailDescription').textContent = p.description || 'အချက်အလက် မရှိသေးပါ';
      
      let imgList = [];
      if (Array.isArray(p.images) && p.images.length > 0) {
        imgList = p.images.filter(x => x && x.trim() !== '');
      }
      if (imgList.length === 0) imgList = [p.image || 'logo.png'];

      const mediaBox = document.getElementById('detailMediaContainer');
      const thumbsBox = document.getElementById('detailGalleryThumbs');
      const videoBox = document.getElementById('detailVideoSection');

      if (mediaBox) mediaBox.innerHTML = `<img id="detailMainImgView" src="${imgList[0]}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">`;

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
            ? 'position:relative; width:100%; max-width:170px; aspect-ratio:9/16; margin:0 auto; background:#000; border-radius:10px; overflow:hidden; border:1px solid rgba(212,175,55,0.35); box-shadow:0 4px 12px rgba(0,0,0,0.4);'
            : 'position:relative; width:100%; max-width:360px; aspect-ratio:16/9; max-height:210px; margin:0 auto; background:#000; border-radius:8px; overflow:hidden; border:1px solid rgba(212,175,55,0.25);';

          let playerHtml = '';
          if (vidUrl.includes('mediadelivery.net')) {
            vidUrl = vidUrl.replace('/play/', '/embed/');
            if (!vidUrl.includes('autoplay=')) {
              vidUrl += (vidUrl.includes('?') ? '&' : '?') + 'autoplay=false&preload=true&responsive=true';
            }
            playerHtml = `<div style="${wrapStyle}"><iframe src="${vidUrl}" loading="lazy" style="border:0; position:absolute; top:0; left:0; width:100%; height:100%;" allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;" allowfullscreen="true"></iframe></div>`;
          } else if (vidUrl.includes('youtube.com') || vidUrl.includes('youtu.be')) {
            const ytMatch = vidUrl.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/);
            const ytEmbed = ytMatch ? `https://www.youtube.com/embed/${ytMatch[1]}` : vidUrl;
            playerHtml = `<div style="${wrapStyle}"><iframe src="${ytEmbed}" loading="lazy" style="border:0; position:absolute; top:0; left:0; width:100%; height:100%;" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen></iframe></div>`;
          } else {
            const vidStyle = isVertical
              ? 'width:100%; max-width:170px; aspect-ratio:9/16; display:block; margin:0 auto; object-fit:cover; background:#000; border-radius:10px; border:1px solid rgba(212,175,55,0.35);'
              : 'width:100%; max-width:360px; max-height:210px; display:block; margin:0 auto; object-fit:contain; background:#000; border-radius:8px; border:1px solid rgba(212,175,55,0.25);';
            playerHtml = `<video controls playsinline preload="metadata" src="${vidUrl}" style="${vidStyle}"></video>`;
          }

          const partsBar = videoList.length > 1
            ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">${videoList.map((_, i) => `<button type="button" onclick="renderDetailVideoAt(${i}, false)" style="padding:4px 10px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer; border:1px solid ${i === safeIdx ? 'var(--gold)' : 'rgba(255,255,255,0.18)'}; background:${i === safeIdx ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.04)'}; color:${i === safeIdx ? 'var(--gold)' : '#cbd5e1'};">အပိုင်း ${i + 1}</button>`).join('')}</div>`
            : '';

          videoBox.style.display = 'block';
          videoBox.innerHTML = `<div style="font-size:0.8rem; color:var(--gold); font-weight:700; margin-bottom:8px; display:flex; align-items:center; gap:6px;"><i class="fas fa-play-circle"></i> ကုန်ပစ္စည်းအသေးစိတ်ဗီဒီယို (Product Video)</div>${partsBar}${playerHtml}`;

          document.querySelectorAll('#detailGalleryThumbs .gallery-video-thumb').forEach((btn, i) => {
            btn.classList.toggle('active', i === safeIdx);
          });

          if (shouldScroll) {
            videoBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        };

        if (thumbsBox) {
          if (imgList.length > 1 || hasVideo) {
            thumbsBox.style.display = 'flex';
            let thumbsHtml = imgList.map((src, i) => `
              <img src="${src}" class="gallery-thumb-item ${i===0?'active':''}" onclick="selectDetailGalleryImage('${src}', this)" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
            `).join('');
            if (hasVideo) {
              thumbsHtml += videoList.map((_, i) => {
                const lbl = videoList.length > 1 ? `Video ${i + 1}` : 'Video';
                return `<button type="button" class="gallery-video-thumb" onclick="event.stopPropagation(); renderDetailVideoAt(${i}, true);"><i class="fas fa-play-circle" style="font-size:14px;"></i><span>${lbl}</span></button>`;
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
                <img src="${(Array.isArray(rp.images)&&rp.images[0])||rp.image||'logo.png'}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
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
  openModal('productDetailModal');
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
      const main = document.getElementById('detailMainImgView');
      if (main) main.src = src;
      document.querySelectorAll('#detailGalleryThumbs img').forEach(img => img.classList.remove('active'));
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
    cart.push({ cartKey, id: p.id, sku: p.sku || '', name: p.name, color: chosenColor || '', price: p.price, cost: p.cost || 0, thumb, qty: 1 });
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
      modal.style.setProperty('z-index', '2147483647', 'important');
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

    if (document.getElementById('cfgToggleFreeDelivery')) {
      document.getElementById('cfgToggleFreeDelivery').checked = !!cfg.freeDelivery?.enabled;
    }
    if (document.getElementById('cfgFreeDeliveryMinAmount')) {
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
      const phone = pInput ? pInput.value.replace(/[^0-9]/g, '') : '';
      const noticeBox = document.getElementById('custVipNotice');

      if (!phone || phone.length < 8) {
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
      const isFreeDelivery = count >= (vipConfig.freeDeliveryThreshold || 3);
      const isVip = count >= (vipConfig.vipThreshold || 5);

      currentVipStatus.isFreeDelivery = isFreeDelivery;
      currentVipStatus.isVip = isVip;

      let msgHtml = '';
      if (isVip) {
        msgHtml = `<span style="color:#00ff88; font-weight:bold;"><i class="fas fa-crown"></i> VIP Member (${count} ကြိမ်ဝယ်ယူဖူးသူ): ${vipConfig.vipDiscountPercent || 5}% VIP လျှော့စျေး + အခမဲ့ ပို့ဆောင်ခ ရရှိပါသည်!</span>`;
      } else if (isFreeDelivery) {
        msgHtml = `<span style="color:#38bdf8; font-weight:bold;"><i class="fas fa-truck"></i> Repeat Customer (${count} ကြိမ်ဝယ်ယူဖူးသူ): အခမဲ့ ပို့ဆောင်ခ (Free Delivery) ရရှိပါသည်!</span>`;
      }

      if (noticeBox) noticeBox.innerHTML = msgHtml;
      
      if (isFreeDelivery && currentDeliveryFee > 0) {
        const feeText = document.getElementById('cartDeliveryFeeText');
        if (feeText) feeText.innerText = '0 Ks (Free)';
      }
      renderCartUI();
    }

    function renderCartUI() {
      const list = document.getElementById('cartItemsList');
      if (!list) return;
      if (cart.length === 0) {
        list.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding:12px; font-size:0.8rem;">ခြင်းတောင်းထဲတွင် ပစ္စည်းမရှိသေးပါ</p>';
        document.getElementById('cartSubTotal').innerText = '0 Ks';
        document.getElementById('cartTotalPrice').innerText = '0 MMK';
        return;
      }

      let subTotal = 0;
      list.innerHTML = cart.map((it, idx) => {
    const itemTot = it.price * it.qty;
    subTotal += itemTot;
    const origProd = (typeof products !== 'undefined' && Array.isArray(products)) ? products.find(p => p && p.id === it.id) : null;
    const itemImg = it.image || it.img || it.imageUrl || (Array.isArray(it.images) && it.images[0]) || (origProd && (origProd.image || origProd.img || origProd.imageUrl || (Array.isArray(origProd.images) && origProd.images[0]))) || 'logo.png';
    return `
      <div class="cart-item">
        <img src="${itemImg}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
            <div style="flex:1;">
              <h4 style="font-size:0.8rem; color:#fff;">${it.name}</h4>
              <div style="font-size:0.68rem; color:#38bdf8;">SKU: ${it.sku || '-'} ${it.color ? '| ' + it.color : ''}</div>
              <div style="font-size:0.75rem; color:var(--gold);">${Number(it.price).toLocaleString()} Ks</div>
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
        const pct = vipConfig.vipDiscountPercent || 5;
        vipDiscountAmount = Math.round((subTotal * pct) / 100);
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

    // (ခ) Free Delivery စစ်ဆေးခြင်း
    if (currentVipStatus?.isFreeDelivery) {
      isFreeDeliveryApplied = true;
      actualDeliveryFee = 0;
    } else if (isFreeDeliveryEnabled && subTotal >= minFreeAmount) {
      isFreeDeliveryApplied = true;
      actualDeliveryFee = 0;
    }

    // (ဂ) Checkout UI Dynamic Badge ဖော်ပြချက် အသစ်ပြင်ဆင်ခြင်း
    const badge = document.getElementById('logisticsDynamicBadge');
    const badgeType = document.getElementById('logisticsDeliveryTypeText');
    const badgeFee = document.getElementById('logisticsFeeBreakdownText');
    const badgeEta = document.getElementById('logisticsEtaText');

    if (badge && selectedTownship) {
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
    if (feeEl) feeEl.innerText = effectiveFee.toLocaleString() + ' Ks' + (isFreeDeliveryApplied ? ' (Free)' : '');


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

  const grandTotal = Math.max(0, baseSubTotal - activeDisc) + deliAmount;
  window.currentCheckoutTotalAmount = grandTotal;

  const totalEl = document.getElementById('cartTotalPrice');
  if (totalEl) totalEl.innerText = grandTotal.toLocaleString() + ' MMK';
  if (typeof renderQrBoxContent === 'function') renderQrBoxContent();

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
    }

    function selectPayment(m, el) {
  selectedPaymentMethod = m;
  document.querySelectorAll('.payment-card').forEach(c => c.classList.remove('selected'));
  if (el) el.classList.add('selected');
  
  // Slip တင်ရမည့် အပိုင်း
  const slipSec = document.getElementById('slipUploadSection');
  if (slipSec) slipSec.style.display = (m === 'COD') ? 'none' : 'block';

  // Dynamic QR Code ထုတ်ပေးခြင်း (KBZPay / WavePay အတွက်)
  if (typeof renderDynamicPaymentQR === 'function') {
    // လက်ရှိ ခြင်းတောင်းတွင်း ကျသင့်ငွေ စုစုပေါင်း တွက်ချက်ခြင်း
    const curSubTot = cart.reduce((acc, c) => acc + (c.price * c.qty), 0);
    const dFee = (typeof currentDeliveryFee !== 'undefined') ? currentDeliveryFee : 0;
    const dDis = (typeof currentAppliedDiscount !== 'undefined') ? currentAppliedDiscount : 0;
    const finalTot = Math.max(0, curSubTot + dFee - dDis);

    renderDynamicPaymentQR(m.toLowerCase(), finalTot);
  }
}

    // --- SLIP FRAUD GUARD & TELEGRAM PHOTO FORWARDING (UPDATED) ---
    async function submitOrder() {
      if (cart.length === 0) return alert('ခြင်းတောင်းထဲတွင် ပစ္စည်းမရှိပါ');
      const name = document.getElementById('custName').value.trim();
      const phone = document.getElementById('custPhone').value.trim();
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
    const hasValidDelivery = typeof currentDeliveryFee !== 'undefined' && currentDeliveryFee > 0;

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
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> အော်ဒါတင်နေပါသည်...';

      let slipUrl = '';
      if (file) {
        slipUrl = await uploadToImgBB(file);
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
      const subTotal = cart.reduce((acc, c) => acc + (c.price * c.qty), 0);
      const totalDiscount = (Number(currentAppliedDiscount) || 0) + (Number(currentVipStatus.discountAmount) || 0) + (Number(currentRedeemedPointsDiscount) || 0);
      // Logistics Config စစ်ဆေး၍ ပို့ခ သတ်မှတ်ခြင်း
    let logisticsConfig = null;
    try {
      const savedLogistics = localStorage.getItem('tm_logistics_config');
      if (savedLogistics) logisticsConfig = JSON.parse(savedLogistics);
    } catch(e) {}

    let actualDeliveryFee = Number(currentDeliveryFee) || 0;
    const isYgn = /ရန်ကုန်|yangon|ygn/i.test(township);
    const isMdy = /မန္တလေး|mandalay|mdy/i.test(township);

    if (logisticsConfig?.multiCity?.enabled && township) {
      if (isYgn) {
        actualDeliveryFee = Number(logisticsConfig.multiCity.feeYangon) || 3000;
      } else if (isMdy) {
        actualDeliveryFee = Number(logisticsConfig.multiCity.feeMandalay) || 3500;
      } else {
        actualDeliveryFee = Number(logisticsConfig.multiCity.feeGateBase) || 2000;
      }
    }

    if (currentVipStatus?.isFreeDelivery || (logisticsConfig?.freeDelivery?.enabled && subTotal >= (Number(logisticsConfig.freeDelivery.minAmount) || 50000))) {
      actualDeliveryFee = 0;
    }
      const grandTotal = Math.max(0, subTotal - totalDiscount + actualDeliveryFee);

      const activeDeliFee = Number(
      (typeof currentDeliveryFee !== 'undefined' ? currentDeliveryFee : 0) ||
      (document.getElementById('cartDeliveryFee') ? document.getElementById('cartDeliveryFee').innerText.replace(/[^0-9]/g, '') : 0)
    ) || 0;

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

    // ပစ္စည်းမူရင်း တန်ဖိုးအစစ် (Subtotal) ကို တွက်ထုတ်ခြင်း
    const realSubTotal = cart.reduce((sum, item) => sum + (Number(item.price || 0) * (item.qty || 1)), 0);
    // Active ဖြစ်နေသော Discount ကို ရယူခြင်း
    const activeDiscount = Number((typeof totalDiscount !== 'undefined' ? totalDiscount : 0) || (typeof currentAppliedDiscount !== 'undefined' ? currentAppliedDiscount : 0) || (document.getElementById('cartDiscountText') ? document.getElementById('cartDiscountText').innerText.replace(/[^0-9]/g, '') : 0)) || 0;
    
    const newOrder = {
      id: orderId,
      customer: name,
      phone: phone,
      address: address,
      township: township,
      trxId: trxId || '',
      slipUrl: slipUrl || '',
      items: cart.slice(),
      subTotal: realSubTotal,
      subtotal: realSubTotal,
      discount: activeDiscount,
      discountAmount: activeDiscount,
      deliveryFee: activeDeliFee,
      deliFee: activeDeliFee,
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
      total: grandTotal,
      payment: activePayment,
      focGift: currentCustomerSelectedFocGift,
      status: 'အော်ဒါလက်ခံရရှိ (Pending)',
      date: new Date().toISOString(),
      createdAtFormatted: formatExactDateTime(new Date())
    };

      // ✈️ Telegram သို့ စလစ်ဓာတ်ပုံ တိုက်ရိုက်ပို့ခြင်း
      sendTelegramNotificationWithExactTime(newOrder);
      
      // ပစ္စည်းလက်ကျန်နည်းပါက Telegram သို့ သတိပေးချက်ပို့ခြင်း
if (typeof checkAndTriggerLowStockAlert === 'function') {
  checkAndTriggerLowStockAlert(newOrder.items);
}
      // Voucher ဓာတ်ပုံ Auto-Download ပြုလုပ်ခြင်း
      autoDownloadVoucherCapture(newOrder);

      const exists = orders.some(o => o.id === newOrder.id);
      if (!exists) {
        orders.unshift(newOrder);
      }
      saveOrders();

      fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder)
      }).catch(e => console.error('Order API error:', e));

      lastSubmittedOrder = newOrder;
  cart = [];
  currentAppliedDiscount = 0;
  currentDeliveryFee = 0;
  currentSelectedTownship = '';
  currentDeliveryService = '';
  currentEstimatedDays = '';
  currentCustomerSelectedFocGift = null;
  if (window.currentRedeemedPointsUsedCount > 0 && newOrder?.phone && typeof database !== 'undefined') {
      const usedPhone = String(newOrder.phone).replace(/[^0-9]/g, '');
      const prevAdj = Number(customerPointsAdjustments[usedPhone]) || 0;
      database.ref('customer_points_adjustments/' + usedPhone).set(prevAdj - Number(window.currentRedeemedPointsUsedCount));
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
  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-check-circle"></i> အော်ဒါ အတည်ပြုတင်မည်';
  closeModal('cartModal');
  showOrderSuccessScreen(newOrder);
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
  if (typeof html2canvas === 'undefined') return;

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
  
      const ownerPhone = botConfig.ownerPhone || '09768124433';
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

      const rowsHtml = filteredProducts.map(p => {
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
                <span style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid #0284c7; padding: 1px 5px; border-radius: 4px; font-size: 10.5px; font-family: monospace;">SKU: ${p.sku || '-'}</span>
                <h4 style="margin: 4px 0 2px 0; color: #fff; font-size: 13px; font-weight: 600;">${p.name}</h4>
                <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:3px;">
                  <span style="background: rgba(255,255,255,0.06); color: var(--text-muted); padding: 2px 6px; border-radius: 8px; font-size: 10.5px;">🏷 ${Array.isArray(p.categories) && p.categories.length > 0 ? p.categories.join(', ') : (p.category || '-')}</span>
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
  const p = products.find(x => x.id === currentAdjProductId);
  if (!p) return;

  const act = document.getElementById('adjActionType').value;
  const qty = Number(document.getElementById('adjActionQty').value) || 0;
  const reason = document.getElementById('adjActionReason').value.trim() || 'ပုံမှန် ချိန်ညှိချက်';
  if (qty <= 0) return alert('အရေအတွက် အနည်းဆုံး ၁ ခု ရိုက်ထည့်ပါ');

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

    function renderAdminOrders() {
      const container = document.getElementById('adminOrdersContainer');
      if (!container) return;
      if (orders.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding:12px; font-size:0.8rem;">အော်ဒါ မရှိသေးပါ</p>';
        return;
      }

      const searchVal = (document.getElementById('adminOrderSearchInput')?.value || '').toLowerCase().trim();

      let codPendingTot = 0, codSettledTot = 0, codReturnedTot = 0;

      const filteredOrders = orders.filter(o => {
        if (!o) return false;
        const matchId = String(o.id || '').toLowerCase().includes(searchVal);
        const matchName = String(o.customer || '').toLowerCase().includes(searchVal);
        const matchPhone = String(o.phone || '').includes(searchVal);
        return matchId || matchName || matchPhone;
      });

      // Bulk Action Toolbar + Order Cards Rendering
  const bulkToolbarHtml = `
    <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:8px 10px; margin-bottom:10px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
      <div style="display:flex; align-items:center; gap:8px;">
        <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:12px; color:#f8fafc; font-weight:600; margin:0;">
          <input type="checkbox" id="adminBulkSelectAll" onchange="toggleSelectAllAdminOrders(this)" style="transform:scale(1.15); cursor:pointer;">
          အားလုံးရွေးမည်
        </label>
        <span id="adminSelectedCountBadge" style="background:#3b82f6; color:#fff; font-size:11px; padding:2px 8px; border-radius:12px; font-weight:bold; display:none;">0 ခုရွေးထားသည်</span>
      </div>
      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
        <select id="adminBulkStatusSelect" style="padding:4px 8px; border-radius:6px; background:#0f172a; color:#fff; border:1px solid #475569; font-size:11px;">
          <option value="">အခြေအနေ ရွေးချယ်ရန်</option>
          <option value="အော်ဒါလက်ခံရရှိ (Pending)">အော်ဒါလက်ခံရရှိ (Pending)</option>
          <option value="အတည်ပြုပြီး (Confirmed)">အတည်ပြုပြီး (Confirmed)</option>
          <option value="ပို့ဆောင်နေဆဲ (In Transit)">ပို့ဆောင်နေဆဲ (In Transit)</option>
          <option value="ပစ္စည်းရောက်ရှိ (Delivered)">ပစ္စည်းရောက်ရှိ (Delivered)</option>
          <option value="ပယ်ဖျက် (Cancelled)">ပယ်ဖျက် (Cancelled)</option>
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

  const ordersCardsHtml = filteredOrders.map((o, idx) => {
    const oId = o.id || 'ORD-' + idx;
    const tot = Number(o.total || 0);

    if (String(o.status).includes('Returned') || String(o.status).includes('Cancelled')) {
      codReturnedTot += tot;
    } else if (String(o.status).includes('COD Settled') || String(o.status).includes('ငွေစာရင်းရှင်းပြီး')) {
      codSettledTot += tot;
    } else {
      codPendingTot += tot;
    }

    const itemsTxt = (o.items || []).map(i => `${i.name} (x${i.qty})`).join(', ');

    return `
      <div style="background:rgba(255,255,255,0.04); border-radius:8px; padding:10px; margin-bottom:8px; border:1px solid rgba(255,255,255,0.08); position:relative;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:8px;">
            <input type="checkbox" class="admin-order-chk" value="${oId}" onchange="updateAdminSelectedOrdersCount()" style="transform:scale(1.2); cursor:pointer;">
            <b style="color:var(--gold); font-size:0.85rem;">${oId} - ${o.customer || ''}</b>
          </div>
          <span style="font-size:0.72rem; color:#94a3b8;">${formatExactDateTime(o.date)}</span>
        </div>
        <div style="font-size:0.75rem; margin:4px 0 2px 24px; color:#cbd5e1;">📞 ဖုန်း: ${o.phone || ''} | 🏠 လိပ်စာ: ${o.address || ''}</div>
        ${o.specialNote ? `<div style="font-size:0.75rem; color:#f59e0b; margin:2px 0 2px 24px;">🚩 မှတ်ချက်: ${o.specialNote}</div>` : ''}
        ${o.cancelRemark ? `<div style="font-size:0.75rem; color:#ef4444; margin:2px 0 2px 24px;">⚠️ Cancel အကြောင်းရင်း: ${o.cancelRemark}</div>` : ''}
        <div style="font-size:0.75rem; color:#ddd; margin:2px 0 4px 24px;">📦 ${itemsTxt}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:5px; flex-wrap:wrap; gap:6px;">
          <span style="color:#38bdf8; font-weight:bold; font-size:0.8rem; margin-left:24px;">${tot.toLocaleString()} Ks (${o.payment || ''})</span>
          <span style="font-size:0.72rem; padding:2px 6px; border-radius:4px; background:rgba(255,255,255,0.08);">${o.status || 'အော်ဒါလက်ခံရရှိ'}</span>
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
    }

    function openOrderDetailModal(orderId) {
      const o = orders.find(x => x.id === orderId);
      if (!o) return;
      currentActiveOrderForDetail = o;

      document.getElementById('dtlOrderStatusSelect').value = o.status || 'အော်ဒါလက်ခံရရှိ (Pending)';
      handleOrderStatusChangePreview(o.status || 'အော်ဒါလက်ခံရရှိ (Pending)');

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
        prevBox.innerHTML = o.voucherImgUrl ? `
          <div style="font-size:10.5px; color:#38bdf8; margin-bottom:3px;">လက်ရှိ ဘောင်ချာပုံ:</div>
          <a href="${o.voucherImgUrl}" target="_blank"><img src="${o.voucherImgUrl}" style="max-height:100px; border-radius:4px; border:1px solid #475569;"></a>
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
      if (noteRow) noteRow.innerHTML = o.specialNote ? `အထူးမှာကြားချက်: ${o.specialNote}` : '';

      const tbody = document.getElementById('invItemsBody');
      tbody.innerHTML = (o.items || []).map(i => `
        <tr style="border-bottom:1px solid #ddd;">
          <td style="padding:2px 0;">${i.name} ${i.sku ? '('+i.sku+')' : ''}</td>
          <td style="text-align:center;">${i.qty}</td>
          <td style="text-align:right;">${(i.price * i.qty).toLocaleString()} Ks</td>
        </tr>
      `).join('');

      // Admin Modal ကို အလွှာပိတ်ပေးပြီး ဘောင်ချာ Modal ကို ရှေ့ဆုံး တန်းတင်ခြင်း
    const adminM = document.getElementById('adminModal');
    if (adminM) {
      adminM.classList.remove('active');
      adminM.style.setProperty('display', 'none', 'important');
    }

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
      const o = orders.find(x => x.id === orderId);
      if (!o) return;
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

      if (newStatus.includes('Returned') && !prevStatus.includes('Returned')) {
        (currentActiveOrderForDetail.items || []).forEach(it => {
          const p = products.find(prod => prod.id === it.id || prod.sku === it.sku);
          if (p) p.stock = (Number(p.stock) || 0) + Number(it.qty || 1);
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

      // Firebase Realtime Database ပေါ်ရှိ shop_orders status ကို တိုက်ရိုက် Update ပြုလုပ်ခြင်း
      try {
        if (typeof fbDb !== 'undefined' && currentActiveOrderForDetail.id) {
          fbDb.ref('shop_orders/' + currentActiveOrderForDetail.id).update({
            status: newStatus,
            cancelRemark: currentActiveOrderForDetail.cancelRemark || ''
          });
        }
      } catch (e) {
        console.warn("Firebase Order Status Update Warning:", e);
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
          အရေးပေါ်ဖုန်း: 09768124433
        </div>
      <footer id="seoBrandDirectory" style="max-width:1100px; margin:24px auto 90px; padding:16px 14px; border-top:1px solid rgba(212,175,55,0.2); color:#94a3b8; font-size:12px; line-height:1.7;">
  <h1 style="font-size:14px; color:var(--gold); margin:0 0 6px; font-weight:700;">တိုလီမိုလီမြန်မာ (Tolimoli Myanmar) - လူကြီးကစားစရာပစ္စည်းများ</h1>
  <p style="margin:0 0 10px;">တိုလီမိုလီမြန်မာ (Tolimoli Myanmar) တွင် လူကြီးကစားစရာပစ္စည်းများ (Adult Toys) နှင့် အိမ်ထောင်ရေးသုံး အထောက်အကူပြုပစ္စည်းများကို ၁၀၀% လျှို့ဝှက်လုံခြုံသော ထုပ်ပိုးမှုဖြင့် မြန်မာတစ်နိုင်ငံလုံးသို့ ပို့ဆောင်ပေးနေပါသည်။</p>
  <div style="display:flex; flex-wrap:wrap; gap:6px;">
    <a href="/c/promotion" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">ပရိုမိုးရှင်း</a>
    <a href="/c/vibrator" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">တုန်စက်</a>
    <a href="/c/masturbator" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">မတု</a>
    <a href="/c/lube" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">ချောဆီ</a>
    <a href="/c/dildo" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">ကျားတု</a>
    <a href="/c/pump" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">ကြီးရှည်ကျင့်ပြောင်း</a>
    <a href="/c/sleeve" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">စီလီကွန်အစွပ်</a>
    <a href="/c/bdsm" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">BDSM ပစ္စည်းများ</a>
    <a href="/c/ring" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">သက်ထိန်းကွင်း</a>
    <a href="/c/anal" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">နောက်ပေါက်သုံးပစ္စည်း</a>
    <a href="/c/delay" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">ကြာဆေး</a>
    <a href="/c/enlarge" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">ကြီးဆေး</a>
    <a href="/c/female" style="color:#cbd5e1; text-decoration:none; background:rgba(255,255,255,0.04); padding:3px 9px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">အမျိုးသမီးသုံးဆီးဆေး</a>
  </div>
</footer>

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
  const selectedCbs = document.querySelectorAll('.admin-order-chk:checked');
  if (selectedCbs.length === 0) {
    return alert('အခြေအနေပြောင်းလဲရန် အော်ဒါများကို အရင် ရွေးချယ်ပေးပါခင်ဗျာ');
  }
  const newStatus = document.getElementById('adminBulkStatusSelect')?.value;
  if (!newStatus) {
    return alert('ပြောင်းလဲလိုသည့် အခြေအနေ (Status) ကို ရွေးချယ်ပေးပါခင်ဗျာ');
  }

  if (!confirm(`ရွေးချယ်ထားသော အော်ဒါ (${selectedCbs.length}) ခုကို "${newStatus}" အဖြစ် တစ်ပြိုင်နက် ပြောင်းလဲမှာ သေချာပါသလားခင်ဗျာ?`)) {
    return;
  }

  const idsToUpdate = Array.from(selectedCbs).map(cb => cb.value);
  let updatedCount = 0;

  orders.forEach(o => {
    if (idsToUpdate.includes(String(o.id))) {
      o.status = newStatus;
        updatedCount++;
        // Firebase Realtime Database (shop_orders) သို့ Update ပြုလုပ်ခြင်း
        try {
          if (typeof fbDb !== 'undefined' && o.id) {
            fbDb.ref('shop_orders/' + o.id).update({ status: newStatus });
          }
        } catch (err) {
          console.warn("Bulk status sync error:", err);
        }
        if (typeof db !== 'undefined' && o.docId) {
          try { db.collection('orders').doc(o.docId).update({ status: newStatus }); } catch (err) {}
        }
    }
  });

  alert(`အော်ဒါ (${updatedCount}) ခု၏ အခြေအနေကို အောင်မြင်စွာ ပြောင်းလဲပြီးပါပြီခင်ဗျာ`);
  renderAdminOrders();
}

// Smart CSV/Excel Export (ရွေးထားသည် သို့မဟုတ် အားလုံးကို ဒေါင်းလုဒ်ဆွဲခြင်း)
function exportOrdersCSV() {
  if (!Array.isArray(orders) || orders.length === 0) {
    return alert('Export ပြုလုပ်ရန် အော်ဒါဒေတာ မရှိပါ');
  }

  const selectedCbs = document.querySelectorAll('.admin-order-chk:checked');
  let targetOrders = orders;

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

    function openTrackModal() { openModal('orderTrackModal'); }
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
      e.preventDefault();
      const editId = document.getElementById('editProductId').value.trim();
      const name = document.getElementById('pName').value.trim();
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
        renderAdminProducts();
        renderStockTable();
        resetProductForm();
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
        renderAdminProducts();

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
      const p = products.find(x => x.id === id);
      if (!p) return;
      document.getElementById('editProductId').value = p.id;
      document.getElementById('pName').value = p.name;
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
      const p = products.find(x => x.id === pId);
      if (!p) return;
      p.isHidden = !p.isHidden;
      saveProducts();
      renderCatalog();
      filterAdminProductList();
      alert(`[ ${p.name} ] ကို ဝယ်သူမျက်နှာပြင်မှ ${p.isHidden ? 'ဖျောက်ထားလိုက်ပါပြီ (Hidden)' : 'ပြန်လည်ဖော်ပြလိုက်ပါပြီ (Visible)'}!`);
    }

    function filterAdminProductList() {
      const box = document.getElementById('adminProductTableContainer');
      if (!box) return;

      updateAdminPromoCountBadge();
      const searchVal = (document.getElementById('adminProductSearchInput')?.value || '').toLowerCase().trim();
      const selectedCat = document.getElementById('adminProductCategoryFilterSelect')?.value || 'All';

      const filtered = products.filter(p => {
        const matchSearch = (p.name || '').toLowerCase().includes(searchVal) || (p.sku || '').toLowerCase().includes(searchVal);
        if (!matchSearch) return false;

        // Category Filter စစ်ဆေးခြင်း
        if (selectedCat !== 'All') {
          const pCats = Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : (p.category ? [p.category] : []);
          const matchCat = pCats.includes(selectedCat) || (p.category && p.category.includes(selectedCat));
          if (!matchCat) return false;
        }

        const stockNum = Number(p.stock !== undefined ? p.stock : 10);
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

      box.innerHTML = `
        <table style="width:100%; border-collapse:collapse; font-size:0.75rem; text-align:left;">
          <thead>
            <tr style="border-bottom:1px solid #475569; color:var(--gold);">
              <th style="padding:5px;">ပုံ</th>
              <th style="padding:5px;">SKU</th>
              <th style="padding:5px;">အမည်</th>
              <th style="padding:5px;">ရောင်းဈေး / မူရင်းဈေး</th>
              <th style="padding:5px;">Stock</th>
              <th style="padding:5px; text-align:center;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0 ? '<tr><td colspan="6" style="text-align:center; padding:15px; color:var(--text-muted);">ပစ္စည်း မတွေ့ရှိပါ</td></tr>' : filtered.map(p => {
              const thumb = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
              const isPromo = isProductPromo(p);
              const stockNum = Number(p.stock !== undefined ? p.stock : 10);
              const isOutOfStock = stockNum <= 0;
              return `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05); ${isOutOfStock ? 'background:rgba(239,68,68,0.06);' : p.isHidden ? 'background:rgba(100,116,139,0.08);' : isPromo ? 'background:rgba(239,68,68,0.03);' : ''}">
                  <td style="padding:4px;"><img src="${thumb}" style="width:34px; height:34px; object-fit:cover; border-radius:4px;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}"></td>
                  <td style="padding:4px; color:#38bdf8; font-family:monospace;">${p.sku||'-'}</td>
                  <td style="padding:4px; font-weight:600;">
                    ${p.name}
                    ${isOutOfStock ? `<span style="background:#ef4444; color:#fff; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">ကုန်ပါပြီ</span>` : ''}
                    ${p.isHidden ? `<span style="background:#64748b; color:#fff; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">ဖျောက်ထား</span>` : ''}
                    ${isPromo ? `<span style="background:#f59e0b; color:#000; font-size:9px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:bold;">PROMO</span>` : ''}
                    ${p.discountReason ? `<div style="font-size:10px; color:#fca5a5;">🏷️ ${p.discountReason}</div>` : ''}
                  </td>
                  <td style="padding:4px;">
                    <b style="color:var(--gold);">${Number(p.price).toLocaleString()} Ks</b>
                    ${(Number(p.originalPrice) > Number(p.price)) ? `<span style="font-size:10.5px; color:#94a3b8; text-decoration:line-through; margin-left:4px;">${Number(p.originalPrice).toLocaleString()} Ks</span>` : ''}
                  </td>
                  <td style="padding:4px; font-weight:bold; color:${stockNum<=0?'#ef4444':stockNum<5?'#f59e0b':'#00ff88'}">${stockNum}</td>
                  <td style="padding:4px; text-align:center; white-space:nowrap;">
                    <button class="action-badge" style="background:#10b981; color:#fff; margin-right:2px;" onclick="openStockAdjustmentModal('${p.id}')" title="Stock ချက်ချင်းဖြည့်မည်"><i class="fas fa-boxes"></i> +Stock</button>
                    <button class="action-badge" style="background:${p.isHidden ? '#64748b' : '#0284c7'}; color:#fff; margin-right:2px;" onclick="toggleProductVisibility('${p.id}')" title="${p.isHidden ? 'ဝယ်သူထံ ပြန်ပြမည်' : 'ဝယ်သူထံမှ ဖျောက်ထားမည်'}"><i class="fas ${p.isHidden ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
                    <button class="action-badge" style="background:#f59e0b; color:#000; margin-right:2px;" onclick="editProduct('${p.id}')" title="ပြင်ဆင်မည်"><i class="fas fa-edit"></i></button>
                    <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="deleteProduct('${p.id}')" title="ဖျက်မည်"><i class="fas fa-trash"></i></button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    function deleteProduct(id) {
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
      if (typeof fbDb !== 'undefined') {
        fbDb.ref('shop_coupon_categories').set(customCouponCategories);
      }
    }

    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_coupon_categories').on('value', snap => {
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
  if (typeof fbDb !== 'undefined') fbDb.ref('shop_delivery_config').set(deliveryConfig);
  if (typeof initTownshipDatalist === 'function') initTownshipDatalist();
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
                  cost: Number(r.CostPrice) || 0, stock: Number(r.Stock) || 0, damaged: 0,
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
      const data = orders.map(o => ({
        OrderID: o.id, Date: formatExactDateTime(o.date), Customer: o.customer,
        Phone: o.phone, Township: o.township || '', Address: o.address,
        DeliveryService: o.deliveryService || '', Payment: o.payment,
        TotalMMK: o.total, Status: o.status || 'Pending',
        CancelRemark: o.cancelRemark || ''
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Orders");
      XLSX.writeFile(wb, "Tolimoli_Orders.xlsx");
    }

    function exportCustomersExcel() {
      const custMap = {};
      orders.forEach(o => {
        if (!o || !o.phone) return;
        const p = String(o.phone).trim();
        if (!custMap[p]) {
          custMap[p] = { name: o.customer, phone: p, address: o.address, total: 0, count: 0, lastDate: o.date, cancels: [] };
        }
        custMap[p].total += Number(o.total || 0);
        custMap[p].count++;
        if (o.cancelRemark) custMap[p].cancels.push(o.cancelRemark);
      });
      const data = Object.values(custMap).map(c => ({
        CustomerName: c.name, Phone: c.phone, Address: c.address,
        OrderCount: c.count, TotalSpentMMK: c.total, LastOrderDateTime: formatExactDateTime(c.lastDate),
        CancelHistory: c.cancels.join('; ')
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Customers");
      XLSX.writeFile(wb, "Customer_Directory.xlsx");
    }

    function exportAnalyticsExcel() {
      let gross = 0, discountsTot = 0, refunds = 0;
      orders.forEach(o => {
        gross += Number(o.total || 0);
        discountsTot += Number(o.discountAmount || 0);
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
      botConfig.ownerPhone = document.getElementById('cfgOwnerPhone').value.trim() || '09768124433';
      botConfig.kpayPhone = document.getElementById('cfgKpayPhone').value.trim() || '09768124433';
      botConfig.kpayName = document.getElementById('cfgKpayName').value.trim() || 'Ma Win Win Myint';
      botConfig.wavePhone = document.getElementById('cfgWavePhone').value.trim() || '09768124433';
      botConfig.waveName = document.getElementById('cfgWaveName').value.trim() || 'Nu Nu Htwe';
      botConfig.promoText = document.getElementById('cfgPromoText').value.trim();
      botConfig.promoEnable = document.getElementById('cfgPromoEnable').checked;
      botConfig.minOrderAmount = Number(document.getElementById('cfgMinOrderAmount')?.value) || 0;
      botConfig.newsTitle = document.getElementById('cfgNewsTitle')?.value.trim() || '';
      botConfig.newsBody = document.getElementById('cfgNewsBody')?.value.trim() || '';
      botConfig.newsEnable = document.getElementById('cfgNewsEnable')?.checked;
      const stockModeVal = document.getElementById('cfgStockOutMode')?.value || 'hide';
  botConfig.stockOutMode = stockModeVal;
  botConfig.autoHideOutOfStock = (stockModeVal === 'hide');

      localStorage.setItem('tm_bot_config', JSON.stringify(botConfig));
      if (typeof fbDb !== 'undefined') fbDb.ref('shop_bot_config').set(botConfig);
      
      saveDeliveryConfig();
      applyCentralSettingsUI();
      alert('Settings အားလုံးနှင့် Delivery အချက်အလက်များ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ!');
    }

    function applyCentralSettingsUI() {
      const bar = document.getElementById('promoBannerBar');
      const txt = document.getElementById('promoBannerText');
      if (bar && txt) {
        if (botConfig.promoEnable && botConfig.promoText) {
          txt.textContent = botConfig.promoText;
          bar.style.display = 'block';
        } else {
          bar.style.display = 'none';
        }
      }
      const kP = document.getElementById('dispKpayPhone'); if (kP) kP.textContent = botConfig.kpayPhone;
      const kN = document.getElementById('dispKpayName'); if (kN) kN.textContent = botConfig.kpayName;
      const wP = document.getElementById('dispWavePhone'); if (wP) wP.textContent = botConfig.wavePhone;
      const wN = document.getElementById('dispWaveName'); if (wN) wN.textContent = botConfig.waveName;
    }

    async function changeAdminPinWithVerification() {
      let cur = localStorage.getItem('tm_admin_pin');
      if (typeof fbDb !== 'undefined') {
        try {
          const snap = await fbDb.ref('shop_admin_pin').once('value');
          if (snap.val()) cur = String(snap.val()).trim();
        } catch(e) {}
      }
      if (!cur) return alert('လက်ရှိ PIN အချက်အလက် မတွေ့ရှိပါ။ ကျေးဇူးပြု၍ Admin PIN ဖြင့် အရင် Log in ဝင်ပေးပါ။');

      const o = document.getElementById('cfgOldPin').value.trim();
      const n = document.getElementById('cfgNewPin').value.trim();
      if (o !== cur) return alert('လက်ရှိ PIN မှားယွင်းနေပါသည်');
      if (!n || n.length < 4) return alert('PIN အသစ် အနည်းဆုံး ၄ လုံး ရိုက်ထည့်ပါ');
      
      localStorage.setItem('tm_admin_pin', n);
      if (typeof fbDb !== 'undefined') {
        await fbDb.ref('shop_admin_pin').set(n);
      }
      alert('Admin PIN အောင်မြင်စွာ ပြောင်းလဲပြီးပါပြီ (ဖုန်းအားလုံး Sync ဖြစ်သွားပါပြီ)');
      document.getElementById('cfgOldPin').value = '';
      document.getElementById('cfgNewPin').value = '';
    }

    function openModal(id) {
  const m = document.getElementById(id);
  if (m) {
    // အကယ်၍ အခြား modal အထဲ ပိတ်မိနေပါက body အောက်သို့ အတင်း ဆွဲထုတ်ပြသခြင်း
    document.body.appendChild(m);

    m.classList.add('active');
    window._topModalZ = (window._topModalZ || 100000) + 10;
    m.style.cssText = `display: flex !important; position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: ${window._topModalZ} !important; align-items: center; justify-content: center;`;
    window._topModalZ = (window._topModalZ || 100000) + 10;
    m.style.setProperty('z-index', String(window._topModalZ), 'important');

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

function closeModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.remove('active');
    m.style.display = 'none';
  }
  if (id === 'adminOrderDetailModal' || id === 'orderEditModal') {
    const adminM = document.getElementById('adminModal');
    if (adminM) {
      adminM.style.display = 'flex';
      adminM.classList.add('active');
    }
  }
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
        renderAdminOrders();
      }
      if (tId === 'customersTab' && typeof renderAdminCustomers === 'function') {
        renderAdminCustomers();
      }
      if (tId === 'analyticsTab' && typeof renderAnalytics === 'function') {
        renderAnalytics();
      }
      if (tId === 'stockTab' && typeof renderStockTable === 'function') {
        renderStockTable();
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
    }

    // ========================================================
    // 👥 CUSTOMER DIRECTORY RENDERER (DATE & TIME အလိုက် အစဉ်လိုက်ပြသခြင်း)
    // ========================================================
    function renderAdminCustomers() {
      const container = document.getElementById('adminCustomerContainer');
      if (!container) return;

      const searchVal = (document.getElementById('adminCustomerSearchInput')?.value || '').toLowerCase().trim();
      const custMap = {};

      // ရက်စွဲနှင့် အချိန်ကို Timestamp အဖြစ် တိကျစွာ ပြောင်းပေးသည့် Helper
      function parseOrderTimestamp(o) {
        if (o.timestamp && !isNaN(Number(o.timestamp))) return Number(o.timestamp);
        if (o.createdAt && !isNaN(Number(o.createdAt))) return Number(o.createdAt);
        if (o.date) {
          const parsed = Date.parse(o.date);
          if (!isNaN(parsed)) return parsed;
          // DD-MM-YYYY | HH:MM:SS AM/PM ပုံစံဖြစ်ပါက ခွဲထုတ်တွက်ချက်ခြင်း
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

      (orders || []).forEach(o => {
        if (!o) return;
        const phoneKey = String(o.phone || '').replace(/[^0-9]/g, '') || (o.customer || 'Unknown');
        const oTime = parseOrderTimestamp(o);

        if (!custMap[phoneKey]) {
          custMap[phoneKey] = {
            name: o.customer || 'အမည်မသိ',
            phone: o.phone || '-',
            address: o.address || '-',
            township: o.township || '',
            orderCount: 0,
            totalSpent: 0,
            lastDate: o.date || '',
            lastTimestamp: oTime,
            ordersList: []
          };
        }

        const statusStr = String(o.status || '');
        const isCancelled = statusStr.includes('Cancel') || statusStr.includes('Returned') || statusStr.includes('ငြင်းပယ်');
        custMap[phoneKey].orderCount += 1;
        if (!isCancelled) {
          custMap[phoneKey].totalSpent += (Number(o.total) || 0);
        }

        // နောက်ဆုံး ဝယ်ယူခဲ့သော Date နှင့် Time ကို အမြဲ update လုပ်ခြင်း
        if (oTime >= custMap[phoneKey].lastTimestamp) {
          custMap[phoneKey].lastTimestamp = oTime;
          custMap[phoneKey].lastDate = o.date || formatExactDateTime(oTime);
          if (o.customer) custMap[phoneKey].name = o.customer;
          if (o.address) custMap[phoneKey].address = o.address;
          if (o.township) custMap[phoneKey].township = o.township;
        }

        custMap[phoneKey].ordersList.push(o);
      });

      // နောက်ဆုံး ဝယ်ယူသည့် Date/Time အလိုက် အပေါ်မှ အောက်သို့ အစဉ်လိုက် စီခြင်း (Newest First)
      let custList = Object.values(custMap).sort((a, b) => b.lastTimestamp - a.lastTimestamp);

      if (searchVal) {
        custList = custList.filter(c =>
          (c.name || '').toLowerCase().includes(searchVal) ||
          (c.phone || '').toLowerCase().includes(searchVal) ||
          (c.address || '').toLowerCase().includes(searchVal) ||
          (c.lastDate || '').toLowerCase().includes(searchVal)
        );
      }

      if (custList.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:25px; color:var(--text-muted); font-size:0.82rem;">ဝယ်ယူသူ မှတ်တမ်း မရှိသေးပါ</div>';
        return;
      }

      container.innerHTML = custList.map((c, idx) => {
    const isVip = c.orderCount >= (vipConfig?.vipThreshold || 5);
    const formattedDateTime = c.lastDate ? formatExactDateTime(c.lastDate) : '-';
    const sortedOrders = (c.ordersList || []).slice().sort((a, b) => parseOrderTimestamp(b) - parseOrderTimestamp(a));
    const latestOrder = sortedOrders[0];
    const latestItemsSummary = latestOrder && Array.isArray(latestOrder.items)
      ? latestOrder.items.map(i => `${i.name} (x${i.qty || 1})`).join('၊ ')
      : '';
    const custPoints = typeof calculateCustomerPoints === 'function' ? calculateCustomerPoints(c.phone) : 0;
    const historyBoxId = `custOrderHistory_${idx}`;

    const historyRowsHtml = sortedOrders.map((ord, oIdx) => {
      const ordTime = ord.date ? formatExactDateTime(ord.date) : '-';
      const ordItems = Array.isArray(ord.items)
        ? ord.items.map(it => `${it.name} (x${it.qty || 1})`).join('၊ ')
        : (ord.itemsSummary || '-');
      const ordTotal = Number(ord.total || 0).toLocaleString();
      const ordStatus = ord.status || 'Pending';
      const isBad = String(ordStatus).includes('Cancel') || String(ordStatus).includes('Returned') || String(ordStatus).includes('ငြင်းပယ်');
      return `
        <div style="padding:7px 9px; border-top:1px dashed rgba(255,255,255,0.12); font-size:0.72rem; display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
          <div style="flex:1; min-width:0;">
            <div style="color:#fde047; font-weight:600;">#${sortedOrders.length - oIdx} • ${ordTime} <span style="color:#94a3b8; font-weight:400;">(${ord.id || ''})</span></div>
            <div style="color:#e2e8f0; margin-top:2px;">🛍️ ${ordItems}</div>
            ${ord.address ? `<div style="color:#94a3b8; font-size:0.68rem; margin-top:2px;">📍 ${ord.address} ${ord.township ? '(' + ord.township + ')' : ''}</div>` : ''}
          </div>
          <div style="text-align:right; flex-shrink:0;">
            <div style="color:#00ff88; font-weight:700;">${ordTotal} Ks</div>
            <span style="display:inline-block; margin-top:2px; padding:1px 6px; border-radius:4px; font-size:0.65rem; background:${isBad ? 'rgba(239,68,68,0.2)' : 'rgba(56,189,248,0.18)'}; color:${isBad ? '#fca5a5' : '#38bdf8'};">${ordStatus}</span>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div style="background:rgba(255,255,255,0.03); border:1px solid ${isVip ? 'var(--gold)' : '#334155'}; border-radius:10px; padding:10px 12px; margin-bottom:8px;">
        <div onclick="const el=document.getElementById('${historyBoxId}'); if(el) el.style.display = el.style.display==='none' ? 'block' : 'none';" style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; cursor:pointer;">
          <div style="flex:1; min-width:0;">
            <div style="font-weight:700; color:#fff; font-size:0.85rem; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span>👤 ${c.name}</span>
              ${isVip ? '<span style="background:var(--gold); color:#000; font-size:9px; padding:1px 6px; border-radius:4px; font-weight:800;">VIP</span>' : ''}
            </div>
            <div style="font-size:0.75rem; color:#38bdf8; margin-top:3px;">📞 ${c.phone}</div>
            <div style="font-size:0.72rem; color:#94a3b8; margin-top:2px;">📍 ${c.address} ${c.township ? '(' + c.township + ')' : ''}</div>
            <div style="font-size:0.71rem; color:#fde047; margin-top:4px; display:flex; align-items:center; gap:5px;">
              <i class="far fa-clock"></i> <span>ဝယ်ယူသည့်အချိန်: <b>${formattedDateTime}</b></span>
            </div>
            ${latestItemsSummary ? `<div style="font-size:0.69rem; color:#cbd5e1; margin-top:3px; opacity:0.85;">🛍️ နောက်ဆုံးဝယ်ယူမှု: ${latestItemsSummary}</div>` : ''}
            <div style="font-size:0.68rem; color:#38bdf8; margin-top:4px;">▼ အော်ဒါမှတ်တမ်း (${c.orderCount} ကြိမ်) ကြည့်ရန် နှိပ်ပါ</div>
          </div>
          <div style="text-align:right; flex-shrink:0;" onclick="event.stopPropagation();">
            <div style="font-size:0.88rem; font-weight:700; color:#00ff88;">${c.totalSpent.toLocaleString()} Ks</div>
            <div onclick="const el=document.getElementById('${historyBoxId}'); if(el) el.style.display = el.style.display==='none' ? 'block' : 'none';" style="font-size:0.7rem; color:var(--gold); margin-top:2px; cursor:pointer; text-decoration:underline;">အော်ဒါ: <b>${c.orderCount}</b> ကြိမ် ▾</div>
            <div style="margin-top:4px; display:flex; align-items:center; justify-content:flex-end; gap:5px;">
              <span style="background:rgba(16,185,129,0.15); border:1px solid rgba(16,185,129,0.4); color:#10b981; padding:2px 7px; border-radius:12px; font-size:0.72rem; font-weight:700;">
                🍃 ${custPoints} pts
              </span>
              <button type="button" onclick="openAdminPointAdjustModal('${c.phone}', '${(c.name || '').replace(/'/g, '')}')" style="background:rgba(245,158,11,0.2); border:1px solid rgba(245,158,11,0.5); color:#fbbf24; padding:2px 7px; border-radius:6px; font-size:0.7rem; font-weight:600; cursor:pointer;">
                ✏️ တိုး/နှုတ်
              </button>
            </div>
          </div>
        </div>
        <div id="${historyBoxId}" style="display:none; margin-top:8px; background:rgba(15,23,42,0.65); border:1px solid rgba(56,189,248,0.25); border-radius:8px; overflow:hidden;">
          <div style="padding:5px 9px; background:rgba(56,189,248,0.12); color:#38bdf8; font-size:0.7rem; font-weight:700;">
            📋 ဝယ်ယူခဲ့သော အော်ဒါမှတ်တမ်း အပြည့်အစုံ (${c.orderCount} ကြိမ်)
          </div>
          ${historyRowsHtml}
        </div>
      </div>
    `;
  }).join('');
    }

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
      renderAnalytics();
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
      renderAnalytics();
    };
    window._tmLoadMoreAnOrders = function() {
      window._tmAnOrdersExpanded = true;
      window._tmAnOrdersLimit = (window._tmAnOrdersLimit || 20) + 20;
      renderAnalytics();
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
        ` : shownOrders.map(o => {
          const payLabel = o.payment || o.paymentMethod || 'COD';
          return `
            <div class="tm-an-order-row">
              <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px; font-size:0.76rem;">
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
      document.getElementById('cfgOwnerPhone').value = botConfig.ownerPhone || '09768124433';
      document.getElementById('cfgKpayPhone').value = botConfig.kpayPhone || '09768124433';
      document.getElementById('cfgKpayName').value = botConfig.kpayName || 'Ma Win Win Myint';
      document.getElementById('cfgWavePhone').value = botConfig.wavePhone || '09768124433';
      document.getElementById('cfgWaveName').value = botConfig.waveName || 'Nu Nu Htwe';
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
        renderAdminDeliverySettings();
    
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
        fbDb.ref('foc_campaign_settings').set(focConfig).catch(err => {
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
        fbDb.ref('foc_campaign_settings').set(focConfig);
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
        fbDb.ref('foc_campaign_settings').set(focConfig);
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
            <img src="${g.image || 'logo.png'}" style="width:28px; height:28px; border-radius:4px; object-fit:cover;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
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
  return new Promise((resolve) => {
    if (!file) return resolve('');

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = reader.result;
        // Backend API သို့သာ လှမ်းပို့မည် (API Key လုံးဝ မပေါက်ကြားပါ)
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
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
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
      selectedCategory = catName;
      renderCategoryUI();
      renderAdminCategoryChips();
      renderAdminColorInputs();
      renderAdminImageInputs();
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
    }

    function copyCategoryLink(event, catName) {
  if (event) event.stopPropagation();
  const slug = getSlugForCategory(catName);
  const url = (catName === 'All')
    ? `${window.location.origin}/`
    : `${window.location.origin}/api/share?cat=${encodeURIComponent(slug)}&v=3`;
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
      const inStockFirst = matched.find(p => Number(p.stock !== undefined ? p.stock : 10) > 0) || matched[0];
      const autoImg = inStockFirst
        ? ((Array.isArray(inStockFirst.images) && inStockFirst.images[0]) || inStockFirst.image || '/logo.png')
        : '/logo.png';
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
                  <img class="story-ring-img" src="${meta.img}" alt="${c}" loading="lazy" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/logo.png';}else{this.onerror=null;}">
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
        const stockNum = Number(p.stock !== undefined ? p.stock : 10);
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
      applyCentralSettingsUI();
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
              price: p.price, cost: p.cost || 0, image: thumb, qty: qty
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
      closeModal('productDetailModal');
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

function handleCustomerGateSelection(val) {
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
        renderAdminNewsList();
        alert('သတင်းအသစ် ထည့်သွင်းပြီးပါပြီ!');
        document.getElementById('adminNewsTitleInput').value = '';
        document.getElementById('adminNewsDescInput').value = '';
        document.getElementById('adminNewsLinkInput').value = '';
        document.getElementById('adminNewsImgUrlInput').value = '';
      });
    }

    function renderAdminNewsList() {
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
          ${r.photo ? `<img src="${r.photo}" class="review-user-photo" onclick="window.open('${r.photo}')">` : ''}
          <span style="color:var(--text-muted); font-size:0.62rem; display:block; margin-top:2px;">📅 ${r.date}</span>
        </div>
      `).join('');
    };

    // 5. TIMELINE TRACKING HISTORY IN TRACK MODAL
    function buildOrderTimelineHtml(order) {
  return '';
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
      const ownerPhone = botConfig.ownerPhone || '09768124433';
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

    function addAdminMysteryBox() {
      const name = document.getElementById('mysteryBoxNameInput').value.trim();
      const price = Number(document.getElementById('mysteryBoxPriceInput').value);
      const worth = document.getElementById('mysteryBoxWorthInput').value.trim();
      const desc = document.getElementById('mysteryBoxDescInput').value.trim();
      if (!name || !price) return alert('သေတ္တာအချက်အလက် ဖြည့်ပါ');

      mysteryBoxes.push({ id: 'mb_' + Date.now(), name, price, worth, desc });
      localStorage.setItem('tm_mystery_boxes', JSON.stringify(mysteryBoxes));
      renderAdminMysteryBoxes();
      alert('Mystery Box အသစ် ထည့်သွင်းပြီးပါပြီ!');
    }

    function renderAdminMysteryBoxes() {
      const box = document.getElementById('adminMysteryBoxesList');
      if (!box) return;
      box.innerHTML = mysteryBoxes.map((m, i) => `
        <div style="background:rgba(255,255,255,0.03); border:1px solid #334155; border-radius:6px; padding:8px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b style="color:var(--gold); font-size:0.8rem;">${m.name}</b>
            <div style="font-size:0.72rem; color:#fff;">${m.price.toLocaleString()} Ks (${m.worth})</div>
          </div>
          <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="mysteryBoxes.splice(${i},1); localStorage.setItem('tm_mystery_boxes', JSON.stringify(mysteryBoxes)); renderAdminMysteryBoxes();">ဖျက်မည်</button>
        </div>
      `).join('');
    }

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

function applySoundToggleUI(muted) {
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
      { id: 'k2', key: 'kpay', answer: 'KBZPay နှင့် WavePay နှစ်မျိုးလုံး ရရှိပါသည်ခင်ဗျာ (အကောင့်ဖုန်း: 09768124433)။' },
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
    box.innerHTML = `<img src="${src}" style="max-width:85vw; max-height:75vh; object-fit:contain; border-radius:8px;">`;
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
            <video controls src="${mediaUrl}" style="width:100%; max-height:200px; border-radius:6px;"></video>
            <button type="button" onclick="openInAppMediaViewer('video', '${mediaUrl}')" style="position:absolute; top:6px; right:6px; background:rgba(0,0,0,0.7); border:1px solid #fff; color:#fff; font-size:10px; border-radius:4px; padding:2px 6px; cursor:pointer;"><i class="fas fa-expand"></i> ချဲ့ကြည့်မည်</button>
          </div>`;
        } else {
      mediaHtml = `<img src="${mediaUrl}" onclick="openAdminChatPhotoZoom(this.src)" style="max-width:100%; max-height:180px; border-radius:6px; margin-top:4px; cursor:pointer; display:block;" title="ပုံအကြီးချဲ့ကြည့်ရန်">`;
    }
      }

      let formattedText = text || '';
      if (formattedText) {
        // ၁။ YouTube Link ပါလာပါက Chat ထဲတွင် Player ပြသပြီး Click နှိပ်လျှင် App ထဲတွင် တန်းကြည့်စေခြင်း
        const ytRegex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/gi;
        const ytMatch = ytRegex.exec(formattedText);

        if (ytMatch && ytMatch[1]) {
          const videoId = ytMatch[1];
          formattedText = formattedText.replace(ytRegex, () => {
            return `<br>
              <div style="background:#000; border:1px solid #334155; border-radius:8px; padding:6px; margin-top:6px; text-align:center;">
                <iframe width="100%" height="160" src="https://www.youtube.com/embed/${videoId}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="border-radius:6px; border:none;"></iframe>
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
            return `<br><img src="${url}" style="max-width:100%; max-height:180px; border-radius:6px; margin-top:4px; cursor:pointer; border:1px solid rgba(255,255,255,0.2);" onclick="openInAppMediaViewer('image', '${url}')">`;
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
        <span style="font-size:9.5px; opacity:0.6; display:block; margin-top:3px; text-align:right;">${timeStr || ''}</span>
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

  function initRealtimeChatListener() {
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
      const topicRes = await fetch('/api/telegram-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createForumTopic',
          sessionName: `👤 Guest #${gNum}`
        })
      });
      const topicData = await topicRes.json();
      if (topicData.ok && topicData.result) {
        threadId = topicData.result.message_thread_id;
        localStorage.setItem('tm_tg_topic_' + sessionId, threadId);
        if (typeof fbDb !== 'undefined') {
          fbDb.ref(`support_chats/${sessionId}/telegramThreadId`).set(threadId);
        }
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
    const tgData = await tgRes.json();
    return tgData.streamUrl || mediaUrl || '';
  } catch (err) {
    console.warn('Telegram Chat alert error:', err);
  }
}

  // =========================================================================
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
      if (typeof fbDb === 'undefined' || !sessionId) return;
      fbDb.ref(`support_chats/${sessionId}/status`).set(newStatus);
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
            msgsBox.innerHTML = `<div style="align-self:${isAdm ? 'flex-end' : 'flex-start'}; background:${isAdm ? 'linear-gradient(135deg,#1e3a8a,#1d4ed8)' : 'rgba(255,255,255,0.08)'}; color:#fff; padding:7px 10px; border-radius:10px; max-width:82%; font-size:12px; line-height:1.45;">
              <b style="font-size:9.5px; color:${isAdm ? '#fde047' : '#38bdf8'}; display:block; margin-bottom:2px;">${isAdm ? 'Admin' : 'Customer'}</b>
              <span>${fallbackText.replace(/^Admin:\s*/, '')}</span>
            </div>`;
          } else {
            msgsBox.innerHTML = '<p style="color:var(--text-muted); font-size:0.75rem; text-align:center; margin-top:20px;">စကားပြောထားခြင်း မရှိသေးပါ</p>';
          }
          return;
        }

        const list = msgItems.length > 60 ? msgItems.slice(-60) : msgItems;
        msgsBox.innerHTML = list.map(m => {
          const isAdmin = m.sender === 'admin';
          let media = '';
          if (m.mediaUrl) {
            if (m.mediaType === 'audio' || String(m.mediaUrl).includes('file_id=') || String(m.mediaUrl).startsWith('data:audio')) {
              media = `<div style="margin-top:6px;"><audio controls preload="none" src="${m.mediaUrl}" style="height:36px; max-width:210px;"></audio></div>`;
            } else if (m.mediaType === 'video') {
              media = `<video controls preload="metadata" src="${m.mediaUrl}" style="max-width:180px; max-height:180px; border-radius:6px; margin-top:4px;"></video>`;
            } else {
              media = `<img loading="lazy" src="${m.mediaUrl}" onclick="openAdminChatPhotoZoom(this.src)" style="max-width:180px; max-height:180px; border-radius:6px; margin-top:4px; cursor:zoom-in;">`;
            }
          }
          return `<div style="align-self:${isAdmin ? 'flex-end' : 'flex-start'}; background:${isAdmin ? 'linear-gradient(135deg,#1e3a8a,#1d4ed8)' : 'rgba(255,255,255,0.08)'}; color:#fff; padding:7px 10px; border-radius:10px; max-width:82%; font-size:12px; line-height:1.45;">
            <b style="font-size:9.5px; color:${isAdmin ? '#fde047' : '#38bdf8'}; display:block; margin-bottom:2px;">${isAdmin ? 'Admin' : 'Customer'}</b>
            ${m.text ? `<span>${m.text}</span>` : ''}
            ${media}
            <span style="font-size:9px; opacity:0.6; display:block; text-align:right; margin-top:3px;">${m.timeStr || ''}</span>
          </div>`;
        }).join('');
        msgsBox.scrollTop = msgsBox.scrollHeight;
      };

      window._renderActiveChatMsgs = renderChatMsgsFromObj;
      const latestSess = (_adminChatsCache && _adminChatsCache[sessionId]) || cachedSession;
      const initialMsgs = (latestSess && latestSess.messages) || _adminChatMsgsBySession[sessionId] || null;
      renderChatMsgsFromObj(initialMsgs);

      if (!initialMsgs) {
        fbDb.ref(`support_chats/${sessionId}`).once('value', snap => {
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
      const file = e.target.files[0];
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

      if (typeof fbDb !== 'undefined') {
        fbDb.ref(`support_chats/${adminActiveSelectedSession}/messages`).push(msgObj);
        fbDb.ref(`support_chats/${adminActiveSelectedSession}/lastUpdate`).set(Date.now());
        fbDb.ref(`support_chats/${adminActiveSelectedSession}/lastMessage`).set(`Admin: ${text || (mType === 'video' ? '🎥 ဗီဒီယို' : '📷 ဓာတ်ပုံ')}`);

        fbDb.ref(`support_chats/${adminActiveSelectedSession}/telegramThreadId`).once('value', snap => {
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
      if (typeof fbDb !== 'undefined') {
        fbDb.ref('shop_bot_faq_chips').set(faqChipsList);
        fbDb.ref('shop_bot_keyword_rules').set(keywordRulesList);
      }
    }

    // =========================================================================
    // 5. CUSTOMER ORDER TRACKING NOTIFICATIONS
    // =========================================================================
    function notifyCustomerOrderStatusChange(order) {
      if (!order) return;
      // Record in Firebase for user realtime tracking
      if (typeof fbDb !== 'undefined') {
        fbDb.ref(`order_updates/${order.id}`).set({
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
        fbDb.ref(`order_updates/${oId}`).on('value', snap => {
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
      if (typeof fbDb !== 'undefined') fbDb.ref('shop_auto_approve_comm').set(val);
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
      if (typeof fbDb !== 'undefined') fbDb.ref('shop_community_threads').set(communityPosts);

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
      if (typeof fbDb !== 'undefined') fbDb.ref('shop_community_threads').set(communityPosts);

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
              ${!p.approved ? `<button class="action-badge" style="background:#10b981; color:#fff;" onclick="communityPosts[${i}].approved = true; localStorage.setItem('tm_community_posts', JSON.stringify(communityPosts)); if(typeof fbDb!=='undefined') fbDb.ref('shop_community_threads').set(communityPosts); renderAdminCommunityPosts(); renderCommunityPostsUI();">Approve ပြုမည်</button>` : ''}
              <button class="action-badge" style="background:#ef4444; color:#fff;" onclick="communityPosts.splice(${i},1); localStorage.setItem('tm_community_posts', JSON.stringify(communityPosts)); if(typeof fbDb!=='undefined') fbDb.ref('shop_community_threads').set(communityPosts); renderAdminCommunityPosts(); renderCommunityPostsUI();">Delete</button>
            </div>
          </div>
        `;
      }).join('');
    }
      // Community Posts Cloud Sync
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_community_threads').on('value', snap => {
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
      if (typeof fbDb !== 'undefined') fbDb.ref('shop_station_types').set(stationTypes);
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
      alert(`'${name}' ၏ အချက်အလက်များကို အောင်မြင်စွာ ပြင်ဆင်ပြီးပါပြီ!`);
  } else {
    // အသစ်ထည့်သွင်းခြင်း (Create Mode)
    deliveryStations.push({
      id: 'st_' + Date.now(),
      type, name, phone, address, township, destinations, duration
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
      if (typeof fbDb !== 'undefined') fbDb.ref('shop_delivery_stations').set(deliveryStations);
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
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('shop_station_types').on('value', snap => {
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
      fbDb.ref('shop_delivery_stations').on('value', snap => {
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
      renderCommunityPostsUI();
      applyCosmeticsThemeUI();
      renderAdminDiscountReasonChips();
      if (typeof updateSoundToggleUI === 'function') updateSoundToggleUI();
      renderDynamicFaqChips();
      initRealtimeChatListener();
      checkCustomerOrderUpdatesOnLoad();
      renderAdminStationTypesUI();
      renderAdminStationsDirectory();
      populateStationSelectOptions();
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
applyDiscountCoupon = function() {
  const code = (document.getElementById('couponCodeInput')?.value || '').trim().toUpperCase();
  const notice = document.getElementById('couponNotice');
  if (!code) { currentAppliedDiscount = 0; renderCartUI(); return; }

  const dObj = discounts.find(d => (d.code || '').toUpperCase() === code);
  if (!dObj) {
    currentAppliedDiscount = 0;
    notice.innerHTML = '<span style="color:#ef4444;">ကူပွန်ကုဒ် မှားယွင်းနေပါသည်</span>';
    renderCartUI();
    return;
  }

  if (dObj.paused) {
    currentAppliedDiscount = 0;
    notice.innerHTML = '<span style="color:#f59e0b;">⏸️ ဤကူပွန်ကို လက်ရှိတွင် ခေတ္တပိတ်ထားပါသည်</span>';
    renderCartUI();
    return;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  if (dObj.expiry && dObj.expiry < todayStr) {
    notice.innerHTML = '<span style="color:#ef4444;">⚠️ ဤကူပွန်သည် သက်တမ်းကုန်ဆုံးသွားပါပြီ</span>';
    currentAppliedDiscount = 0;
    renderCartUI();
    return;
  }

  const usedCnt = dObj.used || dObj.usedCount || 0;
  if (dObj.limit > 0 && usedCnt >= dObj.limit) {
    notice.innerHTML = '<span style="color:#ef4444;">⚠️ ဤကူပွန်သည် အသုံးပြုနိုင်သည့် အကြိမ်ရေ ပြည့်သွားပါပြီ</span>';
    currentAppliedDiscount = 0;
    renderCartUI();
    return;
  }

  let subTotal = cart.reduce((acc, c) => acc + (c.price * c.qty), 0);
  currentAppliedDiscount = (dObj.type === 'percent') ? Math.round((subTotal * dObj.val) / 100) : (Number(dObj.val) || 0);
  notice.innerHTML = `<span style="color:#00ff88;">Promo Code "${code}" အောင်မြင်ပါသည် (- ${currentAppliedDiscount.toLocaleString()} Ks)</span>`;
  renderCartUI();
};

    // ၄။ Live In-Stock Reservation Timer (၁၀ မိနစ်)
    var cartReservationTimer = null;
    var cartReservationSeconds = 600;

    function checkCartStockReservation() {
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
    function trackOrderAccountFree() {
  const val = document.getElementById('trackOrderIdInput')?.value.trim();
  const otpBox = document.getElementById('trackOtpVerificationBox');
  if (otpBox) otpBox.style.display = 'none';
  if (!val) return alert('ဖုန်းနံပါတ် သို့မဟုတ် အော်ဒါနံပါတ် ရိုက်ထည့်ပါ');

  const cleanDigits = val.replace(/[^0-9]/g, '');
  const isPhone = /^[0-9]{8,12}$/.test(cleanDigits);
  if (isPhone) {
    const matched = orders.filter(o => o && o.phone && String(o.phone).replace(/[^0-9]/g, '') === cleanDigits);
    renderTrackedOrdersList(matched);
  } else {
    const matched = orders.filter(o => o && o.id && String(o.id).toLowerCase().includes(val.toLowerCase()));
    renderTrackedOrdersList(matched);
  }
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
          ${order.voucherNo ? `<div style="font-size:11px; color:#38bdf8; margin-top:3px;">📦 ဘောင်ချာနံပါတ်: <b>${order.voucherNo}</b></div>` : ''}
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
        renderDiscountsList();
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
saveFocCampaignSettings = function() {
  if (typeof fbDb === 'undefined') return alert('Firebase ချိတ်ဆက်မထားပါ');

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

  fbDb.ref('foc_campaign_settings').set(focConfig).then(() => {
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
};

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
  document.getElementById('imageLightboxModal').classList.add('active');
}

function closeImageLightbox() {
  document.getElementById('imageLightboxModal').classList.remove('active');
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

// ၃။ ကတ်ပေါ်မှ တိုက်ရိုက် ခြင်းထဲထည့်သည့် Quick Add-to-Cart Function
function quickAddToCart(productId, event) {
  if (event) event.stopPropagation(); // ကတ်အသေးစိတ် popup မပွင့်သွားစေရန် တားဆီးခြင်း
  
  if (typeof addToCart === 'function') {
    addToCart(productId);
  } else {
    console.log('Added product to cart:', productId);
  }
}
