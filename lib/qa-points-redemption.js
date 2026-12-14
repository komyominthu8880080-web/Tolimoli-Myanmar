// QA policy: all records and redemption rate must come from trusted server reads.
export function planPointsRedemption(member,identity,points,rate,remainingSubtotal) {
 if(!identity?.uid||typeof identity.uid!=='string'||member?.ownerUid!==identity.uid||member.disabled===true)throw new Error('Member ownership required');
 for(const n of [member.points,points,remainingSubtotal])if(!Number.isSafeInteger(n)||n<0)throw new Error('Invalid points context');
 if(!Number.isSafeInteger(rate)||rate<1||points>member.points)throw new Error('Invalid redemption');
 const discount=points*rate;
 if(!Number.isSafeInteger(discount)||discount>remainingSubtotal)throw new Error('Redemption exceeds subtotal');
 return {member:{...member,points:member.points-points},discount};
}
