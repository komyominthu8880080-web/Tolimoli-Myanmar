// Pure policy prototype. Identity, member and config must be server-verified.
export function verifyMemberBenefits({identity,member,config,subtotal,useWallet=false}) {
 if(!Number.isSafeInteger(subtotal)||subtotal<0||typeof useWallet!=='boolean')throw new Error('Invalid benefit context');
 if(!identity||typeof identity.uid!=='string'||!identity.uid||!member||member.ownerUid!==identity.uid)throw new Error('Member ownership required');
 if(config?.enabled!==true||member.disabled===true)throw new Error('Member benefits unavailable');
 const tier=String(member.tier||'').trim().toLowerCase();
 const defaults={silver:2,gold:3,platinum:5};
 if(!Object.hasOwn(defaults,tier))throw new Error('Unknown member tier');
 const pct=Number(config[tier+'Pct']??defaults[tier]);
 if(!Number.isFinite(pct)||pct<0||pct>100)throw new Error('Invalid member percentage');
 const vip=Math.round(subtotal*(pct/100));
 const balance=member.wallet??0;
 if(!Number.isSafeInteger(balance)||balance<0)throw new Error('Invalid wallet balance');
 return {vip,walletDebit:useWallet?Math.min(balance,subtotal-vip):0,freeDelivery:member.freeDelivery===true};
}
