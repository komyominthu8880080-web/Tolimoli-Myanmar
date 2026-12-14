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
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-pin'
  };
}

function jsonResponse(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors }
  });
}

function textResponse(text, status, cors) {
  return new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...cors } });
}

function withFbAuth(url, env) {
  const secret = env.FIREBASE_DB_SECRET;
  if (!secret) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}auth=${encodeURIComponent(secret)}`;
}

function base64ToUint8Array(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function onRequest(context) {
  const { request, env } = context;
  // Preview must never invoke production external services or share caches.
  if (env.APP_ENV === 'preview' || !['www.tolimolimyanmar.com', 'tolimolimyanmar.com'].includes(new URL(request.url).hostname)) {
    return new Response('Disabled outside production', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const cors = getCorsHeaders(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });

  const ORDER_BOT_TOKEN = env.ORDER_BOT_TOKEN;
  const ADMIN_CHAT_ID = env.ORDER_CHAT_ID;
  const LIVECHAT_BOT_TOKEN = env.CHAT_BOT_TOKEN;
  const CHAT_GROUP_ID = env.CHAT_GROUP_ID;
  const SERVER_ADMIN_PIN = env.ADMIN_SECRET_PIN || env.ADMIN_PIN;
  const FIREBASE_URL = env.FIREBASE_DB_URL || 'https://tolimoli-myanmar-default-rtdb.asia-southeast1.firebasedatabase.app';

  function escapeTgHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function isAdminAuthorized() {
    if (!SERVER_ADMIN_PIN) return false;
    const clientPin = request.headers.get('x-admin-pin');
    return Boolean(clientPin && String(clientPin).trim() === String(SERVER_ADMIN_PIN).trim());
  }

  // GET Request: Telegram Media Proxy
  const url = new URL(request.url);
  const fileIdParam = url.searchParams.get('file_id');
  if (request.method === 'GET' && fileIdParam) {
    try {
      const fileInfoRes = await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/getFile?file_id=${encodeURIComponent(fileIdParam)}`);
      const fileInfo = await fileInfoRes.json();
      if (fileInfo.ok && fileInfo.result && fileInfo.result.file_path) {
        const tgFileUrl = `https://api.telegram.org/file/bot${LIVECHAT_BOT_TOKEN}/${fileInfo.result.file_path}`;
        const mediaRes = await fetch(tgFileUrl);
        return new Response(mediaRes.body, {
          status: 200,
          headers: {
            'Content-Type': mediaRes.headers.get('content-type') || 'application/octet-stream',
            'Cache-Control': 'public, max-age=86400',
            ...cors
          }
        });
      }
      return textResponse('File not found', 404, cors);
    } catch (e) {
      return textResponse(e.message, 500, cors);
    }
  }

  if (request.method !== 'POST') return textResponse('Method Not Allowed', 405, cors);

  let body = {};
  try { body = (await request.json()) || {}; } catch (_) {}

  function getMyanmarDateTime() {
    const now = new Date();
    const mmDateStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Yangon', day: '2-digit', month: '2-digit', year: 'numeric'
    }).format(now).replace(/\//g, '-');
    const mmTimeStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    }).format(now);
    return `${mmDateStr} | ${mmTimeStr}`;
  }

  async function sendOrderToTelegram(targetChat, targetTopic, textMsg, slipUrl) {
    const hasSlip = slipUrl && typeof slipUrl === 'string' && slipUrl.trim() !== '';
    const isLongMessage = textMsg.length > 1000;
    let photoCaption = textMsg;
    let followUpText = '';

    if (hasSlip && isLongMessage) {
      const splitIndex = textMsg.indexOf('🛍 <b>မှာယူထားသော ပစ္စည်းများ:</b>');
      if (splitIndex > 0 && splitIndex <= 1000) {
        photoCaption = textMsg.slice(0, splitIndex).trim() + '\n\n⬇️ <i>(မှာယူထားသော ပစ္စည်းစာရင်းအပြည့်အစုံကို အောက်ပါစာတိုတွင် ဖော်ပြထားပါသည်)</i>';
        followUpText = '📋 <b>အော်ဒါ ပစ္စည်းစာရင်းအပြည့်အစုံ</b>\n' + textMsg.slice(splitIndex).trim();
      } else {
        photoCaption = '🧾 <b>ငွေလွှဲပြေစာ (Payment Slip)</b>\n⬇️ <i>(အော်ဒါအသေးစိတ်ကို အောက်ပါစာတိုတွင် ဖော်ပြထားပါသည်)</i>';
        followUpText = textMsg;
      }
    }

    if (hasSlip) {
      let photoSentOk = false;
      let photoResultData = null;

      if (slipUrl.startsWith('data:image')) {
        const matches = slipUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (matches) {
          const mimeType = matches[1];
          const ext = mimeType.split('/')[1] || 'jpg';
          const blob = new Blob([base64ToUint8Array(matches[2])], { type: mimeType });
          const formData = new FormData();
          formData.append('chat_id', String(targetChat));
          if (targetTopic) formData.append('message_thread_id', String(targetTopic));
          formData.append('photo', blob, `slip.${ext}`);
          formData.append('caption', photoCaption.slice(0, 1024));
          formData.append('parse_mode', 'HTML');
          const photoRes = await fetch(`https://api.telegram.org/bot${ORDER_BOT_TOKEN}/sendPhoto`, { method: 'POST', body: formData });
          photoResultData = await photoRes.json();
          if (photoResultData.ok) photoSentOk = true;
        }
      } else if (slipUrl.startsWith('http')) {
        const photoPayload = { chat_id: targetChat, photo: slipUrl, caption: photoCaption.slice(0, 1024), parse_mode: 'HTML' };
        if (targetTopic) photoPayload.message_thread_id = targetTopic;
        const photoRes = await fetch(`https://api.telegram.org/bot${ORDER_BOT_TOKEN}/sendPhoto`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(photoPayload)
        });
        photoResultData = await photoRes.json();
        if (photoResultData.ok) photoSentOk = true;
      }

      if (photoSentOk) {
        if (followUpText) {
          const followPayload = { chat_id: targetChat, text: followUpText.slice(0, 4096), parse_mode: 'HTML' };
          if (targetTopic) followPayload.message_thread_id = targetTopic;
          await fetch(`https://api.telegram.org/bot${ORDER_BOT_TOKEN}/sendMessage`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(followPayload)
          });
        }
        return photoResultData;
      }
    }

    const textPayload = { chat_id: targetChat, text: textMsg.slice(0, 4096), parse_mode: 'HTML' };
    if (targetTopic) textPayload.message_thread_id = targetTopic;
    const tgRes = await fetch(`https://api.telegram.org/bot${ORDER_BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(textPayload)
    });
    return await tgRes.json();
  }

  // ၁။ Order Notification
  if (body.action === 'sendOrderNotification') {
    const { orderData, messageText, topicId, slipUrl } = body;
    if (messageText) {
      try {
        const tgData = await sendOrderToTelegram(ADMIN_CHAT_ID, topicId, String(messageText).slice(0, 4000), slipUrl || (orderData && orderData.slipUrl));
        return jsonResponse({ success: true, tgResponse: tgData }, 200, cors);
      } catch (err) {
        return jsonResponse({ error: err.message }, 500, cors);
      }
    }
    if (!orderData) return jsonResponse({ error: 'Missing order data' }, 400, cors);

    try {
      let itemsText = '';
      if (Array.isArray(orderData.items) && orderData.items.length > 0) {
        itemsText = orderData.items.map(it => {
          const name = escapeTgHtml(it.name || it.title || 'ပစ္စည်း');
          const sku = it.sku ? ` (SKU: ${escapeTgHtml(it.sku)})` : '';
          const color = it.color || it.selectedColor ? ` [${escapeTgHtml(it.color || it.selectedColor)}]` : '';
          const qty = Number(it.qty || 1);
          const price = Number(it.price || 0) * qty;
          return `• ${name}${color}${sku} x${qty}\n  ${price.toLocaleString()} Ks`;
        }).join('\n');
      }

      const timeStr = getMyanmarDateTime();
      const rawDeli = Number(orderData.deliveryFee ?? orderData.deliFee ?? orderData.deliPrice ?? orderData.shippingFee ?? 0) || 0;
      const isHttpSlip = orderData.slipUrl && String(orderData.slipUrl).startsWith('http');
      const busGateText = escapeTgHtml(orderData.busGate || orderData.busGateDetails || '');
      const specialNoteText = escapeTgHtml(orderData.specialNote || '');

      const orderMessageText = '🚨 <b>အော်ဒါအသစ် ရောက်ရှိပါပြီ!</b>\n' +
        '🆔 <b>Order ID:</b> <code>' + escapeTgHtml(orderData.id || '-') + '</code>\n' +
        '📅 <b>ရက်စွဲနှင့် အချိန်:</b> ' + timeStr + '\n\n' +
        '👤 <b>ဝယ်သူ:</b> ' + escapeTgHtml(orderData.customer || 'မဖော်ပြထားပါ') + '\n' +
        '📞 <b>ဖုန်း:</b> ' + escapeTgHtml(orderData.phone || 'မဖော်ပြထားပါ') + '\n' +
        '📍 <b>လိပ်စာ:</b> ' + escapeTgHtml(orderData.address || '') + (orderData.township ? ' (' + escapeTgHtml(orderData.township) + ')' : '') + '\n' +
        (busGateText ? '🚌 <b>ကားဂိတ်:</b> ' + busGateText + '\n' : '') +
        '🚚 <b>ပို့ဆောင်ရေး:</b> ' + escapeTgHtml(orderData.deliveryService || orderData.deliveryType || orderData.busLineName || 'Standard Delivery') + '\n' +
        '💳 <b>ငွေပေးချေမှု:</b> ' + escapeTgHtml(orderData.payment || 'COD') + '\n\n' +
        '🛍 <b>မှာယူထားသော ပစ္စည်းများ:</b>\n' + (itemsText || '- မရှိပါ -') + '\n\n' +
        '💰 <b>ပစ္စည်းကျသင့်ငွေ:</b> ' + (Number(orderData.subTotal || orderData.subtotal || (orderData.total - (orderData.deliveryFee || 0) + (orderData.discount || 0)) || 0)).toLocaleString() + ' Ks\n' +
        (orderData.discount ? '🏷 <b>လျှော့စျေး:</b> -' + (Number(orderData.discount)).toLocaleString() + ' Ks\n' : '') +
        '🚚 <b>ပို့ဆောင်ခ:</b> ' + rawDeli.toLocaleString() + ' Ks\n' +
        '💵 <b>စုစုပေါင်း:</b> <b>' + (Number(orderData.total || 0)).toLocaleString() + ' MMK</b>' +
        (specialNoteText ? '\n\n📝 <b>မှတ်ချက်:</b> ' + specialNoteText : '') +
        (isHttpSlip ? '\n\n🧾 <b>ငွေလွှဲပြေစာ:</b> ' + escapeTgHtml(orderData.slipUrl) : '');

      const tgData = await sendOrderToTelegram(ADMIN_CHAT_ID, topicId, orderMessageText, slipUrl || orderData.slipUrl);
      return jsonResponse({ success: true, tgResponse: tgData }, 200, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  // ၂။ Send Live Chat
  if (body.action === 'sendLiveChat') {
    try {
      const targetChat = CHAT_GROUP_ID || ADMIN_CHAT_ID;

      if (body.audioBase64 && String(body.audioBase64).startsWith('data:audio')) {
        const matches = body.audioBase64.match(/^data:(audio\/[a-zA-Z0-9.+_-]+);base64,(.+)$/);
        if (matches) {
          const blob = new Blob([base64ToUint8Array(matches[2])], { type: matches[1] });
          const formData = new FormData();
          formData.append('chat_id', String(targetChat));
          if (body.topicId) formData.append('message_thread_id', String(body.topicId));
          formData.append('audio', blob, `voice_${Date.now()}.webm`);
          formData.append('caption', body.messageText || '🎤 ဝယ်သူထံမှ အသံဖိုင် (Voice Note)');
          formData.append('parse_mode', 'HTML');
          const audioRes = await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/sendAudio`, { method: 'POST', body: formData });
          const audioData = await audioRes.json();
          const tgFileId = audioData.result?.audio?.file_id || audioData.result?.voice?.file_id || '';
          const streamUrl = tgFileId ? `/api/telegram-webhook?file_id=${tgFileId}` : '';
          return jsonResponse({ ...audioData, streamUrl }, 200, cors);
        }
      }

      const mediaUrl = body.mediaUrl || '';
      const mediaType = body.mediaType || '';
      if (mediaUrl && (mediaType === 'image' || mediaUrl.startsWith('data:image') || /\.(jpg|jpeg|png|webp|gif)/i.test(mediaUrl))) {
        if (mediaUrl.startsWith('data:image')) {
          const match = mediaUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
          if (match) {
            const mimeType = match[1];
            const ext = mimeType.split('/')[1] || 'jpg';
            const blob = new Blob([base64ToUint8Array(match[2])], { type: mimeType });
            const formData = new FormData();
            formData.append('chat_id', String(targetChat));
            if (body.topicId) formData.append('message_thread_id', String(body.topicId));
            formData.append('photo', blob, `chat_photo.${ext}`);
            formData.append('caption', (body.messageText || '📷 ဝယ်သူထံမှ ဓာတ်ပုံ').slice(0, 1024));
            formData.append('parse_mode', 'HTML');
            const pRes = await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/sendPhoto`, { method: 'POST', body: formData });
            const pData = await pRes.json();
            const photos = pData.result?.photo || [];
            const tgFileId = photos.length > 0 ? photos[photos.length - 1].file_id : '';
            const streamUrl = tgFileId ? `/api/telegram-webhook?file_id=${tgFileId}` : '';
            return jsonResponse({ ...pData, streamUrl }, 200, cors);
          }
        } else {
          const pPayload = { chat_id: targetChat, photo: mediaUrl, caption: (body.messageText || '📷 ဝယ်သူထံမှ ဓာတ်ပုံ').slice(0, 1024), parse_mode: 'HTML' };
          if (body.topicId) pPayload.message_thread_id = Number(body.topicId);
          const pRes = await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/sendPhoto`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pPayload)
          });
          return jsonResponse(await pRes.json(), 200, cors);
        }
      }

      const payload = { chat_id: targetChat, text: body.messageText, parse_mode: 'HTML' };
      if (body.topicId) payload.message_thread_id = Number(body.topicId);
      const tgRes = await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      });
      return jsonResponse(await tgRes.json(), 200, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  // ၃။ Create / Delete Forum Topic
  if (body.action === 'createForumTopic') {
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/createForumTopic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: CHAT_GROUP_ID, name: String(body.sessionName || 'Guest User').slice(0, 120) })
      });
      return jsonResponse(await tgRes.json(), 200, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  if (body.action === 'deleteForumTopic') {
    try {
      if (!isAdminAuthorized()) return jsonResponse({ error: 'Unauthorized: Admin PIN မှားယွင်းနေပါသည်' }, 401, cors);
      if (!body.topicId) return jsonResponse({ ok: true, skipped: 'No topicId' }, 200, cors);
      const tgRes = await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/deleteForumTopic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: CHAT_GROUP_ID, message_thread_id: Number(body.topicId) })
      });
      return jsonResponse(await tgRes.json(), 200, cors);
    } catch (err) {
      return jsonResponse({ error: err.message }, 500, cors);
    }
  }

  // Telegram Webhook Secret Check
  const TG_WEBHOOK_SECRET = env.TELEGRAM_WEBHOOK_SECRET;
  if (TG_WEBHOOK_SECRET) {
    const incomingSecret = request.headers.get('x-telegram-bot-api-secret-token');
    if (incomingSecret !== TG_WEBHOOK_SECRET) return textResponse('Unauthorized Webhook', 401, cors);
  }

  // Callback Query
  if (body.callback_query) {
    try {
      const cb = body.callback_query;
      const cbChatId = cb.message?.chat?.id ? String(cb.message.chat.id) : '';
      const allowedChats = [String(CHAT_GROUP_ID || ''), String(ADMIN_CHAT_ID || '')].filter(Boolean);
      if (cbChatId && allowedChats.length > 0 && !allowedChats.includes(cbChatId)) return textResponse('OK', 200, cors);

      const cbData = cb.data || '';
      if (cbData.startsWith('verify_slip:')) {
        const targetSessionId = cbData.split(':')[1];
        const timeStr = new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit' });
        await fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${targetSessionId}/messages.json`, env), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sender: 'admin',
            text: '✅ လူကြီးမင်း၏ ငွေလွှဲစလစ်ကို လက်ခံရရှိပါပြီခင်ဗျာ။ ပစ္စည်းအမြန်ဆုံး ထုပ်ပိုးပို့ဆောင်ပေးပါမည် 🚚✨',
            timeStr,
            timestamp: Date.now()
          })
        });
        await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/answerCallbackQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callback_query_id: cb.id, text: '✅ ဝယ်သူထံသို့ ငွေလက်ခံရရှိကြောင်း အတည်ပြုပေးပြီးပါပြီ!' })
        });
        if (cb.message) {
          await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: cb.message.chat.id,
              message_thread_id: cb.message.message_thread_id,
              text: '✅ <b>[Admin မှ ငွေလွှဲစလစ် အတည်ပြုပြီးကြောင်း ဝယ်သူထံ အကြောင်းကြားပြီးပါပြီ]</b>',
              parse_mode: 'HTML'
            })
          });
        }
      }
    } catch (_) {}
    return textResponse('OK', 200, cors);
  }

  // Incoming Telegram Message
  if (!body.message) return textResponse('OK', 200, cors);
  const msg = body.message;
  if (msg.from && msg.from.is_bot) return textResponse('OK', 200, cors);

  const incomingChatId = msg.chat && msg.chat.id ? String(msg.chat.id) : '';
  const allowedGroupIds = [String(CHAT_GROUP_ID || ''), String(ADMIN_CHAT_ID || '')].filter(Boolean);
  if (allowedGroupIds.length > 0 && !allowedGroupIds.includes(incomingChatId)) return textResponse('OK', 200, cors);

  const threadId = msg.message_thread_id;
  let text = msg.text || msg.caption || '';
  let replyToText = '';

  if (threadId && text.trim().toLowerCase() === '/del') {
    try {
      const sessionsRes = await fetch(withFbAuth(`${FIREBASE_URL}/support_chats.json`, env));
      const sessions = await sessionsRes.json();
      if (sessions) {
        for (const [sId, sVal] of Object.entries(sessions)) {
          if (sVal && String(sVal.telegramThreadId) === String(threadId)) {
            await fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${sId}.json`, env), { method: 'DELETE' });
          }
        }
      }
      await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/deleteForumTopic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: CHAT_GROUP_ID, message_thread_id: Number(threadId) })
      });
      return textResponse('Deleted', 200, cors);
    } catch (_) {
      return textResponse('OK', 200, cors);
    }
  }

  const rawCmd = text.trim();
  const lowerCmd = rawCmd.toLowerCase();
  if (threadId && rawCmd.startsWith('/')) {
    try {
      const sessionsRes = await fetch(withFbAuth(`${FIREBASE_URL}/support_chats.json`, env));
      const sessions = await sessionsRes.json();
      let targetSessionId = null;
      if (sessions) {
        for (const [sId, sVal] of Object.entries(sessions)) {
          if (sVal && String(sVal.telegramThreadId || sVal.threadId || '') === String(threadId)) {
            targetSessionId = sId;
            break;
          }
        }
      }
      if (!targetSessionId && msg.reply_to_message && msg.reply_to_message.text) {
        const m = msg.reply_to_message.text.match(/Guest\s*#(\d+)/i);
        if (m) targetSessionId = 'guest_' + m[1];
      }

      if (targetSessionId) {
        const timeStr = new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit' });
        const replyTg = async (tgMsg) => {
          await fetch(`https://api.telegram.org/bot${LIVECHAT_BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: CHAT_GROUP_ID, message_thread_id: Number(threadId), text: tgMsg, parse_mode: 'HTML' })
          });
        };
      const pushChat = async (msgObj) => {
        const nowTs = Date.now();
        await Promise.all([
          fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${targetSessionId}/messages.json`, env), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...msgObj, sender: 'admin', timeStr, timestamp: nowTs })
          }),
          fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${targetSessionId}.json`, env), {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lastUpdate: nowTs,
              lastSender: 'admin',
              lastMessage: msgObj.text || '📎 Media'
            })
          })
        ]);
      };

        if (lowerCmd === '/done' || lowerCmd === '/active') {
          const newSt = lowerCmd === '/done' ? 'done' : 'active';
          await fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${targetSessionId}/status.json`, env), {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newSt)
          });
          await replyTg(newSt === 'done'
            ? `✅ <b>${targetSessionId}</b> စကားဝိုင်းကို Dashboard တွင် <b>Done</b> အဖြစ် မှတ်သားပြီးပါပြီ။`
            : `🟢 <b>${targetSessionId}</b> စကားဝိုင်းကို Dashboard တွင် <b>Active</b> ပြန်လုပ်ပြီးပါပြီ။`);
          return textResponse('OK', 200, cors);
        }

        if (['/kpay', '/wave', '/cbpay', '/ayapay', '/uabpay'].includes(lowerCmd)) {
          const qrRes = await fetch(withFbAuth(`${FIREBASE_URL}/chat_qr_accounts.json`, env));
          const qrDb = (await qrRes.json()) || {};
          const bankKey = lowerCmd.slice(1);
          const defaults = {
            kpay: { bank: 'KBZPay', name: 'Ma Win Win Myint', phone: '09768124433', qr: 'kpay-qr.jpg' },
            wave: { bank: 'WavePay', name: 'Nu Nu Htwe', phone: '09768124433', qr: 'wave-qr.jpg' },
            cbpay: { bank: 'CB Pay', name: 'U MYO MIN THU', phone: '09421334455', qr: 'cbpay-qr.jpg' },
            ayapay: { bank: 'AYA Pay', name: 'MYO MIN THU', phone: '09421334455', qr: 'ayapay-qr.jpg' },
            uabpay: { bank: 'UAB Pay', name: 'Myo Min Thu', phone: '09444744493', qr: 'uabpay-qr.jpg' }
          };
          const info = { ...defaults[bankKey], ...(qrDb[bankKey] || {}) };
          await pushChat({ text: `${info.bank} ငွေလွှဲအကောင့်`, mediaUrl: info.qr, mediaType: 'qr_card', cardData: info });
          await replyTg(`✅ ဝယ်သူထံသို့ <b>${info.bank} QR ကတ်</b> (${info.name} <code>${info.phone}</code>) ပို့ပေးပြီးပါပြီ။`);
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd === '/coupon') {
          const code = 'VIP' + Math.floor(1000 + Math.random() * 9000);
          await pushChat({ text: 'အထူးလျှော့ဈေးကူပွန် (2,000 Ks)', mediaType: 'coupon_card', cardData: { code, discount: 2000, amount: 2000 } });
          await replyTg(`✅ ဝယ်သူထံသို့ <b>2,000 Ks ကူပွန်ကတ်</b> (<code>${code}</code>) ပို့ပေးပြီးပါပြီ။`);
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd === '/list' || /^\/r\d+$/.test(lowerCmd)) {
          const qrListRes = await fetch(withFbAuth(`${FIREBASE_URL}/chat_quick_replies.json`, env));
          const qrListVal = await qrListRes.json();
          const items = qrListVal ? Object.values(qrListVal) : [];
          if (lowerCmd === '/list') {
            if (!items.length) await replyTg('ℹ️ Admin Dashboard > Auto Reply Bot ထဲတွင် Saved Reply မထည့်ရသေးပါ။');
            else {
              const lines = items.map((it, i) => `<b>/r${i + 1}</b> — ${escapeTgHtml(it.title)}: <i>${escapeTgHtml(it.text.slice(0, 45))}...</i>`).join('\n');
              await replyTg(`📋 <b>Saved Replies စာရင်း (ရိုက်ပို့ရန်):</b>\n\n${lines}`);
            }
          } else {
            const idx = Number(lowerCmd.replace('/r', '')) - 1;
            if (items[idx]) {
              await pushChat({ text: items[idx].text });
              await replyTg(`✅ <b>[${escapeTgHtml(items[idx].title)}]</b> စာတိုကို ဝယ်သူထံ ပို့ပေးပြီးပါပြီ။`);
            } else await replyTg(`❌ /r${idx + 1} မရှိပါ။ /list ဟု ရိုက်၍ စာရင်းစစ်ဆေးပါ။`);
          }
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd.startsWith('/p ')) {
          const kw = rawCmd.slice(3).trim().toLowerCase();
          const prodRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_products.json`, env));
          const prodVal = await prodRes.json();
          const prodList = prodVal ? Object.values(prodVal) : [];
          const found = prodList.find(p => p && ((p.name && p.name.toLowerCase().includes(kw)) || (p.sku && p.sku.toLowerCase().includes(kw))));
          if (found) {
            const imgUrl = (Array.isArray(found.images) && found.images[0]) || found.image || 'logo.png';
            const priceNum = Number(found.price || 0);
            await pushChat({
              text: found.name, mediaUrl: imgUrl, mediaType: 'product_card',
              cardData: { id: found.id || '', sku: found.sku || '-', price: priceNum, name: found.name, image: imgUrl }
            });
            await replyTg(`✅ <b>${escapeTgHtml(found.name)}</b> (${priceNum.toLocaleString()} Ks) Product Card ကို ဝယ်သူထံ ပို့ပေးပြီးပါပြီ။`);
          } else await replyTg(`❌ "${escapeTgHtml(kw)}" နှင့် ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။`);
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd === '/c' || lowerCmd.startsWith('/c ')) {
          const arg = rawCmd.slice(2).trim();
          if (!arg) {
            await replyTg('ℹ️ <b>ကူပွန်ပို့နည်း:</b>\n• ရှိပြီးသား ကုဒ်ပို့ရန်: <code>/c VIP2000</code>\n• ၁ ကြိမ်သုံး ကုဒ်အသစ်ဖန်တီးပို့ရန်: <code>/c 2000</code> (သို့) <code>/c 10%</code>');
            return textResponse('OK', 200, cors);
          }
          const discRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_discounts.json`, env));
          const discVal = await discRes.json();
          const discList = Array.isArray(discVal) ? discVal.filter(Boolean) : (discVal ? Object.values(discVal) : []);
          let targetCoupon = discList.find(d => d && String(d.code || '').toUpperCase() === arg.toUpperCase());

          if (!targetCoupon) {
            const isPercent = arg.endsWith('%');
            const numVal = Number(arg.replace(/[^0-9.]/g, ''));
            if (!numVal || numVal <= 0) {
              await replyTg(`❌ "${escapeTgHtml(arg)}" နှင့် ကိုက်ညီသော ကူပွန်ကုဒ် မတွေ့ပါ။`);
              return textResponse('OK', 200, cors);
            }
            targetCoupon = {
              id: 'disc_' + Date.now(), category: 'vip', code: 'VIP' + Math.floor(1000 + Math.random() * 9000),
              type: isPercent ? 'percent' : 'fixed', val: numVal, value: numVal, limit: 1, used: 0, usedCount: 0, expiry: '', active: true
            };
            discList.unshift(targetCoupon);
            await fetch(withFbAuth(`${FIREBASE_URL}/shop_discounts.json`, env), {
              method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(discList)
            });
          }

          const finalVal = Number(targetCoupon.value ?? targetCoupon.val ?? targetCoupon.discount ?? targetCoupon.amount ?? 0);
          const valLabel = targetCoupon.type === 'percent' ? `${finalVal}% Off` : `${finalVal.toLocaleString()} Ks`;
          await pushChat({
            text: `🎟 သီးသန့် လျှော့ဈေးကူပွန်: ${targetCoupon.code} (${valLabel})`,
            mediaType: 'coupon_card',
            cardData: { code: targetCoupon.code, value: finalVal, discount: finalVal, type: targetCoupon.type || 'fixed', category: targetCoupon.category || 'vip', label: valLabel }
          });
          await replyTg(`✅ ကူပွန်ကုဒ် <b>${escapeTgHtml(targetCoupon.code)}</b> (${valLabel}) ကို ဝယ်သူထံ ပို့ပေးပြီးပါပြီ။`);
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd === '/cart') {
          const sSnap = await fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${targetSessionId}.json`, env));
          const sData = (await sSnap.json()) || {};
          const cartItems = Array.isArray(sData.liveCart) ? sData.liveCart : [];
          let msgOut = `🛒 <b>ဝယ်သူ (${escapeTgHtml(targetSessionId)}) ၏ လက်ရှိ ခြင်းတောင်း:</b>\n`;
          if (cartItems.length === 0) msgOut += `• ခြင်းတောင်းထဲတွင် ပစ္စည်း မထည့်ရသေးပါ။\n`;
          else {
            let total = 0;
            cartItems.forEach((it, idx) => {
              const sub = Number(it.price || 0) * Number(it.qty || 1);
              total += sub;
              msgOut += `${idx + 1}. ${escapeTgHtml(it.name)} (x${it.qty || 1}) — ${sub.toLocaleString()} Ks\n`;
            });
            msgOut += `💰 <b>စုစုပေါင်း:</b> ${total.toLocaleString()} Ks\n`;
          }
          await replyTg(msgOut);
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd.startsWith('/track ')) {
          const oid = rawCmd.slice(7).trim().toUpperCase();
          const ordRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_orders.json`, env));
          const ordVal = await ordRes.json();
          const ordList = ordVal ? Object.values(ordVal) : [];
          const foundOrd = ordList.find(o => o && String(o.orderId || o.id || '').toUpperCase().includes(oid));
          if (foundOrd) {
            const st = foundOrd.status || 'Pending';
            await pushChat({ text: `📦 အော်ဒါအမှတ် (${foundOrd.orderId || foundOrd.id || oid}) ၏ လက်ရှိအခြေအနေ: ${st}\nစုစုပေါင်း: ${Number(foundOrd.total || 0).toLocaleString()} Ks` });
            await replyTg(`✅ အော်ဒါ <b>${escapeTgHtml(foundOrd.orderId || foundOrd.id || oid)}</b> (${escapeTgHtml(st)}) အခြေအနေကို ဝယ်သူထံ ပို့ပေးပြီးပါပြီ။`);
          } else await replyTg(`❌ အော်ဒါအမှတ် "${escapeTgHtml(oid)}" ရှာမတွေ့ပါ။`);
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd === '/cat' || lowerCmd.startsWith('/cat ')) {
          const catKw = rawCmd.slice(4).trim().toLowerCase();
          const prodRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_products.json`, env));
          const prodVal = await prodRes.json();
          const prodList = prodVal ? Object.values(prodVal).filter(Boolean) : [];
          const getProdCats = (p) => {
            const arr = [];
            if (p.category) arr.push(String(p.category).trim());
            if (Array.isArray(p.categories)) p.categories.forEach(c => c && arr.push(String(c).trim()));
            return [...new Set(arr)];
          };
          if (!catKw) {
            const cats = [...new Set(prodList.flatMap(getProdCats).filter(Boolean))];
            const listTxt = cats.length ? cats.map(c => `• <code>/cat ${escapeTgHtml(c)}</code>`).join('\n') : 'Category စာရင်း မတွေ့သေးပါ။';
            await replyTg(`📂 <b>ရွေးချယ်ပို့နိုင်သော Categories များ:</b>\n${listTxt}`);
            return textResponse('OK', 200, cors);
          }
          const matched = prodList.filter(p => getProdCats(p).some(c => c.toLowerCase().includes(catKw)));
          if (matched.length) {
            const catTitle = matched[0].category || (Array.isArray(matched[0].categories) && matched[0].categories[0]) || catKw;
            const items = matched.map(p => ({
              id: p.id || '', sku: p.sku || '-', price: Number(p.price || 0), name: p.name,
              image: (Array.isArray(p.images) && p.images[0]) || p.image || 'logo.png'
            }));
            await pushChat({ text: `📂 ${catTitle} အမျိုးအစား ပစ္စည်းများ (${items.length} မျိုး)`, mediaType: 'category_carousel', cardData: { category: catTitle, items } });
            await replyTg(`✅ <b>${escapeTgHtml(catTitle)}</b> Category ထဲမှ ပစ္စည်း (${items.length}) မျိုးကို ဝယ်သူထံ ပို့ပေးပြီးပါပြီ။`);
          } else await replyTg(`❌ "${escapeTgHtml(catKw)}" Category မတွေ့ပါ။`);
          return textResponse('OK', 200, cors);
        }

        if (lowerCmd === '/news' || lowerCmd.startsWith('/news ')) {
          const newsKw = rawCmd.slice(5).trim().toLowerCase();
          const newsRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_news.json`, env));
          const newsVal = await newsRes.json();
          const newsList = newsVal ? Object.values(newsVal).reverse() : [];
          const foundNews = newsKw
            ? newsList.find(n => n && ((n.title && n.title.toLowerCase().includes(newsKw)) || (n.content && n.content.toLowerCase().includes(newsKw))))
            : newsList[0];
          if (foundNews) {
            await pushChat({
              text: foundNews.title || 'သတင်းလွှာ', mediaUrl: foundNews.image || '', mediaType: 'news_card',
              cardData: { title: foundNews.title || 'Tolimoli Myanmar News', content: foundNews.content || foundNews.desc || '', image: foundNews.image || '', date: foundNews.date || '' }
            });
            await replyTg(`✅ <b>${escapeTgHtml(foundNews.title)}</b> သတင်းကတ်ကို ဝယ်သူထံ ပို့ပေးပြီးပါပြီ။`);
          } else await replyTg(`❌ ပို့ရန် သတင်းလွှာ မတွေ့သေးပါခင်ဗျာ။`);
          return textResponse('OK', 200, cors);
        }

        
    // VIP Member Bot Commands (/member, /vip, /points, /card, /vipbroadcast)
    if (text && /^\/(member|vip|points|card|vipbroadcast)\b/i.test(text.trim())) {
      const cmdRaw = text.trim();
      if (/^\/vipbroadcast\b/i.test(cmdRaw) && String(chatId) === String(ADMIN_CHAT_ID)) {
        const bMsg = cmdRaw.replace(/^\/vipbroadcast\s*/i, '').trim();
        if (!bMsg) {
          await replyTg('အသုံးပြုပုံ: <code>/vipbroadcast VIP အထူးလျှော့ဈေး စာသား...</code>');
          return textResponse('OK', 200, cors);
        }
        const mRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_members.json`, env));
        const allM = (mRes.ok ? await mRes.json() : {}) || {};
        const targets = Object.values(allM).filter(x => x && x.telegramChatId);
        let sentCount = 0;
        for (const tm of targets) {
          try {
            await fetch(`https://api.telegram.org/bot${ORDER_BOT_TOKEN}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: tm.telegramChatId,
                text: `👑 <b>VIP SECRET OFFER (${escapeTgHtml(tm.code)})</b>\n\n${escapeTgHtml(bMsg)}\n\n🔗 https://www.tolimolimyanmar.com/?m=${encodeURIComponent(tm.code)}`,
                parse_mode: 'HTML'
              })
            });
            sentCount++;
          } catch (_) {}
        }
        await replyTg(`✅ VIP Member <b>${sentCount}</b> ဦးထံ Secret Offer ပေးပို့ပြီးပါပြီ။`);
        return textResponse('OK', 200, cors);
      }

      if (/^\/member\b/i.test(cmdRaw)) {
        const parts = cmdRaw.split(/\s+/);
        const codeArg = (parts[1] || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
        const phoneArg = (parts[2] || '').replace(/[^0-9]/g, '');
        const normC = /^TLM\d+$/.test(codeArg) ? 'TLM-' + codeArg.slice(3) : codeArg;
        if (!normC || phoneArg.length < 8) {
          await replyTg('🪪 <b>VIP Member Card ချိတ်ဆက်ရန်</b>\n\nအောက်ပါအတိုင်း ရိုက်ထည့်ပေးပို့ပါ:\n<code>/member TLM-1001 09xxxxxxxxx</code>');
          return textResponse('OK', 200, cors);
        }
        const mRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_members/${encodeURIComponent(normC)}.json`, env));
        const m = mRes.ok ? await mRes.json() : null;
        if (!m) {
          await replyTg(`❌ Member Card <code>${escapeTgHtml(normC)}</code> မတွေ့ပါခင်ဗျာ။`);
          return textResponse('OK', 200, cors);
        }
        if (m.phone && String(m.phone).replace(/[^0-9]/g, '') !== phoneArg) {
          await replyTg('⚠️ Member Card နှင့် ဖုန်းနံပါတ် ကိုက်ညီမှုမရှိပါခင်ဗျာ။');
          return textResponse('OK', 200, cors);
        }
        m.phone = phoneArg;
        m.telegramChatId = String(chatId);
        await fetch(withFbAuth(`${FIREBASE_URL}/shop_members/${encodeURIComponent(normC)}.json`, env), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(m)
        });
        await replyTg(`✅ <b>VIP Member ချိတ်ဆက်မှု အောင်မြင်ပါသည်!</b>\n\n🪪 Card: <code>${escapeTgHtml(normC)}</code>\n👑 Tier: <b>${escapeTgHtml(m.manualTier || 'Silver')}</b>\n💰 Wallet Credit: <b>${Number(m.walletCredit || 0).toLocaleString()} Ks</b>\n⭐ Points: <b>${Number(m.points || 0)} Pts</b>\n\nအချိန်မရွေး <code>/vip</code> ဟုရိုက်ပြီး စစ်ဆေးနိုင်ပါသည်။`);
        return textResponse('OK', 200, cors);
      }

      // /vip, /points, /card
      const mRes = await fetch(withFbAuth(`${FIREBASE_URL}/shop_members.json`, env));
      const allM = (mRes.ok ? await mRes.json() : {}) || {};
      const linked = Object.values(allM).find(x => x && String(x.telegramChatId) === String(chatId));
      if (!linked) {
        await replyTg('🪪 သင့် Telegram နှင့် Member Card မချိတ်ဆက်ရသေးပါ။\n\nချိတ်ဆက်ရန်:\n<code>/member TLM-1001 09xxxxxxxxx</code>');
        return textResponse('OK', 200, cors);
      }
      const spent = Number(linked.totalSpent || 0);
      const tier = (linked.manualTier === 'Platinum' || spent >= 500000) ? 'Platinum (10% OFF)' : ((linked.manualTier === 'Gold' || spent >= 250000) ? 'Gold (8% OFF + Free Deli)' : 'Silver (5% OFF)');
      await replyTg(
        `👑 <b>VIP MEMBER STATUS</b>\n` +
        `🪪 Card: <code>${escapeTgHtml(linked.code)}</code>\n` +
        `⭐ Tier: <b>${tier}</b>\n` +
        `💳 Wallet Credit: <b>${Number(linked.walletCredit || 0).toLocaleString()} Ks</b>\n` +
        `🎯 Loyalty Points: <b>${Number(linked.points || 0)} Pts</b> (${(Number(linked.points || 0)*10).toLocaleString()} Ks)\n` +
        `🎡 Lucky Spins: <b>${Number(linked.spinTokens || 0)} ကြိမ်</b>\n` +
        `🎁 Invite Link (သူငယ်ချင်း 5% OFF + သင် 3,000 Ks):\nhttps://www.tolimolimyanmar.com/?ref=${encodeURIComponent(linked.code)}`
      );
      return textResponse('OK', 200, cors);
    }

    await replyTg('ℹ️ Commands: <code>/c</code>, <code>/cart</code>, <code>/kpay</code>, <code>/wave</code>, <code>/p</code>, <code>/cat</code>, <code>/news</code>, <code>/list</code>, <code>/track</code>, <code>/done</code>, <code>/active</code>, <code>/del</code>');
        return textResponse('OK', 200, cors);
      }
    } catch (_) {
      return textResponse('OK', 200, cors);
    }
  }

  if (msg.reply_to_message && !msg.reply_to_message.forum_topic_created) {
    const rep = msg.reply_to_message;
    let rawRepText = rep.text || rep.caption || (rep.photo ? '📷 Photo' : (rep.voice ? '🎤 Voice Note' : ''));
    if (rawRepText.includes('စာသား:')) rawRepText = rawRepText.split('စာသား:')[1].trim();
    replyToText = rawRepText;
  }

  let mediaUrl = '';
  let mediaType = '';
  let fileId = null;

  if (msg.photo && Array.isArray(msg.photo) && msg.photo.length > 0) {
    fileId = msg.photo[msg.photo.length - 1].file_id;
    mediaType = 'image';
  } else if (msg.video) {
    fileId = msg.video.file_id;
    mediaType = 'video';
  } else if (msg.video_note) {
    fileId = msg.video_note.file_id;
    mediaType = 'video';
  } else if (msg.voice) {
    fileId = msg.voice.file_id;
    mediaType = 'audio';
  } else if (msg.audio) {
    fileId = msg.audio.file_id;
    mediaType = 'audio';
  }

  if (fileId) mediaUrl = `/api/telegram-webhook?file_id=${encodeURIComponent(fileId)}`;

  if (threadId && (text || mediaUrl)) {
    try {
      const searchRes = await fetch(withFbAuth(`${FIREBASE_URL}/support_chats.json`, env));
      const allChats = await searchRes.json();
      let targetSessionId = null;
      if (allChats) {
        for (const [sId, chatData] of Object.entries(allChats)) {
          if (chatData && Number(chatData.telegramThreadId) === Number(threadId)) {
            targetSessionId = sId;
            break;
          }
        }
      }
      if (targetSessionId) {
        const timeFormatted = getMyanmarDateTime();
        await fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${targetSessionId}/messages.json`, env), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sender: 'admin', text, replyTo: replyToText, mediaUrl, mediaType, timeStr: timeFormatted, timestamp: Date.now() })
        });
        await fetch(withFbAuth(`${FIREBASE_URL}/support_chats/${targetSessionId}.json`, env), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lastMessage: `Admin: ${text || (mediaType === 'video' ? '🎬 ဗီဒီယို' : (mediaType === 'audio' ? '🎤 အသံဖိုင်' : '📷 ဓာတ်ပုံ'))}`,
            lastSender: 'admin',
            lastUpdate: Date.now()
          })
        });
      }
    } catch (_) {}
  }

  return jsonResponse({ ok: true }, 200, cors);
}