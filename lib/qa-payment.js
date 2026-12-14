// QA only. A submitted reference or slip is not proof of settlement.
export function planQaPayment({method,reference,slipUrl,orderId,claims}) {
 if(!['COD','KBZPay','WavePay','CB Pay','AYA Pay','UAB Pay','Banking'].includes(method)||typeof orderId!=='string'||!orderId)throw new Error('Invalid payment context');
 if(method==='COD')return {paymentStatus:'unpaid',claimKey:null};
 if(typeof slipUrl!=='string'||!slipUrl)throw new Error('Missing payment evidence');
 const url=new URL(slipUrl);
 if(url.protocol!=='https:'||url.username||url.password)throw new Error('Invalid evidence URL');
 if(typeof reference!=='string')throw new Error('Invalid reference');
 const normalized=reference.trim().toUpperCase();
 if(!normalized)return {paymentStatus:'pending_review',claimKey:null};
 if(!/^[A-Z0-9-]{1,128}$/.test(normalized))throw new Error('Invalid reference');
 const claimKey=method.replaceAll(' ','_')+':'+normalized;
 if(Object.hasOwn(claims||{},claimKey))throw new Error('Reference already claimed');
 return {paymentStatus:'pending_review',claimKey};
}
