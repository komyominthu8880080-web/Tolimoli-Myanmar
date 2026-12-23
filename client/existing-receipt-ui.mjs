// Reuse the actual voucher modal and controls. No legacy receipt renderer
// (which interpolates customer fields as HTML and auto-downloads), or share.
export function installReceiptUi({target,doc,client,clipboard=target.navigator?.clipboard,onNotice}){
 if(target?.location?.origin!=='https://www.tolimolimyanmar.com'||!doc||!client?.receipt)return null;
 let current=null,generation=0;
 const by=id=>doc.getElementById(id),fmt=n=>n.toLocaleString('en-US')+' Ks';
 const add=(p,tag,t,cls)=>{const e=doc.createElement(tag);e.textContent=String(t??'');if(cls)e.className=cls;p.append(e);return e;};
 async function show(expectedOrderId){
  const seq=++generation;current=null;const r=await client.receipt();if(seq!==generation)throw Error("receipt_identity_changed");if(!r||r.orderId!==expectedOrderId||!Number.isSafeInteger(r.total))throw Error('receipt_unconfirmed');
  const modal=by('tlmReceiptModal'),items=by('tlmRcptItems');if(!modal||!items)throw Error('receipt_ui_unavailable');
  items.replaceChildren();for(const t of [r.customer,r.phone,r.address,r.township,r.payment+' / '+r.paymentState,r.status?'လက်ရှိအော်ဒါအခြေအနေ: '+r.status:'',Number.isSafeInteger(r.currentTotal)&&r.currentTotal!==r.total?'လက်ရှိစုစုပေါင်း: '+fmt(r.currentTotal):'',r.busGate].filter(Boolean))add(items,'div',t);
  for(const item of r.items){const row=add(items,'div','','tlm-rcpt-row');add(row,'span',item.name+' '+item.color+' × '+item.qty);add(row,'b',fmt(item.price*item.qty));}
  for(const [k,v] of [['Subtotal',r.subtotal],['Discount',r.discount],['Wallet',r.walletUsed]]){const row=add(items,'div','','tlm-rcpt-row');add(row,'span',k);add(row,'b',fmt(v));}
  by('tlmRcptId').textContent=r.orderId;by('tlmRcptDeli').textContent=fmt(r.deliveryFee);by('tlmRcptTotal').textContent=fmt(r.total);current=r;modal.classList.add('open');return r;
 }
 target.tlmCopyOrderId=async()=>{if(!current)return false;await clipboard.writeText(current.orderId);return true;};
 target.tlmSaveReceiptNow=async()=>{
  if(!current)return false;const r=current;await doc.fonts?.ready;const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');
  const lines=['TOLIMOLI MYANMAR','Order: '+r.orderId,r.customer,r.phone,r.address,r.township,r.payment+' / '+r.paymentState,...r.items.map(i=>i.name+' '+i.color+' × '+i.qty+' — '+fmt(i.price*i.qty)),'Subtotal: '+fmt(r.subtotal),'Discount: '+fmt(r.discount),'Wallet: '+fmt(r.walletUsed),'Delivery: '+fmt(r.deliveryFee),'Original total: '+fmt(r.total),r.status?'Current order status: '+r.status:'',Number.isSafeInteger(r.currentTotal)&&r.currentTotal!==r.total?'Current total: '+fmt(r.currentTotal):''].filter(Boolean);
  canvas.width=800;ctx.font='20px sans-serif';const wrapped=[];for(const line of lines){let s='';for(const ch of String(line??'')){if(ctx.measureText(s+ch).width>740&&s){wrapped.push(s);s=ch;}else s+=ch;}wrapped.push(s);}
  canvas.height=60+wrapped.length*38;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#111';ctx.font='20px sans-serif';wrapped.forEach((s,i)=>ctx.fillText(s,30,42+i*38));const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('voucher_save_unconfirmed');const url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='Tolimoli-'+r.orderId+'.png';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
 };
 // Legacy original public hook must not recalculate, infer or auto-send.
 target.tlmShowOrderReceipt=()=>{onNotice?.('အတည်ပြုအော်ဒါပြေစာကိုသာ ပြသနိုင်ပါသည်။');return false;};
 function clear(){++generation;current=null;by("tlmReceiptModal")?.classList.remove("open");by("tlmRcptItems")?.replaceChildren();for(const id of ["tlmRcptId","tlmRcptDeli","tlmRcptTotal"])if(by(id))by(id).textContent="";}
 return {show,clear};
}
