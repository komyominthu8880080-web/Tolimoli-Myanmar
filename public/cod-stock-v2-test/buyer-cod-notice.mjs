// Presentation only: server's public catalog supplies normalized isNonCod.
// The existing authoritative D1 quote/checkout remains the final payment gate.
export const prepaidOnly=p=>p?.isNonCod===true;
export function codBadge(locale='my'){return locale==='en'?'COD unavailable · Prepay only':'COD မရပါ · ငွေကြိုလွှဲရန်';}
export function codState(cart,town,locale='my',serverBlocked=false){
 const en=locale==='en',blocked=cart.filter(x=>prepaidOnly(x.product)),productBlocked=blocked.length>0,deliveryBlocked=!!town&&town.cod!==true;
 const labels=[...new Set(blocked.map(x=>String(x.product?.sku||x.product?.name||'').trim()).filter(Boolean))];
 const suffix=labels.length?' ('+labels.slice(0,3).join(', ')+(labels.length>3?' +'+(labels.length-3):'')+')':'';
 const productReason=productBlocked?(en?'This cart contains prepaid-only items':'ဤအော်ဒါတွင် COD မရသော ပစ္စည်း ပါဝင်နေပါသည်')+suffix+'.':'';
 const deliveryReason=deliveryBlocked?(en?'COD is unavailable for the selected delivery route.':'ရွေးထားသော ပို့ဆောင်ရေး / မြို့နယ်တွင် အိမ်အရောက်ငွေချေ မရပါ။'):'';
 const reasons=[productReason,deliveryReason].filter(Boolean);if(!reasons.length&&serverBlocked)reasons.push(en?'The current shop rules require prepayment for this order.':'ဆိုင်၏ လက်ရှိစာရင်းအရ ဤအော်ဒါကို COD မရပါ။');const reason=reasons.join(' ');
 const instruction=reason?(en?'Prepay to order.':'ငွေကြိုလွှဲ၍ မှာယူနိုင်ပါသည်။'):'';
 return {allowed:!!cart.length&&town?.cod===true&&!productBlocked&&!serverBlocked,productBlocked,deliveryBlocked,serverBlocked,reasons,reason,instruction,
 cardReason:reason||(en?'Choose a delivery route to check COD.':'COD ရနိုင်မှုကို စစ်ရန် ပို့ဆောင်ရေး / မြို့နယ် ရွေးပါ။')};
}
export function renderCodWarnings({cart,town,step,locale='my',serverBlocked=false,cartNotice,paymentNotice,codCard}){
 const s=codState(cart,town,locale,serverBlocked),visible=!!cart.length&&!!s.reason;
 for(const [node,show] of [[cartNotice,visible&&step!==2],[paymentNotice,visible&&step===2]]){
  if(!node)continue;node.hidden=!show;node.textContent='';
  if(show&&node.ownerDocument?.createElement){
   const d=node.ownerDocument,heading=d.createElement('strong'),body=d.createElement('span'),tip=d.createElement('span');
   heading.className='shop-cod-warning-title';heading.textContent=locale==='en'?'Prepayment required':'ငွေကြိုလွှဲရန် လိုအပ်ပါသည်';
   body.className='shop-cod-warning-reason';body.textContent=s.reason;
   tip.className='shop-cod-warning-tip';tip.textContent=s.instruction;
   node.append(heading,body,tip);
  }else if(show)node.textContent=s.reason+' '+s.instruction;
 }
 if(codCard){
  // Before delivery selection, do not claim COD is unsupported for an unknown town.
  // On payment step, unresolved delivery also blocks COD.
  const disabled=!!cart.length&&(s.productBlocked||s.deliveryBlocked||s.serverBlocked||step===2&&!s.allowed);
  codCard.setAttribute('aria-disabled',String(disabled));
  codCard.classList.toggle('shop-cod-disabled',disabled);
  codCard.style.opacity=disabled?'0.48':'1';
  codCard.title=disabled?s.cardReason:'';
  if(disabled&&paymentNotice&&!paymentNotice.hidden)codCard.setAttribute('aria-describedby',paymentNotice.id);
  else codCard.removeAttribute('aria-describedby');
 }
 return s;
}
