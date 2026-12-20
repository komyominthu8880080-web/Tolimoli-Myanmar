import { verifyAdminAuth } from './orders.js';
import { dailyRead } from '../../lib/m810-daily.mjs';
export const onRequest = context => dailyRead(context,{verifyAdmin:verifyAdminAuth});
