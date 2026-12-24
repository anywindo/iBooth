import React, { useEffect, useRef, useState } from 'react';
import { Copy, Check, QrCode, RefreshCw, LogOut, Link2 } from 'lucide-react';
import { Turnstile } from '@marsidev/react-turnstile';
import { HigSettingsPane, HigSettingsHeader, HigSettingsSection, HigSettingsRow, HigSwitch } from '../ui/HigSettings.jsx';
import { Input } from '../ui/Input';
import { Button } from '../Button';
import { useAuthStore } from '../../store/authStore.js';
import { useKioskStore } from '../../store/kioskStore.js';
import { useStore } from '../../core/useStore.js';
import { formatRupiah } from '../../core/kioskApi.js';

export function KioskTenantSettings() {
  const user = useAuthStore((s) => s.user);
  const login = useAuthStore((s) => s.login);
  const logout = useAuthStore((s) => s.logout);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const showToast = useStore((s) => s.showToast);
  const kioskSettings = useStore((s) => s.kioskSettings);
  const setKioskSettings = useStore((s) => s.setKioskSettings);

  const deviceId = useKioskStore((s) => s.deviceId);
  const deviceName = useKioskStore((s) => s.deviceName);
  const kioskModeEnabled = useKioskStore((s) => s.kioskModeEnabled);
  const kioskUuid = useKioskStore((s) => s.kioskUuid);
  const merchantName = useKioskStore((s) => s.merchantName);
  const defaultPriceIdr = useKioskStore((s) => s.defaultPriceIdr);
  const licenseStatus = useKioskStore((s) => s.licenseStatus);
  const maintenanceMode = useKioskStore((s) => s.maintenanceMode);
  const printCount = useKioskStore((s) => s.printCount);
  const syncError = useKioskStore((s) => s.syncError);
  const isSyncing = useKioskStore((s) => s.isSyncing);
  const initKiosk = useKioskStore((s) => s.initKiosk);
  const registerDevice = useKioskStore((s) => s.registerDevice);
  const setKioskModeEnabled = useKioskStore((s) => s.setKioskModeEnabled);
  const sendHeartbeat = useKioskStore((s) => s.sendHeartbeat);
  const resetLocalBindingOnLogout = useKioskStore((s) => s.resetLocalBindingOnLogout);
  const rememberMe = useKioskStore((s) => s.rememberMe);
  const rememberedEmail = useKioskStore((s) => s.rememberedEmail);
  const setRememberMe = useKioskStore((s) => s.setRememberMe);

  const [customName, setCustomName] = useState(deviceName || '');
  const [copiedDeviceId, setCopiedDeviceId] = useState(false);

  const [email, setEmail] = useState(rememberedEmail || '');
  const [password, setPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const turnstileRef = useRef(null);

  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
  const isTenantLoggedIn = Boolean(user && user.id !== 'local');

  useEffect(() => {
    initKiosk();
  }, [initKiosk]);

  useEffect(() => {
    if (deviceName) setCustomName(deviceName);
  }, [deviceName]);

  useEffect(() => {
    if (rememberMe && rememberedEmail && !email) {
      setEmail(rememberedEmail);
    }
  }, [rememberMe, rememberedEmail, email]);

  const resetCaptcha = () => {
    setCaptchaToken(null);
    turnstileRef.current?.reset();
  };

  const handleCopyDeviceId = async () => {
    if (!deviceId) return;
    await navigator.clipboard.writeText(deviceId);
    setCopiedDeviceId(true);
    setTimeout(() => setCopiedDeviceId(false), 1800);
  };

  const handleTenantLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (turnstileSiteKey && !captchaToken) {
      setAuthError('Silakan selesaikan verifikasi Turnstile terlebih dahulu.');
      return;
    }

    setAuthBusy(true);
    const token = captchaToken;
    setCaptchaToken(null);

    const res = await login({ email, password, captchaToken: token });
    if (!res.success) {
      resetCaptcha();
      setAuthError(res.error || 'Login gagal');
      setAuthBusy(false);
      return;
    }

    await setRememberMe(rememberMe, email);

    const reg = await registerDevice({ customName });
    if (reg.ok) {
      showToast('Akun tenant & perangkat berhasil terhubung!', 'success');
    } else {
      showToast(reg.error || 'Login berhasil, tetapi registrasi perangkat gagal.', 'warning');
    }
    setPassword('');
    setAuthBusy(false);
  };

  const handleTenantLogout = async () => {
    await resetLocalBindingOnLogout();
    await logout();
    showToast('Akun penyewa dikeluarkan. Silakan login dengan akun baru.', 'info');
  };

  return (
    <HigSettingsPane>
      <HigSettingsHeader icon={<QrCode size={20} />} title="Pembayaran QRIS (iBooth Dash)" />

      <HigSettingsSection
        title="Mode Operasional Kiosk"
        footer="Jika aktif, pelanggan wajib membayar QRIS dinamis melalui iBooth Dash sebelum sesi kamera dimulai."
      >
        <HigSettingsRow label="Mode Kiosk Berbayar (QRIS)">
          <HigSwitch
            checked={kioskModeEnabled}
            disabled={isSyncing}
            onChange={async (checked) => {
              const res = await setKioskModeEnabled(checked);
              if (!res.ok) {
                showToast(res.error || 'Gagal mengubah mode kiosk', 'error');
              } else {
                if (setKioskSettings) {
                  setKioskSettings({ ...kioskSettings, paymentEnabled: checked });
                }
                showToast(
                  checked ? 'Mode Kiosk Berbayar diaktifkan.' : 'Mode Kiosk Berbayar dimatikan.',
                  'success'
                );
              }
            }}
          />
        </HigSettingsRow>

        <HigSettingsRow label="Device ID Mesin">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <code style={{ fontSize: '12px', opacity: 0.85 }}>{deviceId || '...'}</code>
            <Button type="button" variant="secondary" onClick={handleCopyDeviceId}>
              {copiedDeviceId ? <Check size={14} /> : <Copy size={14} />}
            </Button>
          </div>
        </HigSettingsRow>

        <HigSettingsRow label="Nama Perangkat" htmlFor="kiosk-device-name">
          <div className="hig-row-control--compact">
            <Input
              id="kiosk-device-name"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Booth 1 - Mall"
            />
          </div>
        </HigSettingsRow>

        {setKioskSettings && (
          <HigSettingsRow label="Teks Instruksi QRIS" htmlFor="kiosk-payment-subtitle" stacked>
            <Input
              id="kiosk-payment-subtitle"
              type="text"
              value={kioskSettings?.paymentSubtitle ?? ''}
              onChange={(e) => setKioskSettings({ ...kioskSettings, paymentSubtitle: e.target.value })}
              placeholder="Scan menggunakan GoPay, OVO, DANA, ShopeePay, atau mobile banking berlogo QRIS."
            />
          </HigSettingsRow>
        )}

        <HigSettingsRow label="Status & Harga Aktif">
          <div style={{ fontSize: '13px', textAlign: 'right' }}>
            <div>
              <strong>{kioskUuid ? 'Terhubung' : 'Belum Terdaftar'}</strong> • Lisensi:{' '}
              <strong>{licenseStatus}</strong>
              {maintenanceMode ? ' • Maintenance' : ''}
            </div>
            <div style={{ opacity: 0.72, fontSize: '12px' }}>
              {merchantName || '-'} • {formatRupiah(defaultPriceIdr)} • Cetak lokal: {printCount}
            </div>
          </div>
        </HigSettingsRow>

        {syncError && (
          <HigSettingsRow stacked>
            <div className="status-banner error">{syncError}</div>
          </HigSettingsRow>
        )}

        {isTenantLoggedIn && (
          <HigSettingsRow>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
              <Button
                type="button"
                variant="secondary"
                disabled={isSyncing}
                onClick={async () => {
                  const res = await sendHeartbeat();
                  if (res) showToast('Heartbeat & sinkronisasi berhasil.', 'success');
                }}
              >
                <RefreshCw size={14} />
                <span>Tes Heartbeat</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={isSyncing}
                onClick={async () => {
                  const res = await registerDevice({ customName });
                  if (res.ok) showToast('Perangkat tersinkron ke tenant.', 'success');
                  else showToast(res.error, 'error');
                }}
              >
                <Link2 size={14} />
                <span>{kioskUuid ? 'Perbarui Perangkat' : 'Daftarkan Mesin'}</span>
              </Button>
            </div>
          </HigSettingsRow>
        )}
      </HigSettingsSection>

      <HigSettingsSection
        title="Akun Penyewa (Tenant)"
        footer="Untuk pindah kepemilikan sewa, lakukan Unbind di dashboard pemilik lama lalu logout di sini."
      >
        {!isTenantLoggedIn ? (
          <form onSubmit={handleTenantLogin} style={{ width: '100%' }}>
            <HigSettingsRow label="Email Tenant" htmlFor="tenant-email">
              <div className="hig-row-control--compact">
                <Input
                  id="tenant-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@studio.com"
                />
              </div>
            </HigSettingsRow>

            <HigSettingsRow label="Password" htmlFor="tenant-password">
              <div className="hig-row-control--compact">
                <Input
                  id="tenant-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </HigSettingsRow>

            <HigSettingsRow
              label="Ingat Saya (Remember Me)"
              description="Simpan sesi terenkripsi & email tenant saat aplikasi ditutup"
            >
              <HigSwitch
                checked={rememberMe}
                onChange={(checked) => setRememberMe(checked, checked ? email : '')}
              />
            </HigSettingsRow>

            {turnstileSiteKey && (
              <HigSettingsRow stacked>
                <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <Turnstile
                    ref={turnstileRef}
                    siteKey={turnstileSiteKey}
                    onSuccess={(token) => {
                      setCaptchaToken(token);
                      setAuthError('');
                    }}
                    onExpire={() => resetCaptcha()}
                    onError={() => setCaptchaToken(null)}
                    options={{ theme: 'auto', refreshExpired: 'auto' }}
                  />
                </div>
              </HigSettingsRow>
            )}

            {authError && (
              <HigSettingsRow stacked>
                <div className="status-banner error">{authError}</div>
              </HigSettingsRow>
            )}

            <HigSettingsRow>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%', flexWrap: 'wrap' }}>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={authBusy}
                  onClick={async () => {
                    const res = await signInWithGoogle();
                    if (!res.success) showToast(res.error, 'error');
                  }}
                >
                  Login dengan Google
                </Button>
                <Button type="submit" variant="primary" disabled={authBusy}>
                  {authBusy ? 'Menghubungkan...' : 'Login & Hubungkan Mesin'}
                </Button>
              </div>
            </HigSettingsRow>
          </form>
        ) : (
          <>
            <HigSettingsRow label="Akun Aktif">
              <div style={{ fontSize: '13px', fontWeight: 600 }}>{user.email}</div>
            </HigSettingsRow>
            <HigSettingsRow>
              <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
                <Button type="button" variant="danger" onClick={handleTenantLogout}>
                  <LogOut size={14} />
                  <span>Logout Akun Penyewa</span>
                </Button>
              </div>
            </HigSettingsRow>
          </>
        )}
      </HigSettingsSection>
    </HigSettingsPane>
  );
}
