import { verifyAdminAuth } from './orders.js';
import { pilotRead } from '../../lib/m810-live-pilot.mjs';

export const onRequest = context => pilotRead(context,{verifyAdmin:verifyAdminAuth});
