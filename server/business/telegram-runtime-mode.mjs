// TEMPORARY reviewed installer envelope in the existing Worker variable.
// Strictly preserve the currently approved minimal, private Order-only mode.
// No additional binding, auto chat, new token, destination or payload mode.
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const manifestKeys=['ownerUid','sourceSha','reviewedCommit','backupSha','bookmarkSha','day','schemaSha','expectedReceipts'];
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const invalid=()=>({mode:null,orderPresentationInstallPolicy:null});
export function decodeTelegramRuntimeMode(value){
 if(typeof value!=='string'||!value||value.length>8192)return invalid();
 // Plain-string mode is still interpreted by the original exact provider
 // and dispatch allow-lists; this helper does not authorize it.
 if(!value.startsWith('{'))return {mode:value,orderPresentationInstallPolicy:null};
 try{
  const envelope=JSON.parse(value),m=envelope?.orderPresentationInstallPolicy,p=m?.installPacket;
  if(!exact(envelope,['mode','orderPresentationInstallPolicy'])||envelope.mode!=='existing-live-bots-order-auto'||!exact(m,['installPacket','installDigest'])||!exact(p,manifestKeys)||typeof p.ownerUid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(p.ownerUid)||!hex(p.sourceSha,64)||!hex(p.reviewedCommit,40)||!hex(p.backupSha,64)||!hex(p.bookmarkSha,64)||!hex(p.schemaSha,64)||!hex(m.installDigest,64)||typeof p.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.day)||!Number.isSafeInteger(p.expectedReceipts)||p.expectedReceipts<0||p.expectedReceipts>1000)return invalid();
  return {mode:'existing-live-bots-order-auto',orderPresentationInstallPolicy:m};
 }catch{return invalid();}
}
