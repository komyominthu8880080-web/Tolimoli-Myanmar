// Pure transaction planner. No network or database writes.
export function planStockReservation(products, items) {
  if (!products || !Array.isArray(items) || !items.length) throw new Error('Invalid reservation');
  const entries = Object.entries(products).filter(([,p])=>p);
  const remaining = new Map();
  for (const item of items) {
    const qty = Number(item?.qty);
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 999) throw new Error('Invalid quantity');
    const matches = entries.filter(([,p])=>String(p.id)===String(item.id));
    if (matches.length !== 1) throw new Error('Unverified product');
    const [key,p] = matches[0];
    if (p.stock == null || p.stock === '') continue;
    const stock = remaining.has(key) ? remaining.get(key) : Number(p.stock);
    if (!Number.isSafeInteger(stock) || stock < qty) throw new Error('Insufficient or invalid stock');
    remaining.set(key,stock-qty);
  }
  return Object.fromEntries(remaining);
}
