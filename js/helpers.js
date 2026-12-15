// === Extracted from script [5] ===
async function downloadFullDatabaseBackup() {
  let latestMembers = Array.isArray(window.adminMembersCache) ? window.adminMembersCache : [];
  let latestMemberConfig = window.tlmMemberConfig || {};
  try {
    const auth = (typeof window.getAdminAuthHeader === 'function') ? window.getAdminAuthHeader() : {};
    const headers = { ...auth };
    const [mRes, cRes] = await Promise.all([
      fetch('/api/members?all=1', { headers }),
      fetch('/api/members?config=1')
    ]);
    if (mRes.ok) {
      const mData = await mRes.json();
      if (mData && Array.isArray(mData.members)) latestMembers = mData.members;
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      if (cData && cData.config) latestMemberConfig = cData.config;
    }
  } catch (_) {}
  const backupData = {
        exportDate: new Date().toISOString(),
        products: products,
        orders: orders,
        botConfig: botConfig,
        deliveryConfig: deliveryConfig,
        discounts: discounts,
        vipConfig: vipConfig
      ,
    shopMembers: latestMembers,
    shopMemberConfig: latestMemberConfig
  };
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `Tolimoli_FullBackup_${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      alert('ဒေတာအားလုံးကို JSON Backup ဖိုင်အဖြစ် ဒောင်းလုံဒ်သိမ်းဆည်းကြင်းပါပြီခင်ဗျာ!');
    }

// === Extracted from script [6] ===
function scrollCategories(amount) {
    const container = document.getElementById('categoryContainer');
    if (container) container.scrollBy({ left: amount, behavior: 'smooth' });
  }
  function copyActiveCategoryLinkModern(btn) {
    const catName = selectedCategory || 'All';
    if (typeof copyCategoryLink === 'function') {
      copyCategoryLink(null, catName);
    }
    if (btn) {
      btn.classList.add('copied');
      btn.innerHTML = '<i class="fas fa-check"></i> <span>Copied!</span>';
      setTimeout(() => {
        btn.classList.remove('copied');
        btn.innerHTML = '<i class="fas fa-link"></i> <span>Link ကူးမည်</span>';
      }, 2000);
    }
  }

// === Extracted from script [7] ===
window.syncVideoOrientationTag = function(inpEl, selEl) {
                const inp = inpEl || document.getElementById("pVideoUrl");
                const sel = selEl || document.getElementById("pVideoOrientation");
                if (!inp || !sel) return;
                let val = inp.value.trim();
                if (!val) return;
                if (sel.value === "9:16") {
                  if (!val.includes("#vertical")) inp.value = val + "#vertical";
                } else {
                  inp.value = val.replace(/#vertical/gi, "").trim();
                }
              };
              window.renumberAdminExtraVideos = function() {
                const rows = document.querySelectorAll("#pExtraVideosList .extra-video-row");
                rows.forEach((row, i) => {
                  const lbl = row.querySelector(".extra-vid-label");
                  const inp = row.querySelector(".extra-vid-url");
                  if (lbl) lbl.textContent = `အပိုင်း ${i + 2}`;
                  if (inp) inp.placeholder = `Bunny Stream Video URL (အပိုင်း ${i + 2})`;
                });
              };
              window.addAdminExtraVideoRow = function(rawUrl = "") {
                const list = document.getElementById("pExtraVideosList");
                if (!list) return;
                const isVert = String(rawUrl).includes("#vertical") || String(rawUrl).includes("/shorts/");
                const row = document.createElement("div");
                row.className = "extra-video-row";
                row.style.cssText = "background:rgba(255,255,255,0.03); border:1px solid #334155; border-radius:8px; padding:8px;";
                row.innerHTML = `
                  <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:5px;">
                    <span class="extra-vid-label" style="font-size:11px; font-weight:700; color:var(--gold);">အပိုင်း ၂</span>
                    <button type="button" onclick="this.closest('.extra-video-row').remove(); renumberAdminExtraVideos();" style="background:rgba(239,68,68,0.18); border:1px solid rgba(239,68,68,0.4); color:#fca5a5; border-radius:5px; padding:1px 7px; font-size:11px; cursor:pointer;">✕ ဖျက်မည်</button>
                  </div>
                  <input type="text" class="extra-vid-url" placeholder="Bunny Stream Video URL" style="margin-bottom:5px;">
                  <select class="extra-vid-orient" style="width:100%; padding:5px 8px; font-size:12px; border-radius:6px; background:#171a23; color:#fff; border:1px solid #334155;">
                    <option value="16:9">အလျားလိုက်ဗီဒီယို (16:9 - Landscape)</option>
                    <option value="9:16">ဒောင်လိုက်ဗီဒီယို (9:16 - ဖုန်းအပြည့်ပုံစံ)</option>
                  </select>
                `;
                const inp = row.querySelector(".extra-vid-url");
                const sel = row.querySelector(".extra-vid-orient");
                inp.value = String(rawUrl || "").trim();
                sel.value = isVert ? "9:16" : "16:9";
                inp.oninput = () => syncVideoOrientationTag(inp, sel);
                sel.onchange = () => syncVideoOrientationTag(inp, sel);
                list.appendChild(row);
                renumberAdminExtraVideos();
              };
              window.setAdminVideos = function(vids) {
                const arr = Array.isArray(vids) ? vids.map(x => String(x || "").trim()).filter(Boolean) : [];
                const inp1 = document.getElementById("pVideoUrl");
                const sel1 = document.getElementById("pVideoOrientation");
                const list = document.getElementById("pExtraVideosList");
                if (list) list.innerHTML = "";
                const first = arr[0] || "";
                if (inp1) inp1.value = first;
                if (sel1) sel1.value = (first.includes("#vertical") || first.includes("/shorts/")) ? "9:16" : "16:9";
                arr.slice(1).forEach(v => addAdminExtraVideoRow(v));
              };
              window.getAdminVideosList = function() {
                syncVideoOrientationTag();
                const res = [];
                const v1 = (document.getElementById("pVideoUrl")?.value || "").trim();
                if (v1) res.push(v1);
                document.querySelectorAll("#pExtraVideosList .extra-video-row").forEach(row => {
                  const inp = row.querySelector(".extra-vid-url");
                  const sel = row.querySelector(".extra-vid-orient");
                  if (inp && sel) syncVideoOrientationTag(inp, sel);
                  const val = (inp?.value || "").trim();
                  if (val) res.push(val);
                });
                return res;
              };

// === Security Helpers (XSS Protection) ===
window.escapeHtml = function(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.setText = function(el, text) {
  if (!el) return;
  el.textContent = text == null ? '' : String(text);
};

window.sanitizeHtml = function(html) {
  if (!html) return '';
  const tmp = document.createElement('div');
  tmp.innerHTML = String(html);
  tmp.querySelectorAll('script, style, iframe, object, embed, link, meta').forEach(n => n.remove());
  tmp.querySelectorAll('*').forEach(el => {
    [...el.attributes].forEach(attr => {
      const name = attr.name.toLowerCase();
      const val = (attr.value || '').toLowerCase();
      if (name.startsWith('on') || val.includes('javascript:') || name === 'srcdoc') {
        el.removeAttribute(attr.name);
      }
    });
  });
  return tmp.innerHTML;
};

// === Admin Auth Helpers (Token preferred, PIN fallback) ===
window.getAdminToken = function() {
  return sessionStorage.getItem('tlm_admin_token') || localStorage.getItem('tlm_admin_token') || '';
};

window.setAdminToken = function(token, remember) {
  const t = String(token || '').trim();
  if (!t) return;
  try { sessionStorage.setItem('tlm_admin_token', t); } catch (_) {}
  if (remember) {
    try { localStorage.setItem('tlm_admin_token', t); } catch (_) {}
  } else {
    try { localStorage.removeItem('tlm_admin_token'); } catch (_) {}
  }
};

window.clearAdminAuth = function() {
  window._tlmCapturedAdminPin = '';
  try {
    sessionStorage.removeItem('tlm_verified_pin');
    sessionStorage.removeItem('tolimoli_admin_pin');
    sessionStorage.removeItem('tlm_admin_token');
    localStorage.removeItem('tm_admin_pin');
    localStorage.removeItem('tolimoli_admin_pin');
    localStorage.removeItem('tlm_admin_token');
  } catch (_) {}
};

window.getAdminAuthHeader = function() {
  const token = window.getAdminToken();
  if (token) return { 'x-admin-token': token };
  const pin = window.getAdminPinHeader ? window.getAdminPinHeader() : '';
  if (pin) return { 'x-admin-pin': pin };
  return {};
};

window.getAdminPinHeader = function() {
  return (
    window._tlmCapturedAdminPin ||
    sessionStorage.getItem('tlm_verified_pin') ||
    sessionStorage.getItem('tolimoli_admin_pin') ||
    localStorage.getItem('tm_admin_pin') ||
    localStorage.getItem('tolimoli_admin_pin') ||
    ''
  );
};

window.setAdminPin = function(pin, remember) {
  const p = String(pin || '').trim();
  if (!p) return;
  window._tlmCapturedAdminPin = p;
  try { sessionStorage.setItem('tlm_verified_pin', p); } catch (_) {}
  try { sessionStorage.setItem('tolimoli_admin_pin', p); } catch (_) {}
  if (remember) {
    try { localStorage.setItem('tm_admin_pin', p); } catch (_) {}
  } else {
    try { localStorage.removeItem('tm_admin_pin'); } catch (_) {}
  }
};

window.clearAdminPin = window.clearAdminAuth;
