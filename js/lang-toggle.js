(function() {
  if (window.__tlmZeroFlickerLangV1) return;
  window.__tlmZeroFlickerLangV1 = true;

  var UI_DICT = [
    ["ပစ္စည်းအမည် သို့မဟုတ် SKU ဖြင့် ရှာပါ...", "Search by product name or SKU..."],
    ["အပြင်မှ ကြည့်ရင် ပစ္စည်းအမည်နှင့် ဆိုင်အမည် လုံးဝ မပါဝင်ပါ။", "No product or shop name appears on the outside package."],
    ["ရန်ကုန်နှင့် မန္တလေး အိမ်အရောက် ငွေချေစနစ်ဖြင့် မှာယူနိုင်ပါသည်။", "Cash on Delivery available in Yangon & Mandalay."],
    ["စိတ်ချယုံကြည်ရသော Tolimoli • ၁၀၀% လျှို့ဝှက်လုံခြုံသော ပို့ဆောင်မှု", "Trusted Tolimoli • 100% Discreet & Safe Delivery"],
    ["အထူးလျှော့ဈေးများ ရရှိနေပါပြီ!", "Special Discounts Available!"],
    ["100% လျှို့ဝှက်ထုပ်ပိုးမှု:", "100% Discreet Packing:"],
    ["အမြန်ပို့ဆောင်ရေး (COD):", "Fast Delivery (COD):"],
    ["အချက်အလက် မရှိသေးပါ", "No description available yet."],

    // Price Filters (put before "အားလုံး")
    ["ဈေးအားလုံး", "All Prices"],
    ["၁၀,၀၀၀ - ၅၀,၀၀၀", "10,000 - 50,000"],
    ["၅၀,၀၀၀-၁၀၀,၀၀၀", "50,000 - 100,000"],
    ["၅၀,၀၀၀ - ၁၀၀,၀၀၀", "50,000 - 100,000"],
    ["၁၀,၀၀၀ အောက်", "Under 10,000"],
    ["၁၀၀,၀၀၀ အထက်", "Over 100,000"],

    // Categories
    ["နောက်ပေါက်သုံးပစ္စည်း", "Anal Toys"],
    ["အမျိုးသမီးသုံးဖီးဆေး", "Women's Care"],
    ["အမျိုးသမီးသံုးဖီးဆေး", "Women's Care"],
    ["အမျိုးသမီးသုံးဆေး", "Women's Care"],
    ["ကြီးရှည်ကျင့်ပြောင်း", "Penis Pump"],
    ["စီလီကွန်အစွပ်", "Silicone Sleeve"],
    ["COD မရပစ္စည်းများ", "Prepaid Only"],
    ["COD ရပစ္စည်းများ", "COD Available"],
    ["BDSM ပစ္စည်းများ", "BDSM Toys"],
    ["သုတ်ထိန်းကွင်း", "Delay Ring"],
    ["တုန်စက်", "Vibrator"],
    ["ချောဆီ", "Lubricant"],
    ["ကြာဆေး", "Delay Cream"],
    ["ကြီးဆေး", "Enlarge"],
    ["ကျားတု", "Dildo"],
    ["မတု", "Masturbator"],

    // Sort, Deli & General UI
    ["Deli & ဂိတ်ခွဲများ", "Delivery & Gates"],
    ["ပုံမှန် စီစဉ်မှု", "Default Sort"],
    ["ခြင်းတောင်းထဲထည့်မည်", "Add to Cart"],
    ["ခြင်းထဲထည့်မည်", "Add to Cart"],
    ["အမျိုးအစားများ:", "Categories:"],
    ["အမျိုးအစားများ", "Categories"],
    ["ပရိုမိုးရှင်း", "Promotion"],
    ["ဆက်စပ်ပစ္စည်း", "Related"],
    ["အသေးစိတ်", "Details"],
    ["အော်ဒါစစ်", "Track Order"],
    ["ဖုန်းခေါ်မည်", "Call Us"],
    ["App သွင်းမည်", "Install App"],
    ["Link ကူးမည်", "Copy Link"],
    ["Stock ရှိ", "In Stock"],
    ["သတင်းလွှာ", "News"],
    ["အသည်း", "Wishlist"],
    ["ရန်ကုန်နှင့် မန္တလေး အိမ်အရောက် COD စနစ်ဖြင့် ဝယ်ယူနိုင်ပါသည်", "COD available for Yangon & Mandalay home delivery"],
    ["ကြီးရှည်ကျင့်ပြောင်း", "Penis Pump"],
    ["ကြီးရှည်ကျင့် ပြောင်း", "Penis Pump"],
    ["ကြီးရှည်ကျင့်ပြောင်း", "Penis Pump"],
    ["အမျိုးသမီးသုံးဆေး", "Women's Care"],
    ["အမျိုးသမီး သုံးဆေး", "Women's Care"],
    ["အမျိုးသမီးသုံးဆေး", "Women's Care"],
    ["အမျိုးသမီးသံုးဆေး", "Women's Care"],
    ["အသဲ", "Wishlist"],
    ["အသည်း", "Wishlist"],
    ["အားလုံး", "All"],
    ["ခြင်း", "Cart"]
  ];

  window.tlmGetLang = function() {
    return localStorage.getItem("tlm_lang") === "en" ? "en" : "mm";
  };

  function applyUiDict(lang) {
    document.documentElement.setAttribute("data-tlm-lang", lang);
    if (typeof _tlmObsTimer !== "undefined" && _tlmObsTimer) { clearTimeout(_tlmObsTimer); _tlmObsTimer = null; }
    var hb = document.getElementById("tlmLangToggleBtn");
    if (hb) hb.innerHTML = lang === "en" ? "🇬🇧 EN" : "🇲🇲 MM";

    // Placeholders
    document.querySelectorAll("input[placeholder], textarea[placeholder]").forEach(function(el) {
      if (el.id === "pNameEn") return;
      if (!el.dataset.mmPh) el.dataset.mmPh = el.placeholder;
      var mm = el.dataset.mmPh;
      if (lang === "en") {
        var found = UI_DICT.find(function(pair) { return mm.indexOf(pair[0]) !== -1; });
        el.placeholder = found ? mm.split(found[0]).join(found[1]) : mm;
      } else {
        el.placeholder = mm;
      }
    });

    // Text nodes
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentElement;
      if (!parent || parent.tagName === "SCRIPT" || parent.tagName === "STYLE" || parent.id === "tlmLangToggleBtn") continue;
      if (lang === "en") {
        if (node._tlmMm === undefined) node._tlmMm = node.nodeValue;
        var val = node._tlmMm;
        for (var i = 0; i < UI_DICT.length; i++) {
          if (val.indexOf(UI_DICT[i][0]) !== -1) {
            val = val.split(UI_DICT[i][0]).join(UI_DICT[i][1]);
          }
        }
        if (node.nodeValue !== val) node.nodeValue = val;
      } else {
        if (node._tlmMm !== undefined) {
          if (node.nodeValue !== node._tlmMm) node.nodeValue = node._tlmMm;
        } else {
          var revVal = node.nodeValue;
          for (var j = 0; j < UI_DICT.length; j++) {
            if (revVal.indexOf(UI_DICT[j][1]) !== -1) {
              revVal = revVal.split(UI_DICT[j][1]).join(UI_DICT[j][0]);
            }
          }
          if (node.nodeValue !== revVal) node.nodeValue = revVal;
        }
      }
    }

    if (typeof window.applyProductLangNames === "function") {
      try { window.applyProductLangNames(lang); } catch(e) {}
    }
  }
  window.tlmApplyLang = applyUiDict;

  // Admin Auto-Translate button handler (uses free MyMemory / Google endpoint fallback)
  document.addEventListener("click", async function(e) {
    var autoBtn = e.target.closest("#tlmAutoTranslateBtn");
    if (!autoBtn) return;
    var mmInput = document.getElementById("pName");
    var enInput = document.getElementById("pNameEn");
    if (!mmInput || !enInput) return;
    var text = (mmInput.value || "").trim();
    if (!text) {
      alert("မြန်မာ ပစ္စည်းအမည် အရင်ရိုက်ထည့်ပေးပါခင်ဗျာ။");
      mmInput.focus();
      return;
    }
    var origLabel = autoBtn.textContent;
    autoBtn.textContent = "⏳...";
    autoBtn.disabled = true;
    try {
      var translated = "";
      try {
        var gRes = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=my&tl=en&dt=t&q=" + encodeURIComponent(text));
        var gData = await gRes.json();
        if (Array.isArray(gData) && Array.isArray(gData[0])) {
          translated = gData[0].map(function(part) { return part[0] || ""; }).join("").trim();
        }
      } catch (e1) {}
      if (!translated) {
        var res = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=my|en");
        var data = await res.json();
        if (data && data.responseData && data.responseData.translatedText) {
          translated = data.responseData.translatedText.trim();
        }
      }
      if (translated) {
        enInput.value = translated;
      } else {
        alert("Auto translate မရပါ — English နာမည်ကို ကိုယ်တိုင် ရိုက်ထည့်ပေးပါ။");
      }
    } catch (err) {
      alert("ချိတ်ဆက်မှု အဆင်မပြေပါ — English နာမည်ကို ကိုယ်တိုင် ရိုက်ထည့်ပေးပါ။");
    } finally {
      autoBtn.textContent = origLabel;
      autoBtn.disabled = false;
    }
  });

  function mountButton() {
    if (document.getElementById("tlmLangToggleBtn")) return;
    var pinBtn = document.getElementById("tlmHeaderPinBtn");
    if (!pinBtn || !pinBtn.parentElement) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "tlmLangToggleBtn";
    function sync() {
      btn.innerHTML = window.tlmGetLang() === "en" ? "🇬🇧 EN" : "🇲🇲 MM";
    }
    sync();
    btn.addEventListener("click", function() {
      var next = window.tlmGetLang() === "en" ? "mm" : "en";
      localStorage.setItem("tlm_lang", next);
      sync(); applyUiDict(next); return;
      sync();
      applyUiDict(next);
    });
    pinBtn.parentElement.insertBefore(btn, pinBtn);
  }

  var _tlmObsTimer = null;
  function startLangObserver() {
    if (window.__tlmLangObsStarted) return;
    window.__tlmLangObsStarted = true;
    var obs = new MutationObserver(function() {
      if (window.tlmGetLang() !== "en" || document.documentElement.getAttribute("data-tlm-lang") !== "en") return;
      clearTimeout(_tlmObsTimer);
      _tlmObsTimer = setTimeout(function() {
        applyUiDict("en");
        document.documentElement.classList.remove("tlm-lang-loading");
      }, 15);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  document.addEventListener("DOMContentLoaded", function() {
    mountButton();
    startLangObserver();
    if (window.tlmGetLang() === "en") {
      applyUiDict("en");
    }
    setTimeout(function() {
      if (window.tlmGetLang() === "en") applyUiDict("en");
      document.documentElement.classList.remove("tlm-lang-loading");
    }, 180);
  });
  setTimeout(function() {
    mountButton();
    if (window.tlmGetLang() === "en") applyUiDict("en");
  }, 450);
})();
