// ============================================================================
// TOLIMOLI PRO SALES ANALYTICS: CATEGORY, ALL-PRODUCTS, PERIOD & STATUS SUITE
// ============================================================================
(function() {
  const state = {
    preset: 'ALL',       // 'ALL' | '7D' | 'THIS_MONTH' | 'LAST_MONTH' | 'MONTH' | 'CUSTOM'
    selectedMonth: '',   // 'YYYY-MM'
    startDate: '',       // 'YYYY-MM-DD'
    endDate: '',         // 'YYYY-MM-DD'
    statusFilter: 'ALL', // 'ALL' | 'PENDING' | 'CONFIRMED' | 'DELIVERED' | 'CANCELLED'
    categoryFilter: 'ALL',
    supplierFilter: 'ALL',
    searchQuery: '',
    onlyZeroSales: false,
    sortBy: 'qty'        // 'qty' | 'orders' | 'revenue' | 'profit'
  };

  function mountAnalyticsProRoot() {
    let root = document.getElementById('tlmSalesAnalyticsProRoot');
    if (!root) {
      root = document.createElement('div');
      root.id = 'tlmSalesAnalyticsProRoot';
      root.style.cssText = 'margin: 14px 0; width: 100%; display: block;';
    }
    if (root.parentElement && document.body.contains(root)) return root;

    // 1) Mount right above "ရောင်းအားအကောင်းဆုံး ပစ္စည်းများ" grid so it is immediately visible
    const top5Node = Array.from(document.querySelectorAll('h1, h2, h3, h4, div, span')).find(el =>
      (el.textContent || '').includes('ရောင်းအားအကောင်းဆုံး ပစ္စည်းများ') && el.offsetParent !== null
    );
    if (top5Node) {
      let gridBox = top5Node.parentElement;
      while (gridBox && gridBox !== document.body && !(gridBox.parentElement && (gridBox.textContent || '').includes('စစ်ထုတ်ထားသော အော်ဒါစာရင်း'))) {
        gridBox = gridBox.parentElement;
      }
      const cardWrapper = top5Node.closest('div[style*="background"], div[style*="border"]') || top5Node.parentElement;
      const twoColRow = cardWrapper && cardWrapper.parentElement;
      if (twoColRow && twoColRow.parentElement) {
        twoColRow.parentElement.insertBefore(root, twoColRow);
        return root;
      }
    }

    // 2) Fallback: locate "ရောင်းအားနှင့် အမြတ်ငွေ အစီရင်ခံစာ" heading (ignoring child <i> icons)
    const titleNode = Array.from(document.querySelectorAll('h1, h2, h3, h4, div, span')).find(el =>
      (el.textContent || '').includes('ရောင်းအားနှင့် အမြတ်ငွေ အစီရင်ခံစာ') && el.children.length <= 2
    );
    if (titleNode) {
      const headerRow = titleNode.parentElement || titleNode;
      if (headerRow.parentElement) {
        headerRow.parentElement.insertBefore(root, headerRow.nextSibling);
        return root;
      }
    }

    // 3) Fallback: direct analytics tab container
    const tabEl = document.getElementById('analyticsTab') || document.getElementById('salesAnalyticsTab');
    if (tabEl && tabEl.tagName !== 'BUTTON') {
      tabEl.insertBefore(root, tabEl.firstChild);
      return root;
    }
    return null;
  }

  function parseOrderTimestamp(o) {
    if (!o) return 0;
    if (o.timestamp && !isNaN(Number(o.timestamp))) return Number(o.timestamp);
    if (o.createdAt && !isNaN(Number(o.createdAt))) return Number(o.createdAt);
    const raw = String(o.date || o.createdAtFormatted || '').trim();
    if (!raw) return 0;
    const d1 = Date.parse(raw);
    if (!isNaN(d1)) return d1;
    const m = raw.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:.*?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);
    if (m) {
      let day = parseInt(m[1], 10), mon = parseInt(m[2], 10) - 1, yr = parseInt(m[3], 10);
      let hr = m[4] ? parseInt(m[4], 10) : 0, min = m[5] ? parseInt(m[5], 10) : 0, sec = m[6] ? parseInt(m[6], 10) : 0;
      const ap = (m[7] || '').toUpperCase();
      if (ap === 'PM' && hr < 12) hr += 12;
      if (ap === 'AM' && hr === 12) hr = 0;
      return new Date(yr, mon, day, hr, min, sec).getTime();
    }
    return 0;
  }

  function classifyOrderStatus(o) {
    const st = String(o?.status || '').toLowerCase();
    if (st.includes('cancel') || st.includes('return') || st.includes('ပယ်ဖျက်') || st.includes('ပြန်လည်')) return 'CANCELLED';
    if (st.includes('deliver') || st.includes('complete') || st.includes('ပို့ဆောင်ပြီး') || st.includes('ရရှိပြီး')) return 'DELIVERED';
    if (st.includes('confirm') || st.includes('pack') || st.includes('ship') || st.includes('အတည်ပြု')) return 'CONFIRMED';
    return 'PENDING';
  }

  function getProductCategoriesList(prod, fallbackItem) {
    const list = [];
    const pushClean = (val) => {
      if (!val) return;
      if (Array.isArray(val)) {
        val.forEach(pushClean);
        return;
      }
      String(val).split(/[,|/]+/).forEach(part => {
        const s = part.trim();
        if (s && !list.includes(s)) list.push(s);
      });
    };
    if (prod) {
      pushClean(prod.categories);
      pushClean(prod.category);
    }
    if (list.length === 0 && fallbackItem) {
      pushClean(fallbackItem.categories);
      pushClean(fallbackItem.category);
    }
    return list.length > 0 ? list : ['အမျိုးအစား မသတ်မှတ်ရသေး'];
  }

  function getProductSuppliersList(prod) {
    if (typeof window.getProductSuppliers === 'function') {
      return window.getProductSuppliers(prod);
    }
    if (!prod || !prod.suppliers) return [];
    return Array.isArray(prod.suppliers)
      ? prod.suppliers.map(s => String(s).trim()).filter(Boolean)
      : String(prod.suppliers).split(/[,|/]+/).map(s => s.trim()).filter(Boolean);
  }

  function getTimeRangeBounds() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

    if (state.preset === '7D') {
      const s = startOfToday - (6 * 86400000);
      const e = endOfToday;
      const span = e - s + 1;
      return { start: s, end: e, prevStart: s - span, prevEnd: s - 1, label: '၇ ရက်အတွင်း (Last 7 Days)' };
    }
    if (state.preset === 'THIS_MONTH') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
      const e = endOfToday;
      const prevS = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0).getTime();
      const prevE = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
      return { start: s, end: e, prevStart: prevS, prevEnd: prevE, label: `ဒီလ (${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')})` };
    }
    if (state.preset === 'LAST_MONTH') {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0).getTime();
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
      const prevS = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0, 0).getTime();
      const prevE = new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59, 999).getTime();
      return { start: s, end: e, prevStart: prevS, prevEnd: prevE, label: 'ပြီးခဲ့သည့်လ (Last Month)' };
    }
    if (state.preset === 'MONTH' && state.selectedMonth) {
      const [yy, mm] = state.selectedMonth.split('-').map(Number);
      if (yy && mm) {
        const s = new Date(yy, mm - 1, 1, 0, 0, 0, 0).getTime();
        const e = new Date(yy, mm, 0, 23, 59, 59, 999).getTime();
        const prevS = new Date(yy, mm - 2, 1, 0, 0, 0, 0).getTime();
        const prevE = new Date(yy, mm - 1, 0, 23, 59, 59, 999).getTime();
        return { start: s, end: e, prevStart: prevS, prevEnd: prevE, label: `လအလိုက် (${state.selectedMonth})` };
      }
    }
    if (state.preset === 'CUSTOM' && (state.startDate || state.endDate)) {
      const s = state.startDate ? new Date(state.startDate + 'T00:00:00').getTime() : 0;
      const e = state.endDate ? new Date(state.endDate + 'T23:59:59.999').getTime() : endOfToday;
      const span = (s > 0 && e >= s) ? (e - s + 1) : 0;
      return {
        start: s,
        end: e,
        prevStart: span > 0 ? (s - span) : 0,
        prevEnd: span > 0 ? (s - 1) : 0,
        label: `${state.startDate || 'အစ'} မှ ${state.endDate || 'ယနေ့'} အထိ`
      };
    }
    return { start: 0, end: Number.MAX_SAFE_INTEGER, prevStart: 0, prevEnd: 0, label: 'အားလုံး (All Time)' };
  }

  function matchProductFromCatalog(it, catalog) {
    if (!it) return null;
    return catalog.find(p => p && (
      (it.id !== undefined && it.id !== null && String(p.id) === String(it.id)) ||
      (it.sku && p.sku && String(p.sku).trim().toLowerCase() === String(it.sku).trim().toLowerCase()) ||
      (it.name && p.name && String(p.name).trim() === String(it.name).trim())
    )) || null;
  }

  function computeAnalyticsData() {
    const allOrders = (typeof orders !== 'undefined' && Array.isArray(orders)) ? orders : [];
    const catalog = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const bounds = getTimeRangeBounds();

    // Collect available YYYY-MM months from all orders
    const monthSet = new Set();
    allOrders.forEach(o => {
      const ts = parseOrderTimestamp(o);
      if (ts > 0) {
        const d = new Date(ts);
        monthSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      }
    });
    const availableMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

    // Filter orders by selected time range (keeping ALL statuses!)
    const ordersInPeriod = allOrders.filter(o => {
      if (!o) return false;
      if (bounds.start === 0 && bounds.end === Number.MAX_SAFE_INTEGER) return true;
      const ts = parseOrderTimestamp(o);
      return ts >= bounds.start && ts <= bounds.end;
    });

    // Previous period orders (for % comparison)
    const prevOrdersInPeriod = (bounds.prevStart > 0 && bounds.prevEnd >= bounds.prevStart)
      ? allOrders.filter(o => {
          if (!o) return false;
          const ts = parseOrderTimestamp(o);
          return ts >= bounds.prevStart && ts <= bounds.prevEnd;
        })
      : [];

    // Status summary counts & totals within selected period
    const statusStats = {
      ALL: { count: 0, amount: 0 },
      PENDING: { count: 0, amount: 0 },
      CONFIRMED: { count: 0, amount: 0 },
      DELIVERED: { count: 0, amount: 0 },
      CANCELLED: { count: 0, amount: 0 }
    };

    ordersInPeriod.forEach(o => {
      const stKey = classifyOrderStatus(o);
      const amt = Number(o.total || 0);
      statusStats.ALL.count += 1;
      statusStats.ALL.amount += amt;
      if (statusStats[stKey]) {
        statusStats[stKey].count += 1;
        statusStats[stKey].amount += amt;
      }
    });

    // Apply selected status filter
    const activeOrders = state.statusFilter === 'ALL'
      ? ordersInPeriod
      : ordersInPeriod.filter(o => classifyOrderStatus(o) === state.statusFilter);

    const activePrevOrders = state.statusFilter === 'ALL'
      ? prevOrdersInPeriod
      : prevOrdersInPeriod.filter(o => classifyOrderStatus(o) === state.statusFilter);

    const periodRevenue = activeOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const prevPeriodRevenue = activePrevOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const revGrowthPct = prevPeriodRevenue > 0
      ? Math.round(((periodRevenue - prevPeriodRevenue) / prevPeriodRevenue) * 100)
      : null;

    // Seed product map with all catalog products so 0-sales items are visible too
    const prodMap = {};
    catalog.forEach(p => {
      if (!p) return;
      const key = String(p.id || p.sku || p.name);
      prodMap[key] = {
        key,
        id: p.id || '',
        sku: p.sku || '-',
        name: p.name || 'Unnamed Product',
        stock: Number(p.stock || 0),
        categories: getProductCategoriesList(p, null),
        suppliers: getProductSuppliersList(p),
        orderIds: new Set(),
        qty: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        prevQty: 0,
        prevRevenue: 0
      };
    });

    const catMap = {};
    const ensureCat = (catName) => {
      if (!catMap[catName]) {
        catMap[catName] = {
          name: catName,
          orderIds: new Set(),
          qty: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
          prevRevenue: 0
        };
      }
      return catMap[catName];
    };

    // Seed all known categories from catalog
    catalog.forEach(p => {
      getProductCategoriesList(p, null).forEach(c => ensureCat(c));
    });

    // Process active period orders
    activeOrders.forEach((o, oIdx) => {
      const oid = String(o.id || `ord_${oIdx}`);
      const items = Array.isArray(o.items) ? o.items : [];
      items.forEach(it => {
        if (!it) return;
        const matched = matchProductFromCatalog(it, catalog);
        const key = matched ? String(matched.id || matched.sku || matched.name) : `unlisted_${it.sku || it.name || 'item'}`;
        if (!prodMap[key]) {
          prodMap[key] = {
            key,
            id: it.id || '',
            sku: it.sku || '-',
            name: it.name || 'Unknown Item',
            stock: matched ? Number(matched.stock || 0) : 0,
            categories: getProductCategoriesList(matched, it),
            suppliers: getProductSuppliersList(matched),
            orderIds: new Set(),
            qty: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
            prevQty: 0,
            prevRevenue: 0
          };
        }
        const entry = prodMap[key];
        const qty = Math.max(1, Number(it.qty || 1));
        const unitSell = Number(it.price ?? matched?.price ?? 0);
        const unitCost = Number(it.cost ?? matched?.cost ?? 0);
        const rev = unitSell * qty;
        const cst = unitCost * qty;
        const prof = rev - cst;

        entry.orderIds.add(oid);
        entry.qty += qty;
        entry.revenue += rev;
        entry.cost += cst;
        entry.profit += prof;

        // Multi-category attribution: credit each tagged category
        entry.categories.forEach(cName => {
          const cObj = ensureCat(cName);
          cObj.orderIds.add(oid);
          cObj.qty += qty;
          cObj.revenue += rev;
          cObj.cost += cst;
          cObj.profit += prof;
        });
      });
    });

    // Process previous period orders for growth comparison
    activePrevOrders.forEach(o => {
      const items = Array.isArray(o.items) ? o.items : [];
      items.forEach(it => {
        if (!it) return;
        const matched = matchProductFromCatalog(it, catalog);
        const key = matched ? String(matched.id || matched.sku || matched.name) : `unlisted_${it.sku || it.name || 'item'}`;
        const qty = Math.max(1, Number(it.qty || 1));
        const unitSell = Number(it.price ?? matched?.price ?? 0);
        const rev = unitSell * qty;
        if (prodMap[key]) {
          prodMap[key].prevQty += qty;
          prodMap[key].prevRevenue += rev;
        }
        const cats = getProductCategoriesList(matched, it);
        cats.forEach(cName => {
          const cObj = ensureCat(cName);
          cObj.prevRevenue += rev;
        });
      });
    });

    const categoryRows = Object.values(catMap)
      .map(c => ({
        ...c,
        ordersCount: c.orderIds.size,
        growthPct: c.prevRevenue > 0 ? Math.round(((c.revenue - c.prevRevenue) / c.prevRevenue) * 100) : null
      }))
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);

    const totalCatQty = categoryRows.reduce((s, c) => s + c.qty, 0);

    const allProductRows = Object.values(prodMap).map(p => ({
      ...p,
      ordersCount: p.orderIds.size,
      growthPct: p.prevRevenue > 0 ? Math.round(((p.revenue - p.prevRevenue) / p.prevRevenue) * 100) : null
    }));

    return {
      bounds,
      availableMonths,
      statusStats,
      activeOrdersCount: activeOrders.length,
      periodRevenue,
      revGrowthPct,
      categoryRows,
      totalCatQty,
      allProductRows
    };
  }

  function formatGrowthBadge(pct) {
    if (pct === null || pct === undefined || isNaN(pct)) return '';
    if (pct > 0) return `<span style="background:rgba(16,185,129,0.18); color:#34d399; font-size:0.64rem; font-weight:800; padding:1px 5px; border-radius:4px; margin-left:4px;">▲ +${pct}%</span>`;
    if (pct < 0) return `<span style="background:rgba(239,68,68,0.18); color:#f87171; font-size:0.64rem; font-weight:800; padding:1px 5px; border-radius:4px; margin-left:4px;">▼ ${pct}%</span>`;
    return `<span style="background:rgba(148,163,184,0.18); color:#cbd5e1; font-size:0.64rem; font-weight:700; padding:1px 5px; border-radius:4px; margin-left:4px;">0%</span>`;
  }

  function filterAndSortProducts(rows) {
    const q = state.searchQuery.toLowerCase().trim();
    const filtered = rows.filter(p => {
      if (state.onlyZeroSales && p.qty > 0) return false;
      if (!state.onlyZeroSales && p.qty === 0 && state.categoryFilter === 'ALL' && state.supplierFilter === 'ALL' && !q) {
        // Show all sold products by default; 0-sales items appear when toggled or when filtering specific category/supplier/search
        return false;
      }
      if (state.categoryFilter !== 'ALL' && !p.categories.includes(state.categoryFilter)) return false;
      if (state.supplierFilter !== 'ALL' && !p.suppliers.includes(state.supplierFilter)) return false;
      if (q) {
        const matchName = String(p.name || '').toLowerCase().includes(q);
        const matchSku = String(p.sku || '').toLowerCase().includes(q);
        if (!matchName && !matchSku) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.sortBy === 'orders') return b.ordersCount - a.ordersCount || b.qty - a.qty;
      if (state.sortBy === 'revenue') return b.revenue - a.revenue || b.qty - a.qty;
      if (state.sortBy === 'profit') return b.profit - a.profit || b.revenue - a.revenue;
      return b.qty - a.qty || b.ordersCount - a.ordersCount || b.revenue - a.revenue;
    });
    return filtered;
  }

  window.tlmSetAnalyticsPreset = function(preset) {
    state.preset = preset;
    if (preset !== 'MONTH') state.selectedMonth = '';
    window.renderSalesAnalyticsPro();
  };

  window.tlmSetAnalyticsMonth = function(val) {
    if (!val) {
      state.preset = 'ALL';
      state.selectedMonth = '';
    } else {
      state.preset = 'MONTH';
      state.selectedMonth = val;
    }
    window.renderSalesAnalyticsPro();
  };

  window.tlmSetAnalyticsCustomDates = function() {
    const s = document.getElementById('tlmAnStartDate')?.value || '';
    const e = document.getElementById('tlmAnEndDate')?.value || '';
    state.startDate = s;
    state.endDate = e;
    state.preset = (s || e) ? 'CUSTOM' : 'ALL';
    window.renderSalesAnalyticsPro();
  };

  window.tlmSetAnalyticsStatus = function(st) {
    state.statusFilter = st || 'ALL';
    window.renderSalesAnalyticsPro();
  };

  window.tlmSetAnalyticsCategory = function(cat) {
    state.categoryFilter = (state.categoryFilter === cat) ? 'ALL' : (cat || 'ALL');
    window.renderSalesAnalyticsPro();
  };

  window.tlmSetAnalyticsSupplier = function(sup) {
    state.supplierFilter = sup || 'ALL';
    window.renderSalesAnalyticsPro();
  };

  window.tlmSetAnalyticsSearch = function(val) {
    state.searchQuery = val || '';
    window.renderSalesAnalyticsPro();
  };

  window.tlmToggleAnalyticsZeroSales = function() {
    state.onlyZeroSales = !state.onlyZeroSales;
    window.renderSalesAnalyticsPro();
  };

  window.tlmSetAnalyticsSort = function(sortKey) {
    state.sortBy = sortKey || 'qty';
    window.renderSalesAnalyticsPro();
  };

  window.tlmExportAnalyticsProCsv = function() {
    const data = computeAnalyticsData();
    const prods = filterAndSortProducts(data.allProductRows);
    const lines = [
      ['Rank', 'SKU', 'Product Name', 'Categories', 'Suppliers', 'Orders Count', 'Sold Qty', 'Revenue (Ks)', 'Cost (Ks)', 'Profit (Ks)', 'Current Stock'].join(',')
    ];
    prods.forEach((p, idx) => {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      lines.push([
        idx + 1,
        esc(p.sku),
        esc(p.name),
        esc(p.categories.join(' | ')),
        esc(p.suppliers.join(' | ')),
        p.ordersCount,
        p.qty,
        p.revenue,
        p.cost,
        p.profit,
        p.stock
      ].join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Tolimoli-Sales-Report-${state.preset}-${state.statusFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  window.renderSalesAnalyticsPro = function() {
    const root = mountAnalyticsProRoot();
    if (!root) return;

    const data = computeAnalyticsData();
    const rankedProducts = filterAndSortProducts(data.allProductRows);
    const zeroSalesCount = data.allProductRows.filter(p => p.qty === 0).length;

    const allSuppliers = Array.from(new Set(
      data.allProductRows.flatMap(p => p.suppliers || [])
    )).sort();

    const presetBtn = (id, label) => {
      const active = state.preset === id;
      return `<button type="button" onclick="window.tlmSetAnalyticsPreset('${id}')" style="padding:6px 11px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer; border:1px solid ${active ? '#f59e0b' : 'rgba(255,255,255,0.16)'}; background:${active ? '#f59e0b' : 'rgba(255,255,255,0.06)'}; color:${active ? '#000' : '#e2e8f0'};">${label}</button>`;
    };

    const stMeta = [
      { key: 'ALL', label: 'အားလုံး (All)', color: '#38bdf8' },
      { key: 'PENDING', label: 'Pending (လက်ခံရရှိ)', color: '#fbbf24' },
      { key: 'CONFIRMED', label: 'Confirmed (အတည်ပြုပြီး)', color: '#a78bfa' },
      { key: 'DELIVERED', label: 'Delivered (ပို့ဆောင်ပြီး)', color: '#34d399' },
      { key: 'CANCELLED', label: 'Cancelled / Returned', color: '#f87171' }
    ];

    const statusCardsHtml = stMeta.map(s => {
      const info = data.statusStats[s.key] || { count: 0, amount: 0 };
      const isAct = state.statusFilter === s.key;
      return `<div onclick="window.tlmSetAnalyticsStatus('${s.key}')" style="cursor:pointer; padding:8px 10px; border-radius:9px; border:1.5px solid ${isAct ? s.color : 'rgba(255,255,255,0.1)'}; background:${isAct ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.04)'}; transition:all 0.15s;">
        <div style="font-size:0.68rem; font-weight:800; color:${s.color};">${s.label}</div>
        <div style="font-size:0.92rem; font-weight:900; color:#fff; margin-top:2px;">${info.count} ခု</div>
        <div style="font-size:0.68rem; color:#cbd5e1;">${info.amount.toLocaleString()} Ks</div>
      </div>`;
    }).join('');

    const catRowsHtml = data.categoryRows.length === 0
      ? `<tr><td colspan="6" style="padding:12px; text-align:center; color:#94a3b8;">ရွေးချယ်ထားသော ကာလအတွင်း Category ရောင်းအား မရှိသေးပါ</td></tr>`
      : data.categoryRows.map((c, idx) => {
          const sharePct = data.totalCatQty > 0 ? Math.round((c.qty / data.totalCatQty) * 100) : 0;
          const isCatAct = state.categoryFilter === c.name;
          const safeCat = c.name.replace(/'/g, "\\'");
          return `<tr onclick="window.tlmSetAnalyticsCategory('${safeCat}')" style="cursor:pointer; border-bottom:1px solid rgba(255,255,255,0.06); background:${isCatAct ? 'rgba(245,158,11,0.18)' : 'transparent'};">
            <td style="padding:8px; font-weight:800; color:${isCatAct ? '#fde047' : '#e2e8f0'};">
              <span style="color:#94a3b8; font-size:0.7rem; margin-right:4px;">${idx + 1}.</span> ${c.name}
              ${isCatAct ? '<span style="background:#f59e0b; color:#000; font-size:0.6rem; padding:1px 5px; border-radius:4px; margin-left:4px;">Filtered</span>' : ''}
            </td>
            <td style="padding:8px; text-align:right; color:#cbd5e1; font-weight:700;">${c.ordersCount} ကြိမ်</td>
            <td style="padding:8px; text-align:right; color:#38bdf8; font-weight:800;">${c.qty.toLocaleString()} ခု</td>
            <td style="padding:8px; text-align:right; color:#fde047; font-weight:700;">${c.revenue.toLocaleString()} Ks ${formatGrowthBadge(c.growthPct)}</td>
            <td style="padding:8px; text-align:right; color:#34d399; font-weight:800;">+${c.profit.toLocaleString()} Ks</td>
            <td style="padding:8px; width:110px;">
              <div style="display:flex; align-items:center; gap:5px;">
                <div style="flex:1; height:6px; background:rgba(255,255,255,0.1); border-radius:4px; overflow:hidden;">
                  <div style="height:100%; width:${sharePct}%; background:#10b981;"></div>
                </div>
                <span style="font-size:0.68rem; color:#94a3b8; min-width:28px; text-align:right;">${sharePct}%</span>
              </div>
            </td>
          </tr>`;
        }).join('');

    const prodRowsHtml = rankedProducts.length === 0
      ? `<tr><td colspan="6" style="padding:14px; text-align:center; color:#94a3b8;">ရွေးချယ်ထားသော အချက်အလက်နှင့် ကိုက်ညီသည့် ပစ္စည်း မတွေ့ရှိပါ</td></tr>`
      : rankedProducts.map((p, idx) => {
          const catBadges = p.categories.map(c => {
            const safeC = c.replace(/'/g, "\\'");
            return `<span onclick="event.stopPropagation(); window.tlmSetAnalyticsCategory('${safeC}')" style="background:rgba(167,139,250,0.16); border:1px solid rgba(167,139,250,0.4); color:#ddd6fe; font-size:0.62rem; padding:1px 5px; border-radius:4px; cursor:pointer;">${c}</span>`;
          }).join(' ');
          const supBadges = (p.suppliers || []).map(s =>
            `<span style="background:rgba(56,189,248,0.16); border:1px solid rgba(56,189,248,0.4); color:#7dd3fc; font-size:0.62rem; padding:1px 5px; border-radius:4px;">🏪 ${s}</span>`
          ).join(' ');
          return `<tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
            <td style="padding:8px; font-weight:900; color:${idx < 3 && p.qty > 0 ? '#fde047' : '#94a3b8'}; text-align:center;">#${idx + 1}</td>
            <td style="padding:8px;">
              <div style="font-weight:800; color:#fff; font-size:0.78rem;">${p.name} <span style="color:#94a3b8; font-size:0.68rem;">(${p.sku})</span></div>
              <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:3px;">${catBadges} ${supBadges}</div>
            </td>
            <td style="padding:8px; text-align:right; color:#cbd5e1; font-weight:700;">${p.ordersCount} ကြိမ်</td>
            <td style="padding:8px; text-align:right; font-weight:900; color:${p.qty > 0 ? '#38bdf8' : '#f87171'};">${p.qty.toLocaleString()} ခု</td>
            <td style="padding:8px; text-align:right; color:#fde047; font-weight:700;">${p.revenue.toLocaleString()} Ks ${formatGrowthBadge(p.growthPct)}</td>
            <td style="padding:8px; text-align:right; color:#34d399; font-weight:800;">+${p.profit.toLocaleString()} Ks</td>
          </tr>`;
        }).join('');

    root.innerHTML = `
      <div style="background:linear-gradient(135deg, rgba(24,20,48,0.92), rgba(15,23,42,0.96)); border:1.5px solid rgba(212,175,55,0.4); border-radius:14px; padding:14px; color:#fff;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div>
            <div style="font-size:0.92rem; font-weight:900; color:#fde047;">📊 Category နှင့် ပစ္စည်းအားလုံး အပတ်စဉ် / လစဉ် ရောင်းအား ခွဲခြမ်းစိတ်ဖြာမှု</div>
            <div style="font-size:0.72rem; color:#94a3b8; margin-top:2px;">ကာလ: <b style="color:#38bdf8;">${data.bounds.label}</b> • အော်ဒါ: <b style="color:#fff;">${data.activeOrdersCount} ခု</b> • စုစုပေါင်း: <b style="color:#fde047;">${data.periodRevenue.toLocaleString()} Ks</b> ${formatGrowthBadge(data.revGrowthPct)}</div>
          </div>
          <button type="button" onclick="window.tlmExportAnalyticsProCsv()" style="background:#10b981; color:#000; border:none; border-radius:8px; padding:6px 12px; font-size:0.74rem; font-weight:800; cursor:pointer;">📥 Excel / CSV ထုတ်ယူမည်</button>
        </div>

        <!-- Period Filter Bar -->
        <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; background:rgba(255,255,255,0.04); padding:9px 10px; border-radius:10px; margin-bottom:10px;">
          ${presetBtn('ALL', 'အားလုံး (All Time)')}
          ${presetBtn('7D', '၇ ရက် (1 ပတ်)')}
          ${presetBtn('THIS_MONTH', 'ဒီလ (1 လ)')}
          ${presetBtn('LAST_MONTH', 'ပြီးခဲ့သည့်လ')}
          <select onchange="window.tlmSetAnalyticsMonth(this.value)" style="background:#1e293b; color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:8px; padding:6px 9px; font-size:0.74rem; font-weight:700;">
            <option value="">📅 လအလိုက် ရွေးကြည့်ရန်...</option>
            ${data.availableMonths.map(m => `<option value="${m}" ${state.preset === 'MONTH' && state.selectedMonth === m ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
          <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-left:auto;">
            <span style="font-size:0.7rem; color:#94a3b8;">စတင်ရက်:</span>
            <input type="date" id="tlmAnStartDate" value="${state.startDate}" onchange="window.tlmSetAnalyticsCustomDates()" style="background:#1e293b; color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:7px; padding:4px 7px; font-size:0.72rem;">
            <span style="font-size:0.7rem; color:#94a3b8;">ပြီးဆုံးရက်:</span>
            <input type="date" id="tlmAnEndDate" value="${state.endDate}" onchange="window.tlmSetAnalyticsCustomDates()" style="background:#1e293b; color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:7px; padding:4px 7px; font-size:0.72rem;">
          </div>
        </div>

        <!-- Order Status Breakdown Cards (Includes Cancelled / Returned) -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(135px, 1fr)); gap:7px; margin-bottom:12px;">
          ${statusCardsHtml}
        </div>

        <!-- Category Breakdown Table -->
        <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.09); border-radius:10px; padding:10px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:6px;">
            <div style="font-size:0.82rem; font-weight:800; color:#7dd3fc;">🏷️ Category အလိုက် ရောင်းအား ခွဲခြမ်းစိတ်ဖြာမှု (Category တစ်ခုကို နှိပ်ပြီး အောက်ကပစ္စည်းများ စစ်ထုတ်နိုင်သည်)</div>
            ${state.categoryFilter !== 'ALL' ? `<button type="button" onclick="window.tlmSetAnalyticsCategory('ALL')" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:3px 8px; font-size:0.68rem; font-weight:800; cursor:pointer;">✕ ${state.categoryFilter} Filter ဖြုတ်မည်</button>` : ''}
          </div>
          <div style="overflow-x:auto; max-height:260px;">
            <table style="width:100%; border-collapse:collapse; font-size:0.74rem; text-align:left;">
              <thead>
                <tr style="border-bottom:1px solid rgba(255,255,255,0.14); color:#94a3b8;">
                  <th style="padding:6px 8px;">Category အမည်</th>
                  <th style="padding:6px 8px; text-align:right;">အကြိမ်ရေ</th>
                  <th style="padding:6px 8px; text-align:right;">ရောင်းရအရေအတွက်</th>
                  <th style="padding:6px 8px; text-align:right;">ရောင်းရငွေ</th>
                  <th style="padding:6px 8px; text-align:right;">အမြတ်ငွေ</th>
                  <th style="padding:6px 8px; text-align:right;">ဝေစု %</th>
                </tr>
              </thead>
              <tbody>${catRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <!-- All Products Sales Ranking Table -->
        <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.09); border-radius:10px; padding:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <div style="font-size:0.82rem; font-weight:800; color:#fde047;">🏆 ပစ္စည်းအားလုံး ရောင်းအားအဆင့် (${rankedProducts.length} မျိုး)</div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              <input type="text" value="${state.searchQuery.replace(/"/g, '&quot;')}" oninput="window.tlmSetAnalyticsSearch(this.value)" placeholder="ပစ္စည်းအမည် / SKU ရှာရန်..." style="background:#1e293b; color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:7px; padding:5px 9px; font-size:0.72rem; width:155px;">
              <select onchange="window.tlmSetAnalyticsCategory(this.value)" style="background:#1e293b; color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:7px; padding:5px 8px; font-size:0.72rem;">
                <option value="ALL">Category အားလုံး</option>
                ${data.categoryRows.map(c => `<option value="${c.name.replace(/"/g, '&quot;')}" ${state.categoryFilter === c.name ? 'selected' : ''}>${c.name}</option>`).join('')}
              </select>
              <select onchange="window.tlmSetAnalyticsSupplier(this.value)" style="background:#1e293b; color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:7px; padding:5px 8px; font-size:0.72rem;">
                <option value="ALL">🏪 ဆိုင်အားလုံး</option>
                ${allSuppliers.map(s => `<option value="${s.replace(/"/g, '&quot;')}" ${state.supplierFilter === s ? 'selected' : ''}>🏪 ${s}</option>`).join('')}
              </select>
              <select onchange="window.tlmSetAnalyticsSort(this.value)" style="background:#1e293b; color:#fde047; border:1px solid rgba(245,158,11,0.45); border-radius:7px; padding:5px 8px; font-size:0.72rem; font-weight:700;">
                <option value="qty" ${state.sortBy === 'qty' ? 'selected' : ''}>စီရန်: အရေအတွက် (Qty)</option>
                <option value="orders" ${state.sortBy === 'orders' ? 'selected' : ''}>စီရန်: အကြိမ်ရေ (Orders)</option>
                <option value="revenue" ${state.sortBy === 'revenue' ? 'selected' : ''}>စီရန်: ရောင်းရငွေ (Ks)</option>
                <option value="profit" ${state.sortBy === 'profit' ? 'selected' : ''}>စီရန်: အမြတ်အစစ် (Profit)</option>
              </select>
              <button type="button" onclick="window.tlmToggleAnalyticsZeroSales()" style="padding:5px 9px; border-radius:7px; font-size:0.72rem; font-weight:800; cursor:pointer; border:1px solid ${state.onlyZeroSales ? '#ef4444' : 'rgba(239,68,68,0.4)'}; background:${state.onlyZeroSales ? '#ef4444' : 'rgba(239,68,68,0.14)'}; color:${state.onlyZeroSales ? '#fff' : '#fca5a5'};">⚠️ လုံးဝမရောင်းရသေး (${zeroSalesCount})</button>
            </div>
          </div>

          <div style="overflow-x:auto; max-height:380px;">
            <table style="width:100%; border-collapse:collapse; font-size:0.74rem; text-align:left;">
              <thead>
                <tr style="border-bottom:1px solid rgba(255,255,255,0.14); color:#94a3b8;">
                  <th style="padding:6px 8px; text-align:center; width:44px;">အဆင့်</th>
                  <th style="padding:6px 8px;">ပစ္စည်းအမည် / Category / ဆိုင်</th>
                  <th style="padding:6px 8px; text-align:right;">အကြိမ်ရေ</th>
                  <th style="padding:6px 8px; text-align:right;">ရောင်းရအရေအတွက်</th>
                  <th style="padding:6px 8px; text-align:right;">ရောင်းရငွေ</th>
                  <th style="padding:6px 8px; text-align:right;">အမြတ်အစစ်</th>
                </tr>
              </thead>
              <tbody>${prodRowsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  };

  // Hook into switchAdminTab & renderSalesAnalytics so it updates automatically
  setInterval(() => {
    if (window.__tlmSalesProHooked) return;
    if (typeof window.renderSalesAnalytics === 'function') {
      window.__tlmSalesProHooked = true;
      const origAn = window.renderSalesAnalytics;
      window.renderSalesAnalytics = function() {
        const r = origAn.apply(this, arguments);
        setTimeout(() => window.renderSalesAnalyticsPro(), 20);
        return r;
      };
    }
    if (typeof window.switchAdminTab === 'function' && !window.__tlmSalesProTabHooked) {
      window.__tlmSalesProTabHooked = true;
      const origTab = window.switchAdminTab;
      window.switchAdminTab = function(tabId) {
        const r = origTab.apply(this, arguments);
        if (tabId === 'analyticsTab') {
          setTimeout(() => window.renderSalesAnalyticsPro(), 30);
        }
        return r;
      };
    }
  }, 500);

  setInterval(() => {
    const visibleMarker = Array.from(document.querySelectorAll('h1, h2, h3, h4, div, span')).find(el =>
      ((el.textContent || '').includes('ရောင်းအားအကောင်းဆုံး ပစ္စည်းများ') || (el.textContent || '').includes('ရောင်းအားနှင့် အမြတ်ငွေ အစီရင်ခံစာ')) &&
      el.offsetParent !== null
    );
    if (visibleMarker && !document.getElementById('tlmSalesAnalyticsProRoot')) {
      window.renderSalesAnalyticsPro();
    }
  }, 400);

})();
