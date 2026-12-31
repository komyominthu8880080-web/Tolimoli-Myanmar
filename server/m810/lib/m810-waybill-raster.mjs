// Local, transport-independent artwork for a discreet shipping label.
const COD = /^(?:cod(?:\s*[-–:|／/]\s*.+|\s*\([^)]*\))?|cash on delivery|ပစ္စည်းရောက်ငွေချေ|အိမ်အရောက်ငွေချေ)$/iu;
const NO_DISPATCH = /returned|cancel(?:led|ed)?|ပစ္စည်းငြင်းပယ်|ပယ်ဖျက်/iu;
const NO_RECOLLECT = /cod settled|ငွေစာရင်းရှင်းပြီး|ဝယ်သူ ပစ္စည်းလက်ခံရရှိပြီး|\bdelivered\b/iu;
const clean = (value) => typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f\s]+/gu, ' ').trim()
  : '';
const first = (...items) => items.map(clean).find(Boolean) || '';
const mmk = new Intl.NumberFormat('en-US');
const contactOK=v=>typeof v==='string'&&/^[0-9၀-၉+ ().-]{8,25}$/u.test(v)&&(v.match(/[0-9၀-၉]/gu)??[]).length>=8;
const displayId=(order)=>typeof order.displayId==='string'&&/^ORD-\d{8}-\d{4,9}$/.test(order.displayId)?order.displayId:clean(order.id);
const safeTracking=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(v)?v:'';
const verifiedDate=v=>{
  if(!Number.isSafeInteger(v)||v<946684800000||v>=4102444800000)return '';
  const d=new Date(v+390*60*1000),pad=n=>String(n).padStart(2,'0');
  return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth()+1)}-${d.getUTCFullYear()} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} MMT`;
};

export function waybillFields(order) {
  if (!order || typeof order !== 'object') throw new Error('Select an order first.');
  const { id, address, phone, total } = order;
  const recipient = first(order.customer, order.customerName, order.name, order.buyerName, order.fullName);
  const payment = first(order.payment, order.paymentMethod);
  if (!clean(id) || !recipient || !clean(phone) || !clean(address) || !payment) {
    throw new Error('Check the order ID, recipient, phone, address, and payment before printing.');
  }
  // Optional secondary contact; reject malformed data instead of silently
  // dropping a provided number from the exact authorized label. Old orders
  // without this field continue to render unchanged.
  if(order.phone2!=null&&order.phone2!==''&&(typeof order.phone2!=='string'||!contactOK(clean(order.phone2))))throw new Error('Verify the second phone before printing.');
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
    ['Order ID', displayId(order)],
    ['Date', verifiedDate(order.serverVerifiedAt)],
    ['လက်ခံသူ', recipient],
    ['ဖုန်း 1', clean(phone)],
    ['ဖုန်း 2', clean(order.phone2)],
    ['လိပ်စာ', clean(address)],
    ['မြို့နယ်', clean(order.township)],
    ['ပို့ဆောင်ရေး', first(order.deliveryService, order.deliveryType)],
    ['ကားဂိတ်', gateParts.join(' | ')],
    ['ဂိတ်ဖုန်း', clean(order.stationPhone)],
    ['Tracking', safeTracking(order.trackingNumber)||clean(order.voucherNo)],
    ['Product', 'Discreet Parcel'],
    ...(clean(order.busGate)?[['ဂိတ်ခ', 'ကားတန်ဆာခကို ကားဂိတ်တွင် သီးသန့်ပေးချေရန်။']]:[]),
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
  const family = '"Noto Sans Myanmar", "Pyidaungsu", "Myanmar Text", "Myanmar Sangam MN", Arial, sans-serif';
  const base = widthDots < 400 ? 21 : 24;
  const normal = base + 'px ' + family;
  const heading = 'bold ' + (base + 2) + 'px ' + family;
  const brand = 'bold ' + (base + 7) + 'px ' + family;
  const collectionFont = 'bold ' + (base + 7) + 'px ' + family;
  const step = Math.ceil(base * 1.9);
  const pad = 13;
  // Collection remains the exact verified value from waybillFields; move it
  // into a prominent header, before the destination, without re-computing it.
  const [collect]=fields.slice(-1);
  let blocks = [['PS ONLINE SHOP', brand, 'center'],['DELIVERY WAYBILL · 100% DISCREET', normal, 'center'],[collect[1],collectionFont,'collection']];
  blocks=blocks.concat(fields.slice(0,-1).map(([label,value])=>[label+': '+value,label.startsWith('ဖုန်း')?heading:normal,'row']));
  const groups=blocks.map(([text,font,kind])=>{
    ctx.font=font;
    return {font,kind,lines:wrap(ctx,text,widthDots-2*pad-16)};
  });
  const height=2*pad+groups.reduce((n,g)=>n+step*g.lines.length+(g.kind==='collection'?16:0),0);
  if (height > maxHeightDots) throw new Error('Waybill does not fit this paper without cutting off information.');

  canvas.height = height;
  ctx.fillStyle = '#fff';ctx.fillRect(0,0,widthDots,height);
  ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.strokeRect(pad/2,pad/2,widthDots-pad,height-pad);
  ctx.fillStyle='#000';ctx.textBaseline='top';let y=pad;
  for(const g of groups){
    ctx.font=g.font;ctx.textAlign=g.kind==='row'?'left':'center';
    if(g.kind==='collection'){ctx.strokeRect(pad,y,widthDots-2*pad,step*g.lines.length+8);y+=8;}
    for(const line of g.lines){ctx.fillText(line,g.kind==='row'?pad+8:widthDots/2,y+3);y+=step;}
    if(g.kind==='collection')y+=8;
  }
  return canvas;
}
