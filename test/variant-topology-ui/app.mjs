const $=id=>document.getElementById(id);const node=(tag,text,klass)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(klass)n.className=klass;return n;};const op=()=> 'OP-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const status=t=>$('status').textContent=t;
const req=async(action,data={})=>{try{const r=await fetch('/variant-topology-test/api/'+action,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(data)});return await r.json();}catch{return {ok:false,code:'network_unconfirmed'}}};
let state=null,scenario='safe',busy=false,pending=null;
const guarded=async fn=>{if(busy)return;busy=true;$('scenario').disabled=true;for(const b of document.querySelectorAll('button'))b.disabled=true;try{await fn()}finally{busy=false;$('scenario').disabled=false;for(const b of document.querySelectorAll('button'))b.disabled=false;setEnabled();}};
function setEnabled(){const blocked=!!state&&!state.receipt&&!state.history?.ok;$('convert').disabled=busy||blocked||!state;}
function appendCard(el,text,kind){el.append(node('div',text,'card '+(kind||'')));}
function row(name='',count=''){const div=node('div',undefined,'row');const a=node('label','အရောင်');const n=node('input');n.type='text';n.maxLength=120;n.value=name;n.setAttribute('aria-label','အရောင်အမည်');a.append(n);const b=node('label','Qty');const q=node('input');q.type='number';q.min='0';q.max='1000000';q.step='1';q.value=count;q.setAttribute('aria-label','အရေအတွက်');b.append(q);const remove=node('button','×','secondary');remove.type='button';remove.setAttribute('aria-label','အရောင်ဖယ်ရန်');remove.onclick=()=>{div.remove();pending=null;};div.append(a,b,remove);$('draft').append(div)}
function clearDraft(){$('draft').replaceChildren();row();row();$('physical').checked=false;$('no-map').checked=false;pending=null;}
function render(s){if(!s?.ok){status(s?.code||'unknown');return;}state=s;
 if(s.restricted){document.querySelector('header .tag').textContent='TOLIMOLI · RESTRICTED ADMIN TEST ONLY';$('scenario').options[2].textContent='C · အရင်ပိတ်ပြီး အော်ဒါရှိ (ပိတ်ထားမည်)';}else document.querySelector('header .tag').textContent='TOLIMOLI · BROAD SYNTHETIC PROOF ONLY';
 $('identity').replaceChildren(node('strong','SKU: '+s.sku+' · Product ID: '+s.productId),node('p',s.name+' · Metadata v'+s.metadataVersion+' · Checkout '+s.checkout));
 $('stock').replaceChildren();for(const r of s.stocks)appendCard($('stock'),(r.variant_key||'အရောင်မရှိ')+' · Stock '+r.qty+' · v'+r.version+' · '+(r.receipt_id?'အတည်ပြုပြီး':'မရေတွက်ရသေး'));
 const h=$('history-info');h.replaceChildren();
 if(s.receipt)appendCard(h,s.restricted?'Restricted Admin: အရင်အော်ဒါ မရှိကြောင်း စစ်ပြီး၊ မူရင်းအရောင်မရှိ Stock အထောက်အထားကို archive ထားသည်။':'အရင်စာရင်းကို ပြောင်းမထားပါ။ မူရင်းအရောင်မရှိသော ရည်ညွှန်းချက်များကို archive ထားသည်။','good');
 else if(!s.history?.ok){appendCard(h,s.restricted?'Restricted Admin: အရင်အော်ဒါ/Return သို့မဟုတ် မသေချာသော အထောက်အထားရှိလျှင် ပြောင်းလဲခွင့်မရှိပါ။ ပိတ်ပြီးအော်ဒါရှိလျှင်လည်း မပြောင်းနိုင်ပါ။':'မပြောင်းနိုင်သေးပါ။ အရင်အော်ဒါ/Return အထောက်အထားကို ဖြေရှင်းရန်လိုအပ်သည်။','bad');for(const b of s.history?.blockers||[])appendCard(h,b.orderId+' · '+b.code,'bad');}
 else{appendCard(h,s.restricted?'Restricted Admin စစ်ဆေးချက်အရ အရင်အော်ဒါ/Return နှင့် Stock အထောက်အထား အတားအဆီး မရှိပါ။':'အရင်အော်ဒါ/Return အတားအဆီး မရှိပါ။','good');for(const r of s.history.requiredHistoricalReviews){const label=node('label',undefined,'check');const c=node('input');c.type='checkbox';c.className='review';c.dataset.order=r.orderId;c.dataset.hash=r.reviewHash;label.append(c,node('span',r.orderId+' · Owner အတည်ပြုပိတ်ပြီး၊ နောက်ထပ် Return မရှိကြောင်း အတည်ပြုသည်။'));h.append(label);appendCard(h,'Evidence '+r.reviewHash);}}
 $('edit').hidden=!!s.receipt;$('result').hidden=!s.receipt;
 if(s.receipt){$('audit').replaceChildren();appendCard($('audit'),'Conversion receipt: '+s.receipt.op,'good');appendCard($('audit'),'အရင်အရောင်မရှိ Stock: '+s.retired.old_qty+' (v'+s.retired.old_version+') · မူရင်းတွေကို ထိန်းသိမ်းထားသည်။');appendCard($('audit'),'SKU မပြောင်းပါ · Metadata v'+s.receipt.oldMetadataVersion+' → '+s.metadataVersion+' · Checkout OFF','good');
 const counts=$('counts');counts.replaceChildren();for(const d of s.receipt.draft){const r=s.stocks.find(x=>x.variant_key===d.name);const card=node('div',undefined,'card');card.append(node('strong',d.name+' · အတည်ပြုရန် qty '+d.counted),node('p','Stock '+r.qty+' · '+(r.receipt_id?'အတည်ပြုပြီး':'မရေတွက်ရသေး')));if(!r.receipt_id){const id=op();const b=node('button','Stock '+d.counted+' အတည်ပြုမည်');b.onclick=()=>guarded(async()=>{const x=await req('count',{scenario,id,name:d.name,counted:d.counted,expectedVersion:r.version});if(x.state)render(x.state);status(x.ok?'Stock အတည်ပြုပြီး။ Checkout OFF ဖြစ်နေဆဲ။':x.code);});card.append(b);}else{card.append(node('p','Count receipt: '+r.receipt_id));}counts.append(card);}}
 setEnabled();}
async function load(){const s=await req('inspect',{scenario});render(s);return s;}
$('sign-in').onclick=()=>guarded(async()=>{const r=await req('login',{token:$('token').value});$('token').value='';if(r.ok){$('login').hidden=true;$('workspace').hidden=false;clearDraft();await load();status('TEST Owner အတည်ပြုပြီးပါပြီ။');}else status(r.code);});
$('scenario').onchange=()=>guarded(async()=>{scenario=$('scenario').value;state=null;clearDraft();await load();status('TEST scenario ပြောင်းပြီးပါပြီ။');});
$('refresh').onclick=()=>guarded(async()=>{pending=null;await load();status('အခြေအနေ ပြန်စစ်ပြီးပါပြီ။');});
$('logout').onclick=()=>guarded(async()=>{const r=await req('logout');if(r.ok){state=null;$('login').hidden=false;$('workspace').hidden=true;status('TEST ယာယီအကောင့်ထွက်ပြီး။ ပြန်ဝင်ရန် local server ပြန်စပါ။');}else status(r.code);});
$('add').onclick=()=>{if($('draft').children.length<20)row();};
$('convert').onclick=()=>guarded(async()=>{
 if(!state?.history?.ok||state.receipt)return;
 const colorRows=Array.from($('draft').children).map(e=>Array.from(e.querySelectorAll('input')).map(x=>x.value));
 if(!colorRows.length||colorRows.some(([name,count])=>!name||count===''||!Number.isInteger(Number(count))||Number(count)<0)){status('အရောင်နှင့် အေရအတွက်အတိအကျ ထည့်ပါ။');return;}
 const historicalReviews=Array.from(document.querySelectorAll('.review:checked')).map(x=>({orderId:x.dataset.order,reviewHash:x.dataset.hash,confirmedClosedNoFurtherReturn:true}));
 if(historicalReviews.length!==state.history.requiredHistoricalReviews.length||!$('physical').checked||!$('no-map').checked){status('လိုအပ်သည့် အတည်ပြုချက်အားလုံးကို အမှန်ခြစ်ပါ။');return;}
 const base={productId:state.productId,expectedSKU:state.sku,expectedMetadataVersion:state.metadataVersion,expectedStockVersion:state.stocks[0].version,expectedBlankQty:state.stocks[0].qty,expectedRecount:state.prior,colors:colorRows.map(([name,qty])=>({name,counted:Number(qty)})),historicalReviews,confirmPhysicalCounts:true,confirmNoAutomaticHistoricalMapping:true};
 const k=JSON.stringify(base);if(pending?.key!==k)pending={key:k,id:op()};const r=await req('convert',{scenario,command:{id:pending.id,...base}});if(r.state)render(r.state);status(r.ok?'အရောင်ပြောင်းပြီး။ Stock သီးသန့် အတည်ပြုပါ။':r.code);});
clearDraft();
// Reload restores session status without storing owner credentials in browser storage.
load().then(s=>{if(s?.ok){$('login').hidden=true;$('workspace').hidden=false;status('TEST session ပြန်ဖွင့်ပြီးပါပြီ။');}else if(s?.code==='owner_required')status('');});
