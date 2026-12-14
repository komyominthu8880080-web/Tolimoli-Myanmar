import { planAtomicOrder } from './atomic-order-plan.js';

// QA-only adapter contract. read() returns {snapshot, version};
// compareAndSwap() returns true on commit, false on version conflict.
// Transport errors propagate: never retry an ambiguous write automatically.
export async function commitQaOrder(adapter, order, maxAttempts = 3) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) throw new Error('Invalid retry limit');
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const {snapshot, version} = await adapter.read();
    if (typeof version !== 'string' || !version) throw new Error('Missing transaction version');
    const next = planAtomicOrder(snapshot, order);
    const committed = await adapter.compareAndSwap(version, next);
    if (committed === true) return {committed:true, orderId:order.id};
    if (committed !== false) throw new Error('Unknown transaction outcome');
  }
  throw new Error('Transaction contention');
}
