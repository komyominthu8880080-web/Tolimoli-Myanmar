// QA normalized tariff policy. Tariffs and eligibility must be server-verified.
export function verifyQaDeliveryFee({tariffs,townshipId,serviceId,freeDelivery=false,deliveryDiscount=0}) {
 if(typeof townshipId!=='string'||!townshipId||typeof serviceId!=='string'||!serviceId||typeof freeDelivery!=='boolean'||!Number.isSafeInteger(deliveryDiscount)||deliveryDiscount<0)throw new Error('Invalid delivery context');
 if(!Array.isArray(tariffs))throw new Error('Invalid tariffs');
 const matches=tariffs.filter(t=>t?.townshipId===townshipId&&t.serviceId===serviceId&&t.enabled===true);
 if(matches.length!==1)throw new Error('Unavailable or ambiguous delivery service');
 const fee=matches[0].fee;
 if(!Number.isSafeInteger(fee)||fee<0)throw new Error('Invalid tariff');
 return {baseFee:fee,deliveryFee:freeDelivery?0:Math.max(0,fee-deliveryDiscount)};
}
