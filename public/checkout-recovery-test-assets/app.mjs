import {mountCheckoutDelivery,renderCheckoutEstimate,renderConfirmedDeliveryQuote} from './delivery-checkout.mjs';
import {renderPaymentDetails,firstMobilePayment} from './payment-copy.mjs';
import {mountOrderNotificationUi} from './order-notification-ui.mjs';
import {isBusCarrier} from './delivery-fallback.mjs';
import {installReceiptUi} from './existing-receipt-ui.mjs';
const host='https://tolimoli-business-rehearsal-20261223.pages.dev';
if(location.origin!==host||!['/checkout-recovery-test','/checkout-recovery-test.html'].includes(location.pathname)||location.search)throw Error('TEST ONLY');
const by=id=>document.getElementById(id),txt=(id,s)=>{by(id).textContent=s},show=(id,v)=>{by(id).hidden=!v};
const fmt=n=>n.toLocaleString('en-US')+' Ks';
const companies=[
 {id:'demo-ygn',name:'TEST · ရန်ကုန်မြို့တွင်း Deli',days:'နမူနာ ၁–၂ ရက်',townDetails:[{name:'လှိုင်မြို့နယ်',fee:3000,cod:true}]},
 {id:'demo-royal',name:'TEST · Royal Express',days:'နမူနာ ၂–၃ ရက်',townDetails:[{name:'ကျောက်ပန်းတောင်းမြို့',fee:6000,cod:true},{name:'မန္တလေးမြို့',fee:5500,cod:true}]},
 {id:'demo-bus',name:'TEST · ကားဂိတ်ချ Deli',fallbackFee:2500,fallbackPrepaidOnly:true,days:'နမူနာ ၃–၄ ရက်',townDetails:[{name:'ကျောက်ပန်းတောင်းမြို့',fee:4500,cod:false},{name:'မန္တလေးမြို့',fee:4000,cod:false}]}
],cart=[{qty:1,product:{price:55000}}],payments=Object.fromEntries([['kpay','KBZPay'],['wave','WavePay'],['cbpay','CB Pay'],['ayapay','AYA Pay'],['uabpay','UAB Pay']].map(([k,title])=>[k,{title:'TEST '+title,name:'NOT REAL',account:'09000000000',qr:'/checkout-recovery-test-assets/sample-qr.svg'}]));
let selection=null,step=1,payment='cod',quote=null,saved=null,status='none',sendCount=0,uncertainNext=false;
const queuedAt=Date.UTC(2026,11,31),claimedAt=queuedAt+1000;
const notice=t=>txt('checkoutNotice',t),button=(root,label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;root.append(b);return b};
const estimate=()=>renderCheckoutEstimate({doc:document,cart,...selection,step});
const delivery=mountCheckoutDelivery({doc:document,getCompanies:()=>companies,getSelection:()=>selection,onSelect:s=>{selection=s;quote=null;estimate();},onClear:()=>{selection=null;quote=null;estimate();}});
function paymentView(){
 const opts=by('payOptions');opts.replaceChildren();
 for(const [id,label] of [['kpay','KBZPay'],['wave','WavePay'],['bank','Mobile Banking'],['cod','COD']]){
 const b=button(opts,'TEST · '+label,()=>choose(id==='bank'?firstMobilePayment(payments):id));b.disabled=id==='cod'&&selection?.town?.cod!==true;b.setAttribute('aria-pressed',String(id==='bank'?['cbpay','ayapay','uabpay'].includes(payment):id===payment));
 }
 const nonCod=payment!=='cod';show('payPanel',nonCod);show('slipPanel',nonCod);
 if(nonCod)renderPaymentDetails({root:by('payPanel'),doc:document,selected:payment,payments,quote,onSelect:choose,onNotice:notice,clipboard:navigator.clipboard});else by('payPanel').replaceChildren();
}
function choose(id){payment=id;by('testSlip').checked=false;paymentView();}
function continueToPayment(){
 if(!selection){notice('မြို့နယ် အရင်ရွေးပါ');return;}
 step=2;quote={subtotal:55000,discount:0,deliveryFee:selection.town.fee,total:55000+selection.town.fee};
 renderConfirmedDeliveryQuote({doc:document,quote,...selection,step,payment});
 show('deliveryStep',false);show('paymentStep',true);txt('stepTitle','ငွေပေးချေမှု');by('stage1').classList.remove('active');by('stage2').classList.add('active');
 txt('continueButton','TEST · အော်ဒါ တင်မည်');by('continueButton').onclick=submit;
 choose(selection.town.cod?'cod':'kpay');notice('နမူနာ ကျသင့်ငွေကို အတည်ပြုထားသည်။ ငွေအစစ် မလွှဲပါနှင့်။');
}
function back(){
 step=1;quote=null;show('deliveryStep',true);show('paymentStep',false);txt('stepTitle','ပို့ဆောင်ရေး အချက်အလက်');by('stage1').classList.add('active');by('stage2').classList.remove('active');txt('continueButton','ငွေပေးချေမှု ဆက်လုပ်မည်');by('continueButton').onclick=continueToPayment;estimate();notice('');
}
// Fake window adapter only; browser downloads are synthetic, Share/Print are visibly simulated.
const voucherTarget={location:{origin:'https://www.tolimolimyanmar.com'},URL,File,navigator:{clipboard:navigator.clipboard,canShare:()=>true,share:async()=>txt('voucherStatus','TEST · Share နမူနာ အောင်မြင်သည် (မည်သူ့ကိုမျှ မပို့ပါ)')},print:()=>txt('voucherStatus','TEST · Print နမူနာ အောင်မြင်သည် (စက္ကူမထုတ်ပါ)')};
const voucher=installReceiptUi({target:voucherTarget,doc:document,client:{receipt:async()=>saved,receiptById:async(id)=>saved?.orderId===id?saved:null},onNotice:t=>txt('voucherStatus',t)});
async function openVoucher(autoDownload=false){if(!saved)return;show('tlmReceiptModal',true);await voucher.show(saved.orderId,{autoDownload,tracked:!autoDownload,allowNext:true});}
async function submit(){
 if(!quote||!selection)return;
 if(payment!=='cod'&&!by('testSlip').checked){notice('TEST · နမူနာ Slip အရင်ထည့်ပါ');return;}
 if(!saved){saved={orderId:'ORD-20261231-TESTONLY0000000001',customer:'TEST CUSTOMER',phone:'TEST PHONE',address:'TEST ADDRESS',township:selection.town.name,busGate:isBusCarrier(selection.carrier)?'TEST · ဆိုင်မှ ကားဂိတ်ရွေးမည်':'',payment:payment==='cod'?'COD':payments[payment].title,paymentState:payment==='cod'?'collect_on_delivery':'awaiting_verification',status:'pending',items:[{name:'TEST Product',qty:1,color:'TEST',price:55000}],subtotal:55000,discount:0,walletUsed:0,deliveryFee:quote.deliveryFee,total:quote.total};status='queued';sendCount=0;}
 txt('receiptStatus','TEST · အော်ဒါ တစ်ခုတည်း သိမ်းထားသည်');show('checkout',false);updateNotify();await openVoucher(true);
}
const notificationUi=mountOrderNotificationUi({root:by('orderNotificationControls'),getIdToken:async()=> 'TEST_OWNER_FIXTURE_ONLY',isReady:()=>true,confirm:()=>true,fetcher:async(uri,opts)=>{
 if(uri!=='/api/business/notifications'||opts.method!=='POST')throw Error('TEST only');
 const c=JSON.parse(opts.body);
 if(c.type==='order_status')return {json:async()=>({ok:true,rows:saved?[{id:saved.orderId,status,queued_at:queuedAt,claimed_at:status==='queued'?null:claimedAt,provider_id:status==='sent'?1:null}]:[],orderConfigured:true,autoDispatchEnabled:false,hasMore:false})};
 if(c.type==='verify_order')return {json:async()=>({ok:true,sent:false,diagnostic:'verified'})};
 if(c.type==='dispatch'&&c.kind==='order'&&c.id===saved?.orderId&&status==='queued'){
   if(uncertainNext){status='uncertain';uncertainNext=false;updateNotify(false);return {json:async()=>({ok:false,code:'notification_unconfirmed'})};}
   status='sent';sendCount++;updateNotify(false);return {json:async()=>({ok:true,sent:true})};
 }
 return {json:async()=>({ok:false,code:'notification_unconfirmed'})};
}});
function updateNotify(refresh=true){
 const labels={none:'အော်ဒါမရှိသေးပါ',queued:'Queued · TEST Telegram စောင့်ဆိုင်း',sent:'Sent · TEST Telegram အတည်ပြု',uncertain:'Uncertain · TEST ပို့ရလဒ် မသေချာ၊ အလိုအလျောက် ထပ်မပို့ပါ'};
 txt('notifyStatus',labels[status]+' · Successful sends: '+sendCount);by('notifyRetry').disabled=status!=='queued';by('notifyUncertain').disabled=status!=='queued';if(refresh)void notificationUi.refresh();
}
by('notifyRetry').onclick=()=>{txt('notifyResult','TEST · အပေါ်ရှိ ဤအော်ဒါ အသိပေးချက် ပို့မည် ကို နှိပ်ပါ။');uncertainNext=false;};
by('notifyUncertain').onclick=()=>{if(status!=='queued')return;uncertainNext=true;txt('notifyResult','TEST · အပေါ်ရှိ ဤအော်ဒါ အသိပေးချက် ပို့မည် ကို နှိပ်ပါ။ ထပ်မပို့နိုင်သည်ကို စစ်ပါ။');};
by('download').onclick=()=>voucherTarget.tlmSaveReceiptNow();by('share').onclick=()=>voucherTarget.tlmShareReceipt();by('print').onclick=()=>voucherTarget.tlmPrintReceipt();by('recover').onclick=async()=>{await openVoucher();txt('receiptStatus','TEST · မူလ အော်ဒါ ID အတိုင်း ပြန်ရရှိပါပြီ။ အသစ်မဝင်ပါ။');};
function reset(){voucher.clear();notificationUi.clear();saved=null;status='none';sendCount=0;uncertainNext=false;selection=null;quote=null;step=1;show('tlmReceiptModal',false);show('checkout',true);back();delivery.reset();updateNotify();txt('notifyResult','');}
by('reset').onclick=reset;by('originalNextOrder').onclick=reset;by('back').onclick=back;by('continueButton').onclick=continueToPayment;delivery.render();estimate();updateNotify();
