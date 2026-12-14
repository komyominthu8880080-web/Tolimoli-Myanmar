// Accept only amounts independently verified by trusted server policy.
export function calculateVerifiedTotal({subtotal,promotion=0,vip=0,points=0,delivery=0}) {
  for(const amount of [subtotal,promotion,vip,points,delivery]){
    if(!Number.isSafeInteger(amount)||amount<0) throw new Error('Invalid verified amount');
  }
  const discount=promotion+vip+points;
  if(!Number.isSafeInteger(discount)||discount>subtotal) throw new Error('Invalid combined discount');
  const total=subtotal-discount+delivery;
  if(!Number.isSafeInteger(total)) throw new Error('Invalid total');
  return {subtotal,discount,deliveryFee:delivery,total};
}
