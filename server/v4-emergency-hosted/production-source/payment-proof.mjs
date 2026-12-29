// Private, bounded payment evidence. Upload is part of the order receipt INSERT,
// not a separate write, and is never evidence of an actual bank transfer.
export const MAX_PROOF_BYTES=700*1024;
const mimes=['image/png','image/jpeg','image/webp'];
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
export async function validateProof(payment,proof){
 if(payment==='COD'){if(proof!==undefined)throw Error('unexpected_payment_proof');return null;}
 if(!proof||Object.keys(proof).length!==3||!mimes.includes(proof.mime)||typeof proof.data!=='string'||typeof proof.reference!=='string'||!/^([A-Za-z0-9_-]{1,100})?$/.test(proof.reference))throw Error('payment_proof_required');
 if(proof.data.length>Math.ceil(MAX_PROOF_BYTES/3)*4||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(proof.data))throw Error('payment_proof_invalid');
 const raw=atob(proof.data),b=Uint8Array.from(raw,x=>x.charCodeAt(0));
 if(b.length<12||b.length>MAX_PROOF_BYTES||btoa(raw)!==proof.data)throw Error('payment_proof_invalid');
 const png=b[0]===137&&String.fromCharCode(...b.slice(1,4))==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10;
 const jpeg=b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217;
 const webp=String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
 if(!({ 'image/png':png,'image/jpeg':jpeg,'image/webp':webp }[proof.mime]))throw Error('payment_proof_invalid');
 return {mime:proof.mime,reference:proof.reference.toUpperCase(),digest:hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b))),size:b.length,data:proof.data};
}
export function proofMetadata(p){if(!p)return null;const {data,...meta}=p;return meta;}
