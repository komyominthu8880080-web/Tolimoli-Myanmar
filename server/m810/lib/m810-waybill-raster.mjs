// Local, transport-independent artwork for a discreet shipping label.
const COD = /^(?:cod(?:\s*[-–:|／/]\s*.+|\s*\([^)]*\))?|cash on delivery|ပစ္စည်းရောက်ငွေချေ|အိမ်အရောက်ငွေချေ)$/iu;
const NO_DISPATCH = /returned|cancel(?:led|ed)?|ပစ္စည်းငြင်းပယ်|ပယ်ဖျက်/iu;
const NO_RECOLLECT = /cod settled|ငွေစာရင်းရှင်းပြီး|ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး|\bdelivered\b/iu;
const clean = (value) => typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f\s]+/gu, ' ').trim()
  : '';
const first = (...items) => items.map(clean).find(Boolean) || '';
const mmk = new Intl.NumberFormat('en-US');

export function waybillFields(order) {
  if (!order || typeof order !== 'object') throw new Error('Select an order first.');
  const { id, address, phone, total } = order;
  const recipient = first(order.customer, order.customerName, order.name, order.buyerName, order.fullName);
  const payment = first(order.payment, order.paymentMethod);
  if (!clean(id) || !recipient || !clean(phone) || !clean(address) || !payment) {
    throw new Error('Check the order ID, recipient, phone, address, and payment before printing.');
  }
  const status = clean(order.status);
  if (NO_DISPATCH.test(status)) throw new Error('Do not dispatch a cancelled or returned order.');

  const paymentKey = payment.replace(/\s+/gu, '').toLowerCase();
  const nonCod = /^(?:prepaid|kbzpay|kpay|wavepay|cbpay|ayapay|uabpay|banking)$/u.test(paymentKey);
  if (!COD.test(payment) && !nonCod) throw new Error('Unrecognized payment method. Verify it before printing.');

  let collection = 'DO NOT COLLECT';
  if (COD.test(payment) && !NO_RECOLLECT.test(status)) {
    // Never substitute a subtotal, coerce an empty value to zero, or recalculate an order.
    const amount = typeof total === 'number' ? total
      : typeof total === 'string' && /^\d+$/u.test(total.trim()) ? Number(total) : NaN;
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Verify the stored COD total before printing.');
    collection = amount === 0 ? 'DO NOT COLLECT' : 'COD: ' + mmk.format(amount) + ' MMK';
  }

  // Explicit allowlist. No products, receipt screenshots, discounts, payment proof or free-form notes.
  const gateParts = [...new Set([
    first(order.busGateDetails, order.busGate), clean(order.busLineName)
  ].filter(Boolean))];
  return [
    ['Order ID', clean(id)],
    ['လက်ခံသူ', recipient],
    ['ဖုန်း', clean(phone)],
    ['လိပ်စာ', clean(address)],
    ['မြို့နယ်', clean(order.township)],
    ['ပို့ဆောင်ရေး', first(order.deliveryService, order.deliveryType)],
    ['ကားဂိတ်', gateParts.join(' | ')],
    ['ဂိတ်ဖုန်း', clean(order.stationPhone)],
    ['Tracking', clean(order.voucherNo)],
    ['ကောက်ခံရန်', collection]
  ].filter(([, value]) => value);
}

// Preserve text losslessly when wrapping addresses, including Myanmar text without spaces.
function wrap(ctx, text, width) {
  const segment = new Intl.Segmenter('my', { granularity: 'grapheme' });
  const lines = [];
  let line = '';
  for (const { segment: glyph } of segment.segment(text)) {
    const candidate = line + glyph;
    if (ctx.measureText(candidate).width > width) {
      if (!line || ctx.measureText(glyph).width > width) throw new Error('Printer width is too narrow.');
      lines.push(line.trimEnd());
      line = glyph.trimStart();
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderWaybillRaster(order, { widthDots, maxHeightDots = 2048 }, doc = document) {
  // Paper width alone is not enough: use the model's documented printable dot width.
  if (!Number.isInteger(widthDots) || widthDots < 256 || widthDots > 832 ||
      !Number.isInteger(maxHeightDots) || maxHeightDots < 200 || maxHeightDots > 4096) {
    throw new Error('Invalid printer dimensions.');
  }
  const fields = waybillFields(order);
  if (fields.some(([, value]) => value.length > 1500)) throw new Error('Waybill text is too long to print.');
  if (doc.fonts) await doc.fonts.ready;
  const canvas = doc.createElement('canvas');
  canvas.width = widthDots;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Waybill image rendering is unavailable.');
  const family = '"Noto Sans Myanmar", "Pyidaungsu", "Myanmar Text", "Myanmar Sangam MN", sans-serif';
  const base = widthDots < 400 ? 21 : 24;
  const normal = base + 'px ' + family;
  const heading = 'bold ' + (base + 2) + 'px ' + family;
  const step = Math.ceil(base * 1.6);
  const pad = 13;
  let blocks = [['TOLIMOLI MYANMAR', heading], ['DELIVERY WAYBILL', normal]];
  blocks = blocks.concat(fields.map(([label, value], i) => [label + ': ' + value, i === fields.length - 1 ? heading : normal]));
  const lines = blocks.flatMap(([text, font]) => {
    ctx.font = font;
    return wrap(ctx, text, widthDots - 2 * pad).map((line) => [line, font]);
  });
  const height = 2 * pad + step * lines.length;
  if (height > maxHeightDots) throw new Error('Waybill does not fit this paper without cutting off information.');

  canvas.height = height;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, widthDots, height);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  lines.forEach(([line, font], i) => {
    ctx.font = font;
    ctx.fillText(line, pad, pad + base + i * step);
  });
  return canvas;
}
