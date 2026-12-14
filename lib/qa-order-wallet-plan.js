import {planAtomicOrder} from './atomic-order-plan.js';
import {planWalletDebit} from './qa-wallet-debit.js';
// QA prototype: debit must be calculated by trusted server policy, not request data.
export function planQaOrderWithWallet(snapshot,order,{identity,memberKey,debit}) {
 if(typeof memberKey!=='string'||!Object.hasOwn(snapshot.members||{},memberKey))throw new Error('Unknown member');
 if(order.ownerUid!==identity?.uid)throw new Error('Order ownership required');
 const member=planWalletDebit(snapshot.members[memberKey],identity,debit);
 const next=planAtomicOrder(snapshot,order);
 next.members[memberKey]=member;
 return next;
}
