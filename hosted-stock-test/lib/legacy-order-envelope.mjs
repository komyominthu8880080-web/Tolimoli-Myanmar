// Synthetic-only compatibility projection for the existing order consumers.
// No database access, customer-provided address, production ID, or payment decision.
const FIXTURES=new Map([
 ['QA-SHIP-YANGON',{customer:'စမ်းသပ် လက်ခံသူ',phone:'09000000000',address:'စမ်းသပ်လမ်း၊ အိမ်အမှတ် ၁၀',township:'ရန်ကုန်',busGate:'',specialNote:'QA ONLY'}],
 ['QA-SHIP-GATE',{customer:'စမ်းသပ် လက်ခံသူ',phone:'09000000000',address:'စမ်းသပ် ဂိတ်လိပ်စာ',township:'စမ်းသပ်မြို့',busGate:'QA-BUS-GATE',specialNote:'QA ONLY'}]
]);
const ROUTES=new Map([['QA-YANGON','ရန်ကုန်မြို့တွင်း Deli'],['QA-MANDALAY','မန္တလေးမြို့တွင်း Deli'],['QA-GATE','ကားဂိတ်'],['QA-PICKUP','Store pickup']]);
const NAMES=new Map([['QA-LOTION','Test Lotion'],['QA-SOAP','Test Soap'],['QA-PACK','Test Bundle'],['QA-PACK-PREPAID-COMPONENT','Test Bundle (prepaid)']]);
const state=new Map([['pending','အော်ဒါလက်ခံရရှိ (Pending)'],['packed','ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး'],['cancelled','Cancelled']]);
const amount=n=>Number.isSafeInteger(n)&&n>=0;
export function buildLegacyEnvelope({id,fixture,quote,items,giftId,at}){
 const ship=FIXTURES.get(fixture),delivery=ROUTES.get(quote?.deliveryServiceId);
 if(!ship||!delivery||!/^QA-STK-[A-Za-z0-9-]{1,65}$/.test(id)||!Number.isSafeInteger(at)||at<=0||
    !['cod','prepaid'].includes(quote?.payment)||!(fixture==='QA-SHIP-GATE'?quote.deliveryServiceId==='QA-GATE':quote.deliveryServiceId!=='QA-GATE')||
    !Array.isArray(items)||!items.length||items.some(i=>!NAMES.has(i.id)||!amount(i.price)||!Number.isSafeInteger(i.qty)||i.qty<1))return null;
 const discount=(quote.vipDiscount??0)+(quote.couponItems??0),wallet=quote.walletApplied??0;
 const subtotal=items.reduce((sum,i)=>sum+i.price*i.qty,0);
 if(![subtotal,discount,wallet,quote.deliveryFee,quote.total].every(amount)||subtotal!==quote.subtotal||
   subtotal-discount-wallet<0||subtotal-discount-wallet+quote.deliveryFee!==quote.total)return null;
 // The old UI consumes both aliases. Keep discounts and wallet separately for audit,
 // and the combined reduction in old-style discount fields to preserve its arithmetic.
 const combined=discount+wallet;
 const prepaid=quote.payment==='prepaid',date=new Date(at).toISOString();
 return {id,...ship,items:items.map(i=>({id:i.id,name:NAMES.get(i.id),qty:i.qty,color:i.color,price:i.price})),
   subTotal:subtotal,subtotal,discount:combined,discountAmount:combined,deliveryFee:quote.deliveryFee,deliFee:quote.deliveryFee,
   deliveryService:delivery,deliveryType:delivery,busGateDetails:ship.busGate,customerDiscount:discount,walletUsed:wallet,
   vipDiscount:quote.vipDiscount??0,couponDiscount:quote.couponItems??0,couponCode:quote.couponCode??'',
   vipDelivery:quote.vipDelivery??0,couponDelivery:quote.couponDelivery??0,total:quote.total,
   payment:prepaid?'KBZPay':'COD',trxId:prepaid?'QA-UNVERIFIED-TRX':'',slipUrl:prepaid?'https://qa.invalid/demo-slip.png':'',
   focGift:giftId?{id:giftId}:null,status:state.get('pending'),paymentState:quote.paymentState,date,createdAtFormatted:date,
   testOnly:true};
}
export function legacyOrderForStatus(snapshot,status,quote,id){
 if(!snapshot?.testOnly||!state.has(status)||snapshot.id!==id||snapshot.total!==quote?.total||
  snapshot.subtotal!==quote.subtotal||snapshot.subTotal!==quote.subtotal||
  snapshot.deliveryFee!==quote.deliveryFee||snapshot.deliFee!==quote.deliveryFee||
  snapshot.walletUsed!==(quote.walletApplied??0)||snapshot.customerDiscount!==(quote.vipDiscount??0)+(quote.couponItems??0)||
  snapshot.discount!==snapshot.customerDiscount+snapshot.walletUsed||snapshot.discountAmount!==snapshot.discount||
  snapshot.payment!==(quote.payment==='cod'?'COD':'KBZPay')||snapshot.paymentState!==quote.paymentState||
  !Array.isArray(snapshot.items)||snapshot.items.reduce((sum,i)=>sum+i.qty*i.price,0)!==quote.subtotal)return null;
 return {...structuredClone(snapshot),status:state.get(status),paymentState:status==='cancelled'?'cancelled':snapshot.paymentState};
}
