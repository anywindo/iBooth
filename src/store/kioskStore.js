import { create } from 'zustand';
import { isElectron } from '../core/platform.js';
import {
  acknowledgeKioskCommand,
  registerKioskDevice,
  sendKioskHeartbeat,
} from '../core/kioskApi.js';
import { useAuthStore } from './authStore.js';
import { useStore } from '../core/useStore.js';
import notifSound from '../assets/notif.mp3';

const processedCommandIds = new Set();

function playNotifTone() {
  try {
    const audio = new Audio(notifSound);
    audio.volume = 0.7;
    audio.play().catch(() => {});
  } catch {
    // Ignore audio playback errors
  }
}

export const useKioskStore = create((set, get) => ({
  initialized: false,
  deviceId: '',
  deviceName: 'iBooth Kiosk',
  kioskModeEnabled: false,
  kioskUuid: null,
  tenantId: null,
  merchantName: '',
  defaultPriceIdr: 25000,
  licenseStatus: 'active',
  licenseExpiresAt: null,
  maintenanceMode: false,
  maintenanceMessage: null,
  printCount: 0,
  paperCapacity: 0,
  cameraStatus: 'unknown',
  printerStatus: 'unknown',
  lastHeartbeatAt: null,
  syncError: null,
  isSyncing: false,
  freeSessionCredits: 0,
  authorizedBoothPass: null,
  rememberMe: true,
  rememberedEmail: '',

  initKiosk: async () => {
    if (!isElectron() || !window.electronAPI?.kiosk?.getState) {
      set({ initialized: true });
      return;
    }

    try {
      const diskState = await window.electronAPI.kiosk.getState();
      set({
        initialized: true,
        deviceId: diskState.deviceId || '',
        deviceName: diskState.deviceName || 'iBooth Kiosk',
        kioskModeEnabled: Boolean(diskState.kioskModeEnabled),
        kioskUuid: diskState.kioskUuid || null,
        tenantId: diskState.tenantId || null,
        merchantName: diskState.merchantName || '',
        defaultPriceIdr: Number(diskState.defaultPriceIdr) || 25000,
        printCount: Number(diskState.printCount) || 0,
        paperCapacity: Number(diskState.paperCapacity) || 0,
        rememberMe: diskState.rememberMe !== false,
        rememberedEmail: diskState.rememberedEmail || '',
      });
    } catch (err) {
      console.warn('[KioskStore] Failed to initialize kiosk state:', err);
      set({ initialized: true });
    }
  },

  persistPartial: async (partial) => {
    set(partial);
    if (isElectron() && window.electronAPI?.kiosk?.saveState) {
      await window.electronAPI.kiosk.saveState(partial).catch(() => {});
    }
  },

  probeHardwareStatuses: async () => {
    let cameraStatus = 'unknown';
    try {
      if (navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        cameraStatus = videoInputs.length > 0 ? 'ready' : 'missing';
      }
    } catch {
      cameraStatus = 'error';
    }

    let printerStatus = 'manual';
    try {
      const ps = useStore.getState().printerSettings;
      if (ps?.enabled && ps?.deviceName && window.electronAPI?.print?.getPrinters) {
        const printers = await window.electronAPI.print.getPrinters();
        const found = printers.some((p) => p.name === ps.deviceName);
        printerStatus = found ? 'ready' : 'offline';
      }
    } catch {
      printerStatus = 'error';
    }

    set({ cameraStatus, printerStatus });
    return { cameraStatus, printerStatus };
  },

  registerDevice: async ({ customName } = {}) => {
    if (!isElectron()) return { ok: false, error: 'Hanya tersedia di aplikasi desktop.' };
    if (!get().initialized) {
      await get().initKiosk();
    }

    const { deviceId, deviceName, paperCapacity } = get();
    const targetName = (customName ?? deviceName ?? 'iBooth Kiosk').trim() || 'iBooth Kiosk';

    set({ isSyncing: true, syncError: null });
    try {
      const res = await registerKioskDevice({
        deviceId,
        deviceName: targetName,
        paperCapacity,
      });

      const device = res.device;
      const tenant = res.tenant;

      const persisted = {
        kioskUuid: device.id,
        tenantId: tenant.id,
        deviceName: device.device_name,
        merchantName: tenant.merchant_name,
        defaultPriceIdr: tenant.default_price_idr,
        printCount: device.print_count,
        paperCapacity: device.paper_capacity,
      };

      set({
        ...persisted,
        licenseStatus: device.license_status,
        licenseExpiresAt: device.license_expires_at,
        maintenanceMode: Boolean(device.maintenance_mode),
        maintenanceMessage: device.maintenance_message || null,
        lastHeartbeatAt: new Date().toISOString(),
        syncError: null,
        isSyncing: false,
      });

      if (window.electronAPI?.kiosk?.saveState) {
        await window.electronAPI.kiosk.saveState(persisted);
      }

      return { ok: true, device, tenant };
    } catch (err) {
      const msg = err?.message || 'Gagal mendaftarkan perangkat ke iBooth Dash.';
      set({ isSyncing: false, syncError: msg });
      return { ok: false, error: msg, code: err?.code };
    }
  },

  setKioskModeEnabled: async (enabled) => {
    const next = Boolean(enabled);
    if (next) {
      const user = useAuthStore.getState().user;
      if (!user || user.id === 'local') {
        return { ok: false, error: 'Silakan login akun penyewa terlebih dahulu.' };
      }
      if (!get().kioskUuid) {
        const reg = await get().registerDevice();
        if (!reg.ok) return reg;
      }
    }

    await get().persistPartial({ kioskModeEnabled: next });
    if (next) {
      get().sendHeartbeat().catch(() => {});
    }
    return { ok: true };
  },

  sendHeartbeat: async () => {
    if (!isElectron() || !get().deviceId) return null;
    const user = useAuthStore.getState().user;
    if (!user || user.id === 'local') return null;

    set({ isSyncing: true });
    try {
      const { cameraStatus, printerStatus } = await get().probeHardwareStatuses();
      const { deviceId, printCount, paperCapacity } = get();
      const res = await sendKioskHeartbeat({
        deviceId,
        cameraStatus,
        printerStatus,
        printCount,
        paperCapacity,
      });

      const persisted = {
        kioskUuid: res.kioskUuid || get().kioskUuid,
        merchantName: res.merchantName || get().merchantName,
        defaultPriceIdr: Number(res.defaultPriceIdr) || get().defaultPriceIdr,
      };

      set({
        ...persisted,
        licenseStatus: res.licenseStatus,
        licenseExpiresAt: res.licenseExpiresAt,
        maintenanceMode: Boolean(res.maintenanceMode),
        maintenanceMessage: res.maintenanceMessage || null,
        lastHeartbeatAt: new Date().toISOString(),
        syncError: null,
        isSyncing: false,
      });

      if (window.electronAPI?.kiosk?.saveState) {
        await window.electronAPI.kiosk.saveState(persisted);
      }

      if (Array.isArray(res.pendingCommands)) {
        for (const cmd of res.pendingCommands) {
          await get().handleIncomingCommand(cmd);
        }
      }

      return res;
    } catch (err) {
      const msg = err?.message || 'Heartbeat gagal';
      if (err?.code === 'DEVICE_NOT_REGISTERED' || err?.code === 'DEVICE_TENANT_MISMATCH') {
        await get().persistPartial({ kioskUuid: null });
      }
      set({ isSyncing: false, syncError: msg });
      return null;
    }
  },

  recordPrintJob: async (copies = 1) => {
    if (!isElectron() || !window.electronAPI?.kiosk?.incrementPrintCount) return;
    try {
      const updated = await window.electronAPI.kiosk.incrementPrintCount(copies);
      set({ printCount: Number(updated.printCount) || 0 });
      if (get().kioskModeEnabled) {
        get().sendHeartbeat().catch(() => {});
      }
    } catch (err) {
      console.warn('[KioskStore] Failed to record print job:', err);
    }
  },

  applyRealtimeDeviceUpdate: (row) => {
    if (!row || typeof row !== 'object') return;
    const persisted = {
      deviceName: row.device_name ?? get().deviceName,
      printCount: Number.isInteger(row.print_count) ? row.print_count : get().printCount,
      paperCapacity: Number.isInteger(row.paper_capacity) ? row.paper_capacity : get().paperCapacity,
    };

    set({
      ...persisted,
      licenseStatus: row.license_status ?? get().licenseStatus,
      licenseExpiresAt: row.license_expires_at ?? null,
      maintenanceMode: Boolean(row.maintenance_mode),
      maintenanceMessage: row.maintenance_message || null,
    });

    if (isElectron() && window.electronAPI?.kiosk?.saveState) {
      window.electronAPI.kiosk.saveState(persisted).catch(() => {});
    }
  },

  applyRealtimeDeviceUnbind: async () => {
    set({
      syncError: 'Perangkat telah dilepas (unbind) dari dashboard pemilik.',
    });
    await get().persistPartial({ kioskUuid: null });
  },

  handleIncomingCommand: async (cmd) => {
    if (!cmd?.id || processedCommandIds.has(cmd.id)) return;
    processedCommandIds.add(cmd.id);

    const deviceId = get().deviceId;

    if (cmd.command_type === 'grant_free_session') {
      if (deviceId) {
        acknowledgeKioskCommand({ commandId: cmd.id, deviceId }).catch((err) => {
          console.warn('[KioskStore] Failed to ack command:', err?.message || err);
        });
      }
      set((state) => ({ freeSessionCredits: state.freeSessionCredits + 1 }));
      playNotifTone();
      useStore.getState().showToast('1 Sesi Gratis diberikan oleh operator!', 'success');
    } else if (cmd.command_type === 'force_logout') {
      // Ignore stale force_logout commands older than 10 minutes
      if (cmd.created_at && Date.now() - new Date(cmd.created_at).getTime() > 10 * 60 * 1000) {
        if (deviceId) {
          acknowledgeKioskCommand({ commandId: cmd.id, deviceId }).catch(() => {});
        }
        return;
      }

      // MUST await ack BEFORE logout() revokes the Supabase JWT
      if (deviceId) {
        await acknowledgeKioskCommand({ commandId: cmd.id, deviceId }).catch((err) => {
          console.warn('[KioskStore] Failed to ack force_logout:', err?.message || err);
        });
      }
      set({
        authorizedBoothPass: null,
        freeSessionCredits: 0,
        syncError: 'Sesi dikeluarkan jarak jauh (Force Logout) dari Dashboard.',
      });
      await get().persistPartial({ kioskUuid: null, tenantId: null });
      await useAuthStore.getState().logout();
    }
  },

  setRememberMe: async (enabled, email = null) => {
    const nextEnabled = Boolean(enabled);
    const partial = {
      rememberMe: nextEnabled,
      ...(nextEnabled && typeof email === 'string'
        ? { rememberedEmail: email.trim() }
        : !nextEnabled
          ? { rememberedEmail: '' }
          : {}),
    };
    await get().persistPartial(partial);
  },

  grantBoothPass: ({ id, templateId, type }) => {
    set({
      authorizedBoothPass: {
        id,
        templateId,
        type,
        grantedAt: Date.now(),
      },
    });
  },

  consumeFreeSessionForTemplate: (templateId) => {
    const credits = get().freeSessionCredits;
    if (credits <= 0) return false;
    set({
      freeSessionCredits: credits - 1,
      authorizedBoothPass: {
        id: `free-${Date.now()}`,
        templateId,
        type: 'free',
        grantedAt: Date.now(),
      },
    });
    return true;
  },

  hasValidBoothPass: (templateId) => {
    if (!isElectron() || !get().kioskModeEnabled) return true;
    const pass = get().authorizedBoothPass;
    if (!pass) return false;
    if (templateId && pass.templateId && pass.templateId !== templateId) {
      return false;
    }
    return true;
  },

  clearBoothPass: () => {
    set({ authorizedBoothPass: null });
  },

  resetLocalBindingOnLogout: async () => {
    set({
      authorizedBoothPass: null,
      freeSessionCredits: 0,
      syncError: null,
      licenseStatus: 'active',
      maintenanceMode: false,
      maintenanceMessage: null,
    });
    await get().persistPartial({
      kioskUuid: null,
      tenantId: null,
      merchantName: '',
    });
  },
}));
