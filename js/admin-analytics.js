// Extracted from js/app-core.js — Admin Analytics Module

  function formatMonthLabel(ym) {
    if (!ym || !ym.includes('-')) return ym;
    const [y, m] = ym.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mName = months[parseInt(m, 10) - 1] || m;
    return `${mName} ${y}`;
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

