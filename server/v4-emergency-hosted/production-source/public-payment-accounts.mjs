// Public merchant destinations already declared in the incumbent site's
// PAYMENT_ACCOUNTS. This is not a credential or an instruction to transfer.
// No Telegram, admin, image-host or Firebase secrets are included.
const declared={
 kpay:{title:'KBZPay',name:'Ma Win Win Myint',account:'09768124433',qr:'/kpay-qr.webp',sha:'896b3e2c381f09550d81dd9ad70ee50f5658a310557ad946c455e09fb4cba677'},
 wave:{title:'WavePay',name:'Nu Nu Htwe',account:'09768124433',qr:'/wave-qr.webp',sha:'619b14d8a446fd81abffd0b51d127556fb2419eda81e82963b0be1cda2f04fcc'},
 cbpay:{title:'CB Pay',name:'U MYO MIN THU',account:'09421334455',qr:'/cbpay-qr.webp',sha:'a5756b5ce8500c20bef2a08d06949347b42b1747fe6b4d5490ee521eecda7b9a'},
 ayapay:{title:'AYA Pay',name:'MYO MIN THU',account:'09421334455',qr:'/ayapay-qr.webp',sha:'7e9fe506163d279a17947df89adb9ab38f6f94d01a06108198f463e6ea6fec55'},
 uabpay:{title:'UAB Pay',name:'Myo Min Thu',account:'09444744493',qr:'/uabpay-qr.webp',sha:'ad8eff74629f2d21a9fdd151a55e98c1153deb0a4ff5ec56028c61de88c653f1'}
};
export const legacyAccounts=Object.freeze(Object.fromEntries(Object.entries(declared).map(([k,v])=>[k,Object.freeze(v)])));
export function projectLegacyPaymentAccounts(bot){
 if(!bot||typeof bot!=='object')return {kind:'missing'};
 const fields=['kpayPhone','kpayName','wavePhone','waveName'];
 if(fields.every(k=>bot[k]===undefined))return {kind:'missing'};
 const pairs=[['kpayPhone',declared.kpay.account],['kpayName',declared.kpay.name],['wavePhone',declared.wave.account],['waveName',declared.wave.name]];
 // Never substitute stale hard-coded destinations when the current merchant
 // settings disagree. Review before a public payment method is enabled.
 if(pairs.some(([k,v])=>typeof bot[k]!=='string'||bot[k].trim()!==v))return {kind:'review'};
 return {kind:'verified_legacy_match',body:{version:1,accounts:structuredClone(declared)}};
}
export function validatedPublicPayments(doc){
 if(!doc||doc.version!==1||Object.keys(doc).length!==2||!doc.accounts||Object.keys(doc.accounts).length!==Object.keys(declared).length)return null;
 const out={};
 for(const [k,d] of Object.entries(declared)){
  const row=doc.accounts[k];if(!row||Object.keys(row).length!==Object.keys(d).length||Object.entries(d).some(([name,v])=>row[name]!==v))return null;
  out[k]={title:d.title,name:d.name,account:d.account,qr:d.qr};
 }
 return out;
}
