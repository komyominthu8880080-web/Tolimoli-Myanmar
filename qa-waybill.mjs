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
  const nonCod = /^(?:prepaid|kbzpay|kpay|wavepay|cbpay|ayapay|uabpay)$/u.test(paymentKey);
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

// Boxed 80 mm label layout. It scales to the actual printer dot width:
// margins are symmetric and address/ID rows expand rather than cutting text.
export async function renderWaybillRaster(order,{widthDots,maxHeightDots=2048},doc=document){
 if(!Number.isInteger(widthDots)||widthDots<256||widthDots>832||
    !Number.isInteger(maxHeightDots)||maxHeightDots<200||maxHeightDots>4096)
   throw Error('Invalid printer dimensions.');
 const data=Object.fromEntries(waybillFields(order));
 if(Object.values(data).some(v=>v.length>1500))throw Error('Waybill text is too long to print.');
 if(doc.fonts)await doc.fonts.ready;
 const canvas=doc.createElement('canvas');canvas.width=widthDots;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Waybill image rendering is unavailable.');
 const u=n=>Math.max(1,Math.round(n*widthDots/512));
 const family='"Noto Sans Myanmar","Pyidaungsu","Myanmar Text",sans-serif';
 const font=(size,bold=false)=>(bold?'bold ':'')+u(size)+'px '+family;
 const pad=u(12),left=pad,right=widthDots-pad,xLabel=left+u(14),
   xValue=left+u(122),xEnd=right-u(14),valueWidth=xEnd-xValue;
 const top=u(16),bottom=u(20),border=u(3),rule=u(2);
 const brand='TOLIMOLI MYANMAR',badge='100% DISCREET',badgeWidth=u(145),badgeLeft=xEnd-badgeWidth;
 const rowTopPad=u(11),rowBottomPad=u(14);
 function make(label,value,min,size,bold=false,boxed=false){
  const f=font(size,bold),gap=u(size+7);
  ctx.font=f;
  const words=wrap(ctx,value,valueWidth-(boxed?u(22):0));
  return {label,f,gap,words,boxed,height:Math.max(u(min),rowTopPad+words.length*gap+rowBottomPad)};
 }
 const address=[data['လိပ်စာ'],data['မြို့နယ်'],data['ပို့ဆောင်ရေး'],data['ကားဂိတ်'],data['ဂိတ်ဖုန်း'],data.Tracking]
   .filter(Boolean).join('၊ ');
 const cells=[
   make('Name:',data['လက်ခံသူ'],59,24,true),
   make('Contact:',data['ဖုန်း'],58,23),
   make('Address:',address,119,22,true),
   make('Total:',data['ကောက်ခံရန်'],66,23,true,true),
   make('Product:','Discreet Parcel',53,18),
   make('Remark:','–',141,18),
   make('ID:',data['Order ID'],50,17)
 ];
 const thank='ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါတယ်';
 const footerFont=font(17),footStep=u(25);
 ctx.font=footerFont;
 const foot=wrap(ctx,thank,xEnd-xLabel);
 const headerH=u(55),footH=u(11)+foot.length*footStep+u(11),
   end=top+headerH+cells.reduce((n,r)=>n+r.height,0)+footH;
 if(end+bottom>maxHeightDots)throw Error('Waybill does not fit this paper without cutting off information.');
 canvas.height=end+bottom;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,widthDots,canvas.height);
 ctx.fillStyle='#000';ctx.strokeStyle='#000';ctx.textBaseline='alphabetic';
 ctx.lineWidth=border;ctx.strokeRect(left,top,right-left,end-top);
 function horizontal(y){
   ctx.lineWidth=rule;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();
 }
 function fit(text,max,size,bold){
  for(let n=size;n>=10;n--){ctx.font=font(n,bold);if(ctx.measureText(text).width<=max)return;}
  throw Error('Printer width is too narrow for the header.');
 }
 fit(brand,badgeLeft-xLabel-u(8),24,true);
 ctx.fillText(brand,xLabel,top+u(33));
 ctx.fillStyle='#000';ctx.fillRect(badgeLeft,top+u(13),badgeWidth,u(28));
 ctx.fillStyle='#fff';fit(badge,badgeWidth-u(16),13,true);
 ctx.textAlign='center';ctx.fillText(badge,badgeLeft+badgeWidth/2,top+u(31));
 ctx.textAlign='left';ctx.fillStyle='#000';
 let y=top+headerH;
 horizontal(y);
 for(const [i,r] of cells.entries()){
  ctx.font=font(17);ctx.fillText(r.label,xLabel,y+u(29));
  if(r.boxed){ctx.lineWidth=border;ctx.strokeRect(xValue,y+u(7),valueWidth,r.height-u(15));}
  ctx.font=r.f;
  r.words.forEach((w,j)=>ctx.fillText(w,xValue+(r.boxed?u(11):0),y+rowTopPad+r.gap-u(5)+j*r.gap));
  y+=r.height;
  if(i<cells.length-1)horizontal(y);
 }
 ctx.font=footerFont;
 foot.forEach((w,j)=>ctx.fillText(w,xLabel,y+u(10)+footStep+j*footStep));
 return canvas;
}
