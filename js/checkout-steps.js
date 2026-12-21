/**
 * Two-step checkout, grouped delivery picker, and cart-to-chat orders.
 * Companies and townships come from deliveryConfig (Admin Settings & Logistics
 * / shop_delivery_config). Offline, that object already holds the saved or
 * default companies — this file does not keep a second city list.
 */
(function () {
  if (window.__tlmCheckoutSteps) return;
  window.__tlmCheckoutSteps = true;

  let activeCompanyId = '';
  let searchQuery = '';
  let listCollapsed = false;
  let applyingSelection = false;

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function money(n) {
    return (Number(n) || 0).toLocaleString() + ' Ks';
  }

  function readConfig() {
    let cfg = (typeof deliveryConfig !== 'undefined' && deliveryConfig) ? deliveryConfig : null;
    if (!cfg || !Array.isArray(cfg.companies) || !cfg.companies.length) {
      try {
        const raw = JSON.parse(localStorage.getItem('tm_delivery_config') || 'null');
        if (raw && Array.isArray(raw.companies) && raw.companies.length) cfg = raw;
      } catch (err) {}
    }
    return cfg && Array.isArray(cfg.companies) ? cfg.companies : [];
  }

  function townRows(comp) {
    const companyCod = !(comp.isCod === false || comp.cod === false);
    if (Array.isArray(comp.townDetails) && comp.townDetails.length) {
      return comp.townDetails.map(function (t) {
        const name = String((t && t.name) || '').trim();
        if (!name) return null;
        const cod = t && t.cod !== undefined ? t.cod !== false : companyCod;
        return {
          name: name,
          fee: t && t.fee !== undefined && t.fee !== null ? Number(t.fee) || 0 : Number(comp.fee) || 0,
          duration: (t && t.duration) || comp.days || '',
          cod: cod && companyCod
        };
      }).filter(Boolean);
    }
    const list = Array.isArray(comp.townships) ? comp.townships : [];
    return list.map(function (t) {
      if (typeof t === 'string') {
        const name = t.trim();
        if (!name) return null;
        return { name: name, fee: Number(comp.fee) || 0, duration: comp.days || '', cod: companyCod };
      }
      const name = String((t && t.name) || '').trim();
      if (!name) return null;
      const cod = t && t.cod !== undefined ? t.cod !== false : companyCod;
      return {
        name: name,
        fee: t && t.fee !== undefined && t.fee !== null ? Number(t.fee) || 0 : Number(comp.fee) || 0,
        duration: (t && t.duration) || comp.days || '',
        cod: cod && companyCod
      };
    }).filter(Boolean);
  }

  function companies() {
    return readConfig().map(function (comp, index) {
      const towns = townRows(comp || {});
      const fees = towns.map(function (t) { return Number(t.fee) || 0; });
      const minFee = fees.length ? Math.min.apply(null, fees) : Number(comp.fee) || 0;
      const maxFee = fees.length ? Math.max.apply(null, fees) : Number(comp.fee) || 0;
      const companyOff = !comp || comp.isCod === false || comp.cod === false;
      const allTownsOff = towns.length > 0 && towns.every(function (t) { return t.cod === false; });
      const anyTownOn = towns.some(function (t) { return t.cod !== false; });
      let badge = 'COD';
      if (companyOff || allTownsOff) badge = 'Prepaid';
      else if (towns.some(function (t) { return t.cod === false; }) && anyTownOn) badge = 'COD / Prepaid';
      return {
        id: String((comp && comp.id) || ('comp_' + index)),
        name: (comp && comp.name) || 'Deli',
        days: (comp && comp.days) || (towns[0] && towns[0].duration) || '',
        notice: (comp && (comp.customerNotice || comp.notice)) || '',
        isCod: !(companyOff || allTownsOff),
        badge: badge,
        minFee: minFee,
        maxFee: maxFee,
        towns: towns,
        raw: comp
      };
    }).filter(function (c) { return c.name; });
  }

  function feeSummary(comp) {
    if (comp.minFee === comp.maxFee) return money(comp.minFee);
    return (Number(comp.minFee) || 0).toLocaleString() + '–' + (Number(comp.maxFee) || 0).toLocaleString() + ' Ks';
  }

  function activeCompany() {
    const list = companies();
    return list.find(function (c) { return c.id === activeCompanyId; }) || list[0] || null;
  }

  function selected() {
    return window._tlmSelectedDeli || null;
  }

  function setError(id, message) {
    const el = document.getElementById(id);
    if (!el) return;
    if (message) {
      el.hidden = false;
      el.textContent = message;
    } else {
      el.hidden = true;
      el.textContent = '';
    }
  }

  function cartItems() {
    if (typeof cart !== 'undefined' && Array.isArray(cart)) return cart;
    if (Array.isArray(window.cart)) return window.cart;
    return [];
  }

  function cartHasItems() {
    return cartItems().length > 0 && !!document.querySelector('#cartItemsList .cart-item');
  }

  function isBusCompany(comp) {
    if (!comp) return false;
    return comp.id === 'bus' || /ကားဂိတ်/.test(comp.name || '');
  }

  function normName(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .replace(/မြို့နယ်|မြို့/g, '')
      .replace(/\s+/g, '')
      .trim();
  }

  function looksLikeYangon(value) {
    return /စမ်းချောင်း|လှိုင်|ကမာရွတ်|ဗဟန်း|ဒဂုံ|တာမွေ|အင်းစိန်|မရမ်းကုန်း|ကျောက်တံတား|ပန်းဘဲတန်း|လသာ|လမ်းမတော်|ဗိုလ်တထောင်|ပုဇွန်တောင်|အလုံ|ကြည့်မြင်တိုင်|ရန်ကင်း|မင်္ဂလာတောင်ညွန့်|သင်္ဃန်းကျွန်း|တောင်ဥက္ကလာ|မြောက်ဥက္ကလာ|ဒဂုံမြို့သစ်|သာကေတ|ဒေါပုံ|လှိုင်သာယာ|ရွှေပြည်သာ|မင်္ဂလာဒုံ|ထောက်ကြန့်|မှော်ဘီ|တိုက်ကြီး|သန်လျင်|ကျောက်တန်း|ခရမ်း|သုံးခွ|yangon|ygn|ရန်ကုန်/i.test(String(value || ''));
  }

  function configuredFee(comp) {
    const raw = (comp && comp.raw) || {};
    if (raw.fee !== undefined && raw.fee !== null && String(raw.fee).trim() !== '') {
      const n = Number(raw.fee);
      return isNaN(n) ? 0 : n;
    }
    const n = Number(comp && comp.minFee);
    return isNaN(n) ? 0 : n;
  }

  function unknownNotice(name) {
    return '“' + name + '” ကို အိမ်အရောက်ငွေချေ (COD) မြို့စာရင်းတွင် မတွေ့ပါ — ကားဂိတ်ချ / ငွေကြိုလွှဲ စနစ်ဖြင့် ပို့ဆောင်ပါမည်။';
  }

  function townMatchesQuery(town, comp, query) {
    const raw = String(query || '').trim().toLowerCase();
    if (!raw) return true;
    const q = normName(query);
    const name = String(town.name || '').toLowerCase();
    const n = normName(town.name);
    const compName = String((comp && comp.name) || '').toLowerCase();
    if (name.indexOf(raw) !== -1 || compName.indexOf(raw) !== -1) return true;
    if (q && n && n.indexOf(q) !== -1) return true;
    if (q && n && n.length >= 2 && q.indexOf(n) !== -1) return true;
    return false;
  }

  function hasTownMatch(query) {
    const raw = String(query || '').trim();
    if (!raw) return false;
    return companies().some(function (comp) {
      return comp.towns.some(function (town) { return townMatchesQuery(town, comp, raw); });
    });
  }

  function hideLegacyDeliCards() {
    const box = document.getElementById('dynamicDeliOptionsContainer');
    if (box) box.style.setProperty('display', 'none', 'important');
  }

  function renderTabs() {
    const host = document.getElementById('tlmDeliCompanyTabs');
    if (!host) return;
    const list = companies();
    host.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'tlm-deli-empty';
      empty.textContent = 'ပို့ဆောင်ရေး အချက်အလက် မရှိသေးပါ';
      host.appendChild(empty);
      return;
    }
    if (!list.some(function (c) { return c.id === activeCompanyId; })) {
      activeCompanyId = list[0].id;
    }
    list.forEach(function (comp) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tlm-deli-tab' + (comp.id === activeCompanyId ? ' is-active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', comp.id === activeCompanyId ? 'true' : 'false');
      btn.dataset.companyId = comp.id;
      const codClass = comp.badge === 'Prepaid' ? 'is-prepaid' : 'is-cod';
      btn.innerHTML =
        '<span class="nm">' + esc(comp.name) + '</span>' +
        '<span class="meta">' + comp.towns.length + ' မြို့နယ် · ' + esc(feeSummary(comp)) +
        (comp.days ? ' · ' + esc(comp.days) : '') + '</span>' +
        '<span class="badge ' + codClass + '">' + esc(comp.badge) + '</span>';
      btn.addEventListener('click', function () {
        activeCompanyId = comp.id;
        // Switching company only changes which list is browsed.
        // It must leave the chosen township, fee, and saved restore data alone.
        if (!selected()) {
          searchQuery = '';
          listCollapsed = false;
          const search = document.getElementById('tlmTownshipSearch');
          if (search && search.value) {
            applyingSelection = true;
            search.value = '';
            applyingSelection = false;
          }
        }
        renderTabs();
        renderTowns();
        renderSummary();
      });
      host.appendChild(btn);
    });
  }

  function renderTowns() {
    const host = document.getElementById('tlmTownshipResults');
    if (!host) return;
    const collapsed = !!(listCollapsed && selected());
    const q = collapsed ? '' : searchQuery.trim().toLowerCase();
    const list = companies();
    let rows = [];
    if (!q) {
      const comp = activeCompany();
      rows = comp ? comp.towns.map(function (town) { return { comp: comp, town: town }; }) : [];
    } else {
      list.forEach(function (comp) {
        comp.towns.forEach(function (town) {
          if (townMatchesQuery(town, comp, q)) rows.push({ comp: comp, town: town });
        });
      });
    }
    host.innerHTML = '';
    host.hidden = collapsed;
    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'tlm-town-empty';
      empty.textContent = q ? 'မတွေ့ပါ — အခြားစာလုံးဖြင့် ရှာကြည့်ပါ' : 'ဤကုမ္ပဏီတွင် မြို့နယ် မရှိသေးပါ';
      host.appendChild(empty);
      return;
    }
    const shown = rows.slice(0, 80);
    const current = selected();
    shown.forEach(function (row) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const on = current && current.companyId === row.comp.id && current.town === row.town.name;
      btn.className = 'quick-town-pill tlm-town-option' + (on ? ' is-selected' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      const cross = q && row.comp.id !== activeCompanyId;
      btn.innerHTML =
        '<span class="tn">' + esc(row.town.name) +
        (cross ? ' <em>' + esc(row.comp.name) + '</em>' : '') + '</span>' +
        '<span class="tf">' + esc(money(row.town.fee)) + '</span>';
      btn.addEventListener('click', function () {
        selectTown(row.comp.id, row.town.name);
      });
      host.appendChild(btn);
    });
    if (rows.length > shown.length) {
      const more = document.createElement('div');
      more.className = 'tlm-town-empty';
      more.textContent = 'နောက်ထပ် ' + (rows.length - shown.length) + ' မြို့ — ရှာဖွေပြီး ရွေးပါ';
      host.appendChild(more);
    }
  }

  function syncTownshipClear() {
    const search = document.getElementById('tlmTownshipSearch');
    const clear = document.getElementById('tlmTownshipSearchClear');
    const town = document.getElementById('custTownshipInput');
    if (clear) clear.hidden = !(selected() || (search && search.value) || (town && town.value));
  }

  function renderSummary() {
    syncTownshipClear();
    const box = document.getElementById('tlmDeliLiveSummary');
    const sel = selected();
    if (!box) return;
    if (!sel) {
      box.hidden = true;
      box.innerHTML = '';
      box.classList.remove('is-prepaid', 'is-unknown');
      return;
    }
    box.hidden = false;
    box.classList.toggle('is-prepaid', sel.cod === false);
    box.classList.toggle('is-unknown', !!sel.unknown);
    const codLine = sel.cod === false
      ? '<div class="cod-line is-off">ကြိုတင်ငွေလွှဲ (Prepaid) သီးသန့် — COD မရပါ</div>'
      : '<div class="cod-line is-on">COD ရရှိသည် — ပစ္စည်းရောက်မှ ငွေချေနိုင်ပါသည်</div>';
    const notice = sel.notice
      ? '<div class="notice"><b>အသိပေးချက်:</b> ' + esc(sel.notice) + '</div>'
      : '';
    const feeNow = sel.isTaxi
      ? 0
      : ((typeof currentDeliveryFee !== 'undefined') ? Number(currentDeliveryFee) || 0 : Number(sel.fee) || 0);
    const feeLabel = sel.isTaxi ? 'Taxi ခ ကျသင့်ငွေအတိုင်း' : money(feeNow);
    let taxiRow = '';
    if (sel.isTaxi && sel.baseCompanyId) {
      taxiRow = '<button type="button" class="tlm-taxi-alt" data-act="base">ပုံမှန် Deli ပြန်ရွေးမည်</button>';
    } else if (!sel.isTaxi && !sel.isBus && !sel.unknown && looksLikeYangon(sel.town)) {
      taxiRow = '<button type="button" class="tlm-taxi-alt" data-act="taxi">Taxi / အမြန်ပို့ (Yangon Express)</button>';
    }
    box.innerHTML =
      '<div class="tlm-deli-selected-top">' +
        '<div class="who">' + esc(sel.town) + '<span class="co">' + esc(sel.company) + '</span></div>' +
        '<button type="button" class="tlm-deli-clear">ဖျက်မည်</button>' +
      '</div>' +
      '<div>ပို့ဆောင်ခ: <b>' + esc(feeLabel) + '</b></div>' +
      '<div>ပုံမှန်ကြာချိန်: <b>' + esc(sel.duration || '—') + '</b></div>' +
      codLine + notice + taxiRow;
    const clearBtn = box.querySelector('.tlm-deli-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.tlmClearDeliSelection();
      });
    }
    const taxiBtn = box.querySelector('.tlm-taxi-alt');
    if (taxiBtn) {
      taxiBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (taxiBtn.getAttribute('data-act') === 'base') chooseBaseDeli();
        else chooseTaxi();
      });
    }
  }

  function rememberChoice(townName, opt) {
    try {
      localStorage.setItem('tm_saved_township', townName);
      localStorage.setItem('tm_saved_deliservice', opt.name || '');
    } catch (err) {}
  }

  function applyChoice(comp, townName, opt, extra) {
    extra = extra || {};
    const fields = extra.fields || {};
    window.currentAvailableDeliList = [opt];
    window._tlmSelectedDeli = {
      companyId: opt.id,
      company: opt.name,
      town: townName,
      fee: Number(opt.fee) || 0,
      duration: opt.duration || '',
      cod: opt.cod !== false && !opt.isTaxi,
      notice: opt.notice || '',
      isBus: !!opt.isBus,
      isTaxi: !!opt.isTaxi,
      unknown: !!extra.unknown,
      baseCompanyId: fields.baseCompanyId || (comp && comp.id) || opt.id,
      baseCompany: fields.baseCompany || (comp && comp.name) || opt.name,
      baseFee: fields.baseFee != null ? fields.baseFee : (Number(opt.fee) || 0),
      baseDuration: fields.baseDuration || opt.duration || '',
      baseNotice: fields.baseNotice != null ? fields.baseNotice : (opt.notice || ''),
      baseCod: fields.baseCod != null ? fields.baseCod : (opt.cod !== false && !opt.isTaxi)
    };
    if (comp && comp.id && !opt.isTaxi) activeCompanyId = comp.id;
    const input = document.getElementById('custTownshipInput');
    if (input) input.value = townName;
    if (typeof currentSelectedTownship !== 'undefined') currentSelectedTownship = townName;
    rememberChoice(townName, opt);
    try {
      if (typeof selectDeliSmartCard === 'function') selectDeliSmartCard(0);
    } catch (err) {}
    setError('tlmErrTown', '');
    const alertEl = document.getElementById('townshipRequiredAlert');
    if (alertEl) alertEl.style.display = 'none';
    hideLegacyDeliCards();
    listCollapsed = true;
    const search = document.getElementById('tlmTownshipSearch');
    if (!extra.keepSearch) {
      applyingSelection = true;
      searchQuery = townName;
      if (search) search.value = townName;
      applyingSelection = false;
    } else if (search) {
      searchQuery = search.value || townName;
    }
    renderTabs();
    renderTowns();
    renderSummary();
    syncCod();
    fillRecap();
  }

  function selectTown(companyId, townName) {
    const comp = companies().find(function (c) { return c.id === companyId; });
    if (!comp) return;
    const town = comp.towns.find(function (t) { return t.name === townName; });
    if (!town) return;
    const cod = town.cod !== false && comp.raw && comp.raw.isCod !== false && comp.raw.cod !== false;
    const opt = {
      id: comp.id,
      name: comp.name,
      fee: Number(town.fee) || 0,
      duration: town.duration || comp.days || '',
      cod: cod,
      isBus: isBusCompany(comp),
      isTaxi: false,
      notice: comp.notice || ''
    };
    applyChoice(comp, town.name, opt);
  }

  function selectFallback(rawValue) {
    const name = String(rawValue || '').trim();
    if (normName(name).length < 2) return false;
    if (looksLikeYangon(name)) return false;
    if (hasTownMatch(name)) return false;
    const comp = companies().find(isBusCompany);
    if (!comp) return false;
    const sel = selected();
    if (sel && sel.unknown && normName(sel.town) === normName(name)) {
      listCollapsed = true;
      renderTowns();
      renderSummary();
      return true;
    }
    const fee = configuredFee(comp);
    const opt = {
      id: comp.id,
      name: comp.name,
      fee: fee,
      duration: comp.days || (comp.raw && comp.raw.days) || '',
      cod: false,
      isBus: true,
      isTaxi: false,
      notice: unknownNotice(name)
    };
    applyChoice(comp, name, opt, { keepSearch: true, unknown: true });
    return true;
  }

  function chooseTaxi() {
    const sel = selected();
    if (!sel || sel.isTaxi || !looksLikeYangon(sel.town)) return;
    const opt = {
      id: 'yangon_taxi_express',
      name: 'Taxi / အမြန်ပို့ (Yangon Express)',
      fee: 0,
      duration: '၁ – ၂ နာရီအတွင်း အမြန်ပို့ဆောင်ပေးပါသည်',
      cod: false,
      isBus: false,
      isTaxi: true,
      notice: 'Taxi ခကို ပစ္စည်းရောက်ချိန် ရှင်းပေးရပါမည် (ပစ္စည်းဖိုး ငွေကြိုလွှဲသီးသန့်)'
    };
    applyChoice(null, sel.town, opt, {
      keepSearch: true,
      fields: {
        baseCompanyId: sel.baseCompanyId || sel.companyId,
        baseCompany: sel.baseCompany || sel.company,
        baseFee: sel.baseFee != null ? sel.baseFee : sel.fee,
        baseDuration: sel.baseDuration || sel.duration,
        baseNotice: sel.baseNotice != null ? sel.baseNotice : (sel.notice || ''),
        baseCod: sel.baseCod != null ? sel.baseCod : sel.cod !== false
      }
    });
  }

  function chooseBaseDeli() {
    const sel = selected();
    if (!sel || !sel.baseCompanyId) return;
    selectTown(sel.baseCompanyId, sel.town);
  }

  function resetCodCard() {
    const codCard = document.getElementById('payMethod_cod');
    if (!codCard) return;
    codCard.style.opacity = '';
    codCard.style.pointerEvents = '';
    codCard.style.removeProperty('opacity');
    codCard.style.removeProperty('pointer-events');
    codCard.style.removeProperty('filter');
    codCard.style.removeProperty('cursor');
    codCard.style.display = '';
    codCard.removeAttribute('aria-disabled');
  }

  window.tlmClearDeliSelection = function (opts) {
    opts = opts || {};
    window._tlmSelectedDeli = null;
    window.currentAvailableDeliList = [];
    window._isTaxiDeliverySelected = false;
    window._rawSelectedDeliFee = 0;
    window.currentDeliveryService = '';
    window.currentDeliveryFee = 0;
    try {
      if (typeof currentDeliveryService !== 'undefined') currentDeliveryService = '';
      if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = 0;
      if (typeof currentSelectedTownship !== 'undefined') currentSelectedTownship = '';
      if (typeof currentEstimatedDays !== 'undefined') currentEstimatedDays = '';
    } catch (err) {}
    const input = document.getElementById('custTownshipInput');
    if (input) input.value = '';
    const search = document.getElementById('tlmTownshipSearch');
    applyingSelection = true;
    searchQuery = '';
    if (search) search.value = '';
    applyingSelection = false;
    listCollapsed = false;
    try {
      localStorage.removeItem('tm_saved_township');
      localStorage.removeItem('tm_saved_deliservice');
      ['tlm_township', 'tlm_delivery_fee', 'selectedTownship', 'deliveryFee', 'currentDeliveryFee'].forEach(function (key) {
        localStorage.removeItem(key);
      });
    } catch (err) {}
    const bus = document.getElementById('customerBusGateSection');
    if (bus) bus.style.display = 'none';
    const preview = document.getElementById('busGatePreviewCard');
    if (preview) preview.style.display = 'none';
    hideLegacyDeliCards();
    resetCodCard();
    if (typeof updateCheckoutGrandTotal === 'function') updateCheckoutGrandTotal(0);
    if (typeof window.syncAllCheckoutDisplays === 'function') window.syncAllCheckoutDisplays();
    renderTabs();
    renderTowns();
    renderSummary();
    syncCod();
    fillRecap();
    if (!opts.fromSearch && search && typeof search.focus === 'function') search.focus();
  };

  function adoptExistingSelection() {
    const input = document.getElementById('custTownshipInput');
    const townName = String((input && input.value) || '').trim();
    if (!townName || selected()) return;
    const search = document.getElementById('tlmTownshipSearch');
    const typed = String((search && search.value) || '').trim();
    if (typed && normName(typed) !== normName(townName)) return;
    const service = String(
      window.currentDeliveryService ||
      (typeof currentDeliveryService !== 'undefined' ? currentDeliveryService : '') ||
      ''
    ).trim();
    const list = companies();
    let found = null;
    list.forEach(function (comp) {
      if (found) return;
      comp.towns.forEach(function (town) {
        if (!found && normName(town.name) === normName(townName)) found = { comp: comp, town: town };
      });
    });
    if (/Taxi|အမြန်ပို့/.test(service)) {
      window._tlmSelectedDeli = {
        companyId: 'yangon_taxi_express',
        company: service,
        town: townName,
        fee: 0,
        duration: '၁ – ၂ နာရီအတွင်း အမြန်ပို့ဆောင်ပေးပါသည်',
        cod: false,
        notice: 'Taxi ခကို ပစ္စည်းရောက်ချိန် ရှင်းပေးရပါမည် (ပစ္စည်းဖိုး ငွေကြိုလွှဲသီးသန့်)',
        isBus: false,
        isTaxi: true,
        unknown: false,
        baseCompanyId: found ? found.comp.id : '',
        baseCompany: found ? found.comp.name : '',
        baseFee: found ? (Number(found.town.fee) || 0) : 0,
        baseDuration: found ? (found.town.duration || found.comp.days || '') : '',
        baseNotice: found ? (found.comp.notice || '') : '',
        baseCod: true
      };
      listCollapsed = true;
      return;
    }
    if (found && (!service || service === found.comp.name)) {
      const cod = found.town.cod !== false && found.comp.raw && found.comp.raw.isCod !== false && found.comp.raw.cod !== false;
      window._tlmSelectedDeli = {
        companyId: found.comp.id,
        company: found.comp.name,
        town: found.town.name,
        fee: Number(found.town.fee) || 0,
        duration: found.town.duration || found.comp.days || '',
        cod: cod,
        notice: found.comp.notice || '',
        isBus: isBusCompany(found.comp),
        isTaxi: false,
        unknown: false,
        baseCompanyId: found.comp.id,
        baseCompany: found.comp.name,
        baseFee: Number(found.town.fee) || 0,
        baseDuration: found.town.duration || found.comp.days || '',
        baseNotice: found.comp.notice || '',
        baseCod: cod
      };
      activeCompanyId = found.comp.id;
      listCollapsed = true;
      if (search && !search.value) {
        applyingSelection = true;
        search.value = found.town.name;
        searchQuery = found.town.name;
        applyingSelection = false;
      }
      return;
    }
    const bus = list.find(isBusCompany);
    if (bus && !found && !looksLikeYangon(townName) && normName(townName).length >= 2) {
      window._tlmSelectedDeli = {
        companyId: bus.id,
        company: bus.name,
        town: townName,
        fee: configuredFee(bus),
        duration: bus.days || '',
        cod: false,
        notice: unknownNotice(townName),
        isBus: true,
        isTaxi: false,
        unknown: true,
        baseCompanyId: bus.id,
        baseCompany: bus.name,
        baseFee: configuredFee(bus),
        baseDuration: bus.days || '',
        baseNotice: unknownNotice(townName),
        baseCod: false
      };
      activeCompanyId = bus.id;
      listCollapsed = true;
    }
  }

  window.tlmRefreshGroupedDeli = function () {
    const search = document.getElementById('tlmTownshipSearch');
    if (!applyingSelection && search && search.value !== searchQuery) searchQuery = search.value;
    hideLegacyDeliCards();
    adoptExistingSelection();
    renderTabs();
    renderTowns();
    renderSummary();
  };

  function onSearchEdit() {
    if (applyingSelection) return;
    const search = document.getElementById('tlmTownshipSearch');
    const value = search ? String(search.value || '') : '';
    searchQuery = value;
    syncTownshipClear();
    if (!value.trim()) {
      const town = String((document.getElementById('custTownshipInput') || {}).value || '').trim();
      if (selected() || town) window.tlmClearDeliSelection({ fromSearch: true });
      else {
        listCollapsed = false;
        renderTowns();
        renderSummary();
      }
      return;
    }
    const sel = selected();
    if (sel && normName(value) === normName(sel.town)) {
      listCollapsed = true;
      renderTowns();
      renderSummary();
      return;
    }
    if (hasTownMatch(value)) {
      listCollapsed = false;
      renderTowns();
      return;
    }
    if (selectFallback(value)) return;
    listCollapsed = false;
    renderTowns();
  }

  function amounts() {
    if (typeof getCheckoutAmounts === 'function') return getCheckoutAmounts();
    const sub = cartItems().reduce(function (sum, it) {
      return sum + ((Number(it.price) || 0) * (Number(it.qty) || 1));
    }, 0);
    const fee = (typeof currentDeliveryFee !== 'undefined') ? Number(currentDeliveryFee) || 0 : 0;
    return { subTotal: sub, totalDiscount: 0, deliFee: fee, grandTotal: sub + fee };
  }

  function fillRecap() {
    const sel = selected();
    const amt = amounts();
    const company = document.getElementById('tlmRecapCompany');
    const town = document.getElementById('tlmRecapTown');
    const fee = document.getElementById('tlmRecapFee');
    const eta = document.getElementById('tlmRecapEta');
    const sub = document.getElementById('tlmRecapSub');
    const grand = document.getElementById('tlmRecapGrand');
    if (company) company.textContent = sel ? sel.company : '—';
    if (town) town.textContent = sel ? sel.town : '—';
    if (fee) fee.textContent = money(amt.deliFee);
    if (eta) eta.textContent = sel && sel.duration ? sel.duration : '—';
    if (sub) sub.textContent = money(amt.subTotal);
    if (grand) grand.textContent = money(amt.grandTotal);
  }

  function syncSlip() {
    const slip = document.getElementById('slipUploadSection');
    if (!slip) return;
    const method = String(window.selectedPaymentMethod || window.currentPaymentMethod || '').toLowerCase();
    const codCard = document.getElementById('payMethod_cod');
    const codOn = method === 'cod' || !!(codCard && (codCard.classList.contains('selected') || codCard.classList.contains('active')));
    slip.style.display = codOn ? 'none' : '';
  }

  function syncCod() {
    const sel = selected();
    const deliveryBlocks = !!(sel && sel.cod === false);
    const itemBlocks = typeof window.isCartCodRestricted === 'function' && window.isCartCodRestricted();
    let phoneBlocks = false;
    try {
      const phone = (document.getElementById('custPhone') || {}).value || '';
      phoneBlocks = typeof window.isPhoneCodRiskFlagged === 'function' && window.isPhoneCodRiskFlagged(phone);
    } catch (err) {}
    const block = deliveryBlocks || itemBlocks || phoneBlocks;
    window._isCodBlockedByGuard = block;
    const codCard = document.getElementById('payMethod_cod');
    const note = document.getElementById('tlmPrepaidCodNote');
    if (codCard) {
      if (block) {
        codCard.style.display = 'none';
        codCard.setAttribute('aria-disabled', 'true');
        codCard.classList.remove('selected', 'active');
        const pay = String(window.selectedPaymentMethod || window.currentPaymentMethod || '').toLowerCase();
        if (pay === 'cod' && typeof selectPaymentMethod === 'function') selectPaymentMethod('kpay');
      } else {
        codCard.style.display = '';
        codCard.removeAttribute('aria-disabled');
      }
    }
    if (note) {
      if (deliveryBlocks) {
        note.hidden = false;
        note.textContent = 'ဤမြို့နယ်/ကားဂိတ်ချစနစ်သည် ကြိုတင်ငွေလွှဲ (Prepaid) ဖြင့်သာ ပို့ဆောင်ပါသည်';
      } else if (itemBlocks || phoneBlocks) {
        note.hidden = false;
        note.textContent = 'ဤအော်ဒါအတွက် COD မရပါ — KBZPay / WavePay / Banking ဖြင့်သာ ငွေပေးချေနိုင်ပါသည်။';
      } else {
        note.hidden = true;
        note.textContent = '';
      }
    }
    syncSlip();
  }

  function syncFooter(step) {
    const btn = document.getElementById('btnSubmitOrder');
    if (!btn) return;
    if (!cartHasItems()) {
      btn.disabled = true;
      return;
    }
    btn.disabled = false;
    if (step === 2) {
      btn.onclick = function () {
        if (typeof submitOrder === 'function') submitOrder();
      };
      btn.innerHTML = '<i class="fas fa-check-circle"></i> အော်ဒါ တင်လိုက်မည်';
    } else {
      btn.onclick = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        window.tlmContinueToPayment();
      };
      btn.innerHTML = 'ငွေပေးချေရန် ဆက်သွားမည်';
    }
  }

  function showStep(step, opts) {
    opts = opts || {};
    const modal = document.getElementById('cartModal');
    if (!modal) return;
    const onPayment = step === 2;
    modal.classList.toggle('tlm-checkout-step-2', onPayment);
    modal.setAttribute('data-checkout-step', onPayment ? '2' : '1');
    document.querySelectorAll('#checkoutStepIndicator .tlm-step').forEach(function (el) {
      const n = el.getAttribute('data-step');
      el.classList.toggle('is-current', n === (onPayment ? '2' : '1'));
      el.classList.toggle('is-done', !onPayment ? false : n === '1');
    });
    const back = document.getElementById('tlmCheckoutBackBtn');
    if (back) back.hidden = !onPayment;
    if (onPayment) {
      fillRecap();
      syncCod();
    }
    syncFooter(onPayment ? 2 : 1);
    if (!opts.keepScroll) {
      const scroller = modal.querySelector('.tlm-cart-scroll-body');
      if (scroller) scroller.scrollTop = 0;
    }
    window.tlmParkCheckoutChrome();
  }

  window.tlmShowCheckoutStep = showStep;

  function busGateError() {
    const busSec = document.getElementById('customerBusGateSection');
    if (!busSec) return '';
    const shown = busSec.style.display !== 'none' && window.getComputedStyle(busSec).display !== 'none';
    if (!shown) return '';
    const gate = document.getElementById('checkoutBusGateSelect');
    const gateVal = gate ? gate.value : '';
    if (!gateVal) return 'ပစ္စည်းထုတ်ယူမည့် ကားဂိတ် ရွေးချယ်ပေးပါ';
    if (gateVal === 'CUSTOM_OTHER' || gateVal === 'CUSTOM_OTHER_GATE') {
      const note = document.getElementById('customGateNoteInput');
      if (!note || !note.value.trim()) return 'ကားဂိတ်အမည်နှင့် မှတ်ချက် ရေးသားပေးပါ';
    }
    return '';
  }

  window.tlmContinueToPayment = function () {
    if (!cartHasItems()) return false;
    const name = (document.getElementById('custName') || {}).value || '';
    const phone = (document.getElementById('custPhone') || {}).value || '';
    const address = (document.getElementById('custAddress') || {}).value || '';
    const town = ((document.getElementById('custTownshipInput') || {}).value || '').trim();
    const service = String(
      window.currentDeliveryService ||
      (typeof currentDeliveryService !== 'undefined' ? currentDeliveryService : '') ||
      ''
    ).trim();
    const digits = String(phone).replace(/[^0-9]/g, '');
    let nameErr = '';
    let phoneErr = '';
    let townErr = '';
    let addrErr = '';
    if (!String(name).trim()) nameErr = 'အမည် ထည့်ပေးပါ';
    if (!String(phone).trim()) phoneErr = 'ဖုန်းနံပါတ် ထည့်ပေးပါ';
    else if (digits.length < 8 || digits.length > 12) phoneErr = 'မှန်ကန်သော ဖုန်းနံပါတ် (09xxxxxxxxx) ထည့်ပေးပါ';
    if (!town || !service) townErr = 'ပို့ဆောင်မည့် ကုမ္ပဏီနှင့် မြို့နယ် / ကားဂိတ် ကို ရွေးချယ်ပေးပါ';
    if (!townErr) townErr = busGateError();
    if (!String(address).trim()) addrErr = 'လမ်း၊ အိမ်အမှတ် နှင့် လိပ်စာ ထည့်ပေးပါ';
    setError('tlmErrName', nameErr);
    setError('tlmErrPhone', phoneErr);
    setError('tlmErrTown', townErr);
    setError('tlmErrAddress', addrErr);
    const first = nameErr ? 'custName' : phoneErr ? 'custPhone' : townErr ? 'tlmTownshipSearch' : addrErr ? 'custAddress' : '';
    if (first) {
      const el = document.getElementById(first);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      if (el && el.focus) el.focus();
      return false;
    }
    showStep(2);
    if (typeof window.__tlmPushCheckoutStep === 'function') {
      window.__tlmPushCheckoutStep(function () { showStep(1); });
    }
    return true;
  };

  window.tlmCheckoutBack = function () {
    if (typeof window.__tlmIsCheckoutStep2 === 'function' && window.__tlmIsCheckoutStep2()) {
      history.back();
      return;
    }
    const modal = document.getElementById('cartModal');
    if (modal && modal.classList.contains('tlm-checkout-step-2')) {
      showStep(1);
      return;
    }
    if (typeof closeModal === 'function') closeModal('cartModal');
  };

  function shopLink(kind) {
    const anchors = Array.prototype.slice.call(document.querySelectorAll('a[href]'));
    if (kind === 'viber') {
      const found = anchors.find(function (a) { return /^viber:/i.test(a.getAttribute('href') || ''); });
      return found ? found.getAttribute('href') : '';
    }
    const found = anchors.find(function (a) {
      return /(?:^https?:\/\/)?(?:t\.me\/|telegram\.me\/)|^tg:/i.test(a.getAttribute('href') || '');
    });
    return found ? found.getAttribute('href') : '';
  }

  function withPrefill(href, text) {
    if (!href) return '';
    const encoded = encodeURIComponent(text);
    if (/^viber:/i.test(href)) {
      if (/[?&](?:draft|text)=/i.test(href)) return href;
      return href + (href.indexOf('?') === -1 ? '?' : '&') + 'draft=' + encoded;
    }
    if (/[?&]text=/i.test(href)) return href;
    return href + (href.indexOf('?') === -1 ? '?' : '&') + 'text=' + encoded;
  }

  window.tlmBuildCartOrderText = function () {
    const lines = ['Tolimoli Myanmar အော်ဒါ', ''];
    let sub = 0;
    cartItems().forEach(function (it, index) {
      const qty = Number(it.qty) || 1;
      const price = Number(it.price) || 0;
      const variant = it.color || it.variant || it.option || '';
      sub += price * qty;
      let row = (index + 1) + '. ' + (it.name || 'ပစ္စည်း');
      if (variant) row += ' (' + variant + ')';
      row += ' × ' + qty + ' — ' + price.toLocaleString() + ' Ks';
      lines.push(row);
    });
    lines.push('ပစ္စည်းကျသင့်ငွေ: ' + sub.toLocaleString() + ' Ks');
    const sel = selected();
    const amt = amounts();
    if (sel && sel.company) {
      lines.push('ပို့ဆောင်ရေး: ' + sel.company);
      if (sel.town) lines.push('မြို့နယ်: ' + sel.town);
      lines.push('ပို့ဆောင်ခ: ' + (Number(amt.deliFee) || 0).toLocaleString() + ' Ks');
    }
    lines.push('စုစုပေါင်း: ' + (Number(amt.grandTotal) || sub).toLocaleString() + ' Ks');
    return lines.join('\n');
  };

  function copyText(text) {
    const done = function (ok) { return ok; };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
          return fallbackCopy(text);
        });
      }
    } catch (err) {}
    return Promise.resolve(fallbackCopy(text));
    function fallbackCopy(value) {
      try {
        const area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.left = '0';
        area.style.top = '0';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        return done(!!ok);
      } catch (err) {
        return false;
      }
    }
  }

  function openShopChat(url) {
    window.__tlmLastOutboundChat = url;
    if (window.__tlmSuppressChatNav) return;
    if (/^viber:/i.test(url)) window.location.href = url;
    else window.open(url, '_blank', 'noopener,noreferrer');
  }

  window.tlmQuickOrderVia = function (kind) {
    if (!cartHasItems()) return;
    const channel = kind === 'viber' ? 'viber' : 'telegram';
    const href = shopLink(channel);
    const label = channel === 'viber' ? 'Viber' : 'Telegram';
    if (!href) {
      if (typeof window.tlmShowToast === 'function') {
        window.tlmShowToast('ဆိုင်၏ ' + label + ' လင့်ခ် မသတ်မှတ်ရသေးပါ');
      }
      return;
    }
    const text = window.tlmBuildCartOrderText();
    const url = withPrefill(href, text);
    copyText(text).then(function (ok) {
      if (typeof window.tlmShowToast === 'function') {
        window.tlmShowToast(ok
          ? 'အော်ဒါစာသားကို ကူးယူပြီးပါပြီ'
          : 'ချတ်ကို ဖွင့်နေပါသည် — စာသားကို ကူးမရပါက ပြန်ကူးပါ');
      }
      openShopChat(url);
    });
  };

  window.tlmParkCheckoutChrome = function () {
    const head = document.querySelector('#cartModal .tlm-cart-modal-head');
    if (!head) return;
    const back = document.getElementById('tlmCheckoutBackBtn');
    const steps = document.getElementById('checkoutStepIndicator');
    if (back && back.parentElement !== head) head.insertBefore(back, head.firstChild);
    if (steps && steps.parentElement !== head) head.appendChild(steps);
  };

  function afterCartRender() {
    const modal = document.getElementById('cartModal');
    const onPayment = !!(modal && modal.classList.contains('tlm-checkout-step-2'));
    if (!cartHasItems() && onPayment) showStep(1, { keepScroll: true });
    else syncFooter(onPayment ? 2 : 1);
    window.tlmRefreshGroupedDeli();
    if (onPayment) {
      fillRecap();
      syncCod();
    }
  }

  function hookRender() {
    if (typeof window.renderCartUI !== 'function' || window.renderCartUI.__tlmCheckoutWrapped) return;
    const orig = window.renderCartUI;
    const wrapped = function () {
      const result = orig.apply(this, arguments);
      try { afterCartRender(); } catch (err) {}
      return result;
    };
    wrapped.__tlmCheckoutWrapped = true;
    if (orig.__tlmEmptyWrapped) wrapped.__tlmEmptyWrapped = true;
    if (orig.__alwaysSyncWrapped) wrapped.__alwaysSyncWrapped = true;
    window.renderCartUI = wrapped;
  }

  function hookDatalist() {
    if (typeof window.initTownshipDatalist !== 'function' || window.initTownshipDatalist.__tlmGrouped) return;
    const orig = window.initTownshipDatalist;
    const wrapped = function () {
      const result = orig.apply(this, arguments);
      try { window.tlmRefreshGroupedDeli(); } catch (err) {}
      return result;
    };
    wrapped.__tlmGrouped = true;
    window.initTownshipDatalist = wrapped;
  }

  function hookOpen() {
    ['openModal', 'openCartModal'].forEach(function (name) {
      const orig = window[name];
      if (typeof orig !== 'function' || orig.__tlmCheckoutOpen) return;
      const wrapped = function () {
        const result = orig.apply(this, arguments);
        const id = arguments[0];
        if (name === 'openCartModal' || id === 'cartModal') {
          setTimeout(function () {
            const modal = document.getElementById('cartModal');
            const step2 = typeof window.__tlmIsCheckoutStep2 === 'function' && window.__tlmIsCheckoutStep2();
            if (modal && !step2) showStep(1, { keepScroll: true });
            window.tlmRefreshGroupedDeli();
            window.tlmParkCheckoutChrome();
          }, 0);
        }
        return result;
      };
      wrapped.__tlmCheckoutOpen = true;
      window[name] = wrapped;
    });
  }

  function hookPayment() {
    if (typeof window.selectPaymentMethod !== 'function' || window.selectPaymentMethod.__tlmSlipHook) return;
    const orig = window.selectPaymentMethod;
    const wrapped = function () {
      const result = orig.apply(this, arguments);
      try { syncCod(); } catch (err) {}
      return result;
    };
    wrapped.__tlmSlipHook = true;
    window.selectPaymentMethod = wrapped;
  }

  function bindSearch() {
    const search = document.getElementById('tlmTownshipSearch');
    if (!search || search.__tlmBound) return;
    search.__tlmBound = true;
    search.addEventListener('input', onSearchEdit);
    search.addEventListener('search', onSearchEdit);
    const clear = document.getElementById('tlmTownshipSearchClear');
    if (clear) clear.addEventListener('click', function () {
      window.tlmClearDeliSelection();
    });
    syncTownshipClear();
  }

  function hookTownshipSelect() {
    if (typeof window.handleTownshipSelect !== 'function' || window.handleTownshipSelect.__tlmGroupedHide) return;
    const orig = window.handleTownshipSelect;
    const wrapped = function () {
      const result = orig.apply(this, arguments);
      try {
        hideLegacyDeliCards();
        const town = String((document.getElementById('custTownshipInput') || {}).value || '').trim();
        if (!town) {
          window._tlmSelectedDeli = null;
          listCollapsed = false;
        } else {
          adoptExistingSelection();
        }
        renderTabs();
        renderTowns();
        renderSummary();
      } catch (err) {}
      return result;
    };
    wrapped.__tlmGroupedHide = true;
    window.handleTownshipSelect = wrapped;
  }

  function watchCartList() {
    const list = document.getElementById('cartItemsList');
    if (!list || list.__tlmCheckoutWatch) return;
    list.__tlmCheckoutWatch = true;
    const observer = new MutationObserver(function () {
      try { afterCartRender(); } catch (err) {}
    });
    observer.observe(list, { childList: true });
  }

  // perf-booster coalesces renderCartUI, so the footer handler is bound here
  // and on the item-list itself. Step 1 always validates before payment.
  document.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('#btnSubmitOrder') : null;
    if (!btn || btn.disabled) return;
    const modal = document.getElementById('cartModal');
    if (!modal || modal.classList.contains('tlm-checkout-step-2')) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    window.tlmContinueToPayment();
  }, true);

  function boot() {
    hookRender();
    hookDatalist();
    hookOpen();
    hookPayment();
    hookTownshipSelect();
    bindSearch();
    watchCartList();
    window.tlmRefreshGroupedDeli();
    showStep(1, { keepScroll: true });
    window.tlmParkCheckoutChrome();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  window.addEventListener('load', function () {
    hookRender();
    hookDatalist();
    hookOpen();
    hookPayment();
    hookTownshipSelect();
    setTimeout(window.tlmParkCheckoutChrome, 500);
  });
})();
