import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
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
      setAuthError(t('settingsTabs.tenantPayment.turnstileRequired'));
      return;
    }

    setAuthBusy(true);
    const token = captchaToken;
    setCaptchaToken(null);

    const res = await login({ email, password, captchaToken: token });
    if (!res.success) {
      resetCaptcha();
      setAuthError(res.error || t('settingsTabs.tenantPayment.loginFailed'));
      setAuthBusy(false);
      return;
    }

    await setRememberMe(rememberMe, email);

    const reg = await registerDevice({ customName });
    if (reg.ok) {
      showToast(t('settingsTabs.tenantPayment.loginAndRegisterSuccess'), 'success');
    } else {
      showToast(reg.error || t('settingsTabs.tenantPayment.loginSuccessRegisterFailed'), 'warning');
    }
    setPassword('');
    setAuthBusy(false);
  };

  const handleTenantLogout = async () => {
    await resetLocalBindingOnLogout();
    await logout();
    showToast(t('settingsTabs.tenantPayment.logoutSuccess'), 'info');
  };

  return (
    <HigSettingsPane>
      <HigSettingsHeader icon={<QrCode size={20} />} title={t('settingsTabs.paymentTitle')} />

      <HigSettingsSection
        title={t('settingsTabs.tenantPayment.operationalSectionTitle')}
        footer={t('settingsTabs.tenantPayment.operationalSectionFooter')}
      >
        <HigSettingsRow label={t('settingsTabs.tenantPayment.paidKioskMode')}>
          <HigSwitch
            checked={kioskModeEnabled}
            disabled={isSyncing}
            onChange={async (checked) => {
              const res = await setKioskModeEnabled(checked);
              if (!res.ok) {
                showToast(res.error || t('settingsTabs.tenantPayment.paidKioskError'), 'error');
              } else {
                if (setKioskSettings) {
                  setKioskSettings({ ...kioskSettings, paymentEnabled: checked });
                }
                showToast(
                  checked
                    ? t('settingsTabs.tenantPayment.paidKioskEnabled')
                    : t('settingsTabs.tenantPayment.paidKioskDisabled'),
                  'success'
                );
              }
            }}
          />
        </HigSettingsRow>

        <HigSettingsRow label={t('settingsTabs.tenantPayment.deviceIdLabel')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <code style={{ fontSize: '12px', opacity: 0.85, padding: '3px 8px', borderRadius: '6px' }}>{deviceId || '...'}</code>
            <Button
              type="button"
              variant="secondary"
              className="icon-only"
              aria-label="Copy Device ID"
              title="Copy Device ID"
              onClick={handleCopyDeviceId}
            >
              {copiedDeviceId ? <Check size={14} /> : <Copy size={14} />}
            </Button>
          </div>
        </HigSettingsRow>

        <HigSettingsRow label={t('settingsTabs.tenantPayment.deviceNameLabel')} htmlFor="kiosk-device-name">
          <div className="hig-row-control--compact">
            <Input
              id="kiosk-device-name"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={t('settingsTabs.tenantPayment.deviceNamePlaceholder')}
            />
          </div>
        </HigSettingsRow>

        {setKioskSettings && (
          <HigSettingsRow label={t('settingsTabs.tenantPayment.qrisInstructionLabel')} htmlFor="kiosk-payment-subtitle" stacked>
            <Input
              id="kiosk-payment-subtitle"
              type="text"
              value={kioskSettings?.paymentSubtitle ?? ''}
              onChange={(e) => setKioskSettings({ ...kioskSettings, paymentSubtitle: e.target.value })}
              placeholder={t('settingsTabs.tenantPayment.qrisInstructionPlaceholder')}
            />
          </HigSettingsRow>
        )}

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
                  if (res) showToast(t('settingsTabs.tenantPayment.heartbeatSuccess'), 'success');
                }}
              >
                <RefreshCw size={14} />
                <span>{t('settingsTabs.tenantPayment.testHeartbeat')}</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={isSyncing}
                onClick={async () => {
                  const res = await registerDevice({ customName });
                  if (res.ok) showToast(t('settingsTabs.tenantPayment.deviceSynced'), 'success');
                  else showToast(res.error, 'error');
                }}
              >
                <Link2 size={14} />
                <span>
                  {kioskUuid
                    ? t('settingsTabs.tenantPayment.updateDevice')
                    : t('settingsTabs.tenantPayment.registerDevice')}
                </span>
              </Button>
            </div>
          </HigSettingsRow>
        )}
      </HigSettingsSection>

      <HigSettingsSection title={t('settingsTabs.tenantPayment.statusSectionTitle')}>
        <HigSettingsRow label={t('settingsTabs.tenantPayment.connectionStatusLabel')}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '999px',
                background: maintenanceMode ? '#d97706' : kioskUuid ? '#16a34a' : 'var(--line-strong)',
                flexShrink: 0,
              }}
            />
            <span style={{ fontWeight: 600, color: 'var(--text-h)' }}>
              {kioskUuid
                ? t('settingsTabs.tenantPayment.statusConnected')
                : t('settingsTabs.tenantPayment.statusUnregistered')}
            </span>
            {maintenanceMode && (
              <span style={{ fontWeight: 600, color: '#d97706' }}>
                · {t('settingsTabs.tenantPayment.maintenanceBadge')}
              </span>
            )}
          </div>
        </HigSettingsRow>

        <HigSettingsRow label={t('settingsTabs.tenantPayment.licenseLabel')}>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              textTransform: 'capitalize',
              color: licenseStatus === 'active' ? '#16a34a' : 'var(--danger)',
            }}
          >
            {licenseStatus}
          </span>
        </HigSettingsRow>

        <HigSettingsRow label={t('settingsTabs.tenantPayment.merchantLabel')}>
          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-h)' }}>
            {merchantName || '-'}
          </span>
        </HigSettingsRow>

        <HigSettingsRow label={t('settingsTabs.tenantPayment.sessionPriceLabel')}>
          <span style={{ fontSize: '13px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--text-h)' }}>
            {formatRupiah(defaultPriceIdr)}
          </span>
        </HigSettingsRow>

        <HigSettingsRow
          label={t('settingsTabs.tenantPayment.printCounterLabel')}
          description={t('settingsTabs.tenantPayment.printCounterDesc')}
        >
          <span style={{ fontSize: '13px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--text-h)' }}>
            {t('settingsTabs.tenantPayment.sheetsUnit', { count: printCount })}
          </span>
        </HigSettingsRow>
      </HigSettingsSection>

      <HigSettingsSection
        title={t('settingsTabs.tenantPayment.tenantSectionTitle')}
        footer={t('settingsTabs.tenantPayment.tenantSectionFooter')}
      >
        {!isTenantLoggedIn ? (
          <form onSubmit={handleTenantLogin} style={{ width: '100%' }}>
            <HigSettingsRow label={t('settingsTabs.tenantPayment.tenantEmailLabel')} htmlFor="tenant-email">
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

            <HigSettingsRow label={t('settingsTabs.tenantPayment.passwordLabel')} htmlFor="tenant-password">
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
              label={t('settingsTabs.tenantPayment.rememberMeLabel')}
              description={t('settingsTabs.tenantPayment.rememberMeDesc')}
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
                  {t('settingsTabs.tenantPayment.signInGoogle')}
                </Button>
                <Button type="submit" variant="primary" disabled={authBusy}>
                  {authBusy
                    ? t('settingsTabs.tenantPayment.connecting')
                    : t('settingsTabs.tenantPayment.signInAndConnect')}
                </Button>
              </div>
            </HigSettingsRow>
          </form>
        ) : (
          <>
            <HigSettingsRow label={t('settingsTabs.tenantPayment.activeAccountLabel')}>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>{user.email}</div>
            </HigSettingsRow>
            <HigSettingsRow>
              <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
                <Button type="button" variant="danger" onClick={handleTenantLogout}>
                  <LogOut size={14} />
                  <span>{t('settingsTabs.tenantPayment.logoutTenant')}</span>
                </Button>
              </div>
            </HigSettingsRow>
          </>
        )}
      </HigSettingsSection>
    </HigSettingsPane>
  );
}
