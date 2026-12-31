// Exact two approved application origins. Never infer from hostname suffix.
export const SHOP_ORIGIN='https://www.tolimolimyanmar.com';
export const ADMIN_ORIGIN='https://admin.tolimolimyanmar.com';
export const isAdminOrigin=origin=>origin===SHOP_ORIGIN||origin===ADMIN_ORIGIN;
