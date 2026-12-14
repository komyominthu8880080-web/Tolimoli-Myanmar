const ALLOWED_ORIGINS = [
  'https://www.tolimolimyanmar.com',
  'https://tolimolimyanmar.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500'
];

function getCorsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://www.tolimolimyanmar.com';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-pin'
  };
}

function jsonResponse(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors }
  });
}

function withFbAuth(url, env) {
  const secret = env.FIREBASE_DB_SECRET;
  if (!secret) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}auth=${encodeURIComponent(secret)}`;
}

function normCode(raw) {
  const s = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!s) return '';
  if (/^TLM\d+$/.test(s)) return 'TLM-' + s.slice(3);
  return s;
}

function normPhone(raw) {
  return String(raw || '').replace(/[^0-9]/g, '');
}

function maskPhone(phone) {
  const s = normPhone(phone);
  if (s.length < 7) return s ? '***' : '';
  return s.slice(0, 4) + '****' + s.slice(-3);
}

const DEFAULT_MEMBER_CONFIG = {
  silverPct: 5,
  silverTarget: 50000,
  silverOrders: 2,
  silverFreeDeli: false,
  goldTarget: 250000,
  goldOrders: 5,
  goldPct: 8,
  goldFreeDeli: true,
  platinumTarget: 500000,
  platinumOrders: 10,
  platinumPct: 10,
  platinumFreeDeli: true,
  platinumGift: true,
  cartFreeDeliTarget: 50000,
  cartMysteryGiftTarget: 80000,
  pointsPerKs: 1000,
  pointRedeemKs: 10,
  referralFriendPct: 5,
  referrerCreditKs: 3000,
  restockBonusPct: 3,
  restockDays: 30,
  luckyWheelEnabled: true
};

function mergeMemberConfig(raw) {
  return { ...DEFAULT_MEMBER_CONFIG, ...(raw && typeof raw === 'object' ? raw : {}) };
}

function computeTier(totalSpent, orderCount, manualTier, rawCfg) {
  const cfg = mergeMemberConfig(rawCfg);
  const platTarget = Number(cfg.platinumTarget || 500000);
  const platOrders = Number(cfg.platinumOrders || 0);
  const goldTarget = Number(cfg.goldTarget || 250000);
  const goldOrders = Number(cfg.goldOrders || 0);

  const isPlat = manualTier === 'Platinum' ||
    (platTarget > 0 && totalSpent >= platTarget) ||
    (platOrders > 0 && orderCount >= platOrders);
  if (isPlat) {
    return {
      tier: 'Platinum',
      discountPct: Number(cfg.platinumPct ?? 10),
      freeDelivery: cfg.platinumFreeDeli !== false,
      hasGift: cfg.platinumGift !== false,
      nextTier: null,
      nextTarget: platTarget,
      nextOrders: platOrders
    };
  }

  const isGold = manualTier === 'Gold' ||
    (goldTarget > 0 && totalSpent >= goldTarget) ||
    (goldOrders > 0 && orderCount >= goldOrders);
  if (isGold) {
    return {
      tier: 'Gold',
      discountPct: Number(cfg.goldPct ?? 8),
      freeDelivery: cfg.goldFreeDeli !== false,
      hasGift: false,
      nextTier: 'Platinum',
      nextTarget: platTarget,
      nextOrders: platOrders
    };
  }

  return {
    tier: 'Silver',
    discountPct: Number(cfg.silverPct ?? 5),
    freeDelivery: Boolean(cfg.silverFreeDeli),
    hasGift: false,
    nextTier: 'Gold',
    nextTarget: goldTarget,
    nextOrders: goldOrders
  };
}

function sanitizeMemberForPublic(m, verifiedPhone, rawCfg) {
  const tierInfo = computeTier(Number(m.totalSpent || 0), Number(m.orderCount || 0), m.manualTier || '', rawCfg);
  const boundPhone = normPhone(m.phone);
  const inputPhone = normPhone(verifiedPhone);
  const isOwnerVerified = !boundPhone || (inputPhone && boundPhone === inputPhone);
  return {
    code: m.code,
    name: m.name || 'VIP Member',
    phoneMasked: maskPhone(boundPhone),
    hasBoundPhone: Boolean(boundPhone),
    phoneVerified: Boolean(isOwnerVerified),
    tier: tierInfo.tier,
    discountPct: tierInfo.discountPct,
    freeDelivery: tierInfo.freeDelivery,
    hasGift: Boolean(tierInfo.hasGift),
    nextTier: tierInfo.nextTier,
    nextTarget: tierInfo.nextTarget,
    totalSpent: Number(m.totalSpent || 0),
    orderCount: Number(m.orderCount || 0),
    points: isOwnerVerified ? Number(m.points || 0) : 0,
    walletCredit: isOwnerVerified ? Number(m.walletCredit || 0) : 0,
    spinTokens: isOwnerVerified ? Number(m.spinTokens || 0) : 0,
    freeDeliveryVouchers: isOwnerVerified ? Number(m.freeDeliveryVouchers || 0) : 0,
    doublePointsActive: isOwnerVerified ? Boolean(m.doublePointsActive) : false,
    consumablePurchases: m.consumablePurchases || {},
    telegramLinked: Boolean(m.telegramChatId),
    createdAt: m.createdAt || Date.now()
  };
}

export async function onRequest(context) {
  const { request, env } = context;
  const phaseHost = new URL(request.url).hostname;
  const phaseProduction = ['www.tolimolimyanmar.com', 'tolimolimyanmar.com'].includes(phaseHost) && env.APP_ENV !== 'preview';
  const phaseDb = String(env.FIREBASE_DB_URL || '').replace(/\/$/, '');
  if (!phaseProduction && (false || env.APP_ENV !== 'preview' || phaseDb !== 'https://tolimoli-myanmar-test-default-rtdb.asia-southeast1.firebasedatabase.app')) {
    return new Response(JSON.stringify({ error: 'Preview operation disabled or environment invalid' }), { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  const cors = getCorsHeaders(request);
  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const FIREBASE_BASE = (phaseDb || (phaseProduction ? 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app' : ''));
  const SERVER_ADMIN_PIN = env.ADMIN_SECRET_PIN || env.ADMIN_PIN;
  const clientPin = request.headers.get('x-admin-pin');
  const isAdmin = Boolean(SERVER_ADMIN_PIN && clientPin && String(clientPin).trim() === String(SERVER_ADMIN_PIN).trim());

  const url = new URL(request.url);

  if (request.method === 'GET') {
    try {
      const cfgRes = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_member_config.json`, env));
      const liveCfg = mergeMemberConfig(cfgRes.ok ? await cfgRes.json() : null);
      if (url.searchParams.get('config') === '1') {
        return jsonResponse({ config: liveCfg }, 200, cors);
      }
      const codeParam = normCode(url.searchParams.get('code') || '');
      const phoneParam = normPhone(url.searchParams.get('phone') || '');

      if (isAdmin && url.searchParams.get('all') === '1') {
        const res = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members.json`, env));
        const raw = res.ok ? await res.json() : {};
        const list = raw ? Object.values(raw).filter(Boolean) : [];
        list.sort((a, b) => String(a.code).localeCompare(String(b.code)));
        return jsonResponse({ members: list }, 200, cors);
      }

      if (codeParam) {
        const res = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(codeParam)}.json`, env));
        const m = res.ok ? await res.json() : null;
        if (!m) return jsonResponse({ error: 'Member Card မတွေ့ပါ' }, 404, cors);
        return jsonResponse({ member: sanitizeMemberForPublic(m, phoneParam, liveCfg) }, 200, cors);
      }

      if (phoneParam && phoneParam.length >= 8) {
        const res = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members.json`, env));
        const raw = res.ok ? await res.json() : {};
        const list = raw ? Object.values(raw).filter(Boolean) : [];
        const found = list.find(x => normPhone(x.phone) === phoneParam);
        if (!found) return jsonResponse({ error: 'ဤဖုန်းနံပါတ်ဖြင့် Member Card မရှိသေးပါ' }, 404, cors);
        return jsonResponse({ member: sanitizeMemberForPublic(found, phoneParam, liveCfg) }, 200, cors);
      }

      return jsonResponse({ error: 'Code or phone required' }, 400, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  if (request.method === 'POST') {
    try {
      const body = await request.json();
      const action = body.action || '';

      // Admin actions
      if (action === 'saveConfig') {
        if (!isAdmin) return jsonResponse({ error: 'Unauthorized Admin PIN' }, 401, cors);
        const merged = mergeMemberConfig(body.config);
        await fetch(withFbAuth(`${FIREBASE_BASE}/shop_member_config.json`, env), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(merged)
        });
        return jsonResponse({ success: true, config: merged }, 200, cors);
      }

      if (['issueCard', 'bulkGenerate', 'updateMember', 'deleteMember'].includes(action)) {
        if (!isAdmin) return jsonResponse({ error: 'Unauthorized Admin PIN' }, 401, cors);

        if (action === 'deleteMember') {
          const code = normCode(body.code);
          if (!code) return jsonResponse({ error: 'Code required' }, 400, cors);
          await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(code)}.json`, env), { method: 'DELETE' });
          return jsonResponse({ success: true }, 200, cors);
        }

        if (action === 'bulkGenerate') {
          const startNum = Math.max(1, parseInt(body.startNum || 1001, 10));
          const count = Math.min(100, Math.max(1, parseInt(body.count || 20, 10)));
          const res = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members.json`, env));
          const existing = (res.ok ? await res.json() : {}) || {};
          const created = [];
          for (let i = 0; i < count; i++) {
            const code = `TLM-${startNum + i}`;
            if (!existing[code]) {
              existing[code] = {
                code,
                name: 'VIP Member',
                phone: '',
                manualTier: 'Silver',
                totalSpent: 0,
                orderCount: 0,
                points: 0,
                walletCredit: 0,
                spinTokens: 0,
                freeDeliveryVouchers: 0,
                createdAt: Date.now()
              };
              created.push(existing[code]);
            }
          }
          await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members.json`, env), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(existing)
          });
          return jsonResponse({ success: true, created }, 200, cors);
        }

        const res = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members.json`, env));
        const all = (res.ok ? await res.json() : {}) || {};
        let code = normCode(body.code);
        if (!code) {
          let maxNum = 1000;
          Object.keys(all).forEach(k => {
            const m = k.match(/(\d+)/);
            if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
          });
          code = `TLM-${maxNum + 1}`;
        }

        const prev = all[code] || {};
        const updated = {
          ...prev,
          code,
          name: String(body.name || prev.name || 'VIP Member').trim(),
          phone: body.phone !== undefined ? normPhone(body.phone) : (prev.phone || ''),
          manualTier: body.manualTier || prev.manualTier || 'Silver',
          totalSpent: body.totalSpent !== undefined ? Number(body.totalSpent) : Number(prev.totalSpent || 0),
          orderCount: body.orderCount !== undefined ? Number(body.orderCount) : Number(prev.orderCount || 0),
          points: body.points !== undefined ? Number(body.points) : Number(prev.points || 0),
          walletCredit: body.walletCredit !== undefined ? Number(body.walletCredit) : Number(prev.walletCredit || 0),
          spinTokens: body.spinTokens !== undefined ? Number(body.spinTokens) : Number(prev.spinTokens || 0),
          freeDeliveryVouchers: body.freeDeliveryVouchers !== undefined ? Number(body.freeDeliveryVouchers) : Number(prev.freeDeliveryVouchers || 0),
          createdAt: prev.createdAt || Date.now(),
          updatedAt: Date.now()
        };

        await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(code)}.json`, env), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated)
        });
        return jsonResponse({ success: true, member: updated }, 200, cors);
      }

      // Customer: Spin VIP Lucky Wheel
      if (action === 'spin') {
        const code = normCode(body.code);
        const phone = normPhone(body.phone);
        if (!code) return jsonResponse({ error: 'Member Code လိုအပ်ပါသည်' }, 400, cors);
        const mRes = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(code)}.json`, env));
        const m = mRes.ok ? await mRes.json() : null;
        if (!m) return jsonResponse({ error: 'Member မတွေ့ပါ' }, 404, cors);
        if (m.phone && normPhone(m.phone) !== phone) {
          return jsonResponse({ error: 'ဖုန်းနံပါတ် မှန်ကန်မှုမရှိပါ' }, 403, cors);
        }
        if (Number(m.spinTokens || 0) <= 0) {
          return jsonResponse({ error: 'ကံစမ်းမဲ လှည့်ခွင့်အကြိမ် ကုန်ဆုံးနေပါသည် (အော်ဒါအသစ်တင်ပြီး ထပ်မံလှည့်နိုင်ပါသည်)' }, 400, cors);
        }

        const prizes = [
          { id: 'wallet_2000', label: '2,000 Ks Wallet Credit', apply: x => { x.walletCredit = Number(x.walletCredit || 0) + 2000; } },
          { id: 'free_deli', label: 'Free Delivery Voucher (1x)', apply: x => { x.freeDeliveryVouchers = Number(x.freeDeliveryVouchers || 0) + 1; } },
          { id: 'pts_50', label: '+50 Loyalty Points (500 Ks)', apply: x => { x.points = Number(x.points || 0) + 50; } },
          { id: 'wallet_1000', label: '1,000 Ks Wallet Credit', apply: x => { x.walletCredit = Number(x.walletCredit || 0) + 1000; } },
          { id: 'double_pts', label: 'Next Order 2x Points', apply: x => { x.doublePointsActive = true; } },
          { id: 'lube_gift', label: 'Free Lube Sachet Gift (Next Order)', apply: x => { x.pendingGift = 'Free Lube Sachet'; } }
        ];
        const idx = Math.floor(Math.random() * prizes.length);
        const won = prizes[idx];
        m.spinTokens = Math.max(0, Number(m.spinTokens || 0) - 1);
        won.apply(m);
        m.lastSpinPrize = won.label;
        m.updatedAt = Date.now();

        await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(code)}.json`, env), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(m)
        });
        return jsonResponse({ success: true, prizeIndex: idx, prize: won.label, member: sanitizeMemberForPublic(m, phone, liveCfg) }, 200, cors);
      }

      // Customer: Record Completed Order (Points, Wallet Deduction, Tier Upgrade, Consumable Restock Tracking, Referral Reward)
      if (action === 'recordOrder') {
        const cfgRes = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_member_config.json`, env));
        const liveCfg = mergeMemberConfig(cfgRes.ok ? await cfgRes.json() : null);
        const code = normCode(body.memberCode);
        const phone = normPhone(body.phone);
        const customerName = String(body.customerName || 'VIP Member').trim();
        const subTotal = Math.max(0, Number(body.subTotal || 0));
        const finalTotal = Math.max(0, Number(body.total || 0));
        const walletUsed = Math.max(0, Number(body.walletUsed || 0));
        const pointsUsed = Math.max(0, Number(body.pointsUsed || 0));
        const usedFreeDeliVoucher = Boolean(body.usedFreeDeliVoucher);
        const refCode = normCode(body.referralCode);
        const consumableCats = Array.isArray(body.consumableCategories) ? body.consumableCategories : [];

        let updatedMember = null;
        if (code) {
          const mRes = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(code)}.json`, env));
          const m = mRes.ok ? await mRes.json() : null;
          if (m) {
            if (!m.phone && phone) m.phone = phone;
            if (customerName && customerName !== 'VIP Member') m.name = customerName;
            const prevSpent = Number(m.totalSpent || 0);
            const newSpent = prevSpent + finalTotal;
            m.totalSpent = newSpent;
            m.orderCount = Number(m.orderCount || 0) + 1;

            // Deduct redeemed wallet/points/voucher
            m.walletCredit = Math.max(0, Number(m.walletCredit || 0) - walletUsed);
            m.points = Math.max(0, Number(m.points || 0) - pointsUsed);
            if (usedFreeDeliVoucher && Number(m.freeDeliveryVouchers || 0) > 0) {
              m.freeDeliveryVouchers = Number(m.freeDeliveryVouchers || 0) - 1;
            }

            // Earn 1 point per 1,000 Ks (2x if doublePointsActive)
            const multiplier = m.doublePointsActive ? 2 : 1;
            const ptsRate = Math.max(100, Number(liveCfg.pointsPerKs || 1000));
            const earnedPts = Math.floor(finalTotal / ptsRate) * multiplier;
            m.points = Number(m.points || 0) + earnedPts;
            m.doublePointsActive = false;

            // Grant 1 Lucky Wheel spin token
            m.spinTokens = Number(m.spinTokens || 0) + 1;

            // Track consumable purchases for 30-day +3% Restock Bonus
            if (!m.consumablePurchases || typeof m.consumablePurchases !== 'object') {
              m.consumablePurchases = {};
            }
            const nowTs = Date.now();
            consumableCats.forEach(c => {
              if (c) m.consumablePurchases[String(c).toLowerCase()] = nowTs;
            });

            // Auto-upgrade tier
            const tInfo = computeTier(newSpent, Number(m.orderCount || 0), m.manualTier || '', liveCfg);
            if (tInfo.tier === 'Platinum') m.manualTier = 'Platinum';
            else if (tInfo.tier === 'Gold' && m.manualTier !== 'Platinum') m.manualTier = 'Gold';

            m.updatedAt = nowTs;
            await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(code)}.json`, env), {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(m)
            });
            updatedMember = sanitizeMemberForPublic(m, phone, liveCfg);
          }
        }

        // Handle Double-Sided Referral Reward (3,000 Ks Wallet Credit to Referrer)
        if (refCode && refCode !== code && phone) {
          const refRes = await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(refCode)}.json`, env));
          const refMember = refRes.ok ? await refRes.json() : null;
          if (refMember && normPhone(refMember.phone) !== phone) {
            const referredPhones = Array.isArray(refMember.referredPhones) ? refMember.referredPhones : [];
            if (!referredPhones.includes(phone)) {
              referredPhones.push(phone);
              refMember.referredPhones = referredPhones;
              refMember.walletCredit = Number(refMember.walletCredit || 0) + Number(liveCfg.referrerCreditKs || 3000);
              refMember.updatedAt = Date.now();
              await fetch(withFbAuth(`${FIREBASE_BASE}/shop_members/${encodeURIComponent(refCode)}.json`, env), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(refMember)
              });
            }
          }
        }

        return jsonResponse({ success: true, member: updatedMember }, 200, cors);
      }

      return jsonResponse({ error: 'Unknown action' }, 400, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  return jsonResponse({ error: 'Method Not Allowed' }, 405, cors);
}
