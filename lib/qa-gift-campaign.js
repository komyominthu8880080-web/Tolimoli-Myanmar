// QA policy: inputs must be independently verified by the server.
export function eligibleGiftCampaign({config,netSubtotal,paidItemCount,hasPromo}) {
 if(!Number.isSafeInteger(netSubtotal)||netSubtotal<0||!Number.isSafeInteger(paidItemCount)||paidItemCount<0||typeof hasPromo!=='boolean')throw new Error('Invalid campaign context');
 if(config?.enabled!==true||!paidItemCount||(hasPromo&&config.allowWithPromo!==true))return [];
 const min=Number(config.minSpend??50000),tier2=Number(config.tier2MinSpend??0);
 if(!Number.isSafeInteger(min)||min<1||!Number.isSafeInteger(tier2)||tier2<0)throw new Error('Invalid campaign thresholds');
 if(netSubtotal<min)return [];
 const gifts=Object.values(config.gifts??{});
 return gifts.filter(g=>g&&(Number(g.tier??1)===1||(tier2>0&&netSubtotal>=tier2&&Number(g.tier)===2)));
}
