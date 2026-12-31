// TEST adapter: all approved QR paths replaced with the same explicitly non-payable fixture.
// Payment display has no destination defaults. Only the validated, same-origin
// public policy may supply payment recipients. UI totals never substitute for
// the checkout server's quote.
export const MOBILE_PAY_IDS=Object.freeze(['cbpay','ayapay','uabpay']);
export const PAYMENT_METHODS=Object.freeze(['kpay','wave',...MOBILE_PAY_IDS]);
const QR_PATH=Object.freeze({kpay:'/checkout-recovery-test-assets/sample-qr.svg',wave:'/checkout-recovery-test-assets/sample-qr.svg',cbpay:'/checkout-recovery-test-assets/sample-qr.svg',ayapay:'/checkout-recovery-test-assets/sample-qr.svg',uabpay:'/checkout-recovery-test-assets/sample-qr.svg'});
export function availablePayment(payments,id){
 const a=payments?.[id];
 return PAYMENT_METHODS.includes(id)&&a&&typeof a.title==='string'&&a.title.length<=50&&typeof a.name==='string'&&a.name.length<=100&&typeof a.account==='string'&&/^09[0-9]{7,10}$/.test(a.account)&&a.qr===QR_PATH[id]?a:null;
}
export function firstMobilePayment(payments){return MOBILE_PAY_IDS.find(id=>availablePayment(payments,id))??null;}
const fmt=n=>n.toLocaleString('en-US')+' Ks';
export function renderPaymentDetails({root,doc,selected,payments,quote,onSelect,onNotice,clipboard}){
 root.replaceChildren();root.style.display='none';
 const selectedAccount=availablePayment(payments,selected);
 if(!selectedAccount||!Number.isSafeInteger(quote?.total)||quote.total<0)return false;
 const add=(p,tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;p.append(e);return e;};
 const b=(p,label,fn)=>{const e=add(p,'button',label,'btn-secondary');e.type='button';e.onclick=fn;return e;};
 if(MOBILE_PAY_IDS.includes(selected)){
  const options=add(root,'div',undefined,'tlm-payment-banks');
  for(const id of MOBILE_PAY_IDS){const a=availablePayment(payments,id);if(!a)continue;const option=b(options,a.title,()=>onSelect(id));option.setAttribute('aria-pressed',String(id===selected));}
 }
 add(root,'strong',selectedAccount.title+' · '+selectedAccount.name,'tlm-payment-recipient');
 const copyRow=(label,value,shown)=>{
  const row=add(root,'div',undefined,'tlm-payment-copy-row'),field=add(row,'label',label);
  const input=add(field,'input');input.readOnly=true;input.value=shown;input.setAttribute('aria-label',label);
  b(row,'Copy',async()=>{try{if(!clipboard?.writeText)throw Error();await clipboard.writeText(value);onNotice?.(label+' ကူးယူပြီးပါပြီ။');}catch{input.focus();input.select();onNotice?.('အလိုအလျောက် ကူးယူ၍မရပါ။ ရွေးထားသောစာသားကို ကိုယ်တိုင် Copy ကူးပါ။');}});
 };
 copyRow('အကောင့်နံပါတ်',selectedAccount.account,selectedAccount.account);
 copyRow('အတည်ပြုကျသင့်ငွေ',String(quote.total),fmt(quote.total));
 const image=add(root,'img',undefined,'tlm-payment-qr');image.src=selectedAccount.qr;image.alt=selectedAccount.title+' QR';
 image.addEventListener('error',()=>{image.hidden=true;onNotice?.('QR ပုံမရရှိသေးပါ။ လက်ခံမည့်အမည်နှင့် အကောင့်နံပါတ်ကို စစ်ပါ။');});
 add(root,'p','လက်ခံမည့်အမည်နှင့် အကောင့်နံပါတ် အရင်စစ်ပါ။ ငွေလွှဲပြေစာတင်ခြင်းသည် ငွေလက်ခံရရှိကြောင်း အတည်ပြုချက် မဟုတ်ပါ။','tlm-payment-help');
 root.style.display='block';return true;
}
