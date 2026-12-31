// Owner-only printable projection and 80mm browser artwork; never creates or
// changes an order. The native M810 handoff and printer configuration remain
// unchanged. Only a fresh, owner-authorized active order may create a label.
import {isBusReceipt} from './delivery-fallback.mjs';
const clean=(v,max=900)=>typeof v==='string'&&v.length<=max?v.replace(/[\u0000-\u001f\u007f]+/gu,' ').trim():'';
const amountOK=n=>Number.isSafeInteger(n)&&n>=0;
const validPhone=v=>/^[0-9၀-၉+ ().-]{8,25}$/u.test(v)&&(v.match(/[0-9၀-၉]/gu)??[]).length>=8;
export const WAYBILL_BRAND='PS ONLINE SHOP';
// Order date comes from the committed server receipt, never browser clock or
// date guessed from a potentially legacy display ID. MMT = UTC+06:30.
export function verifiedWaybillDate(v){
 if(!Number.isSafeInteger(v)||v<946684800000||v>=4102444800000)return '';
 const d=new Date(v+390*60*1000),pad=n=>String(n).padStart(2,'0');
 return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth()+1)}-${d.getUTCFullYear()} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} MMT`;
}
export const WAYBILL_DOTS=576; // 72mm printable area at 203dpi on 80mm roll
export const WAYBILL_FONT='"Noto Sans Myanmar","Pyidaungsu","Myanmar Text","Myanmar Sangam MN",Arial,sans-serif';
export function displayOrderId(canonical,displayId){
 const id=String(canonical??'');
 return typeof displayId==='string'&&/^ORD-\d{8}-\d{4,9}$/.test(displayId)?displayId:id;
}
export function verifiedTrackingNumber(v){return typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(v)?v:'';}
export function waybillData(response){
 const o=response?.order;
 if(response?.ok!==true||response.historical===true||!o||!['pending','packed','dispatched'].includes(response.orderStatus)||o.returnFinancialReview===true||o.returnComplete===true||o.returnStatus||o.returnSellable||o.returnDamaged||!amountOK(o.total))return null;
 const id=clean(o.id,120),name=clean(o.customer,400),phone=clean(o.phone,40),address=clean(o.address,900);
 if(!id||!name||!phone||!address||!validPhone(phone))return null;
 // Blank or omitted is backwards compatible. Do not silently discard an
 // invalid second phone on a shipping label; the owner must review it.
 const phone2=clean(o.phone2,40);
 if(o.phone2!=null&&o.phone2!==''&&(typeof o.phone2!=='string'||o.phone2.length>40||!validPhone(phone2)))return null;
 let collect;if(o.payment==='COD'&&o.paymentState==='collect_on_delivery'&&!(o.codCollected>0))collect=o.total;
 else if(['KBZPay','WavePay','CB Pay','AYA Pay','UAB Pay','Banking'].includes(o.payment)&&o.paymentState==='prepaid_verified'&&o.prepaidReceived===o.total)collect=0;else return null;
 // Printable order note is opt-in after the owner reviews it. Generic product
 // contents remain "Discreet Parcel"; no SKU, purchased product, slip or proof.
 return {id,displayId:displayOrderId(id,o.displayId??response.displayId),orderDate:verifiedWaybillDate(o.serverVerifiedAt),name,phone,phone2,address,township:clean(o.township,150),carrier:clean(o.deliveryService,200),amount:collect,gate:clean(o.busGateDetails??o.busGate,400),tracking:verifiedTrackingNumber(o.trackingNumber??response.trackingNumber),reference:clean(o.voucherNo,120),trackingVersion:Number.isSafeInteger(o.trackingVersion??response.trackingVersion)?(o.trackingVersion??response.trackingVersion):null,remark:clean(o.specialNote,400),busFreightAtGate:isBusReceipt(o)};
}
const fmt=n=>n.toLocaleString('en-US')+' MMK';
export function collectionText(d){return d.amount>0?'COD: '+fmt(d.amount):'DO NOT COLLECT';}
export function waybillRows(d,{includeRemark=false}={}){
 return [['Name',d.name],['Contact 1',d.phone],...(d.phone2?[['Contact 2',d.phone2]]:[]),['Address',d.address],...(d.township?[['Township',d.township]]:[]),...(d.carrier?[['Delivery',d.carrier]]:[]),...(d.gate?[['Gate',d.gate]]:[]),...(d.tracking?[['Tracking',d.tracking]]:[]),...(d.reference&&d.reference!==d.tracking?[['Waybill ref',d.reference]]:[]),['Product','Discreet Parcel'],['Remark',includeRemark&&d.remark?d.remark:'—']];
}
const gateNotice='ကားတန်ဆာခသည် ဆိုင်အော်ဒါငွေတွင် မပါပါ။ ဂိတ်တွင် သီးသန့်ပေးချေရန်။';
export function renderWaybillSheet(doc,parent,d,options={}){
 parent.className='tlm-waybill-sheet';parent.replaceChildren();
 const add=(root,tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;root.append(e);return e;};
 add(parent,'h3',WAYBILL_BRAND,'tlm-waybill-title');add(parent,'p','DELIVERY WAYBILL · 100% DISCREET','tlm-waybill-discreet');add(parent,'p','Order ID: '+d.displayId,'tlm-waybill-id');if(d.orderDate)add(parent,'p',d.orderDate,'tlm-waybill-date');add(parent,'p',collectionText(d),'tlm-waybill-collect');
 if(d.busFreightAtGate)add(parent,'p',gateNotice,'tlm-waybill-freight');
 const table=add(parent,'table',undefined,'tlm-waybill-table');
 for(const [label,v] of waybillRows(d,options)){const tr=add(table,'tr');add(tr,'th',label);add(tr,'td',v,label.startsWith('Contact')?'tlm-waybill-contact':label==='Name'?'tlm-waybill-name':undefined);}
 return parent;
}
export const waybillCss= `
.tlm-waybill-sheet{width:72mm;max-width:100%;box-sizing:border-box;background:#fff!important;color:#000!important;border:2px solid black;padding:2mm;margin:12px auto;font-family:${WAYBILL_FONT};font-size:10pt;line-height:1.65;font-weight:500;overflow-wrap:anywhere}
.tlm-waybill-sheet *{color:#000!important;background:#fff!important;font-family:inherit}
.tlm-waybill-sheet .tlm-waybill-title{font:900 17pt/1.15 Arial,sans-serif!important;text-align:center;letter-spacing:0;margin:1mm 0 2mm}
.tlm-waybill-sheet .tlm-waybill-discreet{background:#000!important;color:#fff!important;font:700 8pt/1.4 Arial,sans-serif!important;text-align:center;letter-spacing:.2px;margin:0 0 2mm;padding:1mm}
.tlm-waybill-sheet .tlm-waybill-id{font:700 10pt/1.4 Arial,sans-serif!important;text-align:center;margin:0 0 2mm;overflow-wrap:anywhere}
.tlm-waybill-sheet .tlm-waybill-date{font:500 9pt/1.4 Arial,sans-serif!important;text-align:center;margin:0 0 2mm}
.tlm-waybill-sheet .tlm-waybill-collect{border:2px solid #000;text-align:center;font:900 16pt/1.2 Arial,sans-serif!important;overflow-wrap:anywhere;letter-spacing:0;margin:0 0 2mm;padding:2mm 1mm}
.tlm-waybill-sheet .tlm-waybill-freight{font-size:9pt;line-height:1.6;margin:1mm 0 2mm}
.tlm-waybill-sheet .tlm-waybill-table{margin:0;width:100%;table-layout:fixed;border-collapse:collapse}
.tlm-waybill-sheet .tlm-waybill-table th,.tlm-waybill-sheet .tlm-waybill-table td{border:1px solid black;padding:1.3mm;text-align:left;vertical-align:top;overflow-wrap:anywhere;font-size:10pt;line-height:1.6}
.tlm-waybill-sheet .tlm-waybill-table th{font-weight:700;width:24%;font-size:9pt}
.tlm-waybill-sheet .tlm-waybill-table .tlm-waybill-contact{font-weight:800;font-size:12pt;line-height:1.45}
.tlm-waybill-sheet .tlm-waybill-table .tlm-waybill-name{font-weight:800;font-size:11pt}
@media screen{#tlmWaybillPrintSheet{display:none!important}}
@media print{body.tlm-print-waybill-only> :not(#tlmWaybillPrintSheet){display:none!important}body.tlm-print-waybill-only{height:auto!important;overflow:visible!important;background:#fff!important;margin:0!important;padding:0!important}#tlmWaybillPrintSheet{display:block!important;width:72mm!important;max-width:72mm!important;box-sizing:border-box;margin:0 auto!important;box-shadow:none!important}.tlm-waybill-sheet{-webkit-print-color-adjust:exact;print-color-adjust:exact;break-inside:auto;box-decoration-break:clone}.tlm-waybill-sheet h3,.tlm-waybill-id,.tlm-waybill-collect{break-inside:avoid;break-after:avoid}.tlm-waybill-table tr{break-inside:auto}.tlm-waybill-sheet .tlm-waybill-table th{break-inside:avoid}}`;
function wrap(ctx,text,width,font){
 ctx.font=font;if(typeof Intl.Segmenter!=='function')throw Error('waybill_font_wrap_unavailable');
 const graphemes=new Intl.Segmenter('my',{granularity:'grapheme'}).segment(String(text));const lines=[];let current='';
 for(const {segment} of graphemes){
  if(ctx.measureText(segment).width>width)throw Error('waybill_width_unavailable');
  if(current&&ctx.measureText(current+segment).width>width){lines.push(current);current=segment;}else current+=segment;
 }if(current||!lines.length)lines.push(current);return lines;
}
// Each continuation is explicitly the same parcel and contains no second COD
// amount. Every address/note grapheme is retained; no clipping or fake blanks.
export function planWaybillPages(ctx,d,{includeRemark=false,widthDots=WAYBILL_DOTS,maxHeightDots=2048}={}){
 if(!Number.isSafeInteger(widthDots)||widthDots<400||widthDots>832||!Number.isSafeInteger(maxHeightDots)||maxHeightDots<760||maxHeightDots>4096)throw Error('waybill_dimensions_unavailable');
 const margin=Math.round(widthDots*.023),inner=widthDots-2*margin,labelWidth=Math.round(inner*.24),valueWidth=inner-labelWidth-20;
 const bodyFont='24px '+WAYBILL_FONT,labelFont='bold 20px '+WAYBILL_FONT,titleFont='bold 39px Arial,sans-serif',idFont='bold 24px Arial,sans-serif',dateFont='22px Arial,sans-serif',collectionFont='bold 36px Arial,sans-serif',lineHeight=42,rowPad=10;
 const rows=[];
 for(const [label,value] of waybillRows(d,{includeRemark})){
  const font=label.startsWith('Contact')?'bold 29px '+WAYBILL_FONT:label==='Name'?'bold 26px '+WAYBILL_FONT:bodyFont;
  const chunks=wrap(ctx,value,valueWidth,font),labelLines=wrap(ctx,label,labelWidth-18,labelFont);
  rows.push({label,labelLines,chunks,font});
 }
 const headerLines=wrap(ctx,d.displayId,inner-24,idFont),collectionLines=wrap(ctx,collectionText(d),inner-24,collectionFont);
 const freight=d.busFreightAtGate?wrap(ctx,gateNotice,inner-24,bodyFont):[];
 const dateLines=d.orderDate?wrap(ctx,d.orderDate,inner-24,dateFont):[];
 const brandLines=wrap(ctx,WAYBILL_BRAND,inner-24,titleFont),badgeFont='bold 20px Arial,sans-serif',badgeLines=wrap(ctx,'DELIVERY WAYBILL · 100% DISCREET',inner-20,badgeFont);
 const commonHeight=margin+brandLines.length*46+8+badgeLines.length*28+14+22+headerLines.length*32+dateLines.length*30;
 const firstHeaderHeight=commonHeight+collectionLines.length*46+28+freight.length*lineHeight+(freight.length?28:0);
 const continuedHeaderHeight=commonHeight+56;
 const pages=[];let page={first:true,rows:[],headerHeight:firstHeaderHeight,used:firstHeaderHeight};
 const newPage=()=>{pages.push(page);page={first:false,rows:[],headerHeight:continuedHeaderHeight,used:continuedHeaderHeight};};
 for(const row of rows){
  let chunks=row.chunks.slice(),first=true;
  while(chunks.length){
   const labelLines=first?row.labelLines:[...row.labelLines,...wrap(ctx,'(cont.)',labelWidth-18,labelFont)];
   const available=Math.floor((maxHeightDots-margin-page.used-2*rowPad)/lineHeight);
   if(available<Math.max(1,labelLines.length)){if(!page.rows.length&&page.first===false)throw Error('waybill_height_unavailable');newPage();continue;}
   const take=Math.min(available,chunks.length),selected=chunks.splice(0,take),height=2*rowPad+Math.max(labelLines.length,take)*lineHeight;
   page.rows.push({labelLines,lines:selected,height,font:row.font});page.used+=height;first=false;
   if(chunks.length)newPage();
  }
 }
 pages.push(page);return {pages,margin,inner,labelWidth,bodyFont,labelFont,titleFont,idFont,dateFont,badgeFont,collectionFont,lineHeight,rowPad,brandLines,badgeLines,headerLines,dateLines,collectionLines,freight,widthDots};
}
export async function renderWaybillPages(doc,d,options={}){
 await doc.fonts?.ready;
 const scratch=doc.createElement('canvas'),measure=scratch.getContext('2d');if(!measure)throw Error('waybill_canvas_unavailable');
 const p=planWaybillPages(measure,d,options);
 const results=[];
 for(const [i,page] of p.pages.entries()){
  const canvas=doc.createElement('canvas');canvas.width=p.widthDots;canvas.height=page.used+p.margin;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('waybill_canvas_unavailable');
  const {margin,inner,titleFont,idFont,dateFont,badgeFont,collectionFont,lineHeight,rowPad,bodyFont,labelWidth,labelFont}=p;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.strokeRect(margin/2,margin/2,canvas.width-margin,canvas.height-margin);
  ctx.textBaseline='top';ctx.fillStyle='#000';ctx.textAlign='center';ctx.font=titleFont;let y=margin;for(const l of p.brandLines){ctx.fillText(l,canvas.width/2,y+5);y+=46;}y+=8;
  ctx.fillRect(margin,y,inner,p.badgeLines.length*28+6);ctx.fillStyle='#fff';ctx.font=badgeFont;for(const [j,l] of p.badgeLines.entries())ctx.fillText(l,canvas.width/2,y+4+j*28);ctx.fillStyle='#000';y+=p.badgeLines.length*28+14;
  ctx.font='bold 18px Arial,sans-serif';ctx.fillText('Order ID'+(p.pages.length>1?' · '+(i+1)+'/'+p.pages.length:''),canvas.width/2,y);y+=22;
  ctx.font=idFont;for(const l of p.headerLines){ctx.fillText(l,canvas.width/2,y);y+=32;}
  ctx.font=dateFont;for(const l of p.dateLines){ctx.fillText(l,canvas.width/2,y);y+=30;}
  if(page.first){
   ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.strokeRect(margin,y+4,inner,p.collectionLines.length*46+16);ctx.font=collectionFont;for(const [j,l] of p.collectionLines.entries())ctx.fillText(l,canvas.width/2,y+11+j*46);y+=p.collectionLines.length*46+28;
   if(p.freight.length){y+=16;ctx.textAlign='left';ctx.font=bodyFont;for(const l of p.freight){ctx.fillText(l,margin+10,y);y+=lineHeight;}y+=12;}
  }else{ctx.font='bold 22px Arial,sans-serif';ctx.fillText('CONTINUATION · SAME PARCEL',canvas.width/2,y+5);ctx.font='20px Arial,sans-serif';ctx.fillText('NOT AN EXTRA COLLECTION',canvas.width/2,y+30);y+=56;}
  ctx.textAlign='left';ctx.lineWidth=2;
  for(const row of page.rows){
   ctx.strokeRect(margin,y,inner,row.height);ctx.beginPath();ctx.moveTo(margin+labelWidth,y);ctx.lineTo(margin+labelWidth,y+row.height);ctx.stroke();
   ctx.font=labelFont;for(const [j,l] of row.labelLines.entries())ctx.fillText(l,margin+8,y+rowPad+j*lineHeight);
   ctx.font=row.font;for(const [j,l] of row.lines.entries())ctx.fillText(l,margin+labelWidth+10,y+rowPad+j*lineHeight);
   y+=row.height;
  }
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('waybill_png_unavailable');
  results.push({blob,width:canvas.width,height:canvas.height});
 }
 return results;
}
export function waybillFilename(d,i=0,count=1){return 'PS-Online-Shop-Waybill-'+d.displayId.replace(/[^A-Za-z0-9_-]/g,'_')+(count>1?'-'+(i+1):'')+'.png';}
