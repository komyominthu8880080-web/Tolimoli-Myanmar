import { planStockReservation } from './stock-reservation.js';

// Pure QA prototype: prepare an entire next snapshot for a conditional write.
// Never invoke against production until migration and contention tests pass.
export function planAtomicOrder(snapshot, order) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new Error('Invalid snapshot');
  if (typeof order?.id !== 'string' || !order.id.trim() || /[.#$\[\]\/\\%\u0000-\u001f\u007f]/u.test(order.id) || ['__proto__','constructor','prototype'].includes(order.id)) throw new Error('Invalid order ID');
  if (Object.hasOwn(snapshot.shop_orders || {},order.id)) throw new Error('Duplicate order');
  const stock = planStockReservation(snapshot.shop_products,order.items);
  const next = structuredClone(snapshot);
  next.shop_orders ??= {};
  Object.defineProperty(next.shop_orders,order.id,{value:structuredClone(order),enumerable:true,writable:true,configurable:true});
  for(const [key,value] of Object.entries(stock)) next.shop_products[key].stock=value;
  return next;
}
