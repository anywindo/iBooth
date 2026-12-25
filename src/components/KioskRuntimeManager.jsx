import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, ShieldAlert, Wrench } from 'lucide-react';
import { isElectron } from '../core/platform.js';
import { supabase } from '../utils/supabase.js';
import { useAuthStore } from '../store/authStore.js';
import { useKioskStore } from '../store/kioskStore.js';
import { useStore } from '../core/useStore.js';

const HEARTBEAT_INTERVAL_MS = 30_000;
const SETTINGS_SYNC_DEBOUNCE_MS = 800;

export function KioskRuntimeManager() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const initialized = useKioskStore((s) => s.initialized);
  const kioskModeEnabled = useKioskStore((s) => s.kioskModeEnabled);
  const kioskUuid = useKioskStore((s) => s.kioskUuid);
  const licenseStatus = useKioskStore((s) => s.licenseStatus);
  const maintenanceMode = useKioskStore((s) => s.maintenanceMode);
  const maintenanceMessage = useKioskStore((s) => s.maintenanceMessage);
  const syncError = useKioskStore((s) => s.syncError);
  const initKiosk = useKioskStore((s) => s.initKiosk);
  const sendHeartbeat = useKioskStore((s) => s.sendHeartbeat);
  const applyRealtimeDeviceUpdate = useKioskStore((s) => s.applyRealtimeDeviceUpdate);
  const applyRealtimeDeviceUnbind = useKioskStore((s) => s.applyRealtimeDeviceUnbind);
  const handleIncomingCommand = useKioskStore((s) => s.handleIncomingCommand);

  const isTenantLoggedIn = Boolean(user && user.id !== 'local');

  useEffect(() => {
    if (!isElectron()) return;
    initKiosk();
  }, [initKiosk]);

  useEffect(() => {
    if (!isElectron() || !initialized || !isTenantLoggedIn || !kioskUuid) {
      return;
    }

    sendHeartbeat();
    const timer = setInterval(() => {
      sendHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [initialized, kioskUuid, isTenantLoggedIn, sendHeartbeat]);

  // Push local hardware/export setting changes to Dash right away instead of waiting for the next interval
  useEffect(() => {
    if (!isElectron() || !initialized || !isTenantLoggedIn || !kioskUuid) {
      return undefined;
    }

    let debounceTimer = null;
    const unsubscribe = useStore.subscribe((state, prev) => {
      if (
        state.printerSettings === prev.printerSettings &&
        state.cameraSettings === prev.cameraSettings &&
        state.exportSettings === prev.exportSettings
      ) {
        return;
      }
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        useKioskStore.getState().sendHeartbeat().catch(() => {});
      }, SETTINGS_SYNC_DEBOUNCE_MS);
    });

    return () => {
      clearTimeout(debounceTimer);
      unsubscribe();
    };
  }, [initialized, isTenantLoggedIn, kioskUuid]);

  useEffect(() => {
    if (!isElectron() || !initialized || !isTenantLoggedIn || !kioskUuid) {
      return;
    }

    const deviceChannel = supabase
      .channel(`kiosk-device-sync:${kioskUuid}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'kiosk_devices',
          filter: `id=eq.${kioskUuid}`,
        },
        (payload) => {
          useKioskStore.getState().applyRealtimeDeviceUpdate(payload.new);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'kiosk_devices',
          filter: `id=eq.${kioskUuid}`,
        },
        () => {
          useKioskStore.getState().applyRealtimeDeviceUnbind();
        }
      )
      .subscribe();

    const commandChannel = supabase
      .channel(`kiosk-cmd-sync:${kioskUuid}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'device_commands',
          filter: `device_id=eq.${kioskUuid}`,
        },
        (payload) => {
          useKioskStore.getState().handleIncomingCommand(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(deviceChannel);
      supabase.removeChannel(commandChannel);
    };
  }, [initialized, isTenantLoggedIn, kioskUuid]);

  if (!isElectron() || !initialized || (!kioskModeEnabled && !kioskUuid)) {
    return null;
  }

  // Never block the PIN-protected operator settings page
  if (location.pathname.startsWith('/profile')) {
    return null;
  }

  let lockInfo = null;
  if (kioskModeEnabled && !isTenantLoggedIn) {
    lockInfo = {
      icon: Lock,
      title: 'Sesi Tenant Belum Aktif',
      subtitle: syncError || 'Hubungi operator untuk login akun penyewa di Pengaturan.',
    };
  } else if (kioskModeEnabled && !kioskUuid) {
    lockInfo = {
      icon: ShieldAlert,
      title: 'Perangkat Belum Terdaftar',
      subtitle: syncError || 'Buka Pengaturan Operator untuk mendaftarkan mesin ini ke tenant.',
    };
  } else if (kioskUuid && licenseStatus !== 'active') {
    lockInfo = {
      icon: ShieldAlert,
      title: `Lisensi Perangkat ${String(licenseStatus).toUpperCase()}`,
      subtitle: 'Silakan perbarui status lisensi mesin ini melalui iBooth Dash.',
    };
  } else if (kioskUuid && maintenanceMode) {
    lockInfo = {
      icon: Wrench,
      title: 'Mesin Sedang Maintenance',
      subtitle:
        maintenanceMessage ||
        'Mesin photobooth sedang dalam pemeliharaan sementara. Mohon tunggu sebentar.',
    };
  }

  if (!lockInfo) return null;

  const Icon = lockInfo.icon;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        background: 'rgba(10, 10, 14, 0.94)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px',
        color: '#ffffff',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: '72px',
          height: '72px',
          borderRadius: '20px',
          background: 'rgba(255, 255, 255, 0.08)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '20px',
        }}
      >
        <Icon size={34} />
      </div>

      <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 10px' }}>
        {lockInfo.title}
      </h1>
      <p
        style={{
          maxWidth: '460px',
          fontSize: '15px',
          lineHeight: 1.5,
          color: 'rgba(255, 255, 255, 0.72)',
          margin: '0 0 28px',
        }}
      >
        {lockInfo.subtitle}
      </p>

      <button
        type="button"
        onClick={() => navigate('/profile?tab=printer&sub=payment')}
        style={{
          padding: '10px 18px',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          background: 'rgba(255, 255, 255, 0.06)',
          color: 'rgba(255, 255, 255, 0.85)',
          fontSize: '13px',
          fontWeight: 600,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <Lock size={14} />
        <span>Pengaturan Operator (PIN)</span>
      </button>
    </div>
  );
}
