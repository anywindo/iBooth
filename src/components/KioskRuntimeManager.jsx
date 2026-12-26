import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { isElectron } from '../core/platform.js';
import { supabase } from '../utils/supabase.js';
import { useAuthStore } from '../store/authStore.js';
import { KIOSK_GO_HOME_EVENT, useKioskStore } from '../store/kioskStore.js';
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
  const refreshScheduleLock = useKioskStore((s) => s.refreshScheduleLock);
  const markRemoteCommandCancelled = useKioskStore((s) => s.markRemoteCommandCancelled);

  const isTenantLoggedIn = Boolean(user && user.id !== 'local');

  useEffect(() => {
    if (!isElectron()) return;
    initKiosk();
  }, [initKiosk]);

  useEffect(() => {
    const goHome = () => navigate('/', { replace: true });
    window.addEventListener(KIOSK_GO_HOME_EVENT, goHome);
    return () => window.removeEventListener(KIOSK_GO_HOME_EVENT, goHome);
  }, [navigate]);

  useEffect(() => {
    if (!isElectron() || !initialized || !isTenantLoggedIn || !kioskUuid) {
      return;
    }

    sendHeartbeat();
    refreshScheduleLock();
    const timer = setInterval(() => {
      sendHeartbeat();
      refreshScheduleLock();
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [initialized, kioskUuid, isTenantLoggedIn, sendHeartbeat, refreshScheduleLock]);

  // Push local hardware/export setting changes to Dash right away instead of waiting for the next interval
  useEffect(() => {
    if (!isElectron() || !initialized || !isTenantLoggedIn || !kioskUuid) {
      return undefined;
    }

    let debounceTimer = null;
    const unsubscribe = useStore.subscribe((state, prev) => {
      const brandingChanged =
        state.kioskSettings?.welcomeEnabled !== prev.kioskSettings?.welcomeEnabled ||
        state.kioskSettings?.welcomeTitle !== prev.kioskSettings?.welcomeTitle ||
        state.kioskSettings?.welcomeSubtitle !== prev.kioskSettings?.welcomeSubtitle ||
        state.kioskSettings?.welcomeButtonText !== prev.kioskSettings?.welcomeButtonText ||
        state.kioskSettings?.welcomeLogoUrl !== prev.kioskSettings?.welcomeLogoUrl ||
        state.kioskSettings?.welcomeBackgroundType !== prev.kioskSettings?.welcomeBackgroundType ||
        state.kioskSettings?.welcomeBackgroundColor !== prev.kioskSettings?.welcomeBackgroundColor ||
        state.kioskSettings?.welcomeBackgroundImage !== prev.kioskSettings?.welcomeBackgroundImage ||
        state.kioskSettings?.welcomeAccentColor !== prev.kioskSettings?.welcomeAccentColor ||
        state.kioskSettings?.welcomeTextColor !== prev.kioskSettings?.welcomeTextColor ||
        state.kioskSettings?.welcomeOverlayOpacity !== prev.kioskSettings?.welcomeOverlayOpacity ||
        state.kioskSettings?.mainUiBrandName !== prev.kioskSettings?.mainUiBrandName ||
        state.kioskSettings?.mainUiTheme !== prev.kioskSettings?.mainUiTheme ||
        state.kioskSettings?.mainUiLogoUrl !== prev.kioskSettings?.mainUiLogoUrl ||
        state.kioskSettings?.mainUiAccentColor !== prev.kioskSettings?.mainUiAccentColor;
      if (
        state.printerSettings === prev.printerSettings &&
        state.cameraSettings === prev.cameraSettings &&
        state.exportSettings === prev.exportSettings &&
        !brandingChanged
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
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'device_commands',
          filter: `device_id=eq.${kioskUuid}`,
        },
        (payload) => {
          if (payload.new?.status === 'expired') {
            useKioskStore.getState().markRemoteCommandCancelled(payload.new.id);
          }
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
      title: 'Sesi Tenant Belum Aktif',
      subtitle: syncError || 'Hubungi operator untuk login akun penyewa di Pengaturan.',
    };
  } else if (kioskModeEnabled && !kioskUuid) {
    lockInfo = {
      title: 'Perangkat Belum Terdaftar',
      subtitle: syncError || 'Buka Pengaturan Operator untuk mendaftarkan mesin ini ke tenant.',
    };
  } else if (kioskUuid && licenseStatus !== 'active') {
    lockInfo = {
      title: `Lisensi Perangkat ${String(licenseStatus).toUpperCase()}`,
      subtitle: 'Silakan perbarui status lisensi mesin ini melalui iBooth Dash.',
    };
  } else if (kioskUuid && maintenanceMode) {
    lockInfo = {
      title: 'Mesin Sedang Maintenance',
      subtitle:
        maintenanceMessage ||
        'Mesin photobooth sedang dalam pemeliharaan sementara. Mohon tunggu sebentar.',
    };
  }

  if (!lockInfo) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        background: 'rgba(10, 10, 14, 0.96)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px',
        color: '#ffffff',
        textAlign: 'center',
      }}
    >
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
