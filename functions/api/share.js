// functions/api/share.js (Cloudflare Pages Function)
export async function onRequest(context) {
  const { request, env } = context;
  // Preview must never invoke production external services or share caches.
  if (env.APP_ENV === 'preview' || !['www.tolimolimyanmar.com', 'tolimolimyanmar.com'].includes(new URL(request.url).hostname)) {
    return new Response('Disabled outside production', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const url = new URL(request.url);
  const product = url.searchParams.get('product') || '';
  const cat = url.searchParams.get('cat') || '';
  const article = url.searchParams.get('article') || '';

  const cache = caches.default;
  const cacheUrl = new URL(url.toString());
  cacheUrl.searchParams.set('_cv', '5');
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
  const cachedRes = await cache.match(cacheKey);
  if (cachedRes) return cachedRes;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const safePath = `${url.pathname}${url.search}`;
  const canonicalUrl = `https://www.tolimolimyanmar.com${safePath}`;

  const targetUrl = article
    ? `https://www.tolimolimyanmar.com/?article=${encodeURIComponent(article)}`
    : (product
      ? `https://www.tolimolimyanmar.com/?product=${encodeURIComponent(product)}`
      : (cat ? `https://www.tolimolimyanmar.com/?cat=${encodeURIComponent(cat)}` : 'https://www.tolimolimyanmar.com/'));

  let title = "တိုလီမိုလီမြန်မာ (Tolimoli Myanmar) Adult Toys Shop";
  let description = "၁၀၀% လျှို့ဝှက်လုံခြုံစွာ ပို့ဆောင်ပေးနေပါသည်။";
  let fullDetail = "", schemaTag = "", image = "https://www.tolimolimyanmar.com/logo.png";

const CATEGORY_MAP = {
  'promotion': { myName: 'Promotion', title: '🔥 Promotion အထူးလျှော့ဈေး - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'အထူးလျှော့ဈေး ပရိုမိုးရှင်းပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'promo': { myName: 'Promotion', title: '🔥 Promotion အထူးလျှော့ဈေး - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'အထူးလျှော့ဈေး ပရိုမိုးရှင်းပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'deals': { myName: 'Promotion', title: '🔥 Promotion အထူးလျှော့ဈေး - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'အထူးလျှော့ဈေး ပရိုမိုးရှင်းပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'hot': { myName: 'Promotion', title: '🔥 Promotion အထူးလျှော့ဈေး - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'အထူးလျှော့ဈေး ပရိုမိုးရှင်းပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'no-cod': { myName: 'COD မရပစ္စည်းများ', title: 'COD မရပစ္စည်းများ - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ကြိုတင်ငွေလွှဲစနစ်ဖြင့် မှာယူနိုင်သော အထူးပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'nocod': { myName: 'COD မရပစ္စည်းများ', title: 'COD မရပစ္စည်းများ - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ကြိုတင်ငွေလွှဲစနစ်ဖြင့် မှာယူနိုင်သော အထူးပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'cod မရပစ္စည်းများ': { myName: 'COD မရပစ္စည်းများ', title: 'COD မရပစ္စည်းများ - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ကြိုတင်ငွေလွှဲစနစ်ဖြင့် မှာယူနိုင်သော အထူးပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'men underwear': { myName: 'Men Underwear', title: 'Men Underwear - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'Men Underwear အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'men-underwear': { myName: 'Men Underwear', title: 'Men Underwear - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'Men Underwear အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'underwear': { myName: 'Men Underwear', title: 'Men Underwear - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'Men Underwear အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'vibrator': { myName: 'တုန်စက်', title: 'တုန်စက် - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'တုန်စက် အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'dildo': { myName: 'ကျားတု', title: 'ကျားတု - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ကျားတု အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'lube': { myName: 'ချောဆီ', title: 'ချောဆီ - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ချောဆီ အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'lubricant': { myName: 'ချောဆီ', title: 'ချောဆီ - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ချောဆီ အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'masturbator': { myName: 'မတု', title: 'မတု - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'မတု အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'pump': { myName: 'ကြီးရှည်လေစုပ်ပြောင်း', title: 'ကြီးရှည်လေစုပ်ပြောင်း - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ကြီးရှည်လေစုပ်ပြောင်း အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'condom': { myName: 'စီလီကွန်အစွပ်', title: 'စီလီကွန်အစွပ် - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'စီလီကွန်အစွပ် အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'sleeve': { myName: 'စီလီကွန်အစွပ်', title: 'စီလီကွန်အစွပ် - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'စီလီကွန်အစွပ် အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'စီလီကွန်အစွပ်': { myName: 'စီလီကွန်အစွပ်', title: 'စီလီကွန်အစွပ် - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'စီလီကွန်အစွပ် အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'bdsm': { myName: 'BDSM ပစ္စည်းများ', title: 'BDSM ပစ္စည်းများ - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'BDSM အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'anal': { myName: 'နောက်ပေါက်သုံးပစ္စည်း', title: 'နောက်ပေါက်သုံးပစ္စည်း - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'နောက်ပေါက်သုံးပစ္စည်း အမျိုးအစားများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'delay': { myName: 'ကြာဆေး', title: 'ကြာဆေး - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ကြာဆေး အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'enlarge': { myName: 'ကြီးဆေး', title: 'ကြီးဆေး - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'ကြီးဆေး အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'female': { myName: 'အမျိုးသမီးသုံးဖီးဆေး', title: 'အမျိုးသမီးသုံးဖီးဆေး - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'အမျိုးသမီးသုံးဖီးဆေး အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' },
  'ring': { myName: 'သုတ်ထိန်းကွင်း', title: 'သုတ်ထိန်းကွင်း - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)', desc: 'သုတ်ထိန်းကွင်း အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။' }
};

const CATEGORY_IMAGES = {
  'pump': 'https://i.ibb.co/PZG7JXWP/Website-PP-20261123-154718-0000.png',
  'delay': 'https://i.ibb.co/My5GHyfF/Website-SP-20261123-153829-0000.png',
  'bdsm': 'https://i.ibb.co/Mk47hwnP/Website-BDSM-20261123-170512-0000.png',
  'vibrator': 'https://i.ibb.co/qMH8wt8R/Website-VIB-20261129-224610-0000.png',
  'masturbator': 'https://i.ibb.co/Zpzs9Bk5/Website-DD-20261123-153005-0000.png',
  'dildo': 'https://i.ibb.co/Zpzs9Bk5/Website-DD-20261123-153005-0000.png',
  'female': 'https://i.ibb.co/NnY9Mrmt/Website-LUB-20261123-153626-0000.png',
  'ring': 'https://i.ibb.co/DHxVwGqg/Website-CR-20261123-170312-0000.png',
  'lube': 'https://i.ibb.co/NnY9Mrmt/Website-LUB-20261123-153626-0000.png',
  'lubricant': 'https://i.ibb.co/NnY9Mrmt/Website-LUB-20261123-153626-0000.png',
  'anal': 'https://i.ibb.co/WW0v7wZh/Website-AP-20261123-171537-0000.png',
  'enlarge': 'https://i.ibb.co/0PMxJ1r/Website-SP-20261106-182044-0000.png'
};

function extractProductImage(item) {
  if (!item) return '';
  if (typeof item.image === 'string' && item.image.startsWith('http')) return item.image.trim();
  if (typeof item.imageUrl === 'string' && item.imageUrl.startsWith('http')) return item.imageUrl.trim();
  if (Array.isArray(item.images)) {
    const validImg = item.images.find(img => typeof img === 'string' && img.startsWith('http'));
    if (validImg) return validImg.trim();
  }
  return '';
}

function findCategoryImage(productsList, slugKey, targetMyName) {
  if (CATEGORY_IMAGES[slugKey]) return CATEGORY_IMAGES[slugKey];
  const normTarget = String(targetMyName || slugKey || '').replace(/\s+/g, '').toLowerCase();

  const matchedItem = productsList.find(p => {
    if (!p || p.isHidden) return false;
    if (!extractProductImage(p)) return false;

    if (normTarget === 'promotion') {
      return Number(p.originalPrice) > Number(p.price) || p.isPromo === true;
    }
    if (normTarget.includes('codမရ') || normTarget === 'nocod' || normTarget === 'no-cod') {
      return p.isNonCod === true || p.cod === false || p.isCod === false || p.noCod === true || String(p.codAvailable || '').toLowerCase() === 'false';
    }

    const pCats = Array.isArray(p.categories) ? p.categories : (p.category ? [p.category] : []);
    return pCats.some(c => {
      const normC = String(c).replace(/\s+/g, '').toLowerCase();
      return normC === normTarget || normC.includes(normTarget) || normTarget.includes(normC);
    });
  });

  return matchedItem ? extractProductImage(matchedItem) : '';
}

  const FIREBASE_BASE = (env && env.FIREBASE_DB_URL) || "https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app";
  const RTDB_URL = `${FIREBASE_BASE}/shop_products.json`;

  try {
    if (article) {
      const artUrl = `${FIREBASE_BASE}/articles/${encodeURIComponent(article)}.json`;
      const response = await fetch(artUrl);
      if (response.ok) {
        const artData = await response.json();
        if (artData) {
          if (artData.title) title = artData.title;
          if (artData.summary) description = artData.summary;
          else if (artData.content) description = artData.content.replace(/<[^>]*>?/gm, '').substring(0, 150) + '...';
          if (artData.coverImage && artData.coverImage.startsWith('http')) image = artData.coverImage;
        }
      }
    } else if (product) {
      const response = await fetch(RTDB_URL);
      if (response.ok) {
        const rawData = await response.json();
        let productsList = Array.isArray(rawData) ? rawData : Object.values(rawData || {});
        if (rawData && rawData.products) productsList = Object.values(rawData.products);

        const item = productsList.find(p => p && (String(p.id) === String(product) || String(p.sku) === String(product)));
        if (item) {
          title = item.name || item.title || title;
          if (item.price) {
            description = `ဈေးနှုန်း - ${Number(item.price).toLocaleString()} MMK | ၁၀၀% လျှို့ဝှက်လုံခြုံစွာ ပို့ဆောင်ပေးပါသည်။`;
          }
          const pImg = extractProductImage(item);
          if (pImg) image = pImg;
          fullDetail = String(item.description || item.desc || item.details || '').replace(/<[^>]*>?/gm, ' ').trim();
          schemaTag = `<script type="application/ld+json">${JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            "name": title,
            "image": [image],
            "description": fullDetail || description,
            "sku": item.sku || String(product),
            "brand": { "@type": "Brand", "name": "Tolimoli Myanmar" },
            "offers": {
              "@type": "Offer",
              "url": targetUrl,
              "priceCurrency": "MMK",
              "price": Number(item.price || 0),
              "availability": item.inStock === false ? "https://schema.org/OutOfStock" : "https://schema.org/InStock"
            }
          })}</script>`;
        }
      }
    } else if (cat) {
      let rawCat = String(cat).trim();
      try { rawCat = decodeURIComponent(rawCat).trim(); } catch (_) {}
      const slugKey = rawCat.toLowerCase();
      const mapped = CATEGORY_MAP[slugKey];
      const targetMyName = mapped ? mapped.myName : rawCat;

      if (mapped) {
        title = mapped.title;
        description = mapped.desc;
      } else {
        title = `${rawCat} - တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)`;
        description = `${rawCat} အမျိုးအစား ပစ္စည်းများကို စုံလင်စွာ ကြည့်ရှုဝယ်ယူနိုင်ပါသည်။`;
      }

      if (CATEGORY_IMAGES[slugKey]) {
        image = CATEGORY_IMAGES[slugKey];
      } else {
        const response = await fetch(RTDB_URL);
        if (response.ok) {
          const rawData = await response.json();
          let productsList = Array.isArray(rawData) ? rawData : Object.values(rawData || {});
          if (rawData && rawData.products) productsList = Object.values(rawData.products);
          const foundImg = findCategoryImage(productsList, slugKey, targetMyName);
          if (foundImg) image = foundImg;
        }
      }
    }
  } catch (err) {
    console.error("Share Fetch Error:", err);
  }

  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeImg = escapeHtml(image);
  const safeCanonical = escapeHtml(canonicalUrl);

  const finalRes = new Response(`<!DOCTYPE html>
<html lang="my" prefix="og: http://ogp.me/ns#">
<head>
  <meta charset="UTF-8">
  <title>${safeTitle}</title>
  <meta property="og:site_name" content="တိုလီမိုလီမြန်မာ (Tolimoli Myanmar)">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${safeImg}">
  <meta property="og:image:secure_url" content="${safeImg}">
  <meta property="og:image:width" content="600">
  <meta property="og:image:height" content="600">
  <meta property="og:url" content="${safeCanonical}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDesc}">
  <meta name="twitter:image" content="${safeImg}">
  <style>
    body { font-family: sans-serif; display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100vh; background: #0f172a; color: white; margin: 0; text-align: center; padding: 20px; }
    .card { background: #1e293b; padding: 24px; border-radius: 12px; max-width: 400px; box-shadow: 0 4px 15px rgba(0,0,0,0.5); }
    img { width: 100%; border-radius: 8px; margin-bottom: 16px; object-fit: cover; max-height: 280px; }
    h2 { font-size: 1.1rem; margin-bottom: 8px; }
    p { color: #f59e0b; font-weight: bold; margin-bottom: 20px; }
    a.btn { background: #d97706; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; }
  </style>
  ${schemaTag}
</head>
<body>
  <div class="card">
    <img src="${safeImg}" alt="${safeTitle}">
    <h2>${safeTitle}</h2>
    <p>${safeDesc}</p>${fullDetail ? `<div style="font-size:13px;color:#cbd5e1;margin-bottom:12px;text-align:left;">${escapeHtml(fullDetail)}</div>` : ''}
    <a href="${targetUrl}" class="btn">ဆိုင်သို့သွားနေပါသည်...</a>
  </div>
  <script>
    if (!/googlebot|bingbot|yandex|duckduckbot/i.test(navigator.userAgent || '')) setTimeout(function() {
      window.location.replace(${JSON.stringify(targetUrl)});
    }, 300);
  </script>
</body>
</html>`, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
    }
  });
  await cache.put(cacheKey, finalRes.clone());
  return finalRes;
}
