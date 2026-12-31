import { waybillFields } from './m810-waybill-raster.mjs';
const fields = {
  customer: 160, address: 900, phone: 40, phone2: 12, township: 110, payment: 90, paymentMethod: 90,
  status: 110, deliveryService: 100, deliveryType: 100, busGateDetails: 160,
  busGate: 160, busLineName: 120, stationPhone: 40, voucherNo: 100,
};
export function projectPrintable(row,id) {
  if (!row || typeof row!=='object' || Array.isArray(row) || row.id!==id) return null;
  if (!row.status || !row.customer || !row.address || !row.phone || !/^[0-9၀-၉+ ().-]{8,25}$/u.test(row.phone)) return null;
  if(row.phone2!==undefined&&row.phone2!==''&&(typeof row.phone2!=='string'||!/^09[0-9]{7,10}$/.test(row.phone2))) return null;
  const out={id};
  if(row.displayId!==undefined&&row.displayId!==id){
    if(typeof row.displayId!=='string'||!/^ORD-\d{8}-\d{4,9}$/.test(row.displayId))return null;
    out.displayId=row.displayId;
  }
  if(row.trackingNumber!==undefined&&row.trackingNumber!==''){
    if(typeof row.trackingNumber!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(row.trackingNumber))return null;
    out.trackingNumber=row.trackingNumber;
  }
  if(Number.isSafeInteger(row.serverVerifiedAt)&&row.serverVerifiedAt>=946684800000&&row.serverVerifiedAt<4102444800000)out.serverVerifiedAt=row.serverVerifiedAt;
  for (const [f,max] of Object.entries(fields)) {
    if (row[f]===undefined || row[f]===null || row[f]==='') continue;
    if (typeof row[f]!=='string' || row[f].length>max) return null;
    out[f]=row[f];
  }
  const total=typeof row.total==='number' ? row.total
    : typeof row.total==='string' && /^\d{1,15}$/u.test(row.total.trim()) ? Number(row.total) : NaN;
  if (!Number.isSafeInteger(total) || total<0) return null;
  out.total=total;
  try { waybillFields(out); } catch { return null; }
  return out;
}
