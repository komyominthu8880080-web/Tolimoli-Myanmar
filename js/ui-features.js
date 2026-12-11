// === Extracted from script [11] ===
function openPublicDeliveryModal() {
  const modal = document.getElementById('publicDeliveryModal');
  if (modal) modal.style.display = 'flex';
  const searchInput = document.getElementById('publicDeliSearch');
  if (searchInput) searchInput.value = '';
  renderPublicDeliveryList(typeof deliveryStations !== 'undefined' ? deliveryStations : []);
}

function closePublicDeliveryModal() {
  const modal = document.getElementById('publicDeliveryModal');
  if (modal) modal.style.display = 'none';
}

function renderPublicDeliveryList(list) {
  const container = document.getElementById('publicDeliveryListContainer');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div style="color: #9ca3af; font-size: 12px; text-align: center; padding: 20px;">စာရင်းမရှိသေးပါခင်ဗျာ။</div>';
    return;
  }

  container.innerHTML = list.map(st => {
    const meta = typeof getStationTypeMeta === 'function' ? getStationTypeMeta(st.type) : { prefix: 'ဂိတ်' };
    return `
      <div style="background: #1e293b; padding: 10px 12px; border-radius: 8px; border-left: 3px solid #ef4444;">
        <div style="font-weight: bold; font-size: 13px; color: #f87171;">[${meta.prefix}] ${st.name || ''}</div>
        <div style="font-size: 11.5px; color: #cbd5e1; margin: 4px 0;">📍 ${st.address || 'လိပ်စာ အသေးစိတ် မဖော်ပြထားပါ'}</div>
        ${(() => {
            if (!st.phone) return '';
            const pList = String(st.phone).split(/[,/]+/).map(p => p.trim()).filter(Boolean);
            return `
              <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 6px;">
                ${pList.map(p => {
                  const cleanTel = p.replace(/[^0-9+]/g, '');
                  return `
                    <a href="tel:${cleanTel}" style="display: inline-flex; align-items: center; justify-content: center; gap: 6px; background: #ef4444; color: #fff; padding: 6px 10px; border-radius: 6px; font-size: 11.5px; font-weight: bold; text-decoration: none;">
                      <i class="fas fa-phone-alt"></i> 📞 ${p} သို့ ဖုန်းခေါ်မည်
                    </a>
                  `;
                }).join('')}
              </div>
            `;
          })()}
      </div>
    `;
  }).join('');
}

function filterPublicDeliveryList(query) {
  if (typeof deliveryStations === 'undefined') return;
  const q = query.trim().toLowerCase();
  const filtered = deliveryStations.filter(st => 
    (st.name && st.name.toLowerCase().includes(q)) || 
    (st.address && st.address.toLowerCase().includes(q))
  );
  renderPublicDeliveryList(filtered);
}
// ==========================================
// SECRET ADMIN ACCESS SHORTCUTS (WineLay1542)
// ==========================================

// Admin PIN Modal ကို ခေါ်ဖွင့်ပေးမည့် Helper
function triggerAdminPinAccess() {
  if (typeof openCustomPinModal === 'function') {
    openCustomPinModal();
  } else if (typeof openAdminPinModal === 'function') {
    openAdminPinModal();
  } else if (typeof openModal === 'function') {
    openModal('customAdminPinModal');
  } else {
    const m = document.getElementById('customAdminPinModal');
    if (m) { m.classList.add('active'); m.style.display = 'flex'; }
  }
}

// (၁) Keyboard Shortcut (Mac တွင် Option+A သို့မဟုတ် Cmd+Shift+L / Windows တွင် Alt+A)
document.addEventListener('keydown', function(e) {
  const isOptA = e.altKey && (e.code === 'KeyA' || e.key === 'a' || e.key === 'A' || e.key === 'å');
  const isCmdShiftL = (e.ctrlKey || e.metaKey) && e.shiftKey && (e.code === 'KeyL' || e.key === 'L' || e.key === 'l');
  if (isOptA || isCmdShiftL) {
    e.preventDefault();
    triggerAdminPinAccess();
  }
});

// (၂) URL Parameter ဖြင့် တိုက်ရိုက်ဝင်ခြင်း (?WineLay1542 သို့မဟုတ် ?admin=WineLay1542)
window.addEventListener('DOMContentLoaded', function() {
  const currentUrl = window.location.href;
  if (currentUrl.includes('WineLay1542')) {
    setTimeout(triggerAdminPinAccess, 400);
  }
});

// (၃) Search Bar ထဲတွင် WineLay1542 ရိုက်ထည့်၍ ရှာပါက ပွင့်စေသည့်စနစ်
document.addEventListener('DOMContentLoaded', function() {
  const searchInputs = document.querySelectorAll('input[type="search"], input[type="text"]');
  searchInputs.forEach(input => {
    input.addEventListener('input', function() {
      if (this.value.trim() === 'WineLay1542') {
        this.value = '';
        this.blur();
        triggerAdminPinAccess();
      }
    });
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && this.value.trim() === 'WineLay1542') {
        e.preventDefault();
        this.value = '';
        this.blur();
        triggerAdminPinAccess();
      }
    });
  });
});
// ==========================================
// PHASE 1: CORE HELPERS & ESSENTIAL FIXES
// ==========================================

// ၁။ ပုံဖိုင်ကို Base64 အဖြစ် ဖတ်ရှုပေးသည့် Helper
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
    reader.readAsDataURL(file);
  });
}

// (uploadToImgBB, toggleGlobalSoundNotification, syncSearchCategoryDropdown use their primary implementations above)

// ==========================================
// PHASE 2: DISCREET SHOPPING & PRIVACY SUITE
// ==========================================

// (၁) Fake Tab Title & Favicon စနစ်
(function setupDiscreetTab() {
  const originalTitle = document.title || 'Tolimoli Myanmar';
  let originalFavicon = '';
  
  const link = document.querySelector("link[rel*='icon']");
  if (link) originalFavicon = link.href;

  document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
      document.title = 'Google Search';
      if (link) link.href = 'https://www.google.com/favicon.ico';
    } else {
      document.title = originalTitle;
      if (link && originalFavicon) link.href = originalFavicon;
    }
  });
})();

// (၂) ခြင်းတောင်းနှင့် ရှာဖွေမှုမှတ်တမ်း အပြီးဖျက်ပေးသည့် စနစ် (Clear All Traces)
async function clearAllCustomerTraces() {
  if (confirm('သင့်ဖုန်းထဲရှိ ခြင်းတောင်းမှတ်တမ်းနှင့် ရှာဖွေထားသော အချက်အလက်အားလုံးကို အပြီးတိုင် ဖျက်ပစ်ပါမည်လား?')) {
    try {
      // LocalStorage မှတ်တမ်းများ ရှင်းထုတ်ခြင်း
      ['cart', 'user_cart', 'search_history', 'tm_cart', 'tm_wishlist', 'tm_recent_views', 'tm_chat_session_id', 'tm_saved_township', 'tm_saved_deliservice'].forEach(k => localStorage.removeItem(k));
      sessionStorage.clear();

      alert('မှတ်တမ်းအားလုံးကို လျှို့ဝှက်စွာ ရှင်းလင်းပြီးပါပြီခင်ဗျာ။');
      window.location.reload();
    } catch (e) {
      console.error(e);
      window.location.reload();
    }
  }
}
// Quick Panic Exit: ချက်ချင်းဒေတာဖျက်ပြီး Google သို့ ထွက်ခွာခြင်း
function triggerQuickPanicExit() {
  try {
    ['cart', 'user_cart', 'search_history', 'tm_cart', 'tm_wishlist', 'tm_recent_views', 'tm_chat_session_id', 'tm_saved_township', 'tm_saved_deliservice'].forEach(k => localStorage.removeItem(k));
    sessionStorage.clear();
  } catch (err) {
    console.error(err);
  }
  window.location.replace('https://www.google.com');
}
// ==========================================
// VIBER DIRECT ORDER FUNCTION
// ==========================================
function orderViaViberDirect(productName, price) {
  const shopViberPhone = '959768124433'; // ဆိုင်၏ Viber ဖုန်းနံပါတ် (Country code 95 ဖြင့်)
  const currentUrl = window.location.href.split('?')[0];
  
  // Viber သို့ ပို့မည့် စာသားပုံစံ
  const messageText = `မင်္ဂလာပါ Tolimoli Myanmar၊\n\nကျွန်တော်/ကျွန်မ အောက်ပါပစ္စည်းကို တိုက်ရိုက်မှာယူလိုပါသည်ခင်ဗျာ -\n\n📦 ပစ္စည်း: ${productName}\n💰 ဈေးနှုန်း: ${Number(price).toLocaleString()} MMK\n🔗 လင့်ခ်: ${currentUrl}\n\nပစ္စည်းပို့ဆောင်မည့် အသေးစိတ်ပြောပြပေးပါခင်ဗျာ။`;
  
  // Viber URL Scheme ဖြင့် တိုက်ရိုက်ဖွင့်လှစ်ခြင်း
  const viberDeepLink = `viber://chat?number=%2B${shopViberPhone}&draft=${encodeURIComponent(messageText)}`;
  const viberWebLink = `https://msng.link/o/?${shopViberPhone}=vi`;

  // ဖုန်းတွင် Viber App ပွင့်စေပြီး မရပါက Web Link သို့ လွှဲပြောင်းပေးခြင်း
  window.location.href = viberDeepLink;
  setTimeout(() => {
    // App မပွင့်ပါက Fallback
  }, 1000);
}

// ==========================================
// MESSENGER DIRECT ORDER FUNCTION
// ==========================================
function orderViaMessengerDirect(productName, price) {
  // Tolimoli Myanmar Page ID သို့မဟုတ် Username
  const pageUsername = 'tolimolimyanmar'; 
  const currentUrl = window.location.href.split('?')[0];
  
  const messageText = `မင်္ဂလာပါ Tolimoli Myanmar၊\n\nပစ္စည်းတိုက်ရိုက်မှာယူလိုပါသည်ခင်ဗျာ -\n📦 ပစ္စည်း: ${productName}\n💰 ဈေးနှုန်း: ${Number(price).toLocaleString()} MMK\n🔗 လင့်ခ်: ${currentUrl}`;
  
  // Messenger Link သို့ တိုက်ရိုက် လွှဲပြောင်းဖွင့်လှစ်ခြင်း
  const messengerUrl = `https://m.me/${pageUsername}?text=${encodeURIComponent(messageText)}`;
  window.open(messengerUrl, '_blank');
}
// ==========================================
// DYNAMIC KPAY & WAVEPAY QR GENERATOR
// ==========================================
function renderDynamicPaymentQR(paymentType, totalAmount) {
  const qrContainer = document.getElementById('dynamicQrDisplayArea');
  if (!qrContainer) return;

  const type = String(paymentType).toLowerCase();
  let qrPayload = '';
  let badgeColor = '';
  let title = '';
  let accName = '';
  const phone = '09768124433';

  // KBZPay / kpay စစ်ဆေးခြင်း
  if (type.includes('kbz') || type.includes('kpay')) {
    title = 'KBZPay ဖြင့် ငွေပေးချေရန်';
    badgeColor = '#10529e';
    accName = 'Ma Win Win Myint';
    qrPayload = `kpay://transfer?phone=${phone}&amount=${totalAmount}&name=${encodeURIComponent(accName)}`;
  } 
  // WavePay / wave စစ်ဆေးခြင်း
  else if (type.includes('wave')) {
    title = 'WavePay ဖြင့် ငွေပေးချေရန်';
    badgeColor = '#ffd000';
    accName = 'Nu Nu Htwe';
    qrPayload = `wavepay://transfer?phone=${phone}&amount=${totalAmount}&name=${encodeURIComponent(accName)}`;
  } else {
    // Banking သို့မဟုတ် COD ဖြစ်ပါက QR ရှင်းလင်းထားမည်
    qrContainer.innerHTML = '';
    return;
  }

  // QR Code Image API
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrPayload)}`;

  qrContainer.innerHTML = `
    <div style="background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; padding: 12px; text-align: center; margin-top: 10px;">
      <div style="font-weight: 700; font-size: 13px; color: ${badgeColor === '#ffd000' ? '#ffd000' : '#60a5fa'}; margin-bottom: 8px;">
        ${title}
      </div>
      <div style="background: #ffffff; padding: 8px; border-radius: 8px; display: inline-block;">
        <img src="${qrImageUrl}" alt="Payment QR" style="width: 140px; height: 140px; display: block;" / loading="lazy" decoding="async">
      </div>
      <div style="font-size: 11.5px; margin-top: 8px; color: #cbd5e1;">
        လွှဲရမည့်ပမာဏ: <b style="color: #f59e0b; font-size: 13.5px;">${Number(totalAmount).toLocaleString()} MMK</b>
      </div>
      <div style="font-size: 11px; color: #94a3b8; margin-top: 3px;">
        ဖုန်းနံပါတ်: <b style="color:#ffffff;">${phone}</b> (${accName})
      </div>
    </div>
  `;
}

// Open Knowledge List Modal
function openKnowledgeBaseModal() {
  renderStorefrontArticles();
  const listModal = document.getElementById('knowledgeListModal');
  if (listModal) {
    listModal.style.display = 'block';
    document.body.style.overflow = 'hidden';
  }
}

// Close Knowledge List Modal
function closeKnowledgeListModal() {
  const listModal = document.getElementById('knowledgeListModal');
  if (listModal) {
    listModal.style.display = 'none';
    document.body.style.overflow = 'auto';
  }
}

let appArticles = [];

// ==================== KNOWLEDGE BASE & ARTICLE LOGIC (ALL FEATURES) ====================

// ၁။ ဖုန်းပေါ်မှ ဓာတ်ပုံ တိုက်ရိုက် Upload စနစ် (ImgBB API)
async function uploadArticleImage(input) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  const statusEl = document.getElementById('artCoverUploadStatus');
  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.textContent = 'ဓာတ်ပုံ တင်နေပါသည်... ခေတ္တစောင့်ပါ';
    statusEl.style.color = '#d4af37';
  }

  try {
    const uploadedUrl = await uploadToImgBB(file);
    if (uploadedUrl) {
      document.getElementById('artCover').value = uploadedUrl;
      previewArticleCover(uploadedUrl);
      if (statusEl) {
        statusEl.textContent = '✓ ဓာတ်ပုံ တင်ယူပြီးပါပြီ!';
        statusEl.style.color = '#4ade80';
      }
    } else {
      throw new Error('Upload failed');
    }
  } catch (err) {
    alert('ဓာတ်ပုံ Upload တင်မရဖြစ်နေပါသည်။ Link ကို တိုက်ရိုက် ထည့်သွင်းပေးပါခင်ဗျာ။');
    if (statusEl) statusEl.style.display = 'none';
  }
}

// ၂။ ဖုန်းပေါ်မှ ဗီဒီယို တိုက်ရိုက် Upload စနစ် (Cloudinary API)
async function uploadArticleVideo(input) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  const statusEl = document.getElementById('artVideoUploadStatus');
  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.textContent = 'ဗီဒီယို တင်နေပါသည်... ဖိုင်ဆိုဒ်အလိုက် ခေတ္တစောင့်ပေးပါ';
    statusEl.style.color = '#d4af37';
  }

  const cloudName = 'doxaqx4v9';
  const uploadPreset = 'ml_default';

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/video/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (data && data.secure_url) {
      document.getElementById('artDirectVideo').value = data.secure_url;
      if (statusEl) {
        statusEl.textContent = '✓ ဗီဒီယို တင်ယူပြီးပါပြီ!';
        statusEl.style.color = '#4ade80';
      }
    } else {
      throw new Error('Video upload failed');
    }
  } catch (err) {
    alert('ဗီဒီယိုဖိုင် တင်မရပါက YouTube သို့မဟုတ် အခြား Video Link ကို တိုက်ရိုက် အသုံးပြုပေးပါခင်ဗျာ။');
    if (statusEl) statusEl.style.display = 'none';
  }
}

// ၃။ Multiple Social Links (+ နှိပ်ပြီး တိုး/ဖျက်နိုင်သော စနစ်)
function addArticleLinkRow(platform = 'youtube', url = '', label = '') {
  const container = document.getElementById('articleLinksContainer');
  if (!container) return;
  const rowId = 'link_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
  const row = document.createElement('div');
  row.id = rowId;
  row.style.cssText = 'background:rgba(255,255,255,0.03); padding:8px; border-radius:6px; border:1px solid rgba(255,255,255,0.08); display:flex; flex-direction:column; gap:6px; margin-bottom:6px;';
  row.innerHTML = `
    <div style="display:flex; gap:8px; align-items:center;">
      <input type="text" class="art-link-label" value="${label}" placeholder="အပိုင်း / စာတန်း ဥပမာ- အပိုင်း (၁) လက်တွေ့သုံးပြချက်" style="flex:1; padding:6px 10px; background:#10131a; border:1px solid rgba(255,255,255,0.15); border-radius:4px; color:#d4af37; font-size:12px;">
      <button type="button" onclick="document.getElementById('${rowId}').remove()" style="background:#dc2626; color:#fff; border:none; padding:6px 10px; border-radius:4px; font-size:11px; cursor:pointer;">
        <i class="fas fa-trash"></i> ဖျက်မည်
      </button>
    </div>
    <div style="display:flex; gap:8px; align-items:center;">
      <select class="art-link-platform" style="padding:6px 8px; background:#10131a; border:1px solid rgba(255,255,255,0.15); border-radius:4px; color:#fff; font-size:12px;">
        <option value="youtube" ${platform === 'youtube' ? 'selected' : ''}>YouTube</option>
        <option value="telegram" ${platform === 'telegram' ? 'selected' : ''}>Telegram</option>
        <option value="facebook" ${platform === 'facebook' ? 'selected' : ''}>Facebook</option>
        <option value="tiktok" ${platform === 'tiktok' ? 'selected' : ''}>TikTok</option>
        <option value="website" ${platform === 'website' ? 'selected' : ''}>Website / အခြား Link</option>
      </select>
      <input type="text" class="art-link-url" value="${url}" placeholder="Video / Link လိပ်စာ ထည့်ပါ..." style="flex:1; padding:6px 10px; background:#10131a; border:1px solid rgba(255,255,255,0.15); border-radius:4px; color:#fff; font-size:12px;">
    </div>
  `;
  container.appendChild(row);
}

function getArticleLinksData() {
  const rows = document.querySelectorAll('#articleLinksContainer > div');
  const links = [];
  rows.forEach(r => {
    const label = r.querySelector('.art-link-label')?.value.trim() || '';
    const platform = r.querySelector('.art-link-platform')?.value;
    const url = r.querySelector('.art-link-url')?.value.trim();
    if (url) links.push({ label, platform, url });
  });
  return links;
}

// ဓာတ်ပုံ Link ရိုက်ထည့်ချိန် သို့မဟုတ် Upload ပြီးချိန်တွင် Preview တန်းပြပေးမည့် function
function previewArticleCover(url) {
  const box = document.getElementById('artCoverPreviewBox');
  const img = document.getElementById('artCoverPreviewImg');
  if (box && img) {
    if (url && url.trim().length > 5) {
      img.src = url.trim();
      box.style.display = 'block';
    } else {
      box.style.display = 'none';
      img.src = '';
    }
  }
}

// ၄။ Rich Text Helpers (Bold, Header, Bullet Points)
function insertArticleFormat(type) {
  const textarea = document.getElementById('artContent');
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;
  const selected = text.substring(start, end);

  let replacement = '';
  if (type === 'bold') replacement = `<b>${selected || 'စာလုံးမည်း'}</b>`;
  if (type === 'header') replacement = `\n<h3>${selected || 'ခေါင်းစဉ်ငယ်'}</h3>\n`;
  if (type === 'bullet') replacement = `\n• ${selected || 'အချက်အလက်'}\n`;

  textarea.value = text.substring(0, start) + replacement + text.substring(end);
  textarea.focus();
}
// စာပိုဒ်ကြားထဲသို့ ပုံ Upload တင်ပြီး ညှပ်ထည့်ပေးသည့် စနစ်
function insertInlineImage() {
  const url = prompt('ImgBB သို့မဟုတ် ဓာတ်ပုံ Direct Link (URL) ကို ထည့်ပါ:\nဥပမာ - https://i.ibb.co/...');
  if (!url || !url.trim()) return;

  const cleanUrl = url.trim();
  const textarea = document.getElementById('artContent');
  if (!textarea) return;

  const imgHtml = `\n<div style="margin:16px 0; text-align:center;"><img src="${cleanUrl}" style="width:100%; max-height:420px; object-fit:cover; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.3);" / loading="lazy" decoding="async"></div>\n`;

  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const original = textarea.value;
  
  textarea.value = original.substring(0, start) + imgHtml + original.substring(end);
  textarea.focus();
  textarea.selectionStart = textarea.selectionEnd = start + imgHtml.length;
}

// စာပိုဒ်ကြားထဲသို့ YouTube သို့မဟုတ် Video Link ညှပ်ထည့်သည့် စနစ်
function insertInlineVideoPrompt() {
  const url = prompt('YouTube သို့မဟုတ် Video Direct Link ကို ထည့်ပါ-');
  if (!url) return;
  const textarea = document.getElementById('artContent');
  if (!textarea) return;

  let embedHtml = '';
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    let videoId = '';
    if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1].split('?')[0];
    } else if (url.includes('v=')) {
      videoId = url.split('v=')[1].split('&')[0];
    }
    embedHtml = `\n<div style="position:relative; padding-bottom:56.25%; height:0; overflow:hidden; border-radius:8px; margin:16px 0;"><iframe src="https://www.youtube.com/embed/${videoId}" style="position:absolute; top:0; left:0; width:100%; height:100%; border:0;" allowfullscreen></iframe></div>\n`;
  } else {
    embedHtml = `\n<div style="margin:16px 0; border-radius:8px; overflow:hidden;"><video src="${url}" controls style="width:100%; max-height:400px; background:#000;"></video></div>\n`;
  }

  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const original = textarea.value;
  textarea.value = original.substring(0, start) + embedHtml + original.substring(end);
}
// ၅။ Save or Update Article (Firebase Realtime Database)
function saveArticle(e) {
  if (e && e.preventDefault) e.preventDefault();

  const idInput = document.getElementById('editArticleId');
  const artId = (idInput && idInput.value && idInput.value.trim() !== '') ? idInput.value.trim() : ('art_' + Date.now());
  const title = (document.getElementById('artTitle')?.value || '').trim();
  const type = document.getElementById('artType')?.value || 'ဆောင်းပါးတို (Article)';
  const category = (document.getElementById('artCategory')?.value || '').trim() || 'ဗဟုသုတ';
  const status = document.getElementById('artStatus')?.value || 'published';
  const relatedProduct = (document.getElementById('artRelatedProduct')?.value || '').trim();
  const coverImage = (document.getElementById('artCover')?.value || '').trim();
  const directVideo = (document.getElementById('artDirectVideo')?.value || '').trim();
  const summary = (document.getElementById('artSummary')?.value || '').trim();
  const content = (document.getElementById('artContent')?.value || '').trim();

  if (!title) {
    alert('ဆောင်းပါး ခေါင်းစဉ် ထည့်သွင်းပေးပါခင်ဗျာ။');
    return false;
  }

  let socialLinks = [];
  try {
    if (typeof getArticleLinksData === 'function') {
      socialLinks = getArticleLinksData() || [];
    }
  } catch (err) {
    console.error('Links parse error:', err);
  }

  const payload = {
    isPinned: document.getElementById('articleIsPinned')?.checked || false,
    title,
    type,
    category,
    status,
    relatedProduct,
    coverImage,
    directVideo,
    summary,
    content,
    socialLinks,
    updatedAt: Date.now()
  };

  // Firebase Database instance ကို safe ဖြစ်အောင် စစ်ဆေး၍ သိမ်းဆည်းခြင်း
  const dbRef = (typeof db !== 'undefined' && db.ref) 
    ? db.ref('articles/' + artId) 
    : (typeof firebase !== 'undefined' && firebase.database) 
      ? firebase.database().ref('articles/' + artId) 
      : (typeof database !== 'undefined' && database.ref) 
        ? database.ref('articles/' + artId) 
        : null;

  if (!dbRef) {
    alert('Database ချိတ်ဆက်မှု မတွေ့ရှိပါ။');
    return false;
  }

  const saveBtn = document.getElementById('saveArticleBtn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerText = 'သိမ်းဆည်းနေပါသည်...';
  }

  dbRef.update(payload)
    .then(() => {
      alert('ဆောင်းပါး အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီခင်ဗျာ!');
      if (typeof resetArticleForm === 'function') resetArticleForm();
    })
    .catch((err) => {
      alert('သိမ်းဆည်းမရပါ: ' + err.message);
    })
    .finally(() => {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerText = 'ဆောင်းပါး သိမ်းဆည်းမည်';
      }
    });

  return false;
}

// ၆။ Reset Form
function resetArticleForm() {
  document.getElementById('editArticleId').value = '';
  if (document.getElementById('articleIsPinned')) document.getElementById('articleIsPinned').checked = false;
  document.getElementById('artTitle').value = '';
  document.getElementById('artCategory').value = '';
  document.getElementById('artCover').value = '';
  document.getElementById('artDirectVideo').value = '';
  document.getElementById('artRelatedProduct').value = '';
  document.getElementById('artSummary').value = '';
  document.getElementById('artContent').value = '';
  document.getElementById('artStatus').value = 'published';
  document.getElementById('articleLinksContainer').innerHTML = '';
  document.getElementById('saveArticleBtn').textContent = 'ဆောင်းပါး သိမ်းဆည်းမည်';

  const imgStatus = document.getElementById('artCoverUploadStatus');
  if (imgStatus) imgStatus.style.display = 'none';
  const vidStatus = document.getElementById('artVideoUploadStatus');
  if (vidStatus) vidStatus.style.display = 'none';

  addArticleLinkRow('youtube', '');
}

// ၇။ Admin Articles List & Search Filter
function renderAdminArticleList(filteredList = null) {
  const container = document.getElementById('adminArticleListContainer');
  if (!container) return;
  const list = filteredList !== null ? filteredList : (typeof appArticles !== 'undefined' ? appArticles : []);

  if (list.length === 0) {
    container.innerHTML = '<div style="color:#888; font-size:12px; text-align:center; padding:16px;">ဆောင်းပါး မရှိသေးပါ (သို့မဟုတ် မတွေ့ရှိပါ)။</div>';
    return;
  }

  container.innerHTML = list.map(art => `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:#10131a; padding:10px 14px; border-radius:8px; border:1px solid rgba(255,255,255,0.06); margin-bottom:8px;">
  <div style="flex:1 1 220px; min-width:0;">
        <div style="font-size:13px; font-weight:600; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          ${art.title} 
          <span style="font-size:10px; padding:2px 6px; border-radius:4px; margin-left:6px; ${art.status === 'draft' ? 'background:rgba(239,68,68,0.2); color:#ef4444;' : 'background:rgba(34,197,94,0.2); color:#22c55e;'}">${art.status === 'draft' ? 'Draft' : 'Published'}</span>
        </div>
        <div style="font-size:11px; color:#888; margin-top:3px; display:flex; gap:8px; flex-wrap:wrap;">
          <span style="color:var(--gold,#d4af37);">${art.category}</span>
          <span>•</span>
          <span>${art.type}</span>
          ${art.relatedProduct ? `<span>• SKU: <b style="color:#fff;">${art.relatedProduct}</b></span>` : ''}
          ${Array.isArray(art.socialLinks) && art.socialLinks.length > 0 ? `<span>• Links: ${art.socialLinks.length} ခု</span>` : ''}
        </div>
      </div>
      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-left:auto;">
                  <!-- Hide / Show Toggle ခလုတ် -->
                  <button type="button" onclick="toggleArticleStatus('${art.id}', '${art.status || 'published'}')" style="background:${art.status === 'draft' ? '#475569' : '#16a34a'}; color:#fff; border:none; padding:6px 10px; border-radius:6px; cursor:pointer; font-size:11px; display:inline-flex; align-items:center; gap:4px;" title="ကလစ်နှိပ်၍ ဖျောက်/ပြ လုပ်နိုင်ပါသည်">
                    <i class="fas ${art.status === 'draft' ? 'fa-eye-slash' : 'fa-eye'}"></i> ${art.status === 'draft' ? 'ဝှက်ထားသည်' : 'ပြသထားသည်'}
                  </button>
                  <button type="button" onclick="editArticle('${art.id}')" style="background:#2563eb; color:#fff; border:none; padding:6px 10px; border-radius:6px; cursor:pointer; font-size:11px; display:inline-flex; align-items:center; gap:4px;">
                    <i class="fas fa-edit"></i> ပြင်မည်
                  </button>
                  <button type="button" onclick="deleteArticle('${art.id}')" style="background:#dc2626; color:#fff; border:none; padding:6px 10px; border-radius:6px; cursor:pointer; font-size:11px; display:inline-flex; align-items:center; gap:4px;">
                    <i class="fas fa-trash"></i> ဖျက်မည်
                  </button>
                </div>
    </div>
  `).join('');
}

// ဆောင်းပါးကို ဝှက်ခြင်း/ပြန်ပြခြင်း (Hide/Show Toggle)
function toggleArticleStatus(id, currentStatus) {
  const newStatus = (currentStatus === 'draft') ? 'published' : 'draft';
  const actionText = (newStatus === 'published') ? 'ဝဘ်ဆိုက်ပေါ်တွင် ပြန်လည်ပြသ' : 'ဝယ်သူများမမြင်ရအောင် ဝှက်ထား';
  
  const dbRef = (typeof db !== 'undefined' && db.ref)
    ? db.ref('articles/' + id)
    : (typeof firebase !== 'undefined' && firebase.database)
      ? firebase.database().ref('articles/' + id)
      : (typeof database !== 'undefined' && database.ref)
        ? database.ref('articles/' + id)
        : null;

  if (!dbRef) {
    alert('Database ချိတ်ဆက်မှု မတွေ့ရှိပါ။');
    return;
  }

  dbRef.update({ status: newStatus, updatedAt: Date.now() })
    .then(() => {
      // appArticles cache ထဲတွင်လည်း ချက်ချင်း update ဖြစ်စေရန်
      if (typeof appArticles !== 'undefined' && Array.isArray(appArticles)) {
        const target = appArticles.find(a => a.id === id);
        if (target) target.status = newStatus;
      }
      if (typeof renderAdminArticleList === 'function') renderAdminArticleList();
    })
    .catch(err => {
      alert('အခြေအနေ ပြောင်းလဲမရပါ: ' + err.message);
    });
}

function filterAdminArticles() {
  const q = (document.getElementById('adminArticleSearchInput')?.value || '').toLowerCase().trim();
  const statusFilter = document.getElementById('adminArticleFilterType')?.value || 'all';

  const list = typeof appArticles !== 'undefined' ? appArticles : [];
  const filtered = list.filter(a => {
    const matchStatus = (statusFilter === 'all') || (statusFilter === 'draft' && a.status === 'draft') || (statusFilter === 'published' && a.status !== 'draft');
    const matchQuery = (a.title || '').toLowerCase().includes(q) ||
                       (a.category || '').toLowerCase().includes(q) ||
                       (a.relatedProduct || '').toLowerCase().includes(q);
    return matchStatus && (!q || matchQuery);
  });
  renderAdminArticleList(filtered);
}

// ၈။ Edit & Delete Article
function editArticle(id) {
  const art = (typeof appArticles !== 'undefined' ? appArticles : []).find(a => a.id === id);
  if (!art) return;
  document.getElementById('editArticleId').value = art.id;
  document.getElementById('artTitle').value = art.title || '';
  document.getElementById('artType').value = art.type || 'ဆောင်းပါးရှည် (Article)';
  document.getElementById('artCategory').value = art.category || '';
  document.getElementById('artStatus').value = art.status || 'published';
  document.getElementById('artCover').value = art.coverImage || '';
  document.getElementById('artDirectVideo').value = art.directVideo || '';
  document.getElementById('artRelatedProduct').value = art.relatedProduct || '';
  document.getElementById('artSummary').value = art.summary || '';
  document.getElementById('artContent').value = art.content || '';
  if (document.getElementById('articleIsPinned')) document.getElementById('articleIsPinned').checked = !!art.isPinned;

  const linksContainer = document.getElementById('articleLinksContainer');
  linksContainer.innerHTML = '';
  if (Array.isArray(art.socialLinks) && art.socialLinks.length > 0) {
    art.socialLinks.forEach(l => addArticleLinkRow(l.platform, l.url, l.label || ''));
  } else {
    addArticleLinkRow('youtube', '');
  }

  document.getElementById('saveArticleBtn').textContent = 'ဆောင်းပါး ပြင်ဆင်ချက် သိမ်းမည်';
  document.getElementById('articleTab').scrollIntoView({ behavior: 'smooth' });
}

async function deleteArticle(id) {
  if (confirm('ဤဆောင်းပါးကို အပြီးဖျက်ရန် သေချာပါသလား?')) {
    database.ref('articles/' + id).remove();
  }
}

// ၉။ Storefront Articles (ဝယ်သူများဘက်တွင် ပြသခြင်း - Draft များကို ဖျောက်ထားမည်)
function renderStorefrontArticles(filteredList = null) {
  const container = document.getElementById('storefrontArticleContainer');
  if (!container) return;

  let rawList = filteredList !== null ? filteredList : (typeof appArticles !== 'undefined' ? appArticles : []);
  rawList = rawList.filter(a => a && a.status !== 'draft');
  
  // 📌 Pin ချိတ်ထားသော သတင်းများကို ထိပ်ဆုံးရောက်အောင် စီတန်းခြင်း
  let list = [...rawList].sort((a, b) => {
    const aPin = a.isPinned ? 1 : 0;
    const bPin = b.isPinned ? 1 : 0;
    return bPin - aPin;
  });

  container.innerHTML = list.map(art => `
    <div onclick="openArticleModal('${art.id}')" style="background:#1a1e29; border:1px solid rgba(255,255,255,0.08); border-radius:10px; overflow:hidden; cursor:pointer; margin-bottom:12px; transition:transform 0.15s ease;">
      ${art.coverImage ? `<img src="${art.coverImage}" style="width:100%; height:150px; object-fit:cover;" loading="lazy">` : ''}
      <div style="padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <div style="display:flex; align-items:center; gap:6px;">
                  ${art.isPinned ? `<span style="background:linear-gradient(135deg, #f59e0b, #d97706); color:#000; font-size:10px; font-weight:700; padding:2px 8px; border-radius:12px; display:inline-flex; align-items:center; gap:3px;"><i class="fas fa-thumbtack"></i> PINNED</span>` : ''}
                  <span style="font-size:11px; color:var(--gold,#d4af37); background:rgba(212,175,55,0.1); padding:2px 6px; border-radius:4px;">${art.category || ''}</span>
                </div>
                <span style="font-size:11px; color:#888;">${art.type || ''}</span>
              </div>
        <h4 style="margin:0 0 6px 0; color:#fff; font-size:14px; line-height:1.4;">${art.title}</h4>
        <p style="margin:0; font-size:12px; color:#aaa; line-height:1.5;">${art.summary || (art.content ? art.content.slice(0, 80) + '...' : '')}</p>
      </div>
    </div>
  `).join('');
}

function filterStorefrontArticles() {
  const query = (document.getElementById('articleSearchInput')?.value || '').toLowerCase().trim();
  if (!query) { renderStorefrontArticles(); return; }
  const filtered = (typeof appArticles !== 'undefined' ? appArticles : []).filter(art => {
    return (art.title || '').toLowerCase().includes(query) ||
           (art.category || '').toLowerCase().includes(query) ||
           (art.summary || '').toLowerCase().includes(query) ||
           (art.content || '').toLowerCase().includes(query);
  });
  renderStorefrontArticles(filtered);
}

// ၁၀။ ဝယ်သူများ ဆောင်းပါးဖတ်ရှုမည့် Modal
function openArticleModal(id) {
  const art = (typeof appArticles !== 'undefined' ? appArticles : []).find(a => a.id === id);
  if (!art) return;

  window.history.pushState({ articleId: id }, '', '?article=' + id);
  document.title = `${art.title} | Tolimoli Myanmar`;

  let linksHtml = '';
  if (Array.isArray(art.socialLinks) && art.socialLinks.length > 0) {
    linksHtml = '<div style="display:flex; flex-direction:column; gap:10px; margin:16px 0;">' + 
      art.socialLinks.map(l => {
        let icon = 'fa-link';
        let bg = '#2563eb';
        if (l.platform === 'youtube') { icon = 'fa-youtube'; bg = '#dc2626'; }
        if (l.platform === 'facebook') { icon = 'fa-facebook'; bg = '#1877f2'; }
        if (l.platform === 'tiktok') { icon = 'fa-tiktok'; bg = '#000000'; }
        if (l.platform === 'telegram') { icon = 'fa-telegram'; bg = '#0088cc'; }

        return `
          <div style="background:#151821; border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:10px 14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div style="font-size:13px; color:#fff; font-weight:500;">
              ${l.label ? `<i class="fas fa-play-circle" style="color:var(--gold,#d4af37); margin-right:6px;"></i> ${l.label}` : `<i class="fas fa-external-link-alt" style="margin-right:6px;"></i> ${l.platform.toUpperCase()}`}
            </div>
            <a href="${l.url}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:6px; background:${bg}; color:#fff; text-decoration:none; padding:6px 14px; border-radius:20px; font-size:12px; font-weight:600;">
              <i class="fab ${icon}"></i> <span>ကြည့်ရှုရန်</span>
            </a>
          </div>
        `;
      }).join('') + '</div>';
  }

  let relatedHtml = '';
  if (art.relatedProduct) {
    relatedHtml = `
      <div style="margin-top:20px; background:#10131a; border:1px solid var(--gold,#d4af37); border-radius:8px; padding:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <div style="font-size:11px; color:var(--gold,#d4af37);">ဤဆောင်းပါးတွင် ပါဝင်သောပစ္စည်း</div>
          <div style="font-size:13px; font-weight:600; color:#fff;">SKU / အမည်: ${art.relatedProduct}</div>
        </div>
        <button type="button" onclick="goToRelatedProduct('${art.relatedProduct}')" style="display:inline-block; margin-top:8px; padding:8px 16px; background:linear-gradient(135deg, #d4af37, #aa820a); color:#000; font-weight:bold; font-size:12px; border:none; border-radius:6px; cursor:pointer;">
          ပစ္စည်းအား ကြည့်ရှု့ဝယ်ယူရန်
        </button>
      </div>
    `;
  }

  // Helloဆရာဝန် ပုံစံအတိုင်း ခေါင်းစဉ်ကို အပေါ်ဆုံးထားပြီး စာသား/ပုံ/ဗီဒီယိုများ အစဉ်လိုက် ပြသခြင်း
  let formattedContent = (art.content || '').replace(/\n/g, '<br>');

  const articleShareUrl = window.location.origin + window.location.pathname + '?article=' + art.id;
  const encodedUrl = encodeURIComponent(articleShareUrl);
  const encodedTitle = encodeURIComponent(art.title || 'Tolimoli Myanmar ဆောင်းပါး');

  let bodyHtml = `
    <!-- Floating / Sticky ထင်ရှားသည့် X ပိတ်ခလုတ် -->
    <div style="position:sticky; top:0; z-index:99; display:flex; justify-content:flex-end; padding:6px 0; margin-bottom:4px; pointer-events:none;">
      <button type="button" onclick="closeArticleModal()" style="pointer-events:auto; background:#dc2626; color:#ffffff; border:2px solid #ffffff; width:36px; height:36px; border-radius:50%; font-size:18px; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 12px rgba(0,0,0,0.5); transition:transform 0.2s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'" title="ပိတ်မည်">
        ✕
      </button>
    </div>

    <div style="max-width:760px; margin:0 auto; padding:0 4px 16px 4px;">
      <!-- Category & Date Badge -->
      <div style="display:flex; gap:8px; align-items:center; margin-bottom:10px; font-size:12px; color:var(--gold,#d4af37);">
        <span style="background:rgba(212,175,55,0.15); padding:3px 10px; border-radius:12px;"><i class="fas fa-tag"></i> ${art.category || art.type || 'ဗဟုသုတ'}</span>
        ${art.createdAt ? `<span>•</span><span><i class="far fa-calendar-alt"></i> ${art.createdAt}</span>` : ''}
      </div>

      <!-- ဆောင်းပါး ခေါင်းစဉ် (Title) -->
      <h1 style="font-size:22px; font-weight:700; line-height:1.45; color:#fff; margin:0 0 14px 0;">${art.title || ''}</h1>

      <!-- Social Media Share Bar -->
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:18px; padding:10px 14px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:10px;">
        <span style="font-size:12px; color:#aaa; margin-right:4px;"><i class="fas fa-share-alt"></i> မျှဝေရန်:</span>
        
        <!-- Native Share (ဖုန်းသုံးသူများအတွက် App အကုန်ဖြင့် share ရန်) -->
        <button type="button" onclick="shareArticleNative('${art.title ? art.title.replace(/'/g, "\\'") : ''}', '${articleShareUrl}')" style="background:#2563eb; color:#fff; border:none; padding:5px 10px; border-radius:6px; font-size:11px; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
          <i class="fas fa-share"></i> Share
        </button>

        <!-- Facebook Share -->
        <a href="https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}" target="_blank" rel="noopener noreferrer" style="background:#1877f2; color:#fff; text-decoration:none; padding:5px 10px; border-radius:6px; font-size:11px; display:inline-flex; align-items:center; gap:4px;">
          <i class="fab fa-facebook"></i> Facebook
        </a>

        <!-- Telegram Share -->
        <a href="https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}" target="_blank" rel="noopener noreferrer" style="background:#0088cc; color:#fff; text-decoration:none; padding:5px 10px; border-radius:6px; font-size:11px; display:inline-flex; align-items:center; gap:4px;">
          <i class="fab fa-telegram-plane"></i> Telegram
        </a>

        <!-- Viber Share -->
        <a href="viber://forward?text=${encodedTitle}%20${encodedUrl}" target="_blank" rel="noopener noreferrer" style="background:#7360f2; color:#fff; text-decoration:none; padding:5px 10px; border-radius:6px; font-size:11px; display:inline-flex; align-items:center; gap:4px;">
          <i class="fab fa-viber"></i> Viber
        </a>

        <!-- Copy Link -->
        <button type="button" onclick="copyArticleLink('${articleShareUrl}', this)" style="background:#334155; color:#cbd5e1; border:none; padding:5px 10px; border-radius:6px; font-size:11px; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
          <i class="fas fa-copy"></i> <span>Copy Link</span>
        </button>
      </div>
      
      <!-- မျက်နှာဖုံးပုံ (Cover Image) -->
      ${art.coverImage ? `<div style="margin-bottom:18px; text-align:center;"><img src="${art.coverImage}" style="width:100%; max-height:380px; object-fit:cover; border-radius:10px; box-shadow:0 4px 14px rgba(0,0,0,0.4);" / loading="lazy" decoding="async"></div>` : ''}

      <!-- Direct Video (ရှိခဲ့လျှင်) -->
      ${art.directVideo ? `<div style="margin-bottom:18px; border-radius:10px; overflow:hidden;"><video src="${art.directVideo}" controls style="width:100%; max-height:380px; background:#000;"></video></div>` : ''}

      <!-- စာပိုဒ်ကြားထဲတွင် ပုံ/ဗီဒီယိုများ ညှပ်ထည့်ထားသော ဆောင်းပါး အပြည့်အစုံ -->
    <div style="font-size:14.5px; line-height:1.85; color:#e2e8f0; margin-top:18px; word-break:break-word;">
      ${formattedContent}
    </div>

    <!-- Telegram, Youtube အစရှိသည့် Social Media Link ခလုတ်များ -->
    ${linksHtml}

      <!-- ဆက်စပ်ပစ္စည်း (Related Product) -->
      ${relatedHtml}
    </div>
  `;

  document.getElementById('articleModalBody').innerHTML = bodyHtml;
  document.getElementById('articleDetailModal').style.display = 'block';
  document.body.style.overflow = 'hidden';
}

function closeArticleModal() {
  const modal = document.getElementById('articleDetailModal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = 'auto';
  window.history.pushState({}, '', window.location.pathname);
  document.title = 'Tolimoli Myanmar';
}
function goToRelatedProduct(sku) {
  // ၁။ ဆောင်းပါးနှင့် စာရင်း Modal နှစ်ခုစလုံးကို အပြီးပိတ်ပါ
  closeArticleModal();
  if (typeof closeKnowledgeListModal === 'function') closeKnowledgeListModal();
  
  const km = document.getElementById('knowledgeListModal');
  if (km) km.style.display = 'none';
  
  const dm = document.getElementById('articleDetailModal');
  if (dm) dm.style.display = 'none';

  document.body.style.overflow = 'auto';

  if (!sku) return;

  // ၂။ Search Box တွင် SKU ထည့်ပြီး ပစ္စည်းဆီသို့ Scroll ဆင်းပါ
  setTimeout(() => {
    const searchInput = document.getElementById('searchInput') || 
                        document.querySelector('input[type=search]') || 
                        document.querySelector('input[placeholder*="ရှာဖွေ"]');
    
    if (searchInput) {
      searchInput.value = sku;
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    if (typeof filterProducts === 'function') {
      filterProducts(sku);
    }

    const targetSec = document.getElementById('productsSection') || 
                      document.getElementById('products') || 
                      document.querySelector('.products-grid') || 
                      searchInput;
                      
    if (targetSec) {
      targetSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, 250);
}
// Native Web Share (ဖုန်းများတွင် Messenger, Viber, etc. အကုန်ဖြင့် share ရန်)
function shareArticleNative(title, url) {
  if (navigator.share) {
    navigator.share({
      title: title || 'Tolimoli Myanmar ဆောင်းပါး',
      url: url
    }).catch(() => {});
  } else {
    navigator.clipboard.writeText(url).then(() => {
      alert('ဆောင်းပါး Link ကို ကူးယူပြီးပါပြီခင်ဗျာ!');
    });
  }
}

// Copy Link ခလုတ်
function copyArticleLink(url, btn) {
  navigator.clipboard.writeText(url).then(() => {
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-check" style="color:#22c55e;"></i> Copied!';
    setTimeout(() => {
      btn.innerHTML = originalText;
    }, 2000);
  }).catch(() => {
    prompt('Link ကို Copy ကူးယူပါ-', url);
  });
}

function checkUrlForArticle() {
  const params = new URLSearchParams(window.location.search);
  const articleId = params.get('article');
  if (articleId) {
    openArticleModal(articleId);
  }
}

// === Extracted from script [12] ===
(function() {
  let modalStack = [];
  let isBackTriggered = false;

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
  }

  const observer = new MutationObserver(() => {
    const allModals = Array.from(document.querySelectorAll('.modal-overlay, .modal, [id*="Modal"]'));
    const currentlyOpen = allModals.filter(m => isVisible(m));

    if (currentlyOpen.length > modalStack.length && !isBackTriggered) {
      const newlyOpened = currentlyOpen.filter(m => !modalStack.includes(m));
      newlyOpened.forEach(m => {
        history.pushState({ isModal: true }, '');
        modalStack.push(m);
      });
    } else if (currentlyOpen.length < modalStack.length && !isBackTriggered) {
      modalStack = modalStack.filter(m => isVisible(m));
    }
  });

  observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['style', 'class'] });

  window.addEventListener('popstate', function() {
    if (modalStack.length > 0) {
      isBackTriggered = true;
      const topModal = modalStack.pop();
      
      const closeBtn = topModal.querySelector('.close-modal, .close-btn, button[onclick*="close"], button[onclick*="Close"]') ||
                       Array.from(topModal.querySelectorAll('button, span')).find(b => b.innerText.trim() === '×' || b.textContent.trim() === '✕');
      
      if (closeBtn) {
        closeBtn.click();
      } else {
        topModal.style.display = 'none';
        document.body.style.overflow = 'auto';
      }

      setTimeout(() => { isBackTriggered = false; }, 150);
    }
  });
})();

// ==========================================
// OFFICIAL PAYMENT ACCOUNTS CONFIGURATION
// ==========================================
const PAYMENT_ACCOUNTS = {
  kpay: {
    title: "KBZPay",
    name: "Ma Win Win Myint",
    account: "09768124433",
    qr: "/kpay-qr.jpg?v=2",
    theme: "#0284c7"
  },
  wave: {
    title: "WavePay",
    name: "Nu Nu Htwe",
    account: "09768124433",
    qr: "/wave-qr.jpg?v=2",
    theme: "#eab308"
  },
  cbpay: {
    title: "CB Pay",
    name: "U MYO MIN THU",
    account: "09421334455",
    qr: "/cbpay-qr.jpg?v=2",
    theme: "#0284c7"
  },
  ayapay: {
    title: "AYA Pay",
    name: "MYO MIN THU",
    account: "09421334455",
    qr: "/ayapay-qr.jpg?v=2",
    theme: "#ef4444"
  },
  uabpay: {
    title: "UAB Pay",
    name: "Myo Min Thu",
    account: "09444744493",
    qr: "/uabpay-qr.jpg?v=2",
    theme: "#8b5cf6"
  }
};

let currentPaymentMethod = 'kpay';
let selectedBankType = 'cbpay';

// မြို့နယ်/ဂိတ် ရွေးလိုက်သည့်အခါ Deli Card ပြသခြင်းနှင့် COD/Prepaid ထိန်းချုပ်ခြင်း
window.updateSelectedDeliveryUI = function(selectedTown, comp) {
  const container = document.getElementById('selectedDeliInfoBadge');
  if (!container) return;

  if (!selectedTown || !comp) {
    container.style.display = 'none';
    return;
  }

  const codAllowed = selectedTown.cod === true;

  container.style.display = 'block';
  container.innerHTML = `
    <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid #0284c7; border-radius: 6px; padding: 10px 12px; margin-top: 6px; font-size: 11.5px; line-height: 1.5;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 6px; margin-bottom: 6px;">
        <span style="color: #38bdf8; font-weight: 600;">🚚 ${comp.name || 'ပို့ဆောင်ရေး'}</span>
        <button type="button" onclick="resetDeliverySelection()" style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); color: #f87171; padding: 2px 7px; border-radius: 4px; font-size: 10.5px; cursor: pointer;">Deli ပြန်ရွေးမည်</button>
      </div>
      <div style="display: flex; justify-content: space-between; color: #cbd5e1;">
        <span>⏱️ ကြာချိန်- <strong style="color: #f8fafc;">${selectedTown.duration || comp.days || '2-3 ရက်'}</strong></span>
        <span>💵 ပို့ဆောင်ခ- <strong style="color: #38bdf8;">${Number(selectedTown.fee).toLocaleString()} Ks</strong></span>
      </div>
      <div style="margin-top: 4px; font-size: 11px;">
        ငွေပေးချေမှု- ${codAllowed 
          ? '<span style="color: #10b981; font-weight: 600;">COD (ပစ္စည်းရောက်မှငွေချေ) ရရှိပါသည်</span>' 
          : '<span style="color: #f59e0b; font-weight: 600;">⚠️ ငွေကြိုလွှဲ (Prepaid) သီးသန့် ဖြစ်ပါသည်</span>'}
      </div>
    </div>
  `;

  // COD Button ကို ကားဂိတ်ချ/Prepaid သီးသန့် ဖြစ်ပါက ပိတ်ပြီး KPay သို့ အလိုအလျောက် ရွှေ့ပေးခြင်း
  const codBtn = document.getElementById('payMethod_cod');
  if (codBtn) {
    if (!codAllowed) {
      codBtn.style.opacity = '0.35';
      codBtn.style.pointerEvents = 'none';
      if (currentPaymentMethod === 'cod') {
        selectPaymentMethod('kpay');
      }
    } else {
      codBtn.style.opacity = '1';
      codBtn.style.pointerEvents = 'auto';
    }
  }
};

// Payment Method ရွေးချယ်မှု ပြောင်းလဲသည့် Function
window.selectPaymentMethod = function(method) {
    const mLow = String(method).toLowerCase();
    let formattedMethod = 'KBZPay';
    if (mLow === 'cod') formattedMethod = 'COD';
    else if (mLow.includes('wave')) formattedMethod = 'WavePay';
    else if (mLow === 'banking') {
      formattedMethod = (PAYMENT_ACCOUNTS[selectedBankType] && PAYMENT_ACCOUNTS[selectedBankType].title) || 'Banking';
    }
    window.selectedPaymentMethod = formattedMethod;
    window.currentPaymentMethod = formattedMethod;
    currentPaymentMethod = method;

  // Active Button Highlight
  ['kpay', 'wave', 'banking', 'cod'].forEach(m => {
    const el = document.getElementById(`payMethod_${m}`);
    if (el) {
      if (m === method) {
        el.style.borderColor = '#eab308';
        el.style.boxShadow = '0 0 10px rgba(234, 179, 8, 0.3)';
      } else {
        el.style.borderColor = 'rgba(255, 255, 255, 0.1)';
        el.style.boxShadow = 'none';
      }
    }
  });

  const qrBox = document.getElementById('paymentQrContainer');
  if (!qrBox) return;

  if (method === 'cod') {
    qrBox.style.display = 'none';
    return;
  }

  qrBox.style.display = 'block';
  renderQrBoxContent();
};

// Banking အတွက် Sub-Bank ရွေးချယ်ခြင်း
window.selectBankSubOption = function(bankKey) {
  selectedBankType = bankKey;
  if (PAYMENT_ACCOUNTS[bankKey]) {
    window.selectedPaymentMethod = PAYMENT_ACCOUNTS[bankKey].title;
    window.currentPaymentMethod = PAYMENT_ACCOUNTS[bankKey].title;
  }
  renderQrBoxContent();
};

// QR Container အတွင်းပိုင်းကို ၀.၁ စက္ကန့်အတွင်း Instant ထုတ်ပေးခြင်း
function renderQrBoxContent() {
  const qrBox = document.getElementById('paymentQrContainer');
  if (!qrBox) return;

  let activeData = null;
  let bankSelectorHtml = '';

  if (currentPaymentMethod === 'banking') {
    activeData = PAYMENT_ACCOUNTS[selectedBankType] || PAYMENT_ACCOUNTS.cbpay;
    bankSelectorHtml = `
      <div style="display: flex; gap: 6px; justify-content: center; margin-bottom: 10px;">
        <button type="button" onclick="selectBankSubOption('cbpay')" style="padding: 4px 10px; font-size: 11px; border-radius: 4px; cursor: pointer; border: 1px solid #0284c7; background: ${selectedBankType === 'cbpay' ? '#0284c7' : 'rgba(2,132,199,0.1)'}; color: #fff;">CB Pay</button>
        <button type="button" onclick="selectBankSubOption('ayapay')" style="padding: 4px 10px; font-size: 11px; border-radius: 4px; cursor: pointer; border: 1px solid #ef4444; background: ${selectedBankType === 'ayapay' ? '#ef4444' : 'rgba(239,68,68,0.1)'}; color: #fff;">AYA Pay</button>
        <button type="button" onclick="selectBankSubOption('uabpay')" style="padding: 4px 10px; font-size: 11px; border-radius: 4px; cursor: pointer; border: 1px solid #8b5cf6; background: ${selectedBankType === 'uabpay' ? '#8b5cf6' : 'rgba(139,92,246,0.1)'}; color: #fff;">UAB Pay</button>
      </div>
    `;
  } else {
    activeData = PAYMENT_ACCOUNTS[currentPaymentMethod];
  }

  if (!activeData) return;

  // လက်ရှိ စုစုပေါင်း ကျသင့်ငွေ (Total Amount) ရယူခြင်း
  const totalAmount = window.currentCheckoutTotalAmount || 0;

  qrBox.innerHTML = `
    <div style="background: rgba(15, 23, 42, 0.95); border: 1px solid #334155; border-radius: 8px; padding: 14px; margin-top: 12px; text-align: center;">
      ${bankSelectorHtml}
      
      <div style="font-size: 12px; color: #94a3b8; margin-bottom: 6px;">ငွေလွှဲပေးချေရန် QR Scan ဖတ်ပါ</div>
      
     <!-- Instant Local QR Image -->
      <div style="display: inline-block; background: #fff; padding: 8px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
        <img src="${activeData.qr}" alt="${activeData.title} QR" loading="eager" crossorigin="anonymous" onerror="this.onerror=null; this.src='${activeData.qr.split('?')[0]}';" style="width: 175px; height: 175px; object-fit: contain; display: block; border-radius: 4px;">
      </div>

      <!-- Account Info & Copy -->
      <div style="margin-top: 10px;">
        <div style="font-weight: 600; color: #f8fafc; font-size: 13px;">${activeData.name}</div>
        <div style="display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 4px;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 6px;">
          <span style="color: #38bdf8; font-weight: 700; font-size: 15px; letter-spacing: 0.8px;">${activeData.account}</span>
          <button type="button" onclick="copyTextToClipboard('${activeData.account}', this, 'ဖုန်းနံပါတ် ကူးယူပြီးပါပြီ')" style="background: linear-gradient(135deg, #0284c7, #0369a1); border: 1px solid #38bdf8; color: #ffffff; font-weight: 600; font-size: 12px; padding: 5px 12px; border-radius: 6px; cursor: pointer; box-shadow: 0 2px 6px rgba(2, 132, 199, 0.4); display: inline-flex; align-items: center; gap: 4px; transition: all 0.2s ease;">
            <i class="fas fa-copy" style="font-size: 11px;"></i> Copy
          </button>
        </div>
        </div>
      </div>

      <!-- Payable Amount Highlight & Copy -->
      ${totalAmount > 0 ? `
        <div style="margin-top: 10px; background: rgba(234, 179, 8, 0.1); border: 1px dashed #eab308; border-radius: 6px; padding: 6px 10px; display: inline-flex; align-items: center; gap: 8px;">
          <span style="font-size: 11.5px; color: #fde047;">လွှဲရမည့်ငွေ- <strong style="font-size: 13px;">${totalAmount.toLocaleString()} MMK</strong></span>
          <button type="button" onclick="copyTextToClipboard('${totalAmount}', this, 'ငွေပမာဏ Copy ကူးပြီးပါပြီ')" style="background: #eab308; border: none; color: #000; font-weight: 600; font-size: 10px; padding: 2px 6px; border-radius: 3px; cursor: pointer;">Copy ငွေပမာဏ</button>
        </div>
      ` : ''}
    </div>
  `;
}

// Reliable Mobile Touch Copy Function with Visual Feedback
// Reliable Mobile Touch Copy Function with 5-Second Visual Feedback
window.copyTextToClipboard = function(text, btnElement, successMsg) {
  if (!text) return;

  const performFeedback = () => {
    if (btnElement && btnElement.innerHTML !== undefined) {
      // မူလဒီဇိုင်းများကို မှတ်သားထားခြင်း
      const originalHtml = btnElement.innerHTML;
      const originalBg = btnElement.style.background;
      const originalBorder = btnElement.style.border;
      const originalBorderColor = btnElement.style.borderColor;
      const originalColor = btnElement.style.color;

      // အစိမ်းရောင်နှင့် ✓ Copied သို့ ပြောင်းလဲခြင်း
      btnElement.innerHTML = '✓ Copied';
      btnElement.style.background = '#10b981';
      btnElement.style.borderColor = '#10b981';
      btnElement.style.color = '#ffffff';

      // ၅ စက္ကန့် (5000ms) အကြာတွင် မူလအခြေအနေသို့ ပြန်ထားခြင်း
      setTimeout(() => {
        btnElement.innerHTML = originalHtml;
        btnElement.style.background = originalBg;
        btnElement.style.border = originalBorder;
        btnElement.style.borderColor = originalBorderColor;
        btnElement.style.color = originalColor;
      }, 5000);
    }

    const msg = typeof btnElement === 'string' ? btnElement : (successMsg || 'Copy ကူးပြီးပါပြီခင်ဗျာ');
    if (typeof showToast === 'function') {
      showToast(msg);
    }
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(String(text)).then(performFeedback).catch(() => {
      fallbackCopyText(text, performFeedback);
    });
  } else {
    fallbackCopyText(text, performFeedback);
  }
};

function fallbackCopyText(text, callback) {
  const textArea = document.createElement("textarea");
  textArea.value = String(text);
  textArea.setAttribute("readonly", "");
  textArea.style.position = "absolute";
  textArea.style.left = "-9999px";
  textArea.style.top = (window.pageYOffset || document.documentElement.scrollTop) + "px";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  textArea.setSelectionRange(0, 99999);

  try {
    const successful = document.execCommand('copy');
    if (successful && callback) {
      callback();
    } else if (!successful) {
      prompt("ကျေးဇူးပြု၍ လက်ဖြင့် Copy ကူးပါ-", text);
    }
  } catch (err) {
    prompt("ကျေးဇူးပြု၍ လက်ဖြင့် Copy ကူးပါ-", text);
  }
  document.body.removeChild(textArea);
}
// Deli စနစ် ပြန်လည်ရွေးချယ်ရန် Reset Function
window.resetDeliverySelection = function() {
  const townInput = document.getElementById('custTownshipInput');
  if (townInput) {
    townInput.value = '';
    townInput.focus();
  }
  const badge = document.getElementById('selectedDeliInfoBadge');
  if (badge) badge.style.display = 'none';

  const codBtn = document.getElementById('payMethod_cod');
  if (codBtn) {
    codBtn.style.opacity = '1';
    codBtn.style.pointerEvents = 'auto';
  }
};
/* ========================================================
   👑 SECURE BACKEND-VERIFIED ADMIN CONTROLLER
   ======================================================== */
var currentEnteredPin = "";
var adminLogoClickCount = 0;
var adminLogoClickTimer = null;

window.openAdminPrompt = function() {
  adminLogoClickCount++;
  clearTimeout(adminLogoClickTimer);
  adminLogoClickTimer = setTimeout(function() { 
    adminLogoClickCount = 0; 
  }, 1200);

  if (adminLogoClickCount >= 3) {
    adminLogoClickCount = 0;
    openAdminPinModalDirect();
  }
};

function openAdminPinModalDirect() {
  currentEnteredPin = "";
  updatePinDotsUI();
  
  var pinModal = document.getElementById('customAdminPinModal');
  if (pinModal) {
    document.body.appendChild(pinModal);
    pinModal.classList.add('active');
    pinModal.style.cssText = "display: flex !important; position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 2147483647 !important; background: rgba(0,0,0,0.88) !important; align-items: center !important; justify-content: center !important; opacity: 1 !important; visibility: visible !important;";
  }
}

function closeAdminPinModalDirect() {
  var pinModal = document.getElementById('customAdminPinModal');
  if (pinModal) {
    pinModal.classList.remove('active');
    pinModal.style.setProperty('display', 'none', 'important');
  }
}

window.pressPinDigit = function(digit) {
  if (currentEnteredPin.length < 4) {
    currentEnteredPin += digit;
    updatePinDotsUI();
    if (currentEnteredPin.length === 4) {
      setTimeout(verifyAdminPinNow, 200);
    }
  }
};

window.deleteLastPinDigit = function() {
  if (currentEnteredPin.length > 0) {
    currentEnteredPin = currentEnteredPin.slice(0, -1);
    updatePinDotsUI();
  }
};

window.clearPinDigits = function() {
  currentEnteredPin = "";
  updatePinDotsUI();
};

function updatePinDotsUI() {
  for (var i = 0; i < 4; i++) {
    var dot = document.getElementById('pDot_' + i);
    if (dot) {
      if (i < currentEnteredPin.length) {
        dot.style.background = "#d4af37";
        dot.style.boxShadow = "0 0 10px #d4af37";
      } else {
        dot.style.background = "transparent";
        dot.style.boxShadow = "none";
      }
    }
  }
}
// Admin PIN Modal ပွင့်နေစဉ် Keyboard မှ တိုက်ရိုက်ရိုက်ထည့်နိုင်ရန်
document.addEventListener('keydown', function(e) {
  const pinModal = document.getElementById('customAdminPinModal');
  if (!pinModal) return;
  const isOpen = pinModal.classList.contains('active') || getComputedStyle(pinModal).display !== 'none';
  if (!isOpen) return;

  if (e.key >= '0' && e.key <= '9') {
    e.preventDefault();
    if (typeof pressPinDigit === 'function') pressPinDigit(e.key);
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    if (typeof deleteLastPinDigit === 'function') deleteLastPinDigit();
  } else if (e.key === 'Delete' || e.key === 'c' || e.key === 'C') {
    e.preventDefault();
    if (typeof clearPinDigits === 'function') clearPinDigits();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    if (typeof closeModal === 'function') closeModal('customAdminPinModal');
  }
});

// 🛡️ PIN ကို Browser တွင် မစစ်တော့ဘဲ Backend API သို့ ပို့၍ စစ်ဆေးခြင်း
async function verifyAdminPinNow() {
  var entered = String(currentEnteredPin).trim();
  
  try {
    const res = await fetch('/api/admin-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: entered })
    });
    const result = await res.json();

    if (result.success) {
      sessionStorage.setItem('admin_auth_token', result.token);
      localStorage.setItem('tm_admin_pin', entered);
      closeAdminPinModalDirect();
      clearPinDigits();
      forceOpenAdminDashboard();
    } else {
      alert("⚠️ PIN နံပါတ် မှားယွင်းနေပါသည်!");
      clearPinDigits();
    }
  } catch (err) {
    alert("စစ်ဆေးမှု မအောင်မြင်ပါ- " + err.message);
    clearPinDigits();
  }
}

window.ensureAdminScriptLoaded = function(silent) {
  if (window.__adminScriptLoaded) return Promise.resolve();
  if (window.__adminScriptPromise) return window.__adminScriptPromise;
  if (!silent && typeof showToast === 'function') showToast('⏳ Admin Dashboard ဖွင့်နေပါသည်...', 'info');
  window.__adminScriptPromise = new Promise(function(resolve, reject) {
    var s = document.createElement('script');
    s.src = '/js/admin.js?v=20261211m';
    s.onload = function() {
      window.__adminScriptLoaded = true;
      resolve();
    };
    s.onerror = function() {
      window.__adminScriptPromise = null;
      reject(new Error('Admin module load failed'));
    };
    document.head.appendChild(s);
  });
  return window.__adminScriptPromise;
};

// Preload admin.js silently in background so Admin Dashboard opens instantaneously
window.addEventListener('load', function() {
  setTimeout(function() {
    if (typeof window.ensureAdminScriptLoaded === 'function') {
      window.ensureAdminScriptLoaded(true).catch(function() {});
    }
  }, 2500);
});

async function forceOpenAdminDashboard() {
  if (!sessionStorage.getItem('admin_auth_token')) {
    alert("Admin အဖြစ် ဝင်ရောက်ခွင့် မရှိပါ!");
    return;
  }
  if (!window.__adminScriptLoaded) {
    window.ensureAdminScriptLoaded().then(function() {
      forceOpenAdminDashboard();
    }).catch(function() {
      alert("Admin Dashboard ဖွင့်၍မရပါ။ အင်တာနက်လိုင်း ပြန်စစ်ဆေးပေးပါ။");
    });
    return;
  }
  if (!sessionStorage.getItem('admin_auth_token')) {
    alert("Admin အဖြစ် ဝင်ရောက်ခွင့် မရှိပါ");
    return;
  }

  var adminEl = document.getElementById('adminModal');
  if (adminEl) {
    document.body.appendChild(adminEl);
    adminEl.classList.add('active');
    adminEl.style.cssText = "display: flex !important; position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 2147483647 !important; background: rgba(0,0,0,0.92) !important; align-items: center !important; justify-content: center !important; opacity: 1 !important; visibility: visible !important;";

    var content = adminEl.querySelector('.modal-content') || adminEl.querySelector('.admin-modal-content');
    if (content) {
      content.style.cssText = "display: block !important; width: 95% !important; max-width: 950px !important; max-height: 90vh !important; overflow-y: auto !important; z-index: 2147483647 !important; background: #18132d !important;";
    }

    document.querySelectorAll('.admin-tab').forEach(function(t) {
      t.classList.remove('active');
      t.style.setProperty('display', 'none', 'important');
    });
    var prodTab = document.getElementById('productsTab');
    if (prodTab) {
      prodTab.classList.add('active');
      prodTab.style.cssText = "display: flex !important; flex-direction: column !important;";
    }
    document.querySelectorAll('.admin-nav-btn').forEach(function(b) {
      b.classList.remove('active');
    });
    var firstBtn = document.querySelector('.admin-nav-btn');
    if (firstBtn) firstBtn.classList.add('active');

    try {
      if ((!Array.isArray(orders) || orders.length === 0)) {
        var cachedOrders = JSON.parse(localStorage.getItem('tm_orders') || '[]');
        if (Array.isArray(cachedOrders) && cachedOrders.length > 0) orders = cachedOrders;
      }
    } catch (e) {}
    try { if (typeof renderAdminProducts === 'function') renderAdminProducts(); } catch (e) {}
    try { if (typeof renderAdminOrders === 'function') renderAdminOrders(); } catch (e) {}
    try { if (typeof renderAdminCustomers === 'function') renderAdminCustomers(); } catch (e) {}
    try { if (typeof renderStockTable === 'function') renderStockTable(); } catch (e) {}
    try { if (typeof renderAdminCategoryChips === 'function') renderAdminCategoryChips(); } catch (e) {}
    try { if (typeof renderAnalytics === 'function') renderAnalytics(); } catch (e) {}
    try { if (typeof fetchAdminOrdersWithPin === 'function') fetchAdminOrdersWithPin(); } catch (e) {}
    try {
      if (typeof fbDb !== 'undefined' && !window._tmAdminOrdersLiveBound) {
        window._tmAdminOrdersLiveBound = true;
        fbDb.ref('shop_orders').on('value', function(snap) {
          var val = snap.val();
          if (val) {
            var raw = Array.isArray(val) ? val : Object.values(val);
            orders = typeof deduplicateOrders === 'function' ? deduplicateOrders(raw) : raw;
            try { localStorage.setItem('tm_orders', JSON.stringify(orders)); } catch (e) {}
            if (typeof renderAdminOrders === 'function') renderAdminOrders();
            if (typeof renderAdminCustomers === 'function') renderAdminCustomers();
            if (typeof renderAnalytics === 'function') renderAnalytics();
          }
        });
      }
    } catch (e) {}
  }
}
// ============================================================
// MASTER CHECKOUT SYNC & AUTO-CLEAR GUARD (100% EXACT TOTAL)
// ============================================================
(function() {
  function forceExactCheckoutSync() {
    const subEl = document.getElementById('cartSubTotal');
    const discEl = document.getElementById('cartDiscountText');
    const feeEl = document.getElementById('cartDeliveryFeeText');
    const totalEl = document.getElementById('cartTotalPrice');
    if (!subEl || !totalEl) return;

    const subNum = Number(subEl.innerText.replace(/[^0-9]/g, '')) || 0;
    const discNum = discEl ? (Number(discEl.innerText.replace(/[^0-9]/g, '')) || 0) : 0;
    const feeNum = feeEl ? (Number(feeEl.innerText.replace(/[^0-9]/g, '')) || 0) : 0;

    const exactGrand = Math.max(0, subNum - discNum) + feeNum;
    const expectedText = exactGrand.toLocaleString() + ' MMK';

    if (totalEl.innerText !== expectedText) {
      totalEl.innerText = expectedText;
      window.currentCheckoutTotalAmount = exactGrand;
      if (typeof renderQrBoxContent === 'function') renderQrBoxContent();
    }
  }

  // စက္ကန့်ဝက်တိုင်း မျက်နှာပြင်ပေါ်က SubTotal - Discount + DeliFee ကို အမြဲ အတိအကျ ညှိပေးခြင်း
  setInterval(forceExactCheckoutSync, 400);

  // Page Refresh / Load လုပ်တိုင်း Form အကွက်အဟောင်းများကို ရှင်းလင်းခြင်း
  window.addEventListener('pageshow', () => {
    ['couponCodeInput', 'custName', 'custPhone', 'custAddress', 'custTownshipInput', 'custBusGate', 'custSpecialNote', 'slipTrxIdInput', 'slipFileInput'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.setAttribute('autocomplete', 'off');
        el.value = '';
      }
    });
    const couponNotice = document.getElementById('couponNotice');
    if (couponNotice) couponNotice.innerHTML = '';
    if (typeof currentAppliedDiscount !== 'undefined') currentAppliedDiscount = 0;
    window.currentAppliedDiscount = 0;
    if (typeof currentDeliveryFee !== 'undefined') currentDeliveryFee = 0;
    if (typeof renderCartUI === 'function') renderCartUI();
  });
})();
// =========================================================================
// TOLIMOLI ULTIMATE VIBER/TELEGRAM LIVE CHAT SUITE (ALL-IN-ONE)
// =========================================================================
(function initUltimateLiveChatSuite() {
  // ၁။ CSS Styles များ ထည့်သွင်းခြင်း
  const style = document.createElement('style');
  style.innerHTML = `
    .chat-msg-wrapper { display: flex; flex-direction: column; margin-bottom: 10px; position: relative; max-width: 85%; }
    .chat-msg-wrapper.user { align-self: flex-end; align-items: flex-end; }
    .chat-msg-wrapper.bot, .chat-msg-wrapper.admin { align-self: flex-start; align-items: flex-start; }
    .chat-bubble-msg { position: relative; padding: 8px 12px; border-radius: 14px; font-size: 13px; line-height: 1.45; word-break: break-word; box-shadow: 0 2px 6px rgba(0,0,0,0.2); }
    .chat-msg-wrapper.user .chat-bubble-msg { background: linear-gradient(135deg, #7c3aed, #6d28d9); color: #fff; border-bottom-right-radius: 4px; }
    .chat-msg-wrapper.bot .chat-bubble-msg, .chat-msg-wrapper.admin .chat-bubble-msg { background: #1e293b; color: #f8fafc; border: 1px solid rgba(255,255,255,0.08); border-bottom-left-radius: 4px; }
    
    /* Hover/Tap Action Bar (Reply, React, Edit, Unsend) */
    .msg-action-bar { display: none; gap: 6px; background: #0f172a; border: 1px solid rgba(253,224,71,0.3); padding: 3px 8px; border-radius: 20px; margin-top: 3px; font-size: 11px; z-index: 10; }
    .chat-msg-wrapper:hover .msg-action-bar, .chat-msg-wrapper.active-actions .msg-action-bar { display: flex; }
    .msg-action-btn { cursor: pointer; opacity: 0.85; transition: 0.15s; background: none; border: none; color: #e2e8f0; padding: 2px 4px; }
    .msg-action-btn:hover { opacity: 1; transform: scale(1.15); color: #fde047; }
    
    /* Reactions Pill */
    .msg-reactions-row { display: flex; flex-wrap: wrap; gap: 3px; margin-top: -6px; z-index: 5; }
    .msg-reaction-badge { background: #1e293b; border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; padding: 1px 6px; font-size: 11px; cursor: pointer; }
    
    /* Reply Preview Bar */
    #chatReplyPreviewBar { display: none; align-items: center; justify-content: space-between; background: #1e293b; border-left: 3px solid #fde047; padding: 6px 10px; font-size: 11.5px; color: #e2e8f0; border-radius: 6px; margin-bottom: 6px; }
    
    /* Typing Indicator */
    #chatTypingIndicator { display: none; font-size: 11px; color: #38bdf8; padding: 4px 12px; font-style: italic; }
    
    /* Admin Smart Toolbar */
    #adminChatSmartToolbar { display: flex; flex-wrap: wrap; gap: 5px; padding: 6px 8px; background: rgba(15,23,42,0.9); border-top: 1px solid rgba(255,255,255,0.1); }
    .smart-tool-chip { background: #1e293b; color: #fde047; border: 1px solid rgba(253,224,71,0.3); border-radius: 14px; padding: 4px 9px; font-size: 11px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
    .smart-tool-chip:hover { background: #fde047; color: #0f172a; }
    
    /* Customer Radar Box in Admin */
    #adminCustomerRadarBox { background: linear-gradient(90deg, #0f172a, #1e1b4b); border-bottom: 1px solid rgba(253,224,71,0.25); padding: 6px 10px; font-size: 11px; color: #cbd5e1; display: flex; justify-content: space-between; align-items: center; }
  `;
  document.head.appendChild(style);

  // State Variables
  window.activeChatReplyQuote = null;
  window.editingChatMessageKey = null;
  let mediaRecorder = null;
  let audioChunks = [];
  let isRecordingVoice = false;

  // ၂။ Read Receipts (`✓`, `✓✓`, `✓✓ Read`)
  window.updateMessageReadStatus = function(sessionId, readerRole = 'admin') {
    if (typeof fbDb === 'undefined' || !sessionId) return;
    fbDb.ref(`support_chats/${sessionId}/messages`).once('value', snap => {
      const val = snap.val();
      if (!val) return;
      Object.keys(val).forEach(mKey => {
        const m = val[mKey];
        if (readerRole === 'admin' && m.sender === 'user' && !m.isRead) {
          fbDb.ref(`support_chats/${sessionId}/messages/${mKey}`).update({ isRead: true, readAt: Date.now() });
        } else if (readerRole === 'user' && m.sender !== 'user' && !m.isRead) {
          fbDb.ref(`support_chats/${sessionId}/messages/${mKey}`).update({ isRead: true, readAt: Date.now() });
        }
      });
    });
  };

  // ၃။ Live Typing Indicator Sync
  window.broadcastTypingStatus = function(sessionId, role, isTyping) {
    if (typeof fbDb === 'undefined' || !sessionId) return;
    fbDb.ref(`support_chats/${sessionId}/typing/${role}`).set(isTyping ? Date.now() : null);
  };

  // ၄။ Reply Quote ရွေးချယ်ခြင်း & ပယ်ဖျက်ခြင်း
  window.setChatReplyQuote = function(msgKey, senderName, snippet) {
    window.activeChatReplyQuote = { key: msgKey, sender: senderName, text: snippet.slice(0, 80) };
    let bar = document.getElementById('chatReplyPreviewBar');
    const input = document.getElementById('liveChatUserInput') || document.querySelector('#liveChatModal input[type="text"]');
    if (!bar && input && input.parentElement) {
      bar = document.createElement('div');
      bar.id = 'chatReplyPreviewBar';
      input.parentElement.parentElement.insertBefore(bar, input.parentElement);
    }
    if (bar) {
      bar.style.display = 'flex';
      bar.innerHTML = `
        <div><strong style="color:#fde047;">↩ Replying to ${senderName}:</strong> <span>${window.activeChatReplyQuote.text}</span></div>
        <button type="button" onclick="clearChatReplyQuote()" style="background:none;border:none;color:#f87171;cursor:pointer;font-weight:bold;">✕</button>
      `;
    }
    if (input) input.focus();
  };

  window.clearChatReplyQuote = function() {
    window.activeChatReplyQuote = null;
    const bar = document.getElementById('chatReplyPreviewBar');
    if (bar) bar.style.display = 'none';
  };

  // ၅။ Emoji Reaction ထည့်ခြင်း
  window.toggleMessageReaction = function(sessionId, msgKey, emoji) {
    if (typeof fbDb === 'undefined' || !sessionId || !msgKey) return;
    const ref = fbDb.ref(`support_chats/${sessionId}/messages/${msgKey}/reactions/${emoji}`);
    ref.once('value', snap => {
      const cur = snap.val() || 0;
      ref.set(cur > 0 ? null : 1);
    });
  };

  // ၆။ Message Edit & Unsend
  window.unsendChatMessage = function(sessionId, msgKey) {
    if (!confirm('ဤစာတိုကို နှစ်ဖက်လုံးမှ ဖျက်ပစ်မှာ သေချာပါသလား?')) return;
    fbDb.ref(`support_chats/${sessionId}/messages/${msgKey}`).update({
      text: '🚫 ဤစာတိုကို ဖျက်လိုက်ပါပြီ (Unsent)',
      mediaUrl: '',
      isUnsent: true
    });
  };

  window.editChatMessage = function(sessionId, msgKey, oldText) {
    const input = document.getElementById('liveChatUserInput') || document.querySelector('#liveChatModal input[type="text"]');
    if (!input) return;

    window.editingChatMessageKey = { sessionId, msgKey };
    window.activeChatReplyQuote = null;

    input.value = oldText;
    input.focus();

    let bar = document.getElementById('chatReplyPreviewBar');
    if (!bar && input.parentElement) {
      bar = document.createElement('div');
      bar.id = 'chatReplyPreviewBar';
      input.parentElement.parentElement.insertBefore(bar, input.parentElement);
    }
    if (bar) {
      bar.style.display = 'flex';
      bar.innerHTML = `
        <div style="display:flex; align-items:center; gap:6px; overflow:hidden;">
          <span style="color:#fde047; font-weight:bold;">✏️ Editing:</span>
          <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; opacity:0.85;">${oldText}</span>
        </div>
        <button type="button" onclick="cancelChatMessageEdit()" style="background:none; border:none; color:#f87171; cursor:pointer; font-weight:bold; font-size:13px; padding:0 4px;">✕</button>
      `;
    }
  };

  window.cancelChatMessageEdit = function() {
    window.editingChatMessageKey = null;
    const bar = document.getElementById('chatReplyPreviewBar');
    if (bar) bar.style.display = 'none';
    const input = document.getElementById('liveChatUserInput') || document.querySelector('#liveChatModal input[type="text"]');
    if (input) input.value = '';
  };

  document.addEventListener('click', function(e) {
    const sendBtn = e.target.closest('#liveChatModal button[onclick*="send"], #liveChatSendBtn');
    if (sendBtn && window.editingChatMessageKey) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const input = document.getElementById('liveChatUserInput') || document.querySelector('#liveChatModal input[type="text"]');
      const newText = input ? input.value.trim() : '';
      if (newText) {
        const { sessionId, msgKey } = window.editingChatMessageKey;
        fbDb.ref(`support_chats/${sessionId}/messages/${msgKey}`).update({
          text: newText,
          isEdited: true
        });
      }
      cancelChatMessageEdit();
    }
  }, true);

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && window.editingChatMessageKey) {
      const input = document.getElementById('liveChatUserInput') || document.querySelector('#liveChatModal input[type="text"]');
      if (document.activeElement === input) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const newText = input.value.trim();
        if (newText) {
          const { sessionId, msgKey } = window.editingChatMessageKey;
          fbDb.ref(`support_chats/${sessionId}/messages/${msgKey}`).update({
            text: newText,
            isEdited: true
          });
        }
        cancelChatMessageEdit();
      }
    }
  }, true);

  // ၇။ Voice Note အသံဖမ်း ပို့ဆောင်ခြင်း
  window.toggleVoiceNoteRecording = async function(sessionId, senderRole = 'user') {
    const btn = document.getElementById('chatVoiceRecordBtn');
    if (!isRecordingVoice) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        mediaRecorder.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };
        mediaRecorder.onstop = () => {
          const blob = new Blob(audioChunks, { type: 'audio/webm' });
          if (btn) { btn.innerHTML = '⏳'; btn.disabled = true; }

          const reader = new FileReader();
          reader.onloadend = async () => {
            try {
              const base64Audio = reader.result;
              const gNum = sessionId ? sessionId.replace('guest_', '').replace('cust_', '') : '';
              let threadId = localStorage.getItem('tm_tg_topic_' + sessionId);
              if (!threadId) {
                const snap = await fbDb.ref(`support_chats/${sessionId}/telegramThreadId`).once('value');
                threadId = snap.val();
              }

              // ၁။ Telegram Group သို့ အရင်ပို့ပြီး Stream URL Link တိုလေး ပြန်ယူခြင်း
              const tgRes = await fetch('/api/telegram-webhook', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'sendLiveChat',
                  topicId: threadId || null,
                  audioBase64: base64Audio,
                  messageText: `🎤 <b>ဝယ်သူ Guest #${gNum} ထံမှ အသံဖိုင် (Voice Note)</b>`
                })
              });
              const tgData = await tgRes.json();

              if (tgData && tgData.streamUrl) {
                const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                // ၂။ Firebase Database ထဲသို့ URL Link တိုလေးကိုသာ သိမ်းဆည်းခြင်း (Database လုံးဝ မလေးပါ)
                await fbDb.ref(`support_chats/${sessionId}/messages`).push({
                  sender: senderRole,
                  text: '🎤 အသံဖိုင် (Voice Note)',
                  mediaUrl: tgData.streamUrl,
                  mediaType: 'audio',
                  timeStr: timeStr,
                  timestamp: Date.now(),
                  isRead: false
                });

                await fbDb.ref(`support_chats/${sessionId}`).update({
                  lastMessage: '🎤 အသံဖိုင် (Voice Note)',
                  lastSender: senderRole,
                  lastUpdate: Date.now()
                });
              } else {
                alert('Telegram သို့ အသံဖိုင် ပို့ဆောင်ရာတွင် အဆင်မပြေပါခင်ဗျာ။');
              }
            } catch (err) {
              console.error('Voice send error:', err);
              alert('အသံဖိုင် ပို့ဆောင်ရာတွင် အမှားအယွင်း ဖြစ်ပေါ်ပါသည်။');
            } finally {
              if (btn) { btn.innerHTML = '🎤'; btn.style.background = ''; btn.disabled = false; }
              stream.getTracks().forEach(t => t.stop());
            }
          };
          reader.readAsDataURL(blob);
        };
        mediaRecorder.start();
        isRecordingVoice = true;
        if (btn) { btn.innerHTML = '⏹'; btn.style.background = '#ef4444'; }

        // ၃ မိနစ် (180 စက္ကန့်) ပြည့်လျှင် Vercel 4.5MB Limit မကျော်စေရန် အလိုအလျောက် ရပ်၍ ပို့ပေးမည်
        if (window.voiceAutoStopTimer) clearTimeout(window.voiceAutoStopTimer);
        window.voiceAutoStopTimer = setTimeout(() => {
          if (isRecordingVoice && mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            isRecordingVoice = false;
            alert('⏱ အသံဖိုင် အများဆုံး ၃ မိနစ် ပြည့်သွားပြီဖြစ်၍ အလိုအလျောက် ပေးပို့လိုက်ပါပြီခင်ဗျာ။');
          }
        }, 180000);
      } catch (err) {
        alert('မိုက်ခရိုဖုန်း (Microphone) အသုံးပြုခွင့် ဖွင့်ပေးပါခင်ဗျာ');
      }
    } else {
      if (window.voiceAutoStopTimer) clearTimeout(window.voiceAutoStopTimer);
      if (mediaRecorder) mediaRecorder.stop();
      isRecordingVoice = false;
    }
  };

  // ၈။ Smart Cards (Product, Payment QR, Order Tracker, Exclusive Coupon)
  async function syncSmartCardToTelegram(sessionId, tgText) {
    try {
      if (typeof fbDb === 'undefined') return;
      const snap = await fbDb.ref(`support_chats/${sessionId}/telegramThreadId`).once('value');
      const threadId = snap.val();
      await fetch('/api/telegram-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sendLiveChat',
          topicId: threadId || null,
          messageText: tgText
        })
      });
    } catch (e) { console.warn('Telegram Smart Card Sync Error:', e); }
  }

  window.sendSmartProductCard = function(sessionId, product) {
    if (!product || typeof fbDb === 'undefined') return;
    const imgUrl = (Array.isArray(product.images) && product.images[0]) || product.image || 'logo.png';
    const priceNum = Number(product.price || 0);
    fbDb.ref(`support_chats/${sessionId}/messages`).push({
      sender: 'admin',
      text: product.name,
      mediaUrl: imgUrl,
      mediaType: 'product_card',
      cardData: { id: product.id || '', sku: product.sku || '-', price: priceNum, name: product.name, image: imgUrl },
      timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now()
    });
    fbDb.ref(`support_chats/${sessionId}`).update({ lastMessage: `🛍️ ပစ္စည်းကတ်: ${product.name}`, lastSender: 'admin', lastUpdate: Date.now() });
    syncSmartCardToTelegram(sessionId, `👑 <b>[Admin မှ ပစ္စည်းကတ် ပို့လိုက်ပါသည်]</b>\n🛍️ <b>${product.name}</b>\n🏷️ SKU: <code>${product.sku || '-'}</code>\n💰 ဈေးနှုန်း: <b>${priceNum.toLocaleString()} Ks</b>`);
  };

  window.sendSmartCouponCard = function(sessionId, defaultAmt = 2000) {
    if (!sessionId || typeof fbDb === 'undefined') return alert('ဝယ်သူ စကားဝိုင်းကို အရင်ရွေးချယ်ပါခင်ဗျာ');
    const oldModal = document.getElementById('tmSmartCouponModal');
    if (oldModal) oldModal.remove();

    const list = (typeof discounts !== 'undefined' && Array.isArray(discounts)) ? discounts.filter(d => d && d.active !== false) : [];
    const optionsHtml = list.length
      ? list.map(d => {
          const rawV = Number(d.value ?? d.val ?? d.discount ?? d.amount ?? 0);
          const lbl = d.type === 'percent' ? `${rawV}% Off` : `${rawV.toLocaleString()} Ks`;
          return `<option value="${d.code}">${d.code} — ${lbl} (${d.category || d.cat || 'VIP'})</option>`;
        }).join('')
      : '<option value="">(လက်ရှိ Promo Code မရှိသေးပါ)</option>';
    const suggestedCode = 'VIP' + Math.floor(1000 + Math.random() * 9000);

    const modal = document.createElement('div');
    modal.id = 'tmSmartCouponModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.82);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#0f172a;border:1px solid rgba(250,204,21,0.4);border-radius:14px;max-width:410px;width:100%;padding:18px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <strong style="color:#facc15;font-size:15px;">🎟 လျှော့ဈေးကူပွန် ပို့ရန် (${sessionId})</strong>
          <button type="button" onclick="document.getElementById('tmSmartCouponModal').remove()" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
        </div>
        <div style="background:rgba(30,41,59,0.7);padding:12px;border-radius:10px;margin-bottom:12px;border:1px solid rgba(148,163,184,0.2);">
          <div style="font-size:12px;color:#38bdf8;font-weight:600;margin-bottom:6px;">၁။ ရှိပြီးသား Promo Code များထဲမှ ရွေးပို့ရန်</div>
          <select id="tmExistingCouponSel" style="width:100%;padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;margin-bottom:8px;">${optionsHtml}</select>
          <button type="button" onclick="dispatchChatCoupon('${sessionId}', 'existing')" style="width:100%;padding:8px;border-radius:8px;background:#0284c7;color:#fff;border:none;font-weight:600;cursor:pointer;">ရွေးထားသော ကုဒ်ပို့မည်</button>
        </div>
        <div style="background:rgba(30,41,59,0.7);padding:12px;border-radius:10px;border:1px solid rgba(250,204,21,0.25);">
          <div style="font-size:12px;color:#facc15;font-weight:600;margin-bottom:6px;">၂။ ၁ ကြိမ်သုံး ကူပွန်အသစ် ဖန်တီးပို့ရန် (Discounts & VIP ထဲ အလိုအလျောက် ဝင်မည်)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
            <input id="tmNewCouponCode" value="${suggestedCode}" placeholder="ကုဒ်နာမည်" style="padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;">
            <select id="tmNewCouponType" style="padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;">
              <option value="fixed">ငွေပမာဏ (Ks)</option>
              <option value="percent">ရာခိုင်နှုန်း (%)</option>
            </select>
          </div>
          <input id="tmNewCouponVal" type="number" value="${defaultAmt}" placeholder="တန်ဖိုး (ဥပမာ 2000 သို့ 10)" style="width:100%;padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;margin-bottom:8px;box-sizing:border-box;">
          <button type="button" onclick="dispatchChatCoupon('${sessionId}', 'new')" style="width:100%;padding:9px;border-radius:8px;background:linear-gradient(135deg,#eab308,#ca8a04);color:#0f172a;border:none;font-weight:700;cursor:pointer;">✨ ကူပွန်အသစ် ဖန်တီးပြီး ပို့မည်</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
  };

  window.dispatchChatCoupon = function(sessionId, mode) {
    let couponObj = null;
    if (mode === 'existing') {
      const selCode = (document.getElementById('tmExistingCouponSel')?.value || '').trim();
      if (!selCode) return alert('ရွေးချယ်စရာ Promo Code မရှိပါခင်ဗျာ');
      const list = (typeof discounts !== 'undefined' && Array.isArray(discounts)) ? discounts : [];
      couponObj = list.find(d => d && String(d.code).toUpperCase() === selCode.toUpperCase());
      if (!couponObj) return alert('ကူပွန်ကုဒ် ရှာမတွေ့ပါ');
    } else {
      const code = (document.getElementById('tmNewCouponCode')?.value || '').trim().toUpperCase();
      const type = document.getElementById('tmNewCouponType')?.value || 'fixed';
      const val = Number(document.getElementById('tmNewCouponVal')?.value || 0);
      if (!code || val <= 0) return alert('ကူပွန်ကုဒ်နှင့် တန်ဖိုး မှန်ကန်စွာ ဖြည့်ပါခင်ဗျာ');
      couponObj = {
        id: 'disc_' + Date.now(),
        category: 'VIP/အထူး',
        code: code,
        type: type,
        value: val,
        limit: 1,
        usedCount: 0,
        expiry: '',
        active: true
      };
      if (typeof discounts !== 'undefined' && Array.isArray(discounts)) {
        discounts.unshift(couponObj);
        localStorage.setItem('tm_discounts', JSON.stringify(discounts));
        fbDb.ref('shop_discounts').set(discounts);
        if (typeof renderDiscountsList === 'function') renderDiscountsList();
      }
    }

    const finalVal = Number(couponObj.value ?? couponObj.val ?? couponObj.discount ?? couponObj.amount ?? 0);
    const valLabel = couponObj.type === 'percent' ? `${finalVal}% Off` : `${finalVal.toLocaleString()} Ks`;
    fbDb.ref(`support_chats/${sessionId}/messages`).push({
      sender: 'admin',
      text: `🎟 သီးသန့် လျှော့ဈေးကူပွန်: ${couponObj.code} (${valLabel})`,
      mediaType: 'coupon_card',
      cardData: { code: couponObj.code, value: finalVal, type: couponObj.type || 'fixed', discount: finalVal, amount: finalVal, label: valLabel },
      timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now()
    });
    fbDb.ref(`support_chats/${sessionId}`).update({ lastMessage: `🎟 ${couponObj.code} (${valLabel}) ကူပွန် ပို့လိုက်သည်`, lastSender: 'admin', lastUpdate: Date.now() });
    if (typeof syncSmartCardToTelegram === 'function') {
      syncSmartCardToTelegram(sessionId, `🎟 <b>[Admin မှ ကူပွန် ပို့လိုက်ပါသည်]</b>\n🔑 ကုဒ်: <code>${couponObj.code}</code> (${valLabel})`);
    }
    const m = document.getElementById('tmSmartCouponModal');
    if (m) m.remove();
  };

  window.applyChatCouponToCart = function(code, discountAmt) {
    const inp = document.getElementById('couponCodeInput') || document.querySelector('input[placeholder*="ကူပွန်"], input[placeholder*="Coupon"]');
    if (inp) inp.value = code;
    if (typeof applyDiscountCoupon === 'function') {
      applyDiscountCoupon();
    } else {
      window.currentAppliedDiscount = Number(discountAmt) || 0;
      localStorage.setItem('tm_active_coupon', JSON.stringify({ code: code, discount: window.currentAppliedDiscount }));
      if (typeof renderCartUI === 'function') renderCartUI();
      alert(`🎉 ကူပွန်ကုဒ် (${code}) ကို ခြင်းတောင်းထဲ အလိုအလျောက် ထည့်သွင်းပြီးပါပြီ!`);
    }
    if (typeof openCartModal === 'function') openCartModal();
  };

  // Modern Live Chat Upgrades: Typing Indicator, Live Cart Sync, Auto Order Track & 60s Smart Away
  (function initModernLiveChatUpgrades() {
    if (window._tmModernChatInit || typeof fbDb === 'undefined') return;
    window._tmModernChatInit = true;
    setInterval(() => {
      const sid = window.currentGuestSessionId || localStorage.getItem('tm_chat_session_id');
      if (!sid || !localStorage.getItem('tm_chat_active_' + sid)) return;
      const rawCart = JSON.parse(localStorage.getItem('tm_cart') || '[]');
      if (Array.isArray(rawCart)) {
        fbDb.ref(`support_chats/${sid}/liveCart`).set(rawCart.map(i => ({ name: i.name || '', price: Number(i.price || 0), qty: Number(i.qty || 1) }))).catch(() => {});
      }
    }, 8000);

    const userInp = document.getElementById('liveChatUserInput');
    const adminInp = document.getElementById('adminChatReplyInput');
    let tTimer = null;
    const bindTyping = (el, role) => {
      if (!el) return;
      el.addEventListener('input', () => {
        const sid = role === 'admin' ? window.adminActiveSelectedSession : (window.currentGuestSessionId || localStorage.getItem('tm_chat_session_id'));
        if (!sid) return;
        fbDb.ref(`support_chats/${sid}/typing_${role}`).set(true);
        clearTimeout(tTimer);
        tTimer = setTimeout(() => fbDb.ref(`support_chats/${sid}/typing_${role}`).set(false), 2500);
      });
    };
    bindTyping(userInp, 'user');
    bindTyping(adminInp, 'admin');

    setInterval(() => {
      const sid = window.currentGuestSessionId || localStorage.getItem('tm_chat_session_id');
      if (!sid) return;
      fbDb.ref(`support_chats/${sid}`).once('value', snap => {
        const d = snap.val() || {};
        const header = document.getElementById('liveChatHeaderStatus') || document.querySelector('#liveChatModal .chat-status');
        if (header) header.textContent = d.typing_admin ? '✍️ Admin စာရိုက်နေပါသည်...' : '🟢 Online — အမြန်ပြန်ဖြေပေးနေပါသည်';
        if (d.lastSender === 'user' && d.lastUpdate && !d.awaySentForTs && (Date.now() - Number(d.lastUpdate) > 60000)) {
          fbDb.ref(`support_chats/${sid}`).update({ awaySentForTs: d.lastUpdate });
          fbDb.ref(`support_chats/${sid}/messages`).push({
            sender: 'admin',
            text: '⏳ လူကြီးမင်း၏ မေးမြန်းမှုကို Admin မှ မကြာမီ ပြန်လည်ဖြေကြားပေးပါမည်။ အရေးကြီးပါက ဖုန်း/Viber/Telegram (09768124433) သို့လည်း တိုက်ရိုက်ဆက်သွယ်နိုင်ပါသည်ခင်ဗျာ။',
            timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: Date.now()
          });
        }
        const lastTxt = String(d.lastMessage || '').trim().toUpperCase();
        if (d.lastSender === 'user' && /^(TM-|09\d{7,9})/.test(lastTxt) && d.trackedForTs !== d.lastUpdate) {
          fbDb.ref(`support_chats/${sid}`).update({ trackedForTs: d.lastUpdate });
          fbDb.ref('shop_orders').once('value', oSnap => {
            const orders = Object.values(oSnap.val() || {});
            const found = orders.find(o => String(o.orderId || o.id || '').toUpperCase().includes(lastTxt) || String(o.phone || '').includes(lastTxt));
            if (found) {
              fbDb.ref(`support_chats/${sid}/messages`).push({
                sender: 'admin',
                text: `📦 အော်ဒါအမှတ် (${found.orderId || found.id}) ၏ လက်ရှိအခြေအနေ: ${found.status || 'Pending'} | စုစုပေါင်း: ${Number(found.total || 0).toLocaleString()} Ks`,
                timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                timestamp: Date.now()
              });
            }
          });
        }
      });
    }, 4000);
  })();

  // ၉။ Upgraded Bubble Renderer (Viber / Telegram Full Features)
  window.renderUpgradedChatMessageBubble = function(sender, text, mediaUrl = '', mediaType = '', timeStr = '', isRead = false, replyTo = '', msgKey = '', extraData = {}) {
    const area = document.getElementById('liveChatMessagesArea');
    if (!area) return;

    const isUser = sender === 'user';
    const sessionId = window.currentGuestSessionId || '';
    const wrapper = document.createElement('div');
    wrapper.className = `chat-msg-wrapper ${isUser ? 'user' : 'bot'}`;
    wrapper.onclick = () => {
      document.querySelectorAll('.chat-msg-wrapper.active-actions').forEach(el => { if (el !== wrapper) el.classList.remove('active-actions'); });
      wrapper.classList.toggle('active-actions');
    };

    // Quote Box (တကယ် Reply ရှိမှသာ ပြမည်)
    let quoteHtml = '';
    if (replyTo && String(replyTo).trim() !== '' && replyTo !== 'Message') {
      quoteHtml = `<div style="background:rgba(0,0,0,0.28); border-left:3px solid #fde047; padding:4px 8px; border-radius:6px; font-size:11px; margin-bottom:5px; color:#e2e8f0;">
        <span style="color:#fde047;font-weight:bold;">↩ Reply:</span> ${replyTo}
      </div>`;
    }

    // Smart Cards & Media Rendering
    let bodyContentHtml = '';
    const cd = extraData.cardData || {};

    if (mediaType === 'product_card' && cd.name) {
      const safeName = (cd.name || '').replace(/'/g, '');
      const safeSku = (cd.sku || '').replace(/'/g, '');
      const safeImg = (cd.image || mediaUrl || 'logo.png').replace(/'/g, '');
      bodyContentHtml = `
        <div style="background:linear-gradient(145deg,#0f172a,#1e293b); border:1px solid rgba(253,224,71,0.45); border-radius:14px; overflow:hidden; width:235px; box-shadow:0 8px 20px rgba(0,0,0,0.45); margin-top:4px;">
          <div style="position:relative; width:100%; height:145px; background:#020617;">
            <img src="${cd.image || mediaUrl}" style="width:100%; height:100%; object-fit:cover; display:block;" loading="lazy" decoding="async">
            <span style="position:absolute; top:8px; left:8px; background:rgba(15,23,42,0.85); color:#fde047; border:1px solid rgba(253,224,71,0.4); font-size:9.5px; font-weight:bold; padding:2px 7px; border-radius:20px; backdrop-filter:blur(4px);">✨ RECOMMENDED</span>
            <span style="position:absolute; bottom:8px; right:8px; background:rgba(0,0,0,0.75); color:#cbd5e1; font-size:9px; padding:2px 6px; border-radius:4px;">${cd.sku || 'IN STOCK'}</span>
          </div>
          <div style="padding:10px 11px; text-align:left;">
            <div style="font-weight:700; font-size:12.5px; color:#f8fafc; line-height:1.35; margin-bottom:5px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${cd.name}</div>
            <div style="display:flex; align-items:baseline; justify-content:space-between; margin-bottom:9px;">
              <span style="font-weight:800; font-size:14.5px; color:#fde047;">${Number(cd.price).toLocaleString()} <small style="font-size:10px; font-weight:600; color:#eab308;">MMK</small></span>
              <span style="font-size:9.5px; color:#4ade80;">● အသင့်ရှိ</span>
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" onclick="event.stopPropagation(); if(typeof openProductDetail==='function' && '${cd.id || ''}'){openProductDetail('${cd.id}');}" style="flex:1; background:rgba(255,255,255,0.08); color:#e2e8f0; border:1px solid rgba(255,255,255,0.18); border-radius:8px; padding:7px 6px; font-size:11px; font-weight:600; cursor:pointer;">👁️ ကြည့်ရန်</button>
              <button type="button" onclick="event.stopPropagation(); addChatProductToRealCart('${cd.id || ''}', '${safeSku}', '${safeName}', ${Number(cd.price || 0)}, '${safeImg}')" style="flex:1.4; background:linear-gradient(135deg,#facc15,#ca8a04); color:#000; border:none; border-radius:8px; padding:7px 8px; font-size:11.5px; font-weight:800; cursor:pointer; box-shadow:0 3px 10px rgba(234,179,8,0.35);">🛒 ခြင်းထဲထည့်</button>
            </div>
          </div>
        </div>`;
        } else if (mediaType === 'category_carousel' && Array.isArray(cd.items)) {
      const cardsHtml = cd.items.map(it => {
        const sName = (it.name || '').replace(/'/g, '');
        const sSku = (it.sku || '').replace(/'/g, '');
        const sImg = (it.image || 'logo.png').replace(/'/g, '');
        return `
          <div style="min-width:155px; max-width:155px; background:#0f172a; border:1px solid rgba(253,224,71,0.4); border-radius:10px; overflow:hidden; flex-shrink:0; display:flex; flex-direction:column;">
            <img src="${it.image || 'logo.png'}" style="width:100%; height:95px; object-fit:cover; background:#020617;">
            <div style="padding:7px; flex:1; display:flex; flex-direction:column; justify-content:space-between;">
              <div>
                <div style="color:#fff; font-size:11px; font-weight:700; line-height:1.3; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${it.name}</div>
                <div style="color:#fde047; font-size:12px; font-weight:800; margin-top:4px;">${Number(it.price || 0).toLocaleString()} Ks</div>
              </div>
              <button type="button" onclick="event.stopPropagation(); addChatProductToRealCart('${it.id || ''}', '${sSku}', '${sName}', ${Number(it.price || 0)}, '${sImg}')" style="margin-top:6px; width:100%; background:linear-gradient(135deg,#facc15,#ca8a04); color:#000; border:none; border-radius:6px; padding:5px; font-size:10.5px; font-weight:800; cursor:pointer;">🛒 ခြင်းထဲထည့်</button>
            </div>
          </div>`;
      }).join('');
      bodyContentHtml = `
        <div style="width:255px;">
          <div style="font-size:11.5px; font-weight:bold; color:#fde047; margin-bottom:6px;">📂 ${cd.category || 'Category'} (${cd.items.length} မျိုး)</div>
          <div style="display:flex; gap:8px; overflow-x:auto; padding-bottom:6px;">${cardsHtml}</div>
        </div>`;
    } else if (mediaType === 'news_card' && cd.title) {
      bodyContentHtml = `
        <div style="background:linear-gradient(145deg,#1e1b4b,#0f172a); border:1px solid rgba(168,85,247,0.5); border-radius:12px; overflow:hidden; width:235px; margin-top:4px;">
          ${cd.image ? `<img src="${cd.image}" style="width:100%; height:120px; object-fit:cover; display:block;" loading="lazy" decoding="async">` : ''}
          <div style="padding:9px 11px; text-align:left;">
            <span style="background:rgba(168,85,247,0.25); color:#e9d5ff; font-size:9.5px; font-weight:bold; padding:2px 7px; border-radius:12px;">📰 သတင်းလွှာ / PROMO</span>
            <div style="color:#fff; font-weight:800; font-size:12.5px; margin:5px 0 4px;">${cd.title}</div>
            <div style="color:#cbd5e1; font-size:11px; line-height:1.4; white-space:pre-line;">${cd.content || ''}</div>
          </div>
        </div>`;
    } else if (mediaType === 'qr_card' && cd.phone) {
      bodyContentHtml = `
        <div style="background:#0f172a; border:1px solid #38bdf8; border-radius:10px; padding:8px; width:210px; text-align:center;">
          <div style="font-weight:bold; color:#38bdf8; font-size:12.5px; margin-bottom:4px;">💳 ${cd.bank}</div>
          <img src="${cd.qr || mediaUrl}" style="width:130px; height:130px; object-fit:contain; border-radius:6px; background:#fff; padding:4px; margin:0 auto 6px;" loading="lazy" decoding="async">
          <div style="font-size:11.5px; color:#fff;">${cd.name}</div>
          <div style="font-size:12px; font-weight:bold; color:#fde047; margin:3px 0;">${cd.phone}</div>
          <button type="button" onclick="event.stopPropagation(); navigator.clipboard.writeText('${cd.phone}'); alert('ဖုန်းနံပါတ် ${cd.phone} ကို Copy ကူးပြီးပါပြီ!');" style="width:100%; background:#38bdf8; color:#0f172a; border:none; border-radius:6px; padding:5px; font-weight:bold; font-size:11px; cursor:pointer;">📋 နံပါတ် Copy ကူးမည်</button>
        </div>`;
    } else if (mediaType === 'coupon_card' && cd.code) {
      bodyContentHtml = `
        <div style="background:linear-gradient(135deg,#1e1b4b,#312e81); border:1.5px dashed #fde047; border-radius:10px; padding:10px; width:210px; text-align:center;">
          <div style="font-size:11px; color:#fde047; font-weight:bold;">🎟️ VIP EXCLUSIVE COUPON</div>
          <div style="font-size:16px; font-weight:900; color:#fff; margin:4px 0;">${Number(cd.discount).toLocaleString()} Ks OFF</div>
          <div style="font-size:11px; color:#cbd5e1; margin-bottom:6px;">Code: <b>${cd.code}</b></div>
          <button type="button" onclick="event.stopPropagation(); applyChatCouponToCart('${cd.code}', ${cd.discount});" style="width:100%; background:#fde047; color:#0f172a; border:none; border-radius:6px; padding:6px; font-weight:bold; font-size:11.5px; cursor:pointer;">✨ ကူပွန်အသုံးပြုမည်</button>
        </div>`;
    } else if (mediaType === 'audio' && mediaUrl) {
      bodyContentHtml = `<audio controls src="${mediaUrl}" style="height:34px; max-width:210px; margin-top:4px;"></audio>`;
    } else {
      bodyContentHtml = `${text ? `<span>${text}</span>` : ''}${extraData.isEdited ? ' <span style="font-size:9px;opacity:0.65;">(Edited)</span>' : ''}`;
      if (mediaUrl) {
    bodyContentHtml += `<br><img src="${mediaUrl}" onclick="event.stopPropagation(); openAdminChatPhotoZoom(this.src)" style="max-width:100%; max-height:160px; border-radius:8px; margin-top:4px; cursor:pointer; display:block;" title="ပုံအကြီးချဲ့ကြည့်ရန်" loading="lazy" decoding="async">`;
  }
    }

    // Read Receipts (`✓`, `✓✓`, `✓✓ Read` အပြာရောင်)
    let ticksHtml = '';
    if (isUser) {
      ticksHtml = isRead
        ? `<span style="font-size:10px; color:#38bdf8; font-weight:bold; margin-left:4px;">✓✓ Read</span>`
        : `<span style="font-size:10px; color:#cbd5e1; margin-left:4px;">✓✓</span>`;
    }

    // Reactions Display
    let reactionsHtml = '';
    if (extraData.reactions && typeof extraData.reactions === 'object') {
      const badges = Object.keys(extraData.reactions).map(em =>
        `<span class="msg-reaction-badge" onclick="event.stopPropagation(); toggleMessageReaction('${sessionId}', '${msgKey}', '${em}')">${em}</span>`
      ).join('');
      if (badges) reactionsHtml = `<div class="msg-reactions-row">${badges}</div>`;
    }

    // Interactive Action Bar (Reply, Reactions, Edit, Unsend)
    const safeSnippet = (text || 'Media').replace(/'/g, "\\'").replace(/\n/g, ' ');
    const actionBarHtml = (!extraData.isUnsent && msgKey) ? `
      <div class="msg-action-bar" onclick="event.stopPropagation()">
        <button type="button" class="msg-action-btn" title="Reply" onclick="setChatReplyQuote('${msgKey}', '${isUser ? 'You' : 'Admin'}', '${safeSnippet}')">↩</button>
        <button type="button" class="msg-action-btn" onclick="toggleMessageReaction('${sessionId}', '${msgKey}', '❤️')">❤️</button>
        <button type="button" class="msg-action-btn" onclick="toggleMessageReaction('${sessionId}', '${msgKey}', '👍')">👍</button>
        <button type="button" class="msg-action-btn" onclick="toggleMessageReaction('${sessionId}', '${msgKey}', '😍')">😍</button>
        ${isUser ? `<button type="button" class="msg-action-btn" title="Edit" onclick="editChatMessage('${sessionId}', '${msgKey}', '${safeSnippet}')">✏️</button>` : ''}
        ${isUser ? `<button type="button" class="msg-action-btn" title="Unsend" onclick="unsendChatMessage('${sessionId}', '${msgKey}')">🗑️</button>` : ''}
      </div>` : '';

    wrapper.innerHTML = `
      <div class="chat-bubble-msg">
        ${quoteHtml}
        ${bodyContentHtml}
        <div style="font-size:9.5px; opacity:0.75; display:flex; justify-content:flex-end; align-items:center; gap:3px; margin-top:4px;">
          <span>${timeStr || ''}</span>
          ${ticksHtml}
        </div>
      </div>
      ${reactionsHtml}
      ${actionBarHtml}
    `;

    area.appendChild(wrapper);
    area.scrollTop = area.scrollHeight;
  };

  // ၁၀။ ဝယ်သူ Chat နှင့် Admin Dashboard Inbox နှစ်ခုလုံးတွင် Mic ခလုတ်နှင့် Smart Tools တပ်ဆင်ခြင်း
  window.addEventListener('DOMContentLoaded', () => {
    // (က) ဝယ်သူ Chat Box အတွက်
    const area = document.getElementById('liveChatMessagesArea');
    if (area && !document.getElementById('chatTypingIndicator')) {
      const typingDiv = document.createElement('div');
      typingDiv.id = 'chatTypingIndicator';
      typingDiv.innerText = '✍️ Admin စာရိုက်နေပါသည်...';
      area.parentElement.insertBefore(typingDiv, area.nextSibling);
    }

    const sendBtn = document.querySelector('#liveChatModal button[onclick*="send"], #liveChatSendBtn');
    if (sendBtn && !document.getElementById('chatVoiceRecordBtn')) {
      const micBtn = document.createElement('button');
      micBtn.type = 'button';
      micBtn.id = 'chatVoiceRecordBtn';
      micBtn.innerHTML = '🎤';
      micBtn.title = 'အသံဖိုင် ပို့ရန် (Voice Note)';
      micBtn.style.cssText = 'background:#1e293b; color:#fde047; border:1px solid rgba(253,224,71,0.3); border-radius:50%; width:36px; height:36px; cursor:pointer; margin-right:5px; flex-shrink:0;';
      micBtn.onclick = () => toggleVoiceNoteRecording(window.currentGuestSessionId, 'user');
      sendBtn.parentElement.insertBefore(micBtn, sendBtn);
    }

    // (ခ) Admin Dashboard Inbox အတွက် Mic ခလုတ်နှင့် Smart Cards Toolbar ထည့်ခြင်း
    const adminSendBtn = document.getElementById('btnAdminSendChat');
    const adminReplyBar = document.getElementById('adminChatReplyBar');
    if (adminSendBtn && !document.getElementById('adminChatVoiceRecordBtn')) {
      const adminMicBtn = document.createElement('button');
      adminMicBtn.type = 'button';
      adminMicBtn.id = 'adminChatVoiceRecordBtn';
      adminMicBtn.innerHTML = '🎤';
      adminMicBtn.title = 'Admin အသံဖိုင် ပို့ရန်';
      adminMicBtn.style.cssText = 'background:#1e293b; color:#fde047; border:1px solid rgba(253,224,71,0.4); border-radius:6px; padding:6px 10px; cursor:pointer; font-size:14px; flex-shrink:0;';
      adminMicBtn.onclick = () => {
        if (!window.adminActiveSelectedSession) return alert('ဝယ်သူ စကားဝိုင်းကို အရင်ရွေးချယ်ပါခင်ဗျာ။');
        toggleAdminVoiceNoteRecording(window.adminActiveSelectedSession);
      };
      adminSendBtn.parentElement.insertBefore(adminMicBtn, adminSendBtn);
    }

    if (adminReplyBar && !document.getElementById('adminChatSmartToolbar')) {
      const toolBar = document.createElement('div');
      toolBar.id = 'adminChatSmartToolbar';
      toolBar.innerHTML = `
        <button type="button" class="smart-tool-chip" onclick="promptAdminSendProductCard()">🛍️ ပစ္စည်းကတ်</button>
        <button type="button" class="smart-tool-chip" onclick="if(adminActiveSelectedSession) sendSmartQrCard(adminActiveSelectedSession, 'kpay')">💳 KBZPay QR</button>
        <button type="button" class="smart-tool-chip" onclick="if(adminActiveSelectedSession) sendSmartQrCard(adminActiveSelectedSession, 'wave')">💳 WavePay QR</button>
        <button type="button" class="smart-tool-chip" onclick="if(adminActiveSelectedSession) sendSmartCouponCard(adminActiveSelectedSession, 2000)">🎟️ 2,000 Ks ကူပွန်</button>
        <button type="button" class="smart-tool-chip" onclick="quickAdminReply('မင်္ဂလာပါခင်ဗျာ! ဘာများကူညီပေးရမလဲခင်ဗျ?')">💬 မင်္ဂလာပါ</button>
        <button type="button" class="smart-tool-chip" onclick="quickAdminReply('ပစ္စည်းလက်ကျန် အသင့်ရှိပါတယ်ခင်ဗျာ။')">✅ လက်ကျန်ရှိ</button>
        <button type="button" class="smart-tool-chip" onclick="quickAdminReply('ပို့ဆောင်မှု လုံးဝ လျှို့ဝှက်ထုပ်ပိုးပေးပါတယ်ခင်ဗျာ။')">📦 လျှို့ဝှက်ထုပ်ပိုး</button>
      `;
      adminReplyBar.insertBefore(toolBar, adminReplyBar.firstChild);
    }
  });

  // Admin အတွက် သီးသန့် Voice Note ဖမ်းယူပို့ဆောင်ခြင်း
  let adminMediaRecorder = null;
  let adminAudioChunks = [];
  let isAdminRecording = false;
  window.toggleAdminVoiceNoteRecording = async function(sessionId) {
    const btn = document.getElementById('adminChatVoiceRecordBtn');
    if (!isAdminRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        adminMediaRecorder = new MediaRecorder(stream);
        adminAudioChunks = [];
        adminMediaRecorder.ondataavailable = e => { if (e.data.size > 0) adminAudioChunks.push(e.data); };
        adminMediaRecorder.onstop = () => {
          const blob = new Blob(adminAudioChunks, { type: 'audio/webm' });
          if (btn) { btn.innerHTML = '⏳'; btn.disabled = true; }
          const reader = new FileReader();
          reader.onloadend = async () => {
            try {
              const base64Audio = reader.result;
              const tgRes = await fetch('/api/telegram-webhook', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'sendLiveChat',
                  audioBase64: base64Audio,
                  messageText: `🎤 <b>Admin ထံမှ အသံဖိုင် (သို့) ${sessionId}</b>`
                })
              });
              const tgData = await tgRes.json();
              if (tgData && tgData.streamUrl) {
                const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                await fbDb.ref(`support_chats/${sessionId}/messages`).push({
                  sender: 'admin',
                  text: '🎤 အသံဖိုင် (Voice Note)',
                  mediaUrl: tgData.streamUrl,
                  mediaType: 'audio',
                  timeStr: timeStr,
                  timestamp: Date.now(),
                  isRead: false
                });
                await fbDb.ref(`support_chats/${sessionId}`).update({
                  lastMessage: 'Admin: 🎤 အသံဖိုင်',
                  lastSender: 'admin',
                  lastUpdate: Date.now()
                });
              }
            } finally {
              if (btn) { btn.innerHTML = '🎤'; btn.style.background = '#1e293b'; btn.disabled = false; }
              stream.getTracks().forEach(t => t.stop());
            }
          };
          reader.readAsDataURL(blob);
        };
        adminMediaRecorder.start();
        isAdminRecording = true;
        if (btn) { btn.innerHTML = '⏹️'; btn.style.background = '#ef4444'; }
      } catch (err) {
        alert('မိုက်ခရိုဖုန်း အသုံးပြုခွင့် ဖွင့်ပေးပါခင်ဗျာ။');
      }
    } else {
      if (adminMediaRecorder) adminMediaRecorder.stop();
      isAdminRecording = false;
    }
  };

  window.quickAdminReply = function(msg) {
    const inp = document.getElementById('adminChatReplyInput');
    if (inp) { inp.value = msg; inp.focus(); }
  };
})();

(function initAdvancedSalesAndRadarSuite() {
  window.chatQrAccountsCache = {
    kpay: { bank: 'KBZPay', name: 'Ma Win Win Myint', phone: '09768124433', qr: 'kpay-qr.jpg' },
    wave: { bank: 'WavePay', name: 'Nu Nu Htwe', phone: '09768124433', qr: 'wave-qr.jpg' }
  };
  window.adminInboxFilterMode = 'active'; // 'active' or 'done'
  window.addChatProductToRealCart = function(pId, pSku, pName, pPrice, pImg) {
    let prod = null;
    if (typeof products !== 'undefined' && Array.isArray(products)) {
      prod = products.find(p => (pId && String(p.id) === String(pId)) || (pSku && pSku !== '-' && p.sku === pSku) || (pName && p.name === pName));
    }
    if (prod && typeof addToCart === 'function') {
      addToCart(prod.id);
    } else if (typeof cart !== 'undefined' && Array.isArray(cart)) {
      const targetId = prod ? prod.id : (pId || 'chat_' + Date.now());
      const existing = cart.find(i => String(i.id) === String(targetId));
      if (existing) {
        existing.qty = (Number(existing.qty) || 1) + 1;
      } else {
        cart.push({
          id: targetId,
          name: prod ? prod.name : pName,
          price: prod ? Number(prod.price) : Number(pPrice || 0),
          image: prod ? ((Array.isArray(prod.images) && prod.images[0]) || prod.image) : pImg,
          sku: prod ? prod.sku : pSku,
          qty: 1
        });
      }
      if (typeof saveCart === 'function') saveCart();
      if (typeof renderCartUI === 'function') renderCartUI();
      if (typeof updateCartBadge === 'function') updateCartBadge();
    }
    alert(`✅ "${pName}" ကို ခြင်းတောင်းထဲ ထည့်ပြီးပါပြီ!`);
  };
  // ဝယ်သူ Chat Box ပိတ်ထားစဉ် စာဝင်လာပါက အရေအတွက် (1, 2, 3...) Badge ပြပေးခြင်း
  (function initCustomerUnreadChatBadge() {
    let unreadCount = 0;
    let attachedSessionId = null;
    const seenMsgKeys = new Set();

    function applyBadgeToTarget(el, badgeId) {
      if (!el) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.style.overflow = 'visible';

      let badge = document.getElementById(badgeId);
      if (!badge) {
        badge = document.createElement('span');
        badge.id = badgeId;
        badge.style.cssText = 'position:absolute; top:-5px; right:-5px; min-width:20px; height:20px; padding:0 5px; background:#facc15; color:#000; border:2px solid #0f172a; border-radius:999px; font-size:11px; font-weight:900; display:none; align-items:center; justify-content:center; box-shadow:0 3px 10px rgba(0,0,0,0.65); z-index:999999; pointer-events:none;';
        el.appendChild(badge);
      }

      if (unreadCount > 0) {
        badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
        badge.style.display = 'flex';
      } else {
        badge.style.display = 'none';
      }
    }

    function renderUnreadBadge() {
      applyBadgeToTarget(document.getElementById('fabMainBtn'), 'tmFabMainUnreadBadge');
      applyBadgeToTarget(document.querySelector('.fab-item.fab-admin'), 'tmFabAdminUnreadBadge');
    }

    function isChatModalOpen() {
      const modal = document.getElementById('liveChatModal');
      return modal && (modal.classList.contains('active') || (modal.style.display !== 'none' && modal.style.display !== ''));
    }

    function bindListener() {
      const sId = window.currentGuestSessionId || localStorage.getItem('tm_chat_session_id');
      if (!sId || typeof fbDb === 'undefined') return;
      if (attachedSessionId === sId) return;
      attachedSessionId = sId;

      const mountTime = Date.now() - 3000;
      fbDb.ref(`support_chats/${sId}/messages`).on('child_added', snap => {
        const key = snap.key;
        if (seenMsgKeys.has(key)) return;
        seenMsgKeys.add(key);

        const msg = snap.val();
        if (!msg || msg.sender === 'user') return;
        const msgTime = Number(msg.timestamp || 0);
        if (msgTime && msgTime < mountTime) return;

        if (isChatModalOpen()) {
          unreadCount = 0;
        } else {
          unreadCount += 1;
        }
        renderUnreadBadge();
      });
    }

    document.addEventListener('click', e => {
      if (e.target && e.target.closest('.fab-item.fab-admin, [onclick*="liveChatModal"]')) {
        unreadCount = 0;
        renderUnreadBadge();
      }
    });

    setInterval(() => {
      if (isChatModalOpen() && unreadCount > 0) {
        unreadCount = 0;
        renderUnreadBadge();
      }
      bindListener();
    }, 800);
  })();
  // ခေတ်မီ Modern Product Card Picker Modal (Browser prompt() အစားသုံးရန်)
  window.promptAdminSendProductCard = function() {
    if (!window.adminActiveSelectedSession) return alert('ဝယ်သူ စကားဝိုင်းကို အရင်ရွေးချယ်ပါခင်ဗျာ။');
    let modal = document.getElementById('modernAdminProductPickerModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modernAdminProductPickerModal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(2,6,23,0.82); backdrop-filter:blur(6px); z-index:2147483646; display:flex; align-items:center; justify-content:center; padding:14px;';
      modal.innerHTML = `
        <div style="background:linear-gradient(160deg,#0f172a,#1e293b); border:1.5px solid #eab308; border-radius:16px; width:100%; max-width:440px; max-height:82vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:0 20px 50px rgba(0,0,0,0.75);">
          <div style="padding:12px 16px; background:rgba(234,179,8,0.1); border-bottom:1px solid rgba(234,179,8,0.25); display:flex; justify-content:space-between; align-items:center;">
            <span style="color:#fde047; font-weight:800; font-size:0.9rem;">🛍️ ဝယ်သူထံ ပစ္စည်းကတ် ရွေးပို့ရန်</span>
            <button type="button" onclick="document.getElementById('modernAdminProductPickerModal').style.display='none'" style="background:rgba(255,255,255,0.1); border:none; color:#fff; width:26px; height:26px; border-radius:50%; cursor:pointer; font-weight:bold;">✕</button>
          </div>
          <div style="padding:10px 14px; border-bottom:1px solid #334155;">
            <input type="text" id="modernProductPickerSearch" oninput="filterModernAdminProductPicker(this.value)" placeholder="🔍 ပစ္စည်းအမည် (သို့) SKU ရိုက်ရှာပါ..." style="width:100%; padding:9px 12px; background:#020617; border:1px solid #475569; border-radius:10px; color:#fff; font-size:0.8rem; outline:none;">
          </div>
          <div id="modernProductPickerList" style="padding:10px 14px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; flex:1;"></div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    const searchInp = document.getElementById('modernProductPickerSearch');
    if (searchInp) { searchInp.value = ''; setTimeout(() => searchInp.focus(), 80); }
    filterModernAdminProductPicker('');
  };

  window.filterModernAdminProductPicker = function(query) {
    const listEl = document.getElementById('modernProductPickerList');
    if (!listEl) return;
    const allProds = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const kw = (query || '').trim().toLowerCase();
    const matched = kw
      ? allProds.filter(p => (p.name && p.name.toLowerCase().includes(kw)) || (p.sku && p.sku.toLowerCase().includes(kw)))
      : allProds.slice(0, 30);

    if (!matched.length) {
      listEl.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:0.78rem; padding:24px;">ကိုက်ညီသော ပစ္စည်း မတွေ့ပါခင်ဗျာ။</div>';
      return;
    }

    listEl.innerHTML = matched.map(p => {
      const img = (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png';
      const price = Number(p.price || 0);
      return `
        <div style="display:flex; align-items:center; gap:10px; background:#020617; border:1px solid #334155; border-radius:10px; padding:7px 9px; transition:0.15s;">
          <img src="${img}" style="width:46px; height:46px; border-radius:8px; object-fit:cover; background:#1e293b; flex-shrink:0;" loading="lazy" decoding="async">
          <div style="flex:1; min-width:0;">
            <div style="color:#f8fafc; font-size:0.78rem; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name}</div>
            <div style="display:flex; align-items:center; gap:8px; margin-top:2px;">
              <span style="color:#fde047; font-size:0.75rem; font-weight:bold;">${price.toLocaleString()} Ks</span>
              <span style="color:#64748b; font-size:0.68rem;">SKU: ${p.sku || '-'}</span>
            </div>
          </div>
          <button type="button" onclick="selectAndSendModernProductCard('${p.id}')" style="background:linear-gradient(135deg,#facc15,#ca8a04); color:#000; border:none; border-radius:8px; padding:6px 11px; font-size:0.72rem; font-weight:800; cursor:pointer; flex-shrink:0;">📤 ပို့မည်</button>
        </div>
      `;
    }).join('');
  };

  window.selectAndSendModernProductCard = function(prodId) {
    const allProds = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const found = allProds.find(p => String(p.id) === String(prodId));
    if (found && window.adminActiveSelectedSession) {
      sendSmartProductCard(window.adminActiveSelectedSession, found);
      const modal = document.getElementById('modernAdminProductPickerModal');
      if (modal) modal.style.display = 'none';
    }
  };
  // ၁။ Database မှ QR Accounts နှင့် Quick Replies များကို Real-time ဆွဲယူခြင်း
  function bindChatConfigFromDb() {
    if (typeof fbDb === 'undefined') return setTimeout(bindChatConfigFromDb, 800);

    fbDb.ref('chat_qr_accounts').on('value', snap => {
      const val = snap.val();
      if (val) {
        if (val.kpay) window.chatQrAccountsCache.kpay = { ...window.chatQrAccountsCache.kpay, ...val.kpay };
        if (val.wave) window.chatQrAccountsCache.wave = { ...window.chatQrAccountsCache.wave, ...val.wave };
        const kn = document.getElementById('cfgChatKpayName');
        const kp = document.getElementById('cfgChatKpayPhone');
        const wn = document.getElementById('cfgChatWaveName');
        const wp = document.getElementById('cfgChatWavePhone');
        if (kn) kn.value = window.chatQrAccountsCache.kpay.name;
        if (kp) kp.value = window.chatQrAccountsCache.kpay.phone;
        if (wn) wn.value = window.chatQrAccountsCache.wave.name;
        if (wp) wp.value = window.chatQrAccountsCache.wave.phone;
      }
    });

    fbDb.ref('chat_quick_replies').on('value', snap => {
      const val = snap.val();
      const listEl = document.getElementById('adminSavedQuickRepliesList');
      const toolBar = document.getElementById('adminChatSmartToolbar');
      const entries = val ? Object.entries(val) : [];

      if (listEl) {
        listEl.innerHTML = entries.length ? entries.map(([k, item], idx) => `
          <div style="display:flex; justify-content:space-between; align-items:center; background:#0f172a; padding:6px 8px; border-radius:6px; border:1px solid #334155; font-size:0.74rem;">
            <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:75%;">
              <span style="color:#38bdf8; font-weight:bold;">/r${idx + 1}</span>
              <b style="color:#fde047; margin:0 4px;">[${item.title}]</b>
              <span style="color:#cbd5e1;">${item.text}</span>
            </div>
            <div style="display:flex; gap:6px; flex-shrink:0;">
              <button type="button" onclick="editAdminQuickReplyFromTab('${k}', ${JSON.stringify(item.title).replace(/"/g, '&quot;')}, ${JSON.stringify(item.text).replace(/"/g, '&quot;')})" style="background:#1e293b; color:#38bdf8; border:1px solid #38bdf8; border-radius:4px; padding:2px 6px; font-size:0.68rem; cursor:pointer;">ပြင်ရန်</button>
              <button type="button" onclick="deleteAdminQuickReplyFromTab('${k}')" style="background:#450a0a; color:#f87171; border:1px solid #f87171; border-radius:4px; padding:2px 6px; font-size:0.68rem; cursor:pointer;">ဖျက်</button>
            </div>
          </div>
        `).join('') : '<div style="font-size:0.72rem; color:#94a3b8;">သိမ်းဆည်းထားသော Quick Reply မရှိသေးပါ။</div>';
      }

      if (toolBar) {
        const fixedHtml = `
          <button type="button" class="smart-tool-chip" onclick="promptAdminSendProductCard()">🛍️ ပစ္စည်းကတ်</button>
          <button type="button" class="smart-tool-chip" onclick="if(adminActiveSelectedSession) sendSmartQrCard(adminActiveSelectedSession, 'kpay')">💳 KBZPay QR</button>
          <button type="button" class="smart-tool-chip" onclick="if(adminActiveSelectedSession) sendSmartQrCard(adminActiveSelectedSession, 'wave')">💳 WavePay QR</button>
          <button type="button" class="smart-tool-chip" onclick="if(adminActiveSelectedSession) sendSmartCouponCard(adminActiveSelectedSession, 2000)">🎟️ 2,000 Ks ကူပွန်</button>
        `;
        const customHtml = entries.map(([k, item]) => `
          <button type="button" class="smart-tool-chip" onclick="quickAdminReply(${JSON.stringify(item.text).replace(/"/g, '&quot;')})">💬 ${item.title}</button>
        `).join('');
        toolBar.innerHTML = fixedHtml + customHtml;
      }
    });
  }

  window.saveAdminQuickReplyFromTab = function() {
    const tInp = document.getElementById('newAdminQuickTitle');
    const mInp = document.getElementById('newAdminQuickText');
    if (!tInp || !mInp || !tInp.value.trim() || !mInp.value.trim()) return alert('ခေါင်းစဉ်နှင့် စာသား အပြည့်အစုံ ဖြည့်ပါခင်ဗျာ။');
    fbDb.ref('chat_quick_replies').push({ title: tInp.value.trim(), text: mInp.value.trim() });
    tInp.value = ''; mInp.value = '';
  };

  window.editAdminQuickReplyFromTab = function(key, oldTitle, oldText) {
    const newTitle = prompt('ခေါင်းစဉ်တို ပြင်ဆင်ရန်:', oldTitle);
    if (newTitle === null || !newTitle.trim()) return;
    const newText = prompt('စာသား ပြင်ဆင်ရန်:', oldText);
    if (newText === null || !newText.trim()) return;
    fbDb.ref(`chat_quick_replies/${key}`).update({ title: newTitle.trim(), text: newText.trim() });
  };

  window.deleteAdminQuickReplyFromTab = function(key) {
    if (confirm('ဤ Quick Reply ကို ဖျက်မှာ သေချာပါသလား?')) fbDb.ref(`chat_quick_replies/${key}`).remove();
  };

  window.saveChatQrAccountsConfig = function() {
    const kpay = {
      bank: 'KBZPay',
      name: (document.getElementById('cfgChatKpayName')?.value || 'Ma Win Win Myint').trim(),
      phone: (document.getElementById('cfgChatKpayPhone')?.value || '09768124433').trim(),
      qr: 'kpay-qr.jpg'
    };
    const wave = {
      bank: 'WavePay',
      name: (document.getElementById('cfgChatWaveName')?.value || 'Nu Nu Htwe').trim(),
      phone: (document.getElementById('cfgChatWavePhone')?.value || '09768124433').trim(),
      qr: 'wave-qr.jpg'
    };
    fbDb.ref('chat_qr_accounts').set({ kpay, wave }).then(() => alert('✅ ငွေလွှဲအကောင့်များ သိမ်းဆည်းပြီးပါပြီ!'));
  };

  // ၂။ QR Card ပို့ရာတွင် စိတ်ကြိုက်ပြင်ထားသော အကောင့် + Copy ခလုတ် သုံးရန် Override လုပ်ခြင်း
  window.sendSmartQrCard = function(sessionId, bank = 'kpay') {
    if (typeof fbDb === 'undefined') return;
    const info = bank === 'wave' ? window.chatQrAccountsCache.wave : window.chatQrAccountsCache.kpay;
    fbDb.ref(`support_chats/${sessionId}/messages`).push({
      sender: 'admin',
      text: `${info.bank} ငွေလွှဲအကောင့်`,
      mediaUrl: info.qr,
      mediaType: 'qr_card',
      cardData: info,
      timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now()
    });
    fbDb.ref(`support_chats/${sessionId}`).update({ lastMessage: `💳 ${info.bank} QR ကတ် ပို့လိုက်သည်`, lastSender: 'admin', lastUpdate: Date.now() });
    fbDb.ref(`support_chats/${sessionId}/telegramThreadId`).once('value').then(snap => {
      fetch('/api/telegram-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sendLiveChat',
          topicId: snap.val() || null,
          messageText: `👑 <b>[Admin မှ ${info.bank} ငွေလွှဲကတ် ပို့လိုက်ပါသည်]</b>\n🏦 <b>${info.bank}</b>\n👤 အမည်: <b>${info.name}</b>\n📞 ဖုန်း: <code>${info.phone}</code>`
        })
      }).catch(() => {});
    });
  };

  window.copyChatQrPhone = function(btn, phoneNum) {
    navigator.clipboard.writeText(phoneNum).then(() => {
      const old = btn.innerHTML;
      btn.innerHTML = '✅ Copy ကူးပြီးပါပြီ (' + phoneNum + ')';
      btn.style.background = '#16a34a'; btn.style.color = '#fff';
      setTimeout(() => { btn.innerHTML = old; btn.style.background = 'linear-gradient(135deg,#eab308,#ca8a04)'; btn.style.color = '#000'; }, 2200);
    }).catch(() => alert('ဖုန်းနံပါတ်: ' + phoneNum));
  };

  // ၃။ Customer Live Radar (ဝယ်သူ ကြည့်နေသည့်ပစ္စည်း + Cart တန်ဖိုးကို Database သို့ အချိန်နှင့်တစ်ပြေးညီ ပို့ပေးခြင်း)
  function updateCustomerLiveRadar(viewingItemName) {
    const sId = window.currentGuestSessionId;
    if (!sId || typeof fbDb === 'undefined') return;
    let cartTotal = 0, cartCount = 0;
    try {
      const c = JSON.parse(localStorage.getItem('tm_cart') || '[]');
      cartCount = c.reduce((sum, i) => sum + Number(i.qty || 1), 0);
      cartTotal = c.reduce((sum, i) => sum + (Number(i.price || 0) * Number(i.qty || 1)), 0);
    } catch (e) {}
    if (!sId || !localStorage.getItem('tm_chat_active_' + sId)) return;
    const payload = { cartCount, cartTotal, lastActiveAt: Date.now() };
    if (viewingItemName) payload.viewingProduct = viewingItemName;
    fbDb.ref(`support_chats/${sId}/radar`).update(payload).catch(() => {});
  }
  setInterval(() => updateCustomerLiveRadar(), 12000);

  // ၄။ ဝယ်သူ Chat Box ထိပ်တွင် Online Badge ထည့်သွင်းခြင်း & 10-Min Auto Follow-up
  window.addEventListener('DOMContentLoaded', () => {
    bindChatConfigFromDb();

    const chatHeader = document.querySelector('#liveChatModal .modal-header, #liveChatModal h3');
    if (chatHeader && !document.getElementById('tmLiveOnlineBadge')) {
      const badge = document.createElement('div');
      badge.id = 'tmLiveOnlineBadge';
      badge.style.cssText = 'font-size:0.68rem; color:#4ade80; margin-top:2px; display:flex; align-items:center; gap:5px;';
      badge.innerHTML = '<span style="display:inline-block; width:7px; height:7px; background:#22c55e; border-radius:50%; box-shadow:0 0 6px #22c55e;"></span> Online • ပျမ်းမျှ ၁ မိနစ်အတွင်း ပြန်ဖြေပါသည်';
      chatHeader.appendChild(badge);
    }

    // Admin Inbox တွင် Active / Done Tab ခလုတ်များကို ဘယ်ဘက်စာရင်းအကွက် အပေါ်ထိပ်၌ သပ်ရပ်စွာ ထည့်သွင်းခြင်း
    const listContainer = document.getElementById('adminChatSessionsListContainer');
    if (listContainer && !document.getElementById('adminInboxStatusTabs')) {
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'display:flex; flex-direction:column; height:100%; min-width:0;';
      listContainer.parentElement.insertBefore(wrapper, listContainer);

      const tabs = document.createElement('div');
      tabs.id = 'adminInboxStatusTabs';
      tabs.style.cssText = 'display:flex; gap:6px; margin-bottom:8px; flex-shrink:0;';
      tabs.innerHTML = `
        <button type="button" id="tabInboxActive" onclick="switchAdminInboxTab('active')" style="flex:1; padding:6px 8px; font-size:0.74rem; border-radius:6px; border:1px solid #22c55e; background:#16a34a; color:#fff; cursor:pointer; font-weight:bold;">🟢 Active</button>
        <button type="button" id="tabInboxDone" onclick="switchAdminInboxTab('done')" style="flex:1; padding:6px 8px; font-size:0.74rem; border-radius:6px; border:1px solid #475569; background:#1e293b; color:#cbd5e1; cursor:pointer;">✅ Done</button>
      `;
      wrapper.appendChild(tabs);
      wrapper.appendChild(listContainer);
    }
    });

  window.switchAdminInboxTab = function(mode) {
    window.adminInboxFilterMode = mode;
    if (typeof setAdminChatFilter === 'function') {
      setAdminChatFilter(mode);
    }
    const bAct = document.getElementById('tabInboxActive');
    const bDone = document.getElementById('tabInboxDone');
    if (bAct && bDone) {
      bAct.style.background = mode === 'active' ? '#16a34a' : '#1e293b';
      bDone.style.background = mode === 'done' ? '#0284c7' : '#1e293b';
    }
  };

  window.toggleChatSessionDoneStatus = function(sessionId, markDone) {
    if (typeof fbDb === 'undefined') return;
    fbDb.ref(`support_chats/${sessionId}`).update({ status: markDone ? 'done' : 'active' });
  };

  // 10 မိနစ်ကြာ စကားငြိမ်နေပြီး အော်ဒါမတင်သေးပါက 1,000 Ks Auto Follow-up ပို့ပေးခြင်း
  setInterval(() => {
    const sId = window.currentGuestSessionId;
    if (!sId || typeof fbDb === 'undefined' || localStorage.getItem('tm_auto_followup_sent_' + sId)) return;
    fbDb.ref(`support_chats/${sId}`).once('value').then(snap => {
      const data = snap.val();
      if (!data || !data.lastUpdate || data.lastSender !== 'user') return;
      const idleMs = Date.now() - Number(data.lastUpdate);
      if (idleMs >= 10 * 60 * 1000) {
        localStorage.setItem('tm_auto_followup_sent_' + sId, '1');
        const code = 'WELCOME1K';
        fbDb.ref(`support_chats/${sId}/messages`).push({
          sender: 'bot',
          text: 'လူကြီးမင်း သိလိုသည်များ ထပ်မံမေးမြန်းနိုင်ပါတယ်ခင်ဗျာ။ ယခုမှာယူပါက အသုံးပြုနိုင်ရန် 1,000 Ks လျှော့ဈေးကူပွန် လက်ဆောင်ပေးလိုက်ပါတယ်ခင်ဗျာ 🎁',
          mediaType: 'coupon_card',
          cardData: { code, discount: 1000, amount: 1000 },
          timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          timestamp: Date.now()
        });
      }
    });
  }, 60000);
})();

// === Extracted from script [13] ===
// =========================================================================
// UNIFIED BUG FIXES, AUTOFILL GUARD, 18+ GATE, POLICY & PRICE FILTER
// =========================================================================
function sanitizeSearchAutofill(el) {
  if (!el) return;
  const v = String(el.value || '');
  if (v.includes('@') && /gmail\.com|yahoo\.com|hotmail\.com|outlook\.com/i.test(v)) {
    el.value = '';
  }
}

function clearAllAutofilledSearchBoxes() {
  ['searchInput', 'adminProductSearchInput', 'adminStockSearchInput', 'adminOrderSearchInput', 'adminCustomerSearchInput', 'adminAnalyticsSearchInput', 'trackOrderIdInput', 'publicDeliSearch'].forEach(id => {
    const el = document.getElementById(id);
    if (el && el.value && el.value.includes('@')) {
      el.value = '';
      if (id === 'searchInput' && typeof renderCatalog === 'function') renderCatalog();
    }
  });
}
[100, 500, 1500].forEach(ms => setTimeout(clearAllAutofilledSearchBoxes, ms));
window.addEventListener('pageshow', clearAllAutofilledSearchBoxes);

function inquireProductInLiveChat() {
  if (!currentDetailProduct) return;
  const prod = currentDetailProduct;
  closeModal('productDetailModal');
  openModal('liveChatModal');
  const prev = document.getElementById('chatProductInquiryPreview');
  const thumb = (Array.isArray(prod.images) && prod.images[0]) || prod.image || 'logo.png';
  if (prev) {
    prev.innerHTML = `<div style="background:rgba(212,175,55,0.15); border:1px solid var(--gold); border-radius:8px; padding:6px 10px; margin-bottom:6px; font-size:0.73rem; display:flex; align-items:center; justify-content:space-between; gap:6px;"><div style="display:flex; align-items:center; gap:6px; min-width:0;"><img src="${thumb}" style="width:32px; height:32px; border-radius:4px; object-fit:cover;" loading="lazy" decoding="async"><div style="min-width:0;"><b style="color:#fff; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${prod.name}</b><span style="color:var(--gold);">${Number(prod.price).toLocaleString()} MMK</span></div></div><button type="button" onclick="sendProductInquiryMessage()" style="background:var(--gold); color:#000; border:none; border-radius:5px; padding:4px 8px; font-weight:bold; font-size:11px; cursor:pointer;">မေးမည်</button></div>`;
  }
}

function closeInAppMediaViewer() {
  const box = document.getElementById('inAppMediaContainer');
  if (box) box.innerHTML = '';
  const modal = document.getElementById('inAppMediaModal');
  if (modal) { modal.classList.remove('active'); modal.style.display = 'none'; }
}

window.selectCategoryFromSheet = function(cat) {
  closeCategorySheet();
  if (typeof selectCategoryByName === 'function') selectCategoryByName(cat);
};

function confirmAge18Plus() {
  localStorage.setItem('tm_age_verified_18', 'true');
  document.getElementById('ageGateModal')?.classList.remove('active');
}
window.addEventListener('load', () => {
  if (localStorage.getItem('tm_age_verified_18') !== 'true') {
    document.getElementById('ageGateModal')?.classList.add('active');
  }
});

function openPolicyModal(type) {
  const policies = {
    privacy: {
      title: '🔒 ကိုယ်ရေးလုံခြုံမှု မူဝါဒ (Privacy Policy)',
      body: '• ဝယ်ယူသူ၏ အမည်၊ ဖုန်းနံပါတ်နှင့် လိပ်စာများကို ပစ္စည်းပို့ဆောင်ရန်အတွက်သာ အသုံးပြုပါသည်။\n• မည်သည့်ပြင်ပအဖွဲ့အစည်းသို့မျှ မျှဝေခြင်း မပြုပါ။\n• ဝက်ဘ်ဆိုက်ပေါ်ရှိ Privacy Mask (မျက်နှာဖုံးခလုတ်) နှင့် Quick Exit (🚨) တို့ကို အချိန်မရွေး အသုံးပြုနိုင်ပါသည်။'
    },
    return: {
      title: '🔄 အာမခံနှင့် ပြန်လည်လဲလှယ်ခြင်း မူဝါဒ',
      body: '• တစ်ကိုယ်ရေသုံးပစ္စည်းများဖြစ်သည့်အတွက် အသုံးပြုပြီး/ပါကင်ဖောက်ပြီး ပစ္စည်းများကို ပြန်လည်လဲလှယ်၍ မရပါ။\n• ပစ္စည်းမှားယွင်းပို့မိခြင်း သို့မဟုတ် စက်ပိုင်းဆိုင်ရာချို့ယွင်းမှု ရှိပါက ပစ္စည်းလက်ခံရရှိပြီး ၂၄ နာရီအတွင်း Unboxing Video ဖြင့် အကြောင်းကြားပါက အသစ်ပြန်လည်လဲလှယ်ပေးပါသည်။'
    },
    shipping: {
      title: '📦 ၁၀၀% လျှို့ဝှက်ထုပ်ပိုး ပို့ဆောင်မှု',
      body: '• ပါဆယ်အပြင်ဘက်တွင် ဆိုင်အမည်အစား "PS Online" နှင့် "Cosmetics" ဟုသာ ဖော်ပြပေးပို့ပါသည်။\n• အတွင်းပစ္စည်း မမြင်ရအောင် အလွှာထပ်၍ သေချာစွာ ထုပ်ပိုးပေးပါသည်။\n• ပို့ဆောင်ရေးဝန်ထမ်း (Delivery) မှလည်း အတွင်းပစ္စည်းကို သိရှိမည်မဟုတ်ပါ။'
    }
  };
  const p = policies[type] || policies.privacy;
  document.getElementById('policyModalTitle').textContent = p.title;
  document.getElementById('policyModalBody').textContent = p.body;
  openModal('policyInfoModal');
}

// =========================================================================
// DYNAMIC ADMIN-EDITABLE PRICE FILTER BAR (CLOUD SYNC)
// =========================================================================
var priceFilterConfig = {
  enabled: true,
  showCod: true,
  items: [
    { id: 'pf_1', label: '၁၀,၀၀၀ အောက်', min: 0, max: 9999 },
    { id: 'pf_2', label: '၁၀,၀၀၀ - ၃၀,၀၀၀', min: 10000, max: 30000 },
    { id: 'pf_3', label: '၃၀,၀၀၀ အထက်', min: 30001, max: null }
  ]
};
try {
  const savedPf = JSON.parse(localStorage.getItem('tm_price_filter_config'));
  if (savedPf && Array.isArray(savedPf.items)) {
    priceFilterConfig = Object.assign(priceFilterConfig, savedPf);
  }
} catch (e) {}

window.currentPriceRangeFilter = 'all';

function renderStorefrontPriceFilterBar() {
  const bar = document.getElementById('priceFilterBar');
  if (!bar) return;

  if (priceFilterConfig.enabled === false) {
    bar.style.display = 'none';
    if (window.currentPriceRangeFilter !== 'all') {
      window.currentPriceRangeFilter = 'all';
      if (typeof renderCatalog === 'function') renderCatalog();
    }
    return;
  }

  bar.style.display = 'flex';
  const cur = window.currentPriceRangeFilter || 'all';

  let html = `<button type="button" class="price-chip ${cur === 'all' ? 'active' : ''}" onclick="setPriceRangeFilter('all', this)">💰 ဈေးအားလုံး</button>`;
  html += (priceFilterConfig.items || []).map(item =>
    `<button type="button" class="price-chip ${cur === item.id ? 'active' : ''}" onclick="setPriceRangeFilter('${item.id}', this)">${item.label}</button>`
  ).join('');

  if (priceFilterConfig.showCod !== false) {
    html += `<button type="button" class="price-chip ${cur === 'cod_only' ? 'active' : ''}" onclick="setPriceRangeFilter('cod_only', this)">💵 COD ရပစ္စည်းများ</button>`;
  }

  bar.innerHTML = html;
}

function renderAdminPriceFiltersUI() {
  const chkEn = document.getElementById('cfgPriceBarEnabled');
  const chkCod = document.getElementById('cfgPriceBarShowCod');
  if (chkEn) chkEn.checked = priceFilterConfig.enabled !== false;
  if (chkCod) chkCod.checked = priceFilterConfig.showCod !== false;

  const listEl = document.getElementById('adminPriceFiltersList');
  if (!listEl) return;

  const items = priceFilterConfig.items || [];
  if (!items.length) {
    listEl.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:0.74rem; padding:8px;">ဈေးနှုန်း Filter ခလုတ် မရှိသေးပါ</div>';
    return;
  }

  listEl.innerHTML = items.map((it, idx) => {
    const minVal = Number(it.min) || 0;
    const maxText = (it.max !== null && it.max !== undefined && it.max !== '') ? `${Number(it.max).toLocaleString()} Ks` : 'အထက် (∞)';
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; background:#0f172a; border:1px solid #334155; border-radius:7px; padding:6px 9px;">
        <div style="min-width:0; flex:1;">
          <b style="color:var(--gold-light); font-size:0.78rem;">${it.label}</b>
          <div style="font-size:0.68rem; color:#94a3b8;">${minVal.toLocaleString()} Ks မှ ${maxText}</div>
        </div>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button type="button" class="btn-secondary" style="padding:3px 7px;" onclick="movePriceFilter(${idx}, -1)" ${idx === 0 ? 'disabled style="opacity:0.35; padding:3px 7px;"' : ''}>↑</button>
          <button type="button" class="btn-secondary" style="padding:3px 7px;" onclick="movePriceFilter(${idx}, 1)" ${idx === items.length - 1 ? 'disabled style="opacity:0.35; padding:3px 7px;"' : ''}>↓</button>
          <button type="button" class="action-badge" style="background:#f59e0b; color:#000;" onclick="editPriceFilter(${idx})">ပြင်</button>
          <button type="button" class="action-badge" style="background:#ef4444; color:#fff;" onclick="deletePriceFilter(${idx})">ဖျက်</button>
        </div>
      </div>
    `;
  }).join('');
}

function savePriceFiltersCloud() {
  const chkEn = document.getElementById('cfgPriceBarEnabled');
  const chkCod = document.getElementById('cfgPriceBarShowCod');
  if (chkEn) priceFilterConfig.enabled = chkEn.checked;
  if (chkCod) priceFilterConfig.showCod = chkCod.checked;

  localStorage.setItem('tm_price_filter_config', JSON.stringify(priceFilterConfig));
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('shop_settings/priceFilters').set(priceFilterConfig).catch(err => console.warn('PriceFilter Sync:', err));
  }
  renderStorefrontPriceFilterBar();
  renderAdminPriceFiltersUI();
}

function addOrUpdatePriceFilter() {
  const label = (document.getElementById('pfLabelInput')?.value || '').trim();
  const minRaw = document.getElementById('pfMinInput')?.value;
  const maxRaw = document.getElementById('pfMaxInput')?.value;
  const editIdx = document.getElementById('editPriceFilterIdx')?.value;

  if (!label) return alert('ခလုတ်အမည် ရိုက်ထည့်ပေးပါ (ဥပမာ- ၅,၀၀၀ အောက်)');

  const minVal = minRaw !== '' && minRaw !== undefined ? Math.max(0, Number(minRaw) || 0) : 0;
  const maxVal = (maxRaw !== '' && maxRaw !== undefined && Number(maxRaw) > 0) ? Number(maxRaw) : null;
  if (maxVal !== null && maxVal < minVal) {
    return alert('အများဆုံးဈေး (Max) သည် အနည်းဆုံးဈေး (Min) ထက် ကြီးရပါမည်');
  }

  if (!Array.isArray(priceFilterConfig.items)) priceFilterConfig.items = [];

  if (editIdx !== '' && priceFilterConfig.items[Number(editIdx)]) {
    const idx = Number(editIdx);
    priceFilterConfig.items[idx] = { ...priceFilterConfig.items[idx], label, min: minVal, max: maxVal };
  } else {
    priceFilterConfig.items.push({ id: 'pf_' + Date.now(), label, min: minVal, max: maxVal });
  }

  resetPriceFilterForm();
  savePriceFiltersCloud();
  if (typeof showToast === 'function') showToast('ဈေးနှုန်း Filter ခလုတ် သိမ်းဆည်းပြီးပါပြီ!');
}

function editPriceFilter(idx) {
  const it = (priceFilterConfig.items || [])[idx];
  if (!it) return;
  document.getElementById('editPriceFilterIdx').value = String(idx);
  document.getElementById('pfLabelInput').value = it.label || '';
  document.getElementById('pfMinInput').value = it.min || 0;
  document.getElementById('pfMaxInput').value = (it.max !== null && it.max !== undefined) ? it.max : '';
  document.getElementById('btnSavePriceFilter').innerHTML = '<i class="fas fa-save"></i> ပြင်ဆင်ချက် သိမ်းမည်';
  document.getElementById('btnCancelPriceFilterEdit').style.display = 'block';
}

function resetPriceFilterForm() {
  if (document.getElementById('editPriceFilterIdx')) document.getElementById('editPriceFilterIdx').value = '';
  if (document.getElementById('pfLabelInput')) document.getElementById('pfLabelInput').value = '';
  if (document.getElementById('pfMinInput')) document.getElementById('pfMinInput').value = '';
  if (document.getElementById('pfMaxInput')) document.getElementById('pfMaxInput').value = '';
  if (document.getElementById('btnSavePriceFilter')) document.getElementById('btnSavePriceFilter').innerHTML = '<i class="fas fa-plus"></i> ဈေး Filter ခလုတ် ထည့်မည်';
  if (document.getElementById('btnCancelPriceFilterEdit')) document.getElementById('btnCancelPriceFilterEdit').style.display = 'none';
}

async function deletePriceFilter(idx) {
  const it = (priceFilterConfig.items || [])[idx];
  if (!it || !confirm(`"${it.label}" ခလုတ်ကို ဖျက်မှာ သေချာပါသလား?`)) return;
  priceFilterConfig.items.splice(idx, 1);
  if (window.currentPriceRangeFilter === it.id) window.currentPriceRangeFilter = 'all';
  savePriceFiltersCloud();
}
function movePriceFilter(idx, delta) {
  const items = priceFilterConfig.items || [];
  const target = idx + delta;
  if (target < 0 || target >= items.length) return;
  [items[idx], items[target]] = [items[target], items[idx]];
  savePriceFiltersCloud();
}

window.setPriceRangeFilter = function(rangeId, btn) {
  window.currentPriceRangeFilter = rangeId;
  document.querySelectorAll('#priceFilterBar .price-chip').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  if (typeof renderCatalog === 'function') renderCatalog();
};

(function wrapCatalogWithPriceFilter() {
  if (typeof renderCatalog !== 'function' || renderCatalog._priceWrapped) return;
  const origRender = renderCatalog;
  window.renderCatalog = function() {
    const r = window.currentPriceRangeFilter || 'all';
    if (r === 'all') return origRender();
    const backup = products;
    products = (backup || []).filter(p => {
      const price = Number(p.price || 0);
      if (r === 'cod_only') return !(typeof isProductNonCod === 'function' ? isProductNonCod(p) : p.isNonCod);
      const rule = (priceFilterConfig.items || []).find(it => it.id === r);
      if (!rule) return true;
      const minOk = price >= (Number(rule.min) || 0);
      const maxOk = (rule.max === null || rule.max === undefined || rule.max === '') ? true : price <= Number(rule.max);
      return minOk && maxOk;
    });
    try { origRender(); } finally { products = backup; }
  };
  window.renderCatalog._priceWrapped = true;
})();

// Firebase Realtime Sync & Initial Render
window.addEventListener('DOMContentLoaded', () => {
  renderStorefrontPriceFilterBar();
  renderAdminPriceFiltersUI();
  if (typeof fbDb !== 'undefined') {
    fbDb.ref('shop_settings/priceFilters').on('value', snap => {
      const val = snap.val();
      if (val && Array.isArray(val.items)) {
        priceFilterConfig = Object.assign(priceFilterConfig, val);
        localStorage.setItem('tm_price_filter_config', JSON.stringify(priceFilterConfig));
        renderStorefrontPriceFilterBar();
        renderAdminPriceFiltersUI();
      }
    });
  }
});
// =========================================================================
// FAST MODERN LIVE CHAT INBOX ENHANCER (FIXED LAYOUT + DELETE BUTTON)
// =========================================================================
(function initModernLiveChatUpgrade() {
  window._tmAdminChatSearchQuery = '';
  window._tmChatTabMode = 'active';
  window._tmSafeChatsCache = {};

  // Done ဘက်မှာ မညီမညာ လုံးဝမဖြစ်စေရန် CSS !important ဖြင့် အသေချုပ်ခြင်း
  if (!document.getElementById('tmLiveChatLayoutFixStyle')) {
    const st = document.createElement('style');
    st.id = 'tmLiveChatLayoutFixStyle';
    st.textContent = `
      div:has(> #adminChatSessionsListContainer) {
        display: flex !important;
        flex-direction: column !important;
        justify-content: flex-start !important;
        align-items: stretch !important;
        align-content: flex-start !important;
        gap: 6px !important;
        height: 100% !important;
        min-height: 0 !important;
      }
      div:has(> #adminChatSessionsListContainer) > *:not(#adminChatSessionsListContainer) {
        flex: 0 0 auto !important;
        margin-top: 0 !important;
        margin-bottom: 0 !important;
      }
      #tmAdminChatSearchInput {
        flex: 0 0 34px !important;
        height: 34px !important;
        margin: 0 !important;
      }
      #adminChatSessionsListContainer {
        flex: 1 1 0% !important;
        min-height: 0 !important;
        height: auto !important;
        overflow-y: auto !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: flex-start !important;
        align-items: stretch !important;
      }
      .tm-chat-del-btn {
        background: rgba(239, 68, 68, 0.14);
        border: 1px solid rgba(239, 68, 68, 0.35);
        color: #f87171;
        width: 24px;
        height: 24px;
        border-radius: 6px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 0.68rem;
        cursor: pointer;
        flex-shrink: 0;
        transition: all 0.15s ease;
      }
      .tm-chat-del-btn:hover {
        background: #ef4444;
        color: #fff;
        border-color: #ef4444;
      }
    `;
    document.head.appendChild(st);
  }

  function formatChatTimeAgo(ts) {
    if (!ts) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
    if (diffSec < 60) return 'ခုလေးတင်';
    if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm';
    if (diffSec < 86400) return Math.floor(diffSec / 3600) + 'h';
    return Math.floor(diffSec / 86400) + 'd';
  }

  function getAvatarColor(sid) {
    const colors = ['#8b5cf6', '#ec4899', '#06b6d4', '#10b981', '#f59e0b', '#6366f1'];
    let sum = 0;
    for (let i = 0; i < sid.length; i++) sum += sid.charCodeAt(i);
    return colors[sum % colors.length];
  }

  function getMergedCache() {
    if (typeof _adminChatsCache === 'object' && _adminChatsCache && Object.keys(_adminChatsCache).length > 0) {
      window._tmSafeChatsCache = Object.assign({}, window._tmSafeChatsCache, _adminChatsCache);
    }
    return window._tmSafeChatsCache;
  }

  function fixLeftColumnLayout() {
    const listBox = document.getElementById('adminChatSessionsListContainer');
    if (!listBox) return;
    const parent = listBox.parentElement;
    if (!document.getElementById('tmAdminChatSearchInput') && parent) {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.id = 'tmAdminChatSearchInput';
      inp.className = 'tm-chat-search-input';
      inp.placeholder = '🔍 Guest ID သို့မဟုတ် စာသား ရှာရန်...';
      inp.oninput = function() {
        window._tmAdminChatSearchQuery = (this.value || '').trim().toLowerCase();
        window.fastRenderAdminChatList();
      };
      parent.insertBefore(inp, listBox);
    }
  }

  function updateTabButtonStyles(mode) {
    const btnA = document.getElementById('adminChatTabActive');
    const btnD = document.getElementById('adminChatTabDone');
    if (btnA) {
      btnA.style.background = mode === 'active' ? '#10b981' : 'rgba(255,255,255,0.08)';
      btnA.style.color = mode === 'active' ? '#fff' : '#94a3b8';
    }
    if (btnD) {
      btnD.style.background = mode === 'done' ? '#10b981' : 'rgba(255,255,255,0.08)';
      btnD.style.color = mode === 'done' ? '#fff' : '#94a3b8';
    }
  }

  // မလိုချင်သော Chat ကို Modern Glassmorphism Modal ဖြင့် အတည်ပြုပြီး အပြီးဖျက်ခြင်း
  window._tmDeleteChatSession = function(event, sid) {
    if (event) event.stopPropagation();

    const oldModal = document.getElementById('tmModernDeleteChatModal');
    if (oldModal) oldModal.remove();

    const overlay = document.createElement('div');
    overlay.id = 'tmModernDeleteChatModal';
    overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 2147483647;
      background: rgba(7, 5, 18, 0.78); backdrop-filter: blur(8px);
      display: flex; align-items: center; justify-content: center; padding: 16px;
      animation: fadeIn 0.16s ease;
    `;

    overlay.innerHTML = `
      <div style="
        width: 100%; max-width: 360px;
        background: linear-gradient(160deg, #1b1433 0%, #110c22 100%);
        border: 1.5px solid rgba(239, 68, 68, 0.55);
        border-radius: 16px; padding: 22px 20px 18px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.78), 0 0 26px rgba(239, 68, 68, 0.16);
        color: #fff; font-family: inherit; text-align: center;
      ">
        <div style="
          width: 48px; height: 48px; margin: 0 auto 12px;
          border-radius: 50%;
          background: rgba(239, 68, 68, 0.15);
          border: 1px solid rgba(239, 68, 68, 0.45);
          display: flex; align-items: center; justify-content: center;
          color: #f87171; font-size: 1.15rem;
          box-shadow: 0 0 18px rgba(239, 68, 68, 0.25);
        ">
          <i class="fas fa-trash-alt"></i>
        </div>

        <div style="font-size: 0.95rem; font-weight: 700; color: #fff; margin-bottom: 6px;">
          စကားဝိုင်းကို အပြီးဖျက်မလား?
        </div>

        <div style="
          display: inline-block; padding: 3px 10px; margin-bottom: 10px;
          border-radius: 20px; background: rgba(212, 175, 55, 0.14);
          border: 1px solid rgba(212, 175, 55, 0.4);
          color: #fde047; font-size: 0.76rem; font-weight: 600;
        ">${sid}</div>

        <div style="font-size: 0.75rem; color: #94a3b8; line-height: 1.5; margin-bottom: 18px;">
          ဤစကားဝိုင်းထဲရှိ စာသားနှင့် မှတ်တမ်းအားလုံးကို Database မှ အပြီးတိုင် ဖျက်ပစ်မည်ဖြစ်ပြီး ပြန်လည်ရယူနိုင်မည် မဟုတ်ပါ။
        </div>

        <div style="display: flex; gap: 8px;">
          <button type="button" id="tmDelChatCancelBtn" style="
            flex: 1; padding: 9px; border-radius: 10px;
            background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14);
            color: #cbd5e1; font-size: 0.8rem; font-weight: 600; cursor: pointer;
          ">မဖျက်တော့ပါ</button>
          <button type="button" id="tmDelChatConfirmBtn" style="
            flex: 1.25; padding: 9px; border-radius: 10px;
            background: linear-gradient(135deg, #ef4444, #b91c1c); border: none;
            color: #fff; font-size: 0.82rem; font-weight: 700; cursor: pointer;
            box-shadow: 0 4px 14px rgba(239, 68, 68, 0.4);
          "><i class="fas fa-trash-alt"></i> အပြီးဖျက်မည်</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const closeModal = () => {
      document.removeEventListener('keydown', escHandler);
      overlay.remove();
    };
    const escHandler = (e) => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', escHandler);

    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    document.getElementById('tmDelChatCancelBtn').onclick = closeModal;

    document.getElementById('tmDelChatConfirmBtn').onclick = () => {
      closeModal();

      if (typeof fbDb !== 'undefined') {
        fbDb.ref(`support_chats/${sid}`).remove().catch(() => {});
      }
      if (window._tmSafeChatsCache) delete window._tmSafeChatsCache[sid];
      if (typeof _adminChatsCache === 'object' && _adminChatsCache) delete _adminChatsCache[sid];

      if (typeof adminActiveSelectedSession !== 'undefined' && adminActiveSelectedSession === sid) {
        adminActiveSelectedSession = null;
        const hdr = document.getElementById('adminActiveChatHeader');
        const msgBox = document.getElementById('adminActiveChatMessages');
        const repBar = document.getElementById('adminChatReplyBar');
        if (hdr) hdr.innerHTML = 'စကားပြောလိုသော ဝယ်သူကို ဘယ်ဘက်မှ ရွေးချယ်ပါ';
        if (msgBox) msgBox.innerHTML = '<p style="color:var(--text-muted); font-size:0.75rem; text-align:center; margin-top:30px;">Chat ရွေးချယ်ထားခြင်း မရှိသေးပါ</p>';
        if (repBar) repBar.style.display = 'none';
      }

      window.fastRenderAdminChatList();
      if (typeof showToast === 'function') showToast(`🗑️ "${sid}" ကို ဖျက်ပြီးပါပြီ`);
    };
  };

  window._tmSelectChatCard = function(el, sid) {
    document.querySelectorAll('#adminChatSessionsListContainer .tm-chat-session-card').forEach(c => {
      c.classList.remove('active');
    });
    if (el) {
      el.classList.add('active');
      el.classList.remove('unread');
      const dot = el.querySelector('.tm-chat-unread-dot');
      if (dot) dot.remove();
    }
    if (typeof selectAdminChatSession === 'function') selectAdminChatSession(sid);
    else if (typeof openAdminChat === 'function') openAdminChat(sid);
    fixLeftColumnLayout();
  };

  window.fastRenderAdminChatList = function(forceMode) {
    if (forceMode) window._tmChatTabMode = forceMode;
    fixLeftColumnLayout();
    updateTabButtonStyles(window._tmChatTabMode);

    const container = document.getElementById('adminChatSessionsListContainer');
    if (!container) return;

    const cache = getMergedCache();
    if (Object.keys(cache).length === 0) {
      if (typeof fbDb !== 'undefined' && !window._tmFetchingChatFallback) {
        window._tmFetchingChatFallback = true;
        fbDb.ref('support_chats').once('value').then(snap => {
          window._tmFetchingChatFallback = false;
          const val = snap.val();
          if (val && typeof val === 'object') {
            window._tmSafeChatsCache = val;
            window._adminChatsCache = val;
            if (typeof _adminChatsCache !== 'undefined') _adminChatsCache = val;
            window.fastRenderAdminChatList();
          }
        }).catch(() => { window._tmFetchingChatFallback = false; });
      }
      return;
    }

    const curFilter = window._tmChatTabMode || 'active';
    const q = window._tmAdminChatSearchQuery || '';

    const entries = Object.entries(cache).filter(([sid, data]) => {
      if (!data || typeof data !== 'object') return false;
      if (data.deleted) return false;
      if (!data.messages && !data.lastMessage) return false;
      const isDone = data.status === 'done';
      if (curFilter === 'done' && !isDone) return false;
      if (curFilter !== 'done' && isDone) return false;
      if (q) {
        const lastTxt = String(data.lastMessage || '').toLowerCase();
        if (!sid.toLowerCase().includes(q) && !lastTxt.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (Number(b[1].lastUpdate) || 0) - (Number(a[1].lastUpdate) || 0));

    if (!entries.length) {
      container.innerHTML = `<div style="color:#64748b; font-size:0.75rem; text-align:center; padding:24px 8px;">${curFilter === 'done' ? 'Done စာရင်း မရှိသေးပါ' : 'Active စကားဝိုင်း မရှိသေးပါ'}</div>`;
      return;
    }

    container.innerHTML = entries.map(([sid, data]) => {
      const isSelected = (typeof adminActiveSelectedSession !== 'undefined' && adminActiveSelectedSession === sid);
      const lastMsg = String(data.lastMessage || 'စာသားမရှိသေးပါ');
      const isUnread = !lastMsg.startsWith('Admin:') && data.status !== 'done' && !isSelected;
      const initials = sid.replace(/[^0-9a-zA-Z]/g, '').slice(-2).toUpperCase() || 'G';
      const timeTxt = formatChatTimeAgo(data.lastUpdate);
      const safeSid = sid.replace(/'/g, "\\'");

      return `
        <div class="tm-chat-session-card ${isSelected ? 'active' : ''} ${isUnread ? 'unread' : ''}" onclick="window._tmSelectChatCard(this, '${safeSid}')">
          <div class="tm-chat-avatar" style="background:${getAvatarColor(sid)};">
            ${initials}
            ${isUnread ? '<span class="tm-chat-unread-dot" title="မဖတ်ရသေးသော စာအသစ်"></span>' : ''}
          </div>
          <div style="min-width:0; flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
              <b style="color:${isSelected ? '#10b981' : '#fde047'}; font-size:0.76rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${sid}</b>
              <span style="font-size:0.62rem; color:#94a3b8; flex-shrink:0;">${timeTxt}</span>
            </div>
            <div style="font-size:0.7rem; color:${isUnread ? '#fff' : '#94a3b8'}; font-weight:${isUnread ? '600' : '400'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
              ${lastMsg}
            </div>
          </div>
          <button type="button" class="tm-chat-del-btn" onclick="window._tmDeleteChatSession(event, '${safeSid}')" title="ဤ Chat ကို ဖျက်မည်">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      `;
    }).join('');
  };

  document.addEventListener('click', function(e) {
    const btn = e.target.closest('#adminChatTabActive, #adminChatTabDone');
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const mode = btn.id === 'adminChatTabDone' ? 'done' : 'active';
    window.fastRenderAdminChatList(mode);
  }, true);

  window.setAdminChatFilter = function(mode) {
    window.fastRenderAdminChatList(mode === 'done' ? 'done' : 'active');
  };
  // ကုဒ်အဟောင်း (× ခလုတ် + Browser Confirm) ပြန်မဖုံးစေရန် အသေချိတ်ဆက်ခြင်း
  window.renderAdminChatSessionsList = function() {
    if (typeof fbDb !== 'undefined') {
      fbDb.ref('support_chats').off('value');
      fbDb.ref('support_chats').on('value', snap => {
        const val = snap.val();
        if (val && typeof val === 'object') {
          window._tmSafeChatsCache = val;
          window._adminChatsCache = val;
          if (typeof _adminChatsCache !== 'undefined') _adminChatsCache = val;
          Object.entries(val).forEach(([sid, sdata]) => {
            if (sdata && sdata.messages && typeof _adminChatMsgsBySession === 'object') {
              _adminChatMsgsBySession[sid] = sdata.messages;
            }
          });
        }
        window.fastRenderAdminChatList();
        if (typeof adminActiveSelectedSession !== 'undefined' && adminActiveSelectedSession && typeof window._renderActiveChatMsgs === 'function') {
          const activeData = (window._tmSafeChatsCache || {})[adminActiveSelectedSession] || {};
          window._renderActiveChatMsgs(activeData.messages || null);
        }
      });
    } else {
      window.fastRenderAdminChatList();
    }
  };
})();


// ============================================================================
// CART DUPLICATE FREE-DELI BAR REMOVAL & POST-ORDER TOWNSHIP RESET (V174)
// ============================================================================
(function() {
  function removeDuplicateFreeDeliBar() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;
    const nodes = Array.from(cartModal.querySelectorAll('div, p, span'));
    nodes.forEach(el => {
      const t = (el.textContent || '').trim();
      const isDupFreeDeli =
        t.includes('ထပ်ဝယ်လျှင် ပို့ဆောင်ခ အခမဲ့ ရပါမည်') ||
        t.includes('ပို့ဆောင်ခ အခမဲ့ (Free Delivery) ရရှိပါပြီ');
      if (isDupFreeDeli && !t.includes('Mystery Gift') && el.offsetHeight > 0 && el.offsetHeight < 120) {
        const box = el.closest('div[style*="border"], div[style*="background"], div[style*="margin"]') || el.parentElement;
        if (box && !box.textContent.includes('Mystery Gift')) {
          box.style.display = 'none';
        }
      }
    });
  }

  window.tlmResetTownshipAndDelivery = function() {
    try {
      document.querySelectorAll('#cartModal input, #cartModal textarea').forEach(el => {
        if (el.type !== 'hidden' && el.type !== 'radio' && el.type !== 'checkbox') {
          el.value = '';
        }
      });
      if (typeof window.selectedTownship !== 'undefined') window.selectedTownship = '';
      if (typeof window.currentTownship !== 'undefined') window.currentTownship = '';
      if (typeof window.selectedDeliveryMethod !== 'undefined') window.selectedDeliveryMethod = null;
      if (typeof window.selectedDeliveryFee !== 'undefined') window.selectedDeliveryFee = 0;
      if (typeof window.currentDeliveryFee !== 'undefined') window.currentDeliveryFee = 0;
      if (typeof window.appliedPromo !== 'undefined') window.appliedPromo = null;
      if (typeof window.appliedPromoCode !== 'undefined') window.appliedPromoCode = '';
      if (typeof window.promoDiscount !== 'undefined') window.promoDiscount = 0;
      if (typeof window.activeVipMember !== 'undefined') window.activeVipMember = null;
      if (typeof window.currentVipMember !== 'undefined') window.currentVipMember = null;
      if (typeof window.linkedVipMember !== 'undefined') window.linkedVipMember = null;
      if (typeof window.appliedInviteCode !== 'undefined') window.appliedInviteCode = '';
      if (typeof window.vipDiscountPercent !== 'undefined') window.vipDiscountPercent = 0;

      Object.keys(localStorage).forEach(k => {
        if (/township|city|deli_method|delivery_method|promo|coupon|discount|vip|member|invite|cust_name|cust_phone|cust_addr/i.test(k)) {
          localStorage.removeItem(k);
        }
      });

      [
        'deliveryMethodSection', 'deliveryOptionsBox', 'townshipClearBtn', 'clearTownshipBtn',
        'vipStatusBadge', 'vipBenefitBanner', 'memberLinkedStatus', 'promoAppliedStatus'
      ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
      document.querySelectorAll('.delivery-option-card, [data-delivery-method]').forEach(card => {
        card.classList.remove('active', 'selected');
      });

      if (typeof window.tlmClearLinkedMember === 'function') window.tlmClearLinkedMember();
      if (typeof window.renderCartUI === 'function') window.renderCartUI();
      if (typeof window.updateCartTotal === 'function') window.updateCartTotal();
    } catch (_) {}
  };

  setInterval(removeDuplicateFreeDeliBar, 350);

  // Watch for cart emptying after an order is placed and automatically clear township & delivery
  let prevCartLen = 0;
  setInterval(() => {
    const curLen = (typeof cart !== 'undefined' && Array.isArray(cart)) ? cart.length : 0;
    if (prevCartLen > 0 && curLen === 0) {
      window.tlmResetTownshipAndDelivery();
    }
    prevCartLen = curLen;
  }, 400);
})();


// ============================================================================
// SMOOTH DEBOUNCED PHONE INPUT VIP CHECK (ELIMINATES PAGE FLICKER) (V175)
// ============================================================================
(function() {
  let vipCheckTimer = null;
  let lastCheckedPhone = null;

  function installSmoothPhoneVipCheck() {
    if (window.__tlmSmoothVipCheckInstalled) return;
    if (typeof window.checkVipBenefitsOnPhoneInput !== 'function') return;
    window.__tlmSmoothVipCheckInstalled = true;

    const origCheck = window.checkVipBenefitsOnPhoneInput;
    window.checkVipBenefitsOnPhoneInput = function(phoneVal) {
      const inp = document.getElementById('custPhone') || document.getElementById('orderPhone') || document.querySelector('input[placeholder*="09"]');
      const raw = String(phoneVal !== undefined ? phoneVal : (inp ? inp.value : '')).replace(/\D/g, '');

      // Skip unnecessary re-renders while user is still typing < 7 digits
      if (raw.length > 0 && raw.length < 7) return;
      if (raw === lastCheckedPhone && raw.length >= 7) return;

      clearTimeout(vipCheckTimer);
      vipCheckTimer = setTimeout(() => {
        lastCheckedPhone = raw;
        try {
          origCheck.call(this, raw);
        } catch (e) {
          console.warn('VIP check skipped:', e);
        }
      }, 350);
    };
  }

  setInterval(installSmoothPhoneVipCheck, 300);
})();


// ============================================================================
// REMOVE DUPLICATE COD WARNING BANNER IN CHECKOUT (V176)
// ============================================================================
(function() {
  function hideDuplicateCodNotice() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;
    const boxes = Array.from(cartModal.querySelectorAll('div, p'));
    const hasShortBanner = boxes.some(el => (el.textContent || '').includes('ခြင်းတောင်းထဲရှိ ပစ္စည်းအတွက် COD မရပါ'));
    if (!hasShortBanner) return;

    boxes.forEach(el => {
      const t = (el.textContent || '').trim();
      if (t.includes('လူကြီးမင်း ရွေးချယ်ထားသော ပစ္စည်းများထဲတွင် COD') && !t.includes('ခြင်းတောင်းထဲရှိ ပစ္စည်းအတွက် COD မရပါ')) {
        el.style.display = 'none';
      }
    });
  }
  setInterval(hideDuplicateCodNotice, 300);
})();


// ============================================================================
(function() {
  if (window.__tlmModernAlertInstalled) return;
  window.__tlmModernAlertInstalled = true;

  const styleId = 'tlmModernToastStyles';
  if (!document.getElementById(styleId)) {
    const st = document.createElement('style');
    st.id = styleId;
    st.textContent = `
      #tlmToastStack {
        position: fixed;
        top: 18px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483647;
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: min(92vw, 410px);
        pointer-events: none;
      }
      .tlm-toast-card {
        pointer-events: auto;
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 13px 15px;
        border-radius: 16px;
        background: linear-gradient(135deg, rgba(24, 20, 44, 0.94), rgba(13, 16, 30, 0.97));
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(212, 175, 55, 0.48);
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.05) inset;
        color: #f8fafc;
        font-family: inherit;
        position: relative;
        overflow: hidden;
        animation: tlmToastSlideIn 0.34s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .tlm-toast-card.tlm-toast-exit {
        animation: tlmToastSlideOut 0.28s cubic-bezier(0.4, 0, 1, 1) forwards;
      }
      .tlm-toast-icon {
        width: 36px;
        height: 36px;
        border-radius: 11px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.05rem;
        flex-shrink: 0;
        margin-top: 1px;
      }
      .tlm-toast-progress {
        position: absolute;
        bottom: 0;
        left: 0;
        height: 3px;
        width: 100%;
        transform-origin: left center;
        animation: tlmToastProgress linear forwards;
      }
      @keyframes tlmToastSlideIn {
        0% { opacity: 0; transform: translateY(-18px) scale(0.95); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes tlmToastSlideOut {
        0% { opacity: 1; transform: translateY(0) scale(1); }
        100% { opacity: 0; transform: translateY(-14px) scale(0.96); }
      }
      @keyframes tlmToastProgress {
        0% { transform: scaleX(1); }
        100% { transform: scaleX(0); }
      }
    `;
    document.head.appendChild(st);
  }

  function getStack() {
    let stack = document.getElementById('tlmToastStack');
    if (!stack && document.body) {
      stack = document.createElement('div');
      stack.id = 'tlmToastStack';
      document.body.appendChild(stack);
    }
    return stack;
  }

  window.showTlmModernToast = function(rawMsg, opts) {
    const stack = getStack();
    if (!stack) return;

    const text = String(rawMsg ?? '').trim();
    if (!text) return;

    const isCartAdd = text.includes('ခြင်းတောင်းထဲ') || text.includes('ထည့်ပြီးပါပြီ');
    const isError = /မရပါ|မရှိပါ|မှား|Error|မပြည့်စုံ|လိုအပ်|ကုန်နေ|သတိပေး/i.test(text) && !isCartAdd;

    let accent = '#d4af37';
    let iconBg = 'rgba(212, 175, 55, 0.16)';
    let iconBorder = 'rgba(212, 175, 55, 0.42)';
    let iconChar = '✨';
    let badgeText = 'TOLIMOLI MYANMAR';

    if (isCartAdd) {
      accent = '#10b981';
      iconBg = 'rgba(16, 185, 129, 0.18)';
      iconBorder = 'rgba(16, 185, 129, 0.45)';
      iconChar = '🛍️';
      badgeText = 'ခြင်းတောင်းထဲ ထည့်ပြီးပါပြီ';
    } else if (isError) {
      accent = '#f43f5e';
      iconBg = 'rgba(244, 63, 94, 0.18)';
      iconBorder = 'rgba(244, 63, 94, 0.45)';
      iconChar = '⚠️';
      badgeText = 'အသိပေးချက်';
    }

    // Format multi-line message cleanly (Line 1 as bold title, Line 2 as subtitle)
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const titleLine = lines[0] || text;
    const subLines = lines.slice(1).join(' • ');

    const duration = (opts && opts.duration) || (isCartAdd ? 2800 : 3400);

    // Keep at most 2 toasts on screen so it never clutters
    while (stack.children.length >= 2) {
      stack.removeChild(stack.firstChild);
    }

    const card = document.createElement('div');
    card.className = 'tlm-toast-card';
    card.style.borderColor = iconBorder;

    const viewCartBtnHtml = isCartAdd
      ? `<button type="button" onclick="this.closest('.tlm-toast-card')?.remove(); if(typeof openCart==='function') openCart();" style="margin-top:8px; background:linear-gradient(135deg, #f59e0b, #d97706); color:#090d16; border:none; border-radius:8px; padding:5px 11px; font-size:0.72rem; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; box-shadow:0 4px 12px rgba(245,158,11,0.3);">🛒 ခြင်းတောင်းကြည့်ရန်</button>`
      : '';

    card.innerHTML = `
      <div class="tlm-toast-icon" style="background:${iconBg}; border:1px solid ${iconBorder};">
        ${iconChar}
      </div>
      <div style="flex:1; min-width:0;">
        <div style="font-size:0.62rem; font-weight:800; letter-spacing:0.06em; color:${accent}; text-transform:uppercase; margin-bottom:2px;">
          ${badgeText}
        </div>
        <div style="font-size:0.84rem; font-weight:800; color:#ffffff; line-height:1.35; word-break:break-word;">
          ${titleLine.replace(/</g, '&lt;')}
        </div>
        ${subLines ? `<div style="font-size:0.75rem; color:#cbd5e1; margin-top:3px; line-height:1.4;">${subLines.replace(/</g, '&lt;')}</div>` : ''}
        ${viewCartBtnHtml}
      </div>
      <button type="button" aria-label="Close" onclick="this.closest('.tlm-toast-card')?.remove()" style="background:rgba(255,255,255,0.07); border:1px solid rgba(255,255,255,0.12); color:#94a3b8; width:24px; height:24px; border-radius:7px; font-size:0.75rem; cursor:pointer; display:flex; align-items:center; justify-content:center; flex-shrink:0;">✕</button>
      <div class="tlm-toast-progress" style="background:${accent}; animation-duration:${duration}ms;"></div>
    `;

    stack.appendChild(card);

    const dismiss = () => {
      if (!card.parentElement) return;
      card.classList.add('tlm-toast-exit');
      setTimeout(() => card.remove(), 260);
    };

    const timer = setTimeout(dismiss, duration);
    card.addEventListener('mouseenter', () => clearTimeout(timer));
  };

  window.alert = function(msg) {
    window.showTlmModernToast(msg);
  };
})();


// ============================================================================
(function() {
  if (window.__tlmLuxuryDialogsReady) return;
  window.__tlmLuxuryDialogsReady = true;

  if (!document.getElementById('tlmLuxuryDialogStyles')) {
    const st = document.createElement('style');
    st.id = 'tlmLuxuryDialogStyles';
    st.textContent = `
      #tlmModalOverlay {
        position: fixed;
        inset: 0;
        background: rgba(6, 8, 18, 0.78);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        z-index: 2147483647;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        animation: tlmFadeIn 0.2s ease-out forwards;
      }
      .tlm-luxury-modal {
        width: min(92vw, 390px);
        background: linear-gradient(145deg, rgba(26, 22, 48, 0.97), rgba(13, 16, 30, 0.99));
        border: 1.5px solid rgba(212, 175, 55, 0.5);
        border-radius: 18px;
        padding: 20px 18px 16px;
        color: #f8fafc;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.06) inset;
        animation: tlmPopIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      @keyframes tlmFadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes tlmPopIn {
        from { opacity: 0; transform: scale(0.93) translateY(10px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
    `;
    document.head.appendChild(st);
  }

  window.tlmConfirm = function(message, opts) {
    return new Promise((resolve) => {
      const existing = document.getElementById('tlmModalOverlay');
      if (existing) existing.remove();

      const text = String(message ?? '').trim();
      const isDanger = /ဖျက်|Delete|Remove|Clear|ရှင်း|Cancel|ပယ်ဖျက်/i.test(text);
      const accent = isDanger ? '#f43f5e' : '#f59e0b';
      const iconBg = isDanger ? 'rgba(244, 63, 94, 0.16)' : 'rgba(245, 158, 11, 0.16)';
      const iconBorder = isDanger ? 'rgba(244, 63, 94, 0.45)' : 'rgba(245, 158, 11, 0.45)';
      const iconChar = isDanger ? '🗑️' : '✨';
      const okLabel = (opts && opts.okText) || (isDanger ? 'သေချာပါသည် (ဖျက်မည်)' : 'သေချာပါသည်');
      const cancelLabel = (opts && opts.cancelText) || 'မလုပ်တော့ပါ';

      const overlay = document.createElement('div');
      overlay.id = 'tlmModalOverlay';
      overlay.innerHTML = `
        <div class="tlm-luxury-modal" role="dialog" aria-modal="true">
          <div style="display:flex; align-items:center; gap:11px; margin-bottom:12px;">
            <div style="width:40px; height:40px; border-radius:12px; background:${iconBg}; border:1px solid ${iconBorder}; display:flex; align-items:center; justify-content:center; font-size:1.15rem; flex-shrink:0;">
              ${iconChar}
            </div>
            <div>
              <div style="font-size:0.65rem; font-weight:800; letter-spacing:0.06em; color:${accent}; text-transform:uppercase;">TOLIMOLI MYANMAR</div>
              <div style="font-size:0.9rem; font-weight:900; color:#fff;">အတည်ပြုချက် တောင်းခံခြင်း</div>
            </div>
          </div>
          <div style="font-size:0.84rem; color:#e2e8f0; line-height:1.55; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:11px 12px; margin-bottom:16px; white-space:pre-line;">
            ${text.replace(/</g, '&lt;')}
          </div>
          <div style="display:flex; justify-content:flex-end; gap:9px;">
            <button type="button" id="tlmConfirmCancelBtn" style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.16); color:#cbd5e1; border-radius:10px; padding:9px 14px; font-size:0.78rem; font-weight:700; cursor:pointer;">${cancelLabel}</button>
            <button type="button" id="tlmConfirmOkBtn" style="background:${isDanger ? 'linear-gradient(135deg, #f43f5e, #e11d48)' : 'linear-gradient(135deg, #f59e0b, #d97706)'}; border:none; color:${isDanger ? '#fff' : '#090d16'}; border-radius:10px; padding:9px 16px; font-size:0.8rem; font-weight:900; cursor:pointer; box-shadow:0 6px 18px ${isDanger ? 'rgba(244,63,94,0.35)' : 'rgba(245,158,11,0.35)'};">${okLabel}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const close = (val) => {
        overlay.remove();
        resolve(val);
      };
      document.getElementById('tlmConfirmCancelBtn').onclick = () => close(false);
      document.getElementById('tlmConfirmOkBtn').onclick = () => close(true);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false); });
    });
  };

  window.tlmPrompt = function(message, defaultValue) {
    return new Promise((resolve) => {
      const existing = document.getElementById('tlmModalOverlay');
      if (existing) existing.remove();

      const text = String(message ?? '').trim();
      const overlay = document.createElement('div');
      overlay.id = 'tlmModalOverlay';
      overlay.innerHTML = `
        <div class="tlm-luxury-modal" role="dialog" aria-modal="true">
          <div style="font-size:0.65rem; font-weight:800; letter-spacing:0.06em; color:#fde047; text-transform:uppercase; margin-bottom:4px;">TOLIMOLI MYANMAR</div>
          <div style="font-size:0.86rem; font-weight:800; color:#fff; line-height:1.45; margin-bottom:10px; white-space:pre-line;">${text.replace(/</g, '&lt;')}</div>
          <input type="text" id="tlmPromptInput" value="${String(defaultValue ?? '').replace(/"/g, '&quot;')}" style="width:100%; box-sizing:border-box; background:rgba(255,255,255,0.07); border:1px solid rgba(212,175,55,0.5); border-radius:10px; padding:9px 12px; color:#fff; font-size:0.84rem; margin-bottom:14px; outline:none;">
          <div style="display:flex; justify-content:flex-end; gap:9px;">
            <button type="button" id="tlmPromptCancelBtn" style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.16); color:#cbd5e1; border-radius:10px; padding:8px 14px; font-size:0.78rem; font-weight:700; cursor:pointer;">မလုပ်တော့ပါ</button>
            <button type="button" id="tlmPromptOkBtn" style="background:linear-gradient(135deg, #f59e0b, #d97706); border:none; color:#090d16; border-radius:10px; padding:8px 16px; font-size:0.8rem; font-weight:900; cursor:pointer;">အတည်ပြုမည်</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const inp = document.getElementById('tlmPromptInput');
      inp.focus();
      inp.select();

      const close = (val) => {
        overlay.remove();
        resolve(val);
      };
      document.getElementById('tlmPromptCancelBtn').onclick = () => close(null);
      document.getElementById('tlmPromptOkBtn').onclick = () => close(inp.value);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') close(inp.value);
        if (e.key === 'Escape') close(null);
      });
    });
  };
})();


// ============================================================================
// ZERO-FLASH SYNCHRONOUS MUTATION OBSERVER FOR CART DUPLICATES (V184)
// ============================================================================
(function() {
  if (window.__tlmZeroFlashObserverInstalled) return;
  window.__tlmZeroFlashObserverInstalled = true;

  function purgeCartDuplicatesNow() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;

    const nodes = cartModal.querySelectorAll('div, p, span');
    let hasShortCodBanner = false;
    for (let i = 0; i < nodes.length; i++) {
      if ((nodes[i].textContent || '').includes('ခြင်းတောင်းထဲရှိ ပစ္စည်းအတွက် COD မရပါ')) {
        hasShortCodBanner = true;
        break;
      }
    }

    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const t = (el.textContent || '').trim();
      if (!t || t.includes('Mystery Gift')) continue;

      // 1) Duplicate bottom Free Delivery bar (<100k or >=100k)
      if (
        (t.includes('ထပ်ဝယ်လျှင် ပို့ဆောင်ခ အခမဲ့ ရပါမည်') ||
         t.includes('ပို့ဆောင်ခ အခမဲ့ (Free Delivery) ရရှိပါပြီ')) &&
        t.length < 180
      ) {
        const box = el.closest('div[style*="border"], div[style*="background"], div[style*="margin"]') || el.parentElement;
        if (box && !box.textContent.includes('Mystery Gift') && box.id !== 'cartModal') {
          box.remove();
        }
        continue;
      }

      // 2) Duplicate verbose COD notice
      if (
        hasShortCodBanner &&
        t.includes('လူကြီးမင်း ရွေးချယ်ထားသော ပစ္စည်းများထဲတွင် COD') &&
        !t.includes('ခြင်းတောင်းထဲရှိ ပစ္စည်းအတွက် COD မရပါ') &&
        t.length < 320
      ) {
        el.remove();
      }
    }
  }

  function attachObserver() {
    const target = document.getElementById('cartModal') || document.body;
    if (!target) return;
    purgeCartDuplicatesNow();
    const obs = new MutationObserver(() => purgeCartDuplicatesNow());
    obs.observe(target, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachObserver);
  } else {
    attachObserver();
  }
})();


// ============================================================================
// TOLIMOLI ULTRA-LUXURY DYNAMIC GLASS TOAST, CONFIRM & PROMPT UI (V185)
// ============================================================================
(function() {
  window.__tlmModernAlertInstalled = true;
  window.__tlmLuxuryDialogsReady = true;

  ['tlmModernToastStyles', 'tlmLuxuryDialogStyles', 'tlmUltraLuxuryStyles'].forEach(id => {
    const old = document.getElementById(id);
    if (old) old.remove();
  });

  const st = document.createElement('style');
  st.id = 'tlmUltraLuxuryStyles';
  st.textContent = `
    #tlmToastStack {
      position: fixed;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(93vw, 420px);
      pointer-events: none;
    }
    .tlm-toast-card {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 13px;
      padding: 14px 16px 15px;
      border-radius: 20px;
      background:
        radial-gradient(120% 120% at 0% 0%, rgba(212, 175, 55, 0.14) 0%, rgba(15, 18, 34, 0.96) 55%),
        linear-gradient(145deg, rgba(22, 25, 46, 0.97), rgba(10, 12, 24, 0.99));
      backdrop-filter: blur(22px) saturate(160%);
      -webkit-backdrop-filter: blur(22px) saturate(160%);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow:
        0 22px 48px rgba(0, 0, 0, 0.72),
        0 0 0 1px rgba(212, 175, 55, 0.28) inset,
        0 1px 0 rgba(255, 255, 255, 0.18) inset;
      color: #f8fafc;
      font-family: 'Pyidaungsu', 'Noto Sans Myanmar', -apple-system, BlinkMacSystemFont, sans-serif;
      letter-spacing: normal !important;
      text-transform: none !important;
      position: relative;
      overflow: hidden;
      animation: tlmIslandEnter 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .tlm-toast-card::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 20px;
      padding: 1.5px;
      background: linear-gradient(120deg, rgba(253, 224, 71, 0.65), rgba(16, 185, 129, 0.45), rgba(212, 175, 55, 0.15), rgba(253, 224, 71, 0.75));
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      pointer-events: none;
    }
    .tlm-toast-card.tlm-toast-exit {
      animation: tlmIslandExit 0.28s cubic-bezier(0.4, 0, 1, 1) forwards;
    }
    .tlm-toast-orb {
      width: 40px;
      height: 40px;
      border-radius: 13px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 1px;
      position: relative;
    }
    .tlm-toast-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      line-height: 1.45;
      letter-spacing: normal !important;
      text-transform: none !important;
      margin-bottom: 5px;
    }
    .tlm-toast-title {
      font-size: 0.9rem;
      font-weight: 800;
      color: #ffffff;
      line-height: 1.5;
      letter-spacing: normal !important;
      word-break: break-word;
    }
    .tlm-toast-sub {
      font-size: 0.79rem;
      color: #cbd5e1;
      margin-top: 3px;
      line-height: 1.55;
      letter-spacing: normal !important;
    }
    .tlm-toast-cta {
      margin-top: 10px;
      background: linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #d97706 100%);
      color: #090d16;
      border: none;
      border-radius: 999px;
      padding: 6px 14px;
      font-size: 0.77rem;
      font-weight: 800;
      line-height: 1.4;
      letter-spacing: normal !important;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 6px 18px rgba(245, 158, 11, 0.35), 0 1px 0 rgba(255, 255, 255, 0.5) inset;
      transition: transform 0.16s ease, box-shadow 0.16s ease;
    }
    .tlm-toast-cta:hover {
      transform: translateY(-1px);
      box-shadow: 0 8px 22px rgba(245, 158, 11, 0.48);
    }
    .tlm-toast-close {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #94a3b8;
      width: 26px;
      height: 26px;
      border-radius: 999px;
      font-size: 0.75rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }
    .tlm-toast-close:hover {
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
    }
    .tlm-toast-bar {
      position: absolute;
      bottom: 0;
      left: 0;
      height: 2.5px;
      width: 100%;
      transform-origin: left center;
      animation: tlmToastBarShrink linear forwards;
      opacity: 0.9;
    }
    #tlmModalOverlay {
      position: fixed;
      inset: 0;
      background: rgba(5, 7, 16, 0.8);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      z-index: 2147483647;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      animation: tlmFadeIn 0.2s ease-out forwards;
    }
    .tlm-luxury-modal {
      width: min(92vw, 400px);
      background:
        radial-gradient(120% 100% at 0% 0%, rgba(212, 175, 55, 0.14) 0%, rgba(14, 17, 32, 0.98) 60%),
        linear-gradient(145deg, rgba(24, 27, 48, 0.98), rgba(10, 12, 24, 0.99));
      border: 1.5px solid rgba(212, 175, 55, 0.5);
      border-radius: 22px;
      padding: 22px 20px 18px;
      color: #f8fafc;
      letter-spacing: normal !important;
      box-shadow: 0 28px 65px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.07) inset;
      animation: tlmPopIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    @keyframes tlmIslandEnter {
      0% { opacity: 0; transform: translateY(-22px) scale(0.92); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes tlmIslandExit {
      0% { opacity: 1; transform: translateY(0) scale(1); }
      100% { opacity: 0; transform: translateY(-16px) scale(0.95); }
    }
    @keyframes tlmToastBarShrink {
      0% { transform: scaleX(1); }
      100% { transform: scaleX(0); }
    }
    @keyframes tlmFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes tlmPopIn {
      from { opacity: 0; transform: scale(0.92) translateY(12px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
  `;
  document.head.appendChild(st);

  function getStack() {
    let stack = document.getElementById('tlmToastStack');
    if (!stack && document.body) {
      stack = document.createElement('div');
      stack.id = 'tlmToastStack';
      document.body.appendChild(stack);
    }
    return stack;
  }

  window.showTlmModernToast = function(rawMsg, opts) {
    const stack = getStack();
    if (!stack) return;

    const text = String(rawMsg ?? '').trim();
    if (!text) return;

    const isCartAdd = text.includes('ခြင်းတောင်း') || text.includes('ထည့်ပြီးပါပြီ');
    const isError = /မရပါ|မရှိပါ|မှား|Error|မပြည့်စုံ|လိုအပ်|ကုန်နေ|သတိပေး/i.test(text) && !isCartAdd;

    let accent = '#fbbf24';
    let pillBg = 'rgba(251, 191, 36, 0.14)';
    let pillBorder = 'rgba(251, 191, 36, 0.35)';
    let orbBg = 'linear-gradient(135deg, rgba(251, 191, 36, 0.25), rgba(217, 119, 6, 0.12))';
    let badgeText = 'Tolimoli Myanmar';
    let svgIcon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></svg>`;

    if (isCartAdd) {
      accent = '#34d399';
      pillBg = 'rgba(16, 185, 129, 0.15)';
      pillBorder = 'rgba(52, 211, 153, 0.38)';
      orbBg = 'linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(5, 150, 105, 0.12))';
      badgeText = 'ခြင်းတောင်းထဲသို့ ထည့်ပြီးပါပြီ';
      svgIcon = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>`;
    } else if (isError) {
      accent = '#fb7185';
      pillBg = 'rgba(244, 63, 94, 0.16)';
      pillBorder = 'rgba(251, 113, 133, 0.4)';
      orbBg = 'linear-gradient(135deg, rgba(244, 63, 94, 0.28), rgba(225, 29, 72, 0.12))';
      badgeText = 'အသိပေးချက်';
      svgIcon = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fb7185" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
    }

    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const titleLine = lines[0] || text;
    const subLines = lines.slice(1).join(' • ');
    const duration = (opts && opts.duration) || (isCartAdd ? 3000 : 3500);

    while (stack.children.length >= 2) {
      stack.removeChild(stack.firstChild);
    }

    const card = document.createElement('div');
    card.className = 'tlm-toast-card';

    const viewCartBtnHtml = isCartAdd
      ? `<button type="button" class="tlm-toast-cta" onclick="this.closest('.tlm-toast-card')?.remove(); if(typeof openCart==='function') openCart();"><span>🛒</span><span>ခြင်းတောင်းကြည့်ရန်</span></button>`
      : '';

    card.innerHTML = `
      <div class="tlm-toast-orb" style="background:${orbBg}; border:1px solid ${pillBorder}; box-shadow:0 6px 16px rgba(0,0,0,0.3);">
        ${svgIcon}
      </div>
      <div style="flex:1; min-width:0;">
        <div class="tlm-toast-pill" style="background:${pillBg}; border:1px solid ${pillBorder}; color:${accent};">
          <span style="width:6px; height:6px; border-radius:999px; background:${accent}; display:inline-block;"></span>
          <span>${badgeText}</span>
        </div>
        <div class="tlm-toast-title">${titleLine.replace(/</g, '&lt;')}</div>
        ${subLines ? `<div class="tlm-toast-sub">${subLines.replace(/</g, '&lt;')}</div>` : ''}
        ${viewCartBtnHtml}
      </div>
      <button type="button" class="tlm-toast-close" aria-label="Close" onclick="this.closest('.tlm-toast-card')?.remove()">✕</button>
      <div class="tlm-toast-bar" style="background:linear-gradient(90deg, ${accent}, #fde047); animation-duration:${duration}ms;"></div>
    `;

    stack.appendChild(card);

    const dismiss = () => {
      if (!card.parentElement) return;
      card.classList.add('tlm-toast-exit');
      setTimeout(() => card.remove(), 260);
    };

    const timer = setTimeout(dismiss, duration);
    card.addEventListener('mouseenter', () => clearTimeout(timer));
  };

  window.alert = function(msg) {
    window.showTlmModernToast(msg);
  };

  window.tlmConfirm = function(message, opts) {
    return new Promise((resolve) => {
      const existing = document.getElementById('tlmModalOverlay');
      if (existing) existing.remove();

      const text = String(message ?? '').trim();
      const isDanger = /ဖျက်|Delete|Remove|Clear|ရှင်း|Cancel|ပယ်ဖျက်/i.test(text);
      const accent = isDanger ? '#fb7185' : '#fbbf24';
      const iconBg = isDanger ? 'rgba(244, 63, 94, 0.16)' : 'rgba(251, 191, 36, 0.16)';
      const iconBorder = isDanger ? 'rgba(251, 113, 133, 0.45)' : 'rgba(251, 191, 36, 0.45)';
      const iconChar = isDanger ? '🗑️' : '✨';
      const okLabel = (opts && opts.okText) || (isDanger ? 'သေချာပါသည် (ဖျက်မည်)' : 'သေချာပါသည်');
      const cancelLabel = (opts && opts.cancelText) || 'မလုပ်တော့ပါ';

      const overlay = document.createElement('div');
      overlay.id = 'tlmModalOverlay';
      overlay.innerHTML = `
        <div class="tlm-luxury-modal" role="dialog" aria-modal="true">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:14px;">
            <div style="width:42px; height:42px; border-radius:14px; background:${iconBg}; border:1px solid ${iconBorder}; display:flex; align-items:center; justify-content:center; font-size:1.2rem; flex-shrink:0;">
              ${iconChar}
            </div>
            <div>
              <div style="font-size:0.72rem; font-weight:700; color:${accent}; line-height:1.4;">Tolimoli Myanmar</div>
              <div style="font-size:0.95rem; font-weight:900; color:#fff; line-height:1.45;">အတည်ပြုချက် တောင်းခံခြင်း</div>
            </div>
          </div>
          <div style="font-size:0.85rem; color:#e2e8f0; line-height:1.6; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.09); border-radius:14px; padding:12px 14px; margin-bottom:18px; white-space:pre-line;">
            ${text.replace(/</g, '&lt;')}
          </div>
          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button type="button" id="tlmConfirmCancelBtn" style="background:rgba(255,255,255,0.07); border:1px solid rgba(255,255,255,0.16); color:#cbd5e1; border-radius:999px; padding:9px 16px; font-size:0.8rem; font-weight:700; cursor:pointer;">${cancelLabel}</button>
            <button type="button" id="tlmConfirmOkBtn" style="background:${isDanger ? 'linear-gradient(135deg, #f43f5e, #e11d48)' : 'linear-gradient(135deg, #fde047, #f59e0b)'}; border:none; color:${isDanger ? '#fff' : '#090d16'}; border-radius:999px; padding:9px 18px; font-size:0.82rem; font-weight:800; cursor:pointer; box-shadow:0 6px 18px ${isDanger ? 'rgba(244,63,94,0.35)' : 'rgba(245,158,11,0.35)'};">${okLabel}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const close = (val) => { overlay.remove(); resolve(val); };
      document.getElementById('tlmConfirmCancelBtn').onclick = () => close(false);
      document.getElementById('tlmConfirmOkBtn').onclick = () => close(true);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false); });
    });
  };
})();


// ============================================================================
// ENSURE FULL-SIZE IMAGE LIGHTBOX ALWAYS OPENS IN FRONT OF PRODUCT MODAL (V189)
// ============================================================================
(function() {
  if (window.__tlmLightboxZIndexFix) return;
  window.__tlmLightboxZIndexFix = true;

  if (!document.getElementById('tlmLightboxZFixStyle')) {
    const st = document.createElement('style');
    st.id = 'tlmLightboxZFixStyle';
    st.textContent = `
      #imageModal, #zoomModal, #fullImageModal, #lightboxModal, #tlmImageLightbox,
      [id*="lightbox" i], [id*="zoomModal" i], [id*="imageModal" i], [class*="lightbox" i] {
        z-index: 2147483646 !important;
      }
    `;
    document.head.appendChild(st);
  }

  function elevateVisibleLightbox() {
    const candidates = document.querySelectorAll(
      '#imageModal, #zoomModal, #fullImageModal, #lightboxModal, #tlmImageLightbox, [id*="lightbox" i], [id*="zoom" i], [id*="imageModal" i]'
    );
    candidates.forEach(el => {
      if (el.id === 'productModal' || el.id === 'cartModal' || el.id === 'tlmToastStack') return;
      const style = window.getComputedStyle(el);
      if (style.display !== 'none' && style.visibility !== 'hidden' && el.offsetWidth > 0) {
        el.style.setProperty('z-index', '2147483646', 'important');
        if (el.parentElement && el.parentElement !== document.body && style.position === 'fixed') {
          document.body.appendChild(el);
        }
      }
    });
  }

  // Also hook common image viewer functions if present
  ['openImageModal', 'openZoomModal', 'viewFullImage', 'openLightbox', 'showFullImage'].forEach(fnName => {
    if (typeof window[fnName] === 'function' && !window[fnName].__tlmWrapped) {
      const orig = window[fnName];
      window[fnName] = function(...args) {
        const res = orig.apply(this, args);
        setTimeout(elevateVisibleLightbox, 0);
        return res;
      };
      window[fnName].__tlmWrapped = true;
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target && e.target.tagName === 'IMG') {
      setTimeout(elevateVisibleLightbox, 10);
      setTimeout(elevateVisibleLightbox, 80);
    }
  }, true);
})();


// ============================================================================
// UNIVERSAL FULL-SIZE IMAGE OVERLAY FRONT-ELEVATOR (V190)
// ============================================================================
(function() {
  if (window.__tlmUniversalImgFrontFix) return;
  window.__tlmUniversalImgFrontFix = true;

  function bringImageOverlayToFront() {
    // 1) Cap product detail modal z-index so it never blocks full-screen image viewers
    ['productModal', 'productDetailModal', 'itemModal', 'detailModal'].forEach(id => {
      const pm = document.getElementById(id);
      if (pm) pm.style.setProperty('z-index', '9999', 'important');
    });

    // 2) Scan all fixed overlays on screen; any visible full-screen overlay with an IMG (that isn't product/cart/toast) goes to front
    const allEls = document.body ? document.body.querySelectorAll('div, section, dialog') : [];
    allEls.forEach(el => {
      if (!el || el.id === 'productModal' || el.id === 'productDetailModal' || el.id === 'cartModal' || el.id === 'tlmToastStack' || el.id === 'tlmModalOverlay') return;
      if (el.closest('#productModal, #productDetailModal, #cartModal')) {
        // If it's a fixed overlay trapped inside productModal's stacking context, hoist it out to document.body
        const csIn = window.getComputedStyle(el);
        if (csIn.position === 'fixed' && csIn.display !== 'none' && el.querySelector('img')) {
          document.body.appendChild(el);
          el.style.setProperty('z-index', '2147483646', 'important');
        }
        return;
      }

      const cs = window.getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return;
      if (el.offsetWidth < window.innerWidth * 0.6 || el.offsetHeight < window.innerHeight * 0.5) return;

      const hasImg = el.querySelector('img');
      const idOrCls = (el.id + ' ' + (typeof el.className === 'string' ? el.className : '')).toLowerCase();
      if (hasImg && (/img|image|photo|pic|zoom|preview|viewer|lightbox|media|modal|overlay/.test(idOrCls) || parseInt(cs.zIndex || '0', 10) >= 1000)) {
        if (el.parentElement !== document.body) {
          document.body.appendChild(el);
        }
        el.style.setProperty('z-index', '2147483646', 'important');
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (e.target && (e.target.tagName === 'IMG' || e.target.closest('[onclick*="img" i], [onclick*="zoom" i], [onclick*="photo" i], [onclick*="preview" i], [onclick*="image" i]'))) {
      setTimeout(bringImageOverlayToFront, 0);
      setTimeout(bringImageOverlayToFront, 50);
      setTimeout(bringImageOverlayToFront, 180);
    }
  }, true);

  if (document.body) {
    const obs = new MutationObserver(() => bringImageOverlayToFront());
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  }
})();


// ============================================================================
// SMART IMAGE AUTO-RETRY, SHIMMER LOADING & BROKEN LINK DETECTOR (V191)
// ============================================================================
(function() {
  if (window.__tlmImageResilienceInstalled) return;
  window.__tlmImageResilienceInstalled = true;

  if (!document.getElementById('tlmImageResilienceStyle')) {
    const st = document.createElement('style');
    st.id = 'tlmImageResilienceStyle';
    st.textContent = `
      @keyframes tlmImgShimmer {
        0% { background-position: -200% 0; }
        100% { background-position: 200% 0; }
      }
      .tlm-img-loading-bg {
        background: linear-gradient(90deg, rgba(255,255,255,0.03) 25%, rgba(212,175,55,0.10) 50%, rgba(255,255,255,0.03) 75%) !important;
        background-size: 200% 100% !important;
        animation: tlmImgShimmer 1.4s infinite linear !important;
      }
      .tlm-broken-img-box {
        display: flex !important;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        min-height: 150px;
        background: radial-gradient(circle at center, rgba(212,175,55,0.09), rgba(13,16,30,0.95));
        color: #94a3b8;
        font-size: 0.72rem;
        text-align: center;
        padding: 10px;
        gap: 6px;
        box-sizing: border-box;
      }
    `;
    document.head.appendChild(st);
  }

  window.__tlmBrokenImageUrls = window.__tlmBrokenImageUrls || new Set();

  function showBrandedFallback(img) {
    if (!img || img.dataset.tlmFallbackShown === '1') return;
    img.dataset.tlmFallbackShown = '1';
    if (img.src) window.__tlmBrokenImageUrls.add(img.src);

    const parent = img.parentElement;
    if (!parent) return;
    img.style.display = 'none';
    parent.classList.remove('tlm-img-loading-bg');

    if (!parent.querySelector('.tlm-broken-img-box')) {
      const box = document.createElement('div');
      box.className = 'tlm-broken-img-box';
      box.innerHTML = `
        <div style="width:36px;height:36px;border-radius:10px;background:rgba(212,175,55,0.14);border:1px solid rgba(212,175,55,0.35);display:flex;align-items:center;justify-content:center;font-size:1.1rem;">🖼️</div>
        <div style="color:#e2e8f0;font-weight:700;font-size:0.74rem;">Tolimoli Myanmar</div>
        <div style="color:#64748b;font-size:0.66rem;">ပုံပြန်လည်ပြင်ဆင်နေပါသည်</div>
      `;
      parent.appendChild(box);
    }
  }

  function enhanceImage(img) {
    if (!img || img.tagName !== 'IMG' || img.dataset.tlmEnhanced === '1') return;
    img.dataset.tlmEnhanced = '1';
    img.decoding = 'async';

    const parent = img.parentElement;
    if (parent && !img.complete) {
      parent.classList.add('tlm-img-loading-bg');
    }

    img.addEventListener('load', () => {
      img.style.opacity = '1';
      img.style.display = '';
      if (parent) {
        parent.classList.remove('tlm-img-loading-bg');
        const fb = parent.querySelector('.tlm-broken-img-box');
        if (fb) fb.remove();
      }
    });

    img.addEventListener('error', () => {
      const retries = parseInt(img.dataset.tlmRetry || '0', 10);
      const origSrc = img.dataset.tlmOrigSrc || img.getAttribute('src') || '';
      if (!origSrc || origSrc.startsWith('data:')) {
        showBrandedFallback(img);
        return;
      }
      if (!img.dataset.tlmOrigSrc) img.dataset.tlmOrigSrc = origSrc;

      if (retries < 2) {
        img.dataset.tlmRetry = String(retries + 1);
        setTimeout(() => {
          const sep = origSrc.includes('?') ? '&' : '?';
          img.src = origSrc + sep + '_r=' + (retries + 1) + '_' + Date.now();
        }, 700 * (retries + 1));
      } else {
        showBrandedFallback(img);
      }
    });

    // If image already failed before listener attached
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
      img.dispatchEvent(new Event('error'));
    }
  }

  function scanAllImages(root) {
    (root || document).querySelectorAll('img').forEach(enhanceImage);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => scanAllImages(document));
  } else {
    scanAllImages(document);
  }

  const obs = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) {
          if (node.tagName === 'IMG') enhanceImage(node);
          else if (node.querySelectorAll) scanAllImages(node);
        }
      }
    }
  });
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();

// Guaranteed backup trigger for Unified FOC Admin Panel
window.__tlmEnsureFocRendered = setInterval(() => {
  const b = document.getElementById('tlmUnifiedFocBody');
  if (b && !b.innerHTML.trim() && typeof window.renderUnifiedFocAdminForm === 'function') {
    window.renderUnifiedFocAdminForm();
  }
}, 400);


// ============================================================================
// CALM, FLICKER-FREE CHECKOUT TOTAL & DELIVERY FEE SYNCHRONIZER (V203)
// ============================================================================
(function() {
  if (window.__tlmCalmCheckoutSyncInstalled) return;
  window.__tlmCalmCheckoutSyncInstalled = true;

  function clearDeliveryGlobalsIfEmpty(cartModal) {
    const tsInp = cartModal.querySelector('input[placeholder*="လှိုင်"], input[placeholder*="မြို့နယ်"], #custTownship, #townshipInput');
    if (tsInp && !tsInp.value.trim()) {
      window.selectedDeliveryFee = 0;
      window.currentDeliveryFee = 0;
      window.deliveryFee = 0;
      window.selectedTownship = '';
      try {
        ['tlm_township', 'tlm_delivery_fee', 'selectedTownship', 'deliveryFee'].forEach(k => localStorage.removeItem(k));
      } catch (_) {}
      return true;
    }
    return false;
  }

  function stabilizeCheckoutNumbers() {
    const cartModal = document.getElementById('cartModal') || document.querySelector('[id*="cart" i]');
    if (!cartModal) return;

    const isTsEmpty = clearDeliveryGlobalsIfEmpty(cartModal);
    const nodes = cartModal.querySelectorAll('div, span, strong, b');

    let paidSubtotal = 0;
    let discountAmt = 0;
    let deliFee = 0;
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

    const computedTotal = Math.max(0, paidSubtotal - discountAmt + (isTsEmpty ? 0 : deliFee));
    const exactTotalStr = computedTotal.toLocaleString() + ' MMK';

    // Only mutate DOM if the displayed text actually differs
    if (summaryTotalEl && summaryTotalEl.textContent.trim() !== exactTotalStr) {
      summaryTotalEl.textContent = exactTotalStr;
    }

    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.children.length > 0) continue;
      const txt = (el.textContent || '').trim();
      if (/^[\d,]+\s*MMK$/.test(txt) && txt !== exactTotalStr) {
        const box = el.parentElement;
        if (box && (box.textContent || '').includes('စုစုပေါင်းကျသင့်ငွေ')) {
          el.textContent = exactTotalStr;
        }
      }
    }
  }

  window.tlmStabilizeCheckoutNumbers = stabilizeCheckoutNumbers;

  // Trigger only on meaningful actions (not on every phone-number keystroke)
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest('button, [role="button"], .tlm-gift-card, span');
    if (!btn) return;
    const txt = (btn.textContent || '').trim();
    if (txt === '×' || txt.includes('ခြင်း') || txt.includes('ချိတ်ဆက်') || txt.includes('အသုံးပြု') || /^[+\-−]$/.test(txt)) {
      requestAnimationFrame(stabilizeCheckoutNumbers);
      setTimeout(stabilizeCheckoutNumbers, 80);
    }
  }, true);

  document.addEventListener('change', (e) => {
    const target = e.target;
    if (!target) return;
    // Ignore phone/name/address text inputs so typing never causes cart numbers to jump
    const ph = (target.getAttribute('placeholder') || '').toLowerCase();
    if (ph.includes('09') || ph.includes('အမည်') || ph.includes('လိပ်စာ') || ph.includes('မှတ်ချက်')) return;
    requestAnimationFrame(stabilizeCheckoutNumbers);
  }, true);
})();


// ============================================================================
// UNCONDITIONAL TOAST AUTO-DISMISS WATCHDOG (V204)
// ============================================================================
(function() {
  if (window.__tlmToastAutoDismissWatchdog) return;
  window.__tlmToastAutoDismissWatchdog = true;

  function dismissToastEl(el) {
    if (!el || el.dataset.tlmDismissing === '1') return;
    el.dataset.tlmDismissing = '1';
    el.style.transition = 'opacity 0.28s ease, transform 0.28s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-14px) scale(0.96)';
    el.style.pointerEvents = 'none';
    setTimeout(() => {
      if (el && el.parentNode) el.remove();
    }, 300);
  }

  function armToastNode(node) {
    if (!node || node.nodeType !== 1 || node.dataset.tlmArmed === '1') return;
    node.dataset.tlmArmed = '1';
    // Unconditional auto-dismiss after 3.2 seconds (never stays stuck on hover/touch)
    setTimeout(() => dismissToastEl(node), 3200);
  }

  function scanToastStacks() {
    const stacks = document.querySelectorAll('#tlmToastStack, [id*="toast" i], [class*="toast" i]');
    stacks.forEach(st => {
      if (st.id === 'tlmToastStack') {
        Array.from(st.children).forEach(armToastNode);
      } else if (st.parentElement && st.parentElement.id === 'tlmToastStack') {
        armToastNode(st);
      }
    });
  }

  if (document.body) {
    const obs = new MutationObserver(() => scanToastStacks());
    obs.observe(document.body, { childList: true, subtree: true });
  }
  setInterval(scanToastStacks, 800);
})();
