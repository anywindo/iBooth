import { supabase } from '../utils/supabase.js';
import { isElectron } from './platform.js';

export const DEFAULT_DASH_API_URL = 'https://dash.ibooth.arwndoprtma.space';

export function getDashApiUrl() {
  return (import.meta.env.VITE_DASH_API_URL || DEFAULT_DASH_API_URL).replace(/\/+$/, '');
}

async function callDashApi(apiPath, { method = 'GET', body } = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    const err = new Error('Sesi akun tenant belum aktif. Silakan login terlebih dahulu.');
    err.code = 'MISSING_TOKEN';
    throw err;
  }

  let result;
  if (isElectron() && window.electronAPI?.kiosk?.apiRequest) {
    result = await window.electronAPI.kiosk.apiRequest({
      baseUrl: getDashApiUrl(),
      path: apiPath,
      method,
      token: session.access_token,
      body,
    });
  } else {
    const res = await fetch(`${getDashApiUrl()}${apiPath}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    result = { ok: res.ok, status: res.status, data };
  }

  if (!result.ok) {
    const err = new Error(result.data?.error || `Permintaan ke iBooth Dash gagal (${result.status})`);
    err.code = result.data?.code;
    err.status = result.status;
    throw err;
  }

  return result.data;
}

export function registerKioskDevice({ deviceId, deviceName, paperCapacity }) {
  return callDashApi('/api/devices/register', {
    method: 'POST',
    body: { deviceId, deviceName, paperCapacity },
  });
}

export function sendKioskHeartbeat({ deviceId, cameraStatus, printerStatus, printCount, paperCapacity }) {
  return callDashApi('/api/devices/heartbeat', {
    method: 'POST',
    body: { deviceId, cameraStatus, printerStatus, printCount, paperCapacity },
  });
}

export function createKioskQris({ deviceId, transactionType, amountIdr }) {
  const body = { deviceId };
  if (transactionType) body.transactionType = transactionType;
  if (amountIdr != null) body.amountIdr = amountIdr;
  return callDashApi('/api/qris/create', {
    method: 'POST',
    body,
  });
}

export function fetchKioskQrisStatus({ transactionId, orderId }) {
  const params = new URLSearchParams();
  if (transactionId) params.set('transactionId', transactionId);
  if (orderId) params.set('orderId', orderId);
  return callDashApi(`/api/qris/status?${params.toString()}`, { method: 'GET' });
}

export function acknowledgeKioskCommand({ commandId, deviceId }) {
  return callDashApi(`/api/devices/commands/${encodeURIComponent(commandId)}/ack`, {
    method: 'POST',
    body: { deviceId },
  });
}

export function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}
