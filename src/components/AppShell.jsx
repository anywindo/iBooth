import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, useNavigationType } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useStore, getFirstKioskGate } from '../core/useStore';
import { useKioskStore } from '../store/kioskStore';
import { Sun, Moon, RefreshCcw, Languages, HelpCircle, Clock, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { useTutorialStore, getTutorialStageForPath } from '../store/tutorialStore';
import defaultLogo from '../assets/ibootlogo-cb.png';
import whiteLogo from '../assets/ibootlogo-cw.png';
import iconLogo from '../assets/favicon.png';
import { isElectron, getPlatform } from '../core/platform.js';
import packageJson from '../../package.json';
import Dialog from './Dialog.jsx';
import { Button } from './Button.jsx';

let furthestHistoryIndex = null;

export function AppShell({ title, subtitle, actions, rightActions, menu, statusBar, statusBarRight, statusLabel = 'Clear', children, showBackButton = false, onBack, onLogoClick, onNavigateAttempt, hideAuthButton = false, hideAppearance = false, hideTutorial = false, hideBrandDivider = false }) {
  const user = useAuthStore(state => state.user);
  const logout = useAuthStore(state => state.logout);
  const kioskModeEnabled = useKioskStore((s) => s.kioskModeEnabled);
  const isLockedKiosk = isElectron() && kioskModeEnabled;
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showSyncDialog, setShowSyncDialog] = useState(false);
  const isKioskActive = useStore((state) => state.isKioskActive);
  const setIsKioskActive = useStore((state) => state.setIsKioskActive);
  const kioskSettings = useStore((state) => state.kioskSettings);
  const setKioskSettings = useStore((state) => state.setKioskSettings);
  const kioskStep = useStore((state) => state.kioskStep);
  const setKioskStep = useStore((state) => state.setKioskStep);
  const kioskSessionEndsAt = useStore((state) => state.kioskSessionEndsAt);
  const startKioskSessionTimer = useStore((state) => state.startKioskSessionTimer);
  const clearKioskSessionTimer = useStore((state) => state.clearKioskSessionTimer);
  const [remainingSeconds, setRemainingSeconds] = useState(null);

  useEffect(() => {
    if (isElectron() && window.electronAPI?.kiosk?.get) {
      window.electronAPI.kiosk.get().then((active) => setIsKioskActive(Boolean(active))).catch(() => {});
    }
  }, [setIsKioskActive]);

  useEffect(() => {
    if (!isKioskActive || kioskStep !== 'active' || !kioskSessionEndsAt) {
      setRemainingSeconds(null);
      return;
    }
    const update = () => {
      setRemainingSeconds(Math.max(0, Math.ceil((kioskSessionEndsAt - Date.now()) / 1000)));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [isKioskActive, kioskStep, kioskSessionEndsAt]);

  const formattedTimer = remainingSeconds !== null
    ? `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`
    : null;
  const isTimerCritical = remainingSeconds !== null && remainingSeconds <= 60;
  const isTimerWarning = remainingSeconds !== null && remainingSeconds > 60 && remainingSeconds <= 120;
  const customLogo = isKioskActive && kioskSettings?.mainUiLogoUrl;
  const customBrandName = isKioskActive && kioskSettings?.mainUiBrandName?.trim();
  const isThemeForced = isKioskActive && (kioskSettings?.mainUiTheme === 'light' || kioskSettings?.mainUiTheme === 'dark');
  const hideKioskLogin = Boolean(isKioskActive && kioskSettings?.disableLogin);
  const hideKioskLanguage = Boolean(isKioskActive && kioskSettings?.disableLanguageSwitch);
  const hideKioskTheme = isThemeForced || Boolean(isKioskActive && kioskSettings?.disableThemeSwitch);
  const hideKioskTutorial = Boolean(isKioskActive && kioskSettings?.disableTutorial);
  const currentHistoryIndex = window.history.state?.idx ?? 0;
  const menuRef = useRef(null);

  if (furthestHistoryIndex === null || navigationType !== 'POP') {
    // New navigation replaces the forward stack; POP moves within the existing
    // stack, so keep its furthest known index when going Back or Forward.
    furthestHistoryIndex = currentHistoryIndex;
  }

  const theme = useStore((store) => store.theme);
  const setTheme = useStore((store) => store.setTheme);
  const replayStage = useTutorialStore((store) => store.replayStage);
  const tutorialStage = getTutorialStageForPath(location.pathname);
  const historyIndex = window.history.state?.idx ?? 0;

  if (furthestHistoryIndex === null || navigationType !== 'POP') {
    furthestHistoryIndex = historyIndex;
  } else {
    furthestHistoryIndex = Math.max(furthestHistoryIndex, historyIndex);
  }

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const handleLaunchKiosk = async () => {
    if (!isElectron() || !window.electronAPI?.kiosk?.set) return;
    try {
      const actualState = await window.electronAPI.kiosk.set(true);
      const enabled = Boolean(actualState);
      setIsKioskActive(enabled);
      setKioskSettings({ ...kioskSettings, enabled });
      if (enabled) {
        const firstGate = getFirstKioskGate(kioskSettings);
        setKioskStep(firstGate);
        if (firstGate === 'active') {
          startKioskSessionTimer();
        } else {
          clearKioskSessionTimer();
        }
        navigate('/');
      }
    } catch {
      // Ignore IPC errors
    }
  };

  const attemptNavigation = (action) => {
    if (onNavigateAttempt) {
      onNavigateAttempt(action);
    } else {
      action();
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar" style={{ position: 'relative', paddingLeft: getPlatform() === 'darwin' ? '72px' : undefined, paddingRight: getPlatform() === 'win32' && !isKioskActive ? '140px' : undefined, WebkitAppRegion: isElectron() ? 'drag' : 'auto' }}>
        <div className="brand" style={{ WebkitAppRegion: 'no-drag', width: isElectron() ? '228px' : undefined, boxSizing: isElectron() ? 'border-box' : undefined, paddingRight: isElectron() ? '16px' : undefined, borderRight: hideBrandDivider ? 'none' : undefined }}>
          {isKioskActive ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: 0,
                color: 'inherit',
                userSelect: 'none'
              }}
            >
              {customLogo ? (
                <img src={customLogo} alt={customBrandName || 'Brand Logo'} style={{ width: 'auto', maxWidth: '140px', height: '30px', objectFit: 'contain', borderRadius: '6px' }} />
              ) : (
                <img src={iconLogo} alt={customBrandName || 'iBooth Icon'} style={{ width: '30px', height: '30px', borderRadius: '8px', objectFit: 'contain' }} />
              )}
              {customBrandName ? (
                <span className="topbar-brand-wordmark" style={{ fontSize: '16px', fontWeight: 800, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>{customBrandName}</span>
              ) : !customLogo ? (
                <img className="topbar-brand-wordmark" src={theme === 'dark' ? whiteLogo : defaultLogo} alt="iBooth Branding" style={{ width: 'auto', height: '24px', objectFit: 'contain' }} />
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => { if (onLogoClick) onLogoClick(); else attemptNavigation(() => navigate('/')); }}
              aria-label={t('common.goHome')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: 0,
                border: 'none',
                background: 'transparent',
                boxShadow: 'none',
                minHeight: 'auto',
                color: 'inherit',
              }}
            >
              {customLogo ? (
                <img src={customLogo} alt={customBrandName || 'Brand Logo'} style={{ width: 'auto', maxWidth: '140px', height: '30px', objectFit: 'contain', borderRadius: '6px' }} />
              ) : (
                <img src={iconLogo} alt={customBrandName || 'iBooth Icon'} style={{ width: '30px', height: '30px', borderRadius: '8px', objectFit: 'contain' }} />
              )}
              {customBrandName ? (
                <span className="topbar-brand-wordmark" style={{ fontSize: '16px', fontWeight: 800, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>{customBrandName}</span>
              ) : !customLogo ? (
                <img className="topbar-brand-wordmark" src={theme === 'dark' ? whiteLogo : defaultLogo} alt="iBooth Branding" style={{ width: 'auto', height: '24px', objectFit: 'contain' }} />
              ) : null}
            </button>
          )}
          {/* <a
            href={`https://github.com/anywindo/iBooth/releases/tag/v${packageJson.version}`}
            target="_blank"
            rel="noopener noreferrer"
            title="View release on GitHub"
            style={{ marginLeft: 'auto', marginRight: '20px', fontSize: '12px', fontWeight: 600, color: 'var(--text-muted, #6b7280)', textDecoration: 'none', alignSelf: 'center', whiteSpace: 'nowrap', WebkitAppRegion: 'no-drag' }}
          >
            v{packageJson.version}
          </a> */}
          {!isElectron() && !hideAuthButton && (
            <button
              type="button"
              className="auth-button"
              onClick={() => attemptNavigation(() => navigate('/'))}
              title={t('common.goHome')}
              aria-label={t('common.goHome')}
              style={{
                marginLeft: 'auto',
                marginRight: '14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <ArrowLeft size={15} />
              <span>{t('landingNav.home')}</span>
            </button>
          )}
        </div>
        <div className="menu-bar" style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, paddingLeft: '14px' }}>
          {!hideAuthButton && !hideKioskLogin && (
            <div style={{ position: 'relative', WebkitAppRegion: 'no-drag' }} ref={menuRef}>
              <button
                onClick={() => {
                  if (isLockedKiosk) {
                    attemptNavigation(() => navigate('/profile?tab=printer&sub=payment'));
                    return;
                  }
                  if (user) {
                    setShowProfileMenu(!showProfileMenu);
                  } else {
                    attemptNavigation(() => navigate('/auth'));
                  }
                }}
                className="auth-button"
              >
                {isLockedKiosk ? t('common.settings') : (user ? user.name || t('common.account') : t('common.login'))}
              </button>
              {!isLockedKiosk && user && showProfileMenu && (
                <div className="menu-dropdown-content" style={{ position: 'absolute', top: '100%', left: 0, right: 'auto', marginTop: '8px' }}>
                  {user.id !== 'local' ? (
                    <>
                      {!isKioskActive && (
                        <button
                          className="menu-dropdown-item"
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/profile')); }}
                        >
                          {t('common.profile')}
                        </button>
                      )}
                      {isElectron() && (
                        <button
                          className="menu-dropdown-item"
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/profile?tab=printer')); }}
                        >
                          {t('common.settings')}
                        </button>
                      )}
                      {isElectron() && !isKioskActive && (
                        <button
                          className="menu-dropdown-item"
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => handleLaunchKiosk()); }}
                        >
                          {t('common.launchKiosk')}
                        </button>
                      )}
                      {!isKioskActive && (
                        <button
                          className="menu-dropdown-item"
                          style={{ color: '#ff4d4f' }}
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => handleLogout()); }}
                        >
                          {t('common.logout')}
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      {isElectron() && (
                        <button
                          className="menu-dropdown-item"
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/profile?tab=printer')); }}
                        >
                          {t('common.settings')}
                        </button>
                      )}
                      {isElectron() && !isKioskActive && (
                        <button
                          className="menu-dropdown-item"
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => handleLaunchKiosk()); }}
                        >
                          {t('common.launchKiosk')}
                        </button>
                      )}
                      <button
                        className="menu-dropdown-item"
                        onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/auth')); }}
                      >
                        {t('common.loginCloud')}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {menu && (
            <div style={{ WebkitAppRegion: 'no-drag' }}>
              {menu}
            </div>
          )}
          {actions && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', WebkitAppRegion: 'no-drag' }}>
              {actions}
            </div>
          )}
          {subtitle && <span style={{ fontSize: '15px', fontWeight: 800 }}>{subtitle}</span>}
        </div>
        <div className="toolbar-group" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px', WebkitAppRegion: 'no-drag' }}>
          {rightActions && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', WebkitAppRegion: 'no-drag' }}>
              {rightActions}
            </div>
          )}
          {!hideAppearance && !hideKioskLanguage && (
            <button
              type="button"
              className="menu-dropdown-button icon"
              onClick={toggleLanguage}
              title={t('common.language')}
              aria-label={t('common.language')}
              style={{
                minHeight: '40px',
                height: '40px',
                padding: '0 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                border: 'none',
                borderRadius: '10px',
                background: 'transparent',
                boxShadow: 'none',
                fontSize: '12px',
                fontWeight: 700,
                touchAction: 'manipulation'
              }}
            >
              <Languages className="topbar-lang-icon" size={16} />
              <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
            </button>
          )}
          {!hideAppearance && !hideKioskTheme && (
            <button
              className="menu-dropdown-button icon"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              style={{
                minHeight: '40px',
                width: '40px',
                height: '40px',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: 'none',
                borderRadius: '10px',
                background: 'transparent',
                boxShadow: 'none',
                touchAction: 'manipulation'
              }}
              title={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          )}
          {tutorialStage === 'catalog' && !hideTutorial && !hideKioskTutorial && (
            <button
              type="button"
              className="menu-dropdown-button icon"
              onClick={() => replayStage(tutorialStage)}
              title={t('common.tutorial')}
              aria-label={t('common.tutorial')}
              style={{
                minHeight: '40px',
                width: '40px',
                height: '40px',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: 'none',
                borderRadius: '10px',
                background: 'transparent',
                boxShadow: 'none',
                touchAction: 'manipulation'
              }}
            >
              <HelpCircle size={18} />
            </button>
          )}
          {!isKioskActive && (
            <a
              className="topbar-github-link"
              href="https://github.com/anywindo/iBooth"
              target="_blank"
              rel="noopener noreferrer"
              title="View iBooth on GitHub"
              aria-label="View iBooth on GitHub"
              style={{ WebkitAppRegion: 'no-drag', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '10px', color: 'inherit' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
            </a>
          )}
          {formattedTimer && (
            <div
              title="Remaining session time"
              aria-label={`Session time remaining ${formattedTimer}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                height: '40px',
                padding: '0 8px',
                fontSize: '14px',
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '0.02em',
                color: isTimerCritical
                  ? '#dc2626'
                  : isTimerWarning
                    ? '#d97706'
                    : 'inherit'
              }}
            >
              <Clock size={16} />
              <span>{formattedTimer}</span>
            </div>
          )}
        </div>
      </header>
      {children}
    </div>
  );
}
