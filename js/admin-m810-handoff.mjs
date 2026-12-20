// Imported only by the paired Android app, on an explicit Print tap.
import { renderWaybillRaster, waybillFields } from './m810-waybill-raster.mjs?v=20261220m810b';

const fields = [
  'id', 'customer', 'customerName', 'name', 'buyerName', 'fullName', 'address', 'phone',
  'total', 'payment', 'paymentMethod', 'status', 'township', 'deliveryService',
  'deliveryType', 'busGateDetails', 'busGate', 'busLineName', 'stationPhone', 'voucherNo'
];
const PNG = 'data:image/png;base64,';
const validTicket = /^[a-z0-9-]{20,64}$/u;

export function activeOrderFromDashboard(win = window, doc = document) {
  let signedIn = false;
  try {
    signedIn = typeof win.getAdminToken === 'function' ? Boolean(win.getAdminToken()) :
      Boolean(win.sessionStorage.getItem('admin_auth_token') || win.sessionStorage.getItem('tlm_admin_token'));
  } catch (_) { return null; }
  if (!signedIn || !doc.getElementById('adminModal')?.classList.contains('active') ||
      !doc.getElementById('adminOrderDetailModal')?.classList.contains('active')) return null;
  return win.currentActiveOrderForDetail ?? null;
}

function snapshot(order) {
  return Object.freeze(Object.fromEntries(fields.map((field) => [field, order[field]])));
}

async function artwork(order, doc = document) {
  const partial = await renderWaybillRaster(order, { widthDots: 512, maxHeightDots: 672 }, doc);
  const canvas = doc.createElement('canvas');
  canvas.width = 512;
  canvas.height = 720;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(partial, 0, 24);
  return canvas.toDataURL('image/png');
}

export function createHandoff({ activeOrder, render = artwork }) {
  let pending;
  function current(ticket) {
    if (!pending || ticket !== pending.ticket) return null;
    const order = activeOrder();
    try {
      if (order !== pending.order ||
          JSON.stringify(waybillFields(snapshot(order))) !== pending.fingerprint) return null;
    } catch (_) { return null; }
    return pending;
  }
  function begin(ticket) {
    pending = undefined;
    if (typeof ticket !== 'string' || !validTicket.test(ticket)) return 'invalid-job';
    const order = activeOrder();
    if (!order) return 'order-required';
    let copy, fingerprint;
    try {
      copy = snapshot(order);
      fingerprint = JSON.stringify(waybillFields(copy));
    } catch (_) { return 'order-not-printable'; }
    const job = { ticket, order, fingerprint, state: 'waiting' };
    pending = job;
    void Promise.resolve().then(() => render(copy)).then((image) => {
      if (current(ticket) !== job) return;
      if (typeof image !== 'string' || !image.startsWith(PNG) || image.length > 196000) {
        job.state = 'raster-error';
        return;
      }
      job.image = image;
      job.state = 'ready';
    }).catch(() => { if (current(ticket) === job) job.state = 'raster-error'; });
    return 'waiting';
  }
  function take(ticket) {
    const job = current(ticket);
    if (!job) {
      if (pending?.ticket === ticket) pending = undefined;
      return { ticket, state: 'order-changed' };
    }
    if (job.state !== 'waiting') pending = undefined; // never send a label twice from one request.
    return job.state === 'ready' ? { ticket, state: 'ready', id: job.order.id, image: job.image } :
      { ticket, state: job.state };
  }
  function cancel(ticket) { if (pending?.ticket === ticket) pending = undefined; }
  return Object.freeze({ begin, take, cancel });
}

export const handoff = createHandoff({ activeOrder: () => activeOrderFromDashboard() });
