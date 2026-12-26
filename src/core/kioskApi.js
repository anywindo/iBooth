import { supabase } from '../utils/supabase.js';
import { isElectron } from './platform.js';

export const DEFAULT_DASH_API_URL = 'https://dash.ibooth.arwndoprtma.space';

export function getDashApiUrl() {
  return (import.meta.env.VITE_DASH_API_URL || DEFAULT_DASH_API_URL).replace(/\/+$/, '');
}

async function executeDashRequest(apiPath, { method = 'GET', body, token }) {
  if (isElectron() && window.electronAPI?.kiosk?.apiRequest) {
    return window.electronAPI.kiosk.apiRequest({
      baseUrl: getDashApiUrl(),
      path: apiPath,
      method,
      token,
      body,
    });
  }

  const res = await fetch(`${getDashApiUrl()}${apiPath}`, {
    method,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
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

  let result = await executeDashRequest(apiPath, {
    method,
    body,
    token: session.access_token,
  });

  if (!result.ok && result.status === 401) {
    const { data: refreshed } = await supabase.auth.refreshSession().catch(() => ({ data: null }));
    if (refreshed?.session?.access_token && refreshed.session.access_token !== session.access_token) {
      result = await executeDashRequest(apiPath, {
        method,
        body,
        token: refreshed.session.access_token,
      });
    }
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

export function sendKioskHeartbeat({
  deviceId,
  cameraStatus,
  printerStatus,
  printCount,
  paperCapacity,
  appVersion,
  osPlatform,
  diskFreeMb,
  uptimeSeconds,
  printerName,
  hardwareConfig,
}) {
  const body = { deviceId, cameraStatus, printerStatus, printCount, paperCapacity };
  if (appVersion) body.appVersion = appVersion;
  if (osPlatform) body.osPlatform = osPlatform;
  if (typeof diskFreeMb === 'number') body.diskFreeMb = diskFreeMb;
  if (typeof uptimeSeconds === 'number') body.uptimeSeconds = uptimeSeconds;
  if (printerName) body.printerName = printerName;
  if (hardwareConfig && typeof hardwareConfig === 'object') {
    body.hardwareConfig = hardwareConfig;
  }
  return callDashApi('/api/devices/heartbeat', {
    method: 'POST',
    body,
  });
}

export function createKioskQris({ deviceId, transactionType, amountIdr, voucherCode }) {
  const body = { deviceId };
  if (transactionType) body.transactionType = transactionType;
  if (amountIdr != null) body.amountIdr = amountIdr;
  if (voucherCode) body.voucherCode = voucherCode;
  return callDashApi('/api/qris/create', {
    method: 'POST',
    body,
  });
}

export function redeemKioskVoucher({ deviceId, code, dryRun = false }) {
  return callDashApi('/api/vouchers/redeem', {
    method: 'POST',
    body: { deviceId, code, dryRun },
  });
}

export function fetchKioskQrisStatus({ transactionId, orderId }) {
  const params = new URLSearchParams();
  if (transactionId) params.set('transactionId', transactionId);
  if (orderId) params.set('orderId', orderId);
  return callDashApi(`/api/qris/status?${params.toString()}`, { method: 'GET' });
}

export function fetchKioskCommand({ commandId, deviceId }) {
  const params = new URLSearchParams();
  if (deviceId) params.set('deviceId', deviceId);
  return callDashApi(
    `/api/devices/commands/${encodeURIComponent(commandId)}?${params.toString()}`,
    { method: 'GET' }
  );
}

export function acknowledgeKioskCommand({ commandId, deviceId }) {
  return callDashApi(`/api/devices/commands/${encodeURIComponent(commandId)}/ack`, {
    method: 'POST',
    body: { deviceId },
  });
}

export function reportSharedOutput(payload) {
  return callDashApi('/api/devices/shared-outputs', {
    method: 'POST',
    body: payload,
  });
}

export function fetchKioskManagedTemplates({ deviceId }) {
  const params = new URLSearchParams();
  if (deviceId) params.set('deviceId', deviceId);
  return callDashApi(`/api/devices/templates?${params.toString()}`, { method: 'GET' });
}

export function upsertKioskTemplate({ deviceId, template, localId, clientUpdatedAt }) {
  return callDashApi('/api/devices/templates', {
    method: 'POST',
    body: {
      deviceId,
      template,
      localId,
      clientUpdatedAt,
    },
  });
}

export function deleteKioskTemplate({ deviceId, templateId }) {
  const params = new URLSearchParams();
  if (deviceId) params.set('deviceId', deviceId);
  return callDashApi(
    `/api/devices/templates/${encodeURIComponent(templateId)}?${params.toString()}`,
    { method: 'DELETE' }
  );
}

export function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}
