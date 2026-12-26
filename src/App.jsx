import React, { Suspense, lazy, useEffect, useMemo, useRef } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Analytics } from '@vercel/analytics/react';
import BoothScreen from './screens/BoothScreen.jsx';
import PreviewScreen from './screens/PreviewScreen.jsx';
import CatalogScreen from './screens/CatalogScreen.jsx';
import Toast from './components/Toast.jsx';
import { StorageNoticeDialog } from './components/StorageNoticeDialog.jsx';
import { TutorialOverlay } from './components/TutorialOverlay.jsx';
import { KioskWelcomeScreen } from './components/KioskWelcomeScreen.jsx';
import { KioskTermsScreen } from './components/KioskTermsScreen.jsx';
import { KioskPaymentScreen } from './components/KioskPaymentScreen.jsx';
import { KioskSplashScreen } from './components/KioskSplashScreen.jsx';
import { useAuthStore } from './store/authStore';
import { useStore, getFirstKioskGate, getNextKioskGate } from './core/useStore.js';
import { applyTheme } from './core/constants.js';
import { isElectron } from './core/platform.js';
import { hasSettingsPin } from './core/settingsPin.js';
import { UpdateManager } from './components/UpdateManager.jsx';
import { KioskRuntimeManager } from './components/KioskRuntimeManager.jsx';
import { useKioskStore } from './store/kioskStore.js';
import { ViewportGuard } from './components/ViewportGuard.jsx';
import { usePageSeo } from './hooks/usePageSeo.js';
import { getRouteSeoConfig } from './utils/seo.js';
import { setLanguage } from './i18n.js';
import i18n from './i18n.js';

const loadLanding = () => import('./screens/LandingScreen.jsx');
const loadEditor = () => import('./screens/EditorScreen.jsx');
const loadProfile = () => import('./screens/ProfileScreen.jsx');

const LandingScreen = lazy(loadLanding);
const EditorScreen = lazy(loadEditor);
const ProfileScreen = lazy(loadProfile);
const PaymentScreen = lazy(() => import('./screens/PaymentScreen.jsx'));
const ResetPasswordScreen = lazy(() => import('./screens/ResetPasswordScreen.jsx'));
const AuthScreen = lazy(() => import('./screens/AuthScreen.jsx'));
const PrivacyScreen = lazy(() => import('./screens/PrivacyScreen.jsx'));
const TermsScreen = lazy(() => import('./screens/TermsScreen.jsx'));
const DownloadScreen = lazy(() => import('./screens/DownloadScreen.jsx'));
const InfoScreen = lazy(() => import('./screens/InfoScreen.jsx'));
const ProductsScreen = lazy(() => import('./screens/ProductsScreen.jsx'));
const ShareSessionScreen = lazy(() => import('./screens/ShareSessionScreen.jsx'));

// Web visitors land on the marketing page, so start fetching it alongside the main bundle
if (!isElectron()) loadLanding();

const ProtectedRoute = ({ children, redirectTo = '/' }) => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isLoading = useAuthStore(state => state.isLoading);
  const location = useLocation();

  if (isLoading && !isElectron()) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: '#fff' }}>Loading iBooth...</div>;
  }
  
  if (!isAuthenticated && !isElectron()) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }
  return children;
};

function darkenHex(hex, amount = 0.18) {
  if (!hex || typeof hex !== 'string') return hex;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(full.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(full.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(full.slice(4, 6), 16) * (1 - amount)));
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return hex;
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const KIOSK_ACCENT_VARS = [
  '--accent',
  '--accent-strong',
  '--accent-soft',
  '--accent-bg',
  '--accent-border',
  '--accent-2',
  '--accent-2-strong',
  '--focus'
];

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return null;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const checkAuth = useAuthStore(state => state.checkAuth);
  const kioskSettings = useStore(state => state.kioskSettings);
  const isKioskActive = useStore(state => state.isKioskActive);
  const setIsKioskActive = useStore(state => state.setIsKioskActive);
  const kioskStep = useStore(state => state.kioskStep);
  const setKioskStep = useStore(state => state.setKioskStep);
  const kioskSessionEndsAt = useStore(state => state.kioskSessionEndsAt);
  const kioskSessionDurationMs = useStore(state => state.kioskSessionDurationMs);
  const kioskGraceUsed = useStore(state => state.kioskGraceUsed);
  const startKioskSessionTimer = useStore(state => state.startKioskSessionTimer);
  const setKioskSessionEndsAt = useStore(state => state.setKioskSessionEndsAt);
  const setKioskGraceUsed = useStore(state => state.setKioskGraceUsed);
  const resetKioskSessionToStart = useStore(state => state.resetKioskSessionToStart);
  const showToast = useStore(state => state.showToast);

  const isSettingsRoute = location.pathname.startsWith('/profile');
  const didAutoRestoreKioskRef = useRef(false);
  const warned2mRef = useRef(false);
  const warned1mRef = useRef(false);
  const pausedAtRef = useRef(null);
  const wasSettingsRouteRef = useRef(false);

  const seoConfig = useMemo(() => {
    const cfg = getRouteSeoConfig(location.pathname);
    return cfg.managedByScreen ? null : cfg;
  }, [location.pathname]);

  usePageSeo(seoConfig);

  // Warm the operator screens once the kiosk is idle so opening Settings or the Editor never waits on a chunk
  useEffect(() => {
    if (!isElectron()) return undefined;
    const warm = () => {
      loadProfile();
      loadEditor();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(warm, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // The /id routes show the Indonesian site.
    if (location.pathname === '/id' || location.pathname.startsWith('/id/')) {
      setLanguage('id');
    }
  }, [location.pathname]);

  useEffect(() => {
    // In Electron, auth is immediate and local
    if (isElectron()) {
      document.documentElement.classList.add('is-electron');
      checkAuth();
      return () => {
        document.documentElement.classList.remove('is-electron');
      };
    }

    // Supabase's onAuthStateChange will automatically fire INITIAL_SESSION
    // which updates authStore and sets isLoading to false.
    // However, if Supabase is completely non-responsive, we forcefully unlock the UI.
    const failsafe = setTimeout(() => {
      if (useAuthStore.getState().isLoading) {
        console.warn('Supabase INITIAL_SESSION timed out. Force unlocking UI.');
        useAuthStore.setState({ isLoading: false });
      }
    }, 5000);
    
    return () => clearTimeout(failsafe);
  }, [checkAuth]);

  // Auto-re-enter Kiosk Mode on app relaunch when persisted as enabled
  useEffect(() => {
    if (didAutoRestoreKioskRef.current) return;
    didAutoRestoreKioskRef.current = true;
    if (isElectron() && hasSettingsPin() && kioskSettings?.enabled && window.electronAPI?.kiosk?.set) {
      window.electronAPI.kiosk.set(true).then((active) => {
        if (active) {
          setIsKioskActive(true);
          const firstGate = getFirstKioskGate(kioskSettings);
          setKioskStep(firstGate);
          if (firstGate === 'active') {
            startKioskSessionTimer();
          }
          if (location.pathname !== '/') {
            navigate('/', { replace: true });
          }
        }
      }).catch(() => {});
    }
  }, [kioskSettings, setIsKioskActive, setKioskStep, startKioskSessionTimer, location.pathname, navigate]);

  // Hidden operator keyboard shortcut: Ctrl/Cmd+Shift+S opens PIN-protected Settings
  useEffect(() => {
    if (!isKioskActive) return;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        navigate('/profile?tab=printer');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isKioskActive, navigate]);

  // Kiosk-only Main UI branding & theme overrides (reverted cleanly on exit)
  useEffect(() => {
    const root = document.documentElement;
    if (!isKioskActive) {
      KIOSK_ACCENT_VARS.forEach((v) => root.style.removeProperty(v));
      applyTheme(useStore.getState().theme);
      return;
    }

    const accent = kioskSettings?.mainUiAccentColor || kioskSettings?.welcomeAccentColor;
    if (accent) {
      const strong = darkenHex(accent, 0.18);
      const soft = hexToRgba(accent, 0.12);
      const bg = hexToRgba(accent, 0.1);
      const border = hexToRgba(accent, 0.35);
      root.style.setProperty('--accent', accent);
      root.style.setProperty('--accent-strong', strong);
      root.style.setProperty('--accent-2', accent);
      root.style.setProperty('--accent-2-strong', strong);
      root.style.setProperty('--focus', accent);
      if (soft) root.style.setProperty('--accent-soft', soft);
      if (bg) root.style.setProperty('--accent-bg', bg);
      if (border) root.style.setProperty('--accent-border', border);
    }

    const themeOverride = kioskSettings?.mainUiTheme;
    if (themeOverride === 'light' || themeOverride === 'dark') {
      applyTheme(themeOverride);
    } else {
      applyTheme(useStore.getState().theme);
    }

    return () => {
      KIOSK_ACCENT_VARS.forEach((v) => root.style.removeProperty(v));
      applyTheme(useStore.getState().theme);
    };
  }, [isKioskActive, kioskSettings?.mainUiAccentColor, kioskSettings?.welcomeAccentColor, kioskSettings?.mainUiTheme]);

  // Clear single-use booth pass & pending voucher whenever kiosk returns to welcome screen
  useEffect(() => {
    if (isKioskActive && kioskStep === 'welcome') {
      const ks = useKioskStore.getState();
      ks.clearBoothPass();
      ks.clearPendingVoucher();
    }
  }, [isKioskActive, kioskStep]);

  // 2-minute inactivity auto-return to Welcome on abandoned T&C or Payment screens
  useEffect(() => {
    if (!isKioskActive || isSettingsRoute || (kioskStep !== 'terms' && kioskStep !== 'payment')) {
      return;
    }
    const firstGate = getFirstKioskGate(kioskSettings);
    if (firstGate === kioskStep) return;

    let timer = null;
    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setKioskStep(firstGate);
      }, 2 * 60 * 1000);
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'mousemove', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true, capture: true }));
    resetTimer();

    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer, { capture: true }));
    };
  }, [isKioskActive, isSettingsRoute, kioskStep, kioskSettings, setKioskStep]);

  // Lower always-on-top while operator is in PIN-protected Settings so native color pickers and file dialogs appear above the window
  useEffect(() => {
    if (!isElectron() || !isKioskActive || !window.electronAPI?.kiosk?.setAlwaysOnTop) {
      return;
    }
    window.electronAPI.kiosk.setAlwaysOnTop(!isSettingsRoute).catch(() => {});
  }, [isKioskActive, isSettingsRoute]);

  // Reset warning flags whenever a new timer is started
  useEffect(() => {
    warned2mRef.current = false;
    warned1mRef.current = false;
  }, [kioskSessionEndsAt]);

  // Pause active session timer while operator is in Settings, resume on return
  useEffect(() => {
    if (!isKioskActive || kioskStep !== 'active' || !kioskSessionEndsAt) {
      pausedAtRef.current = null;
      wasSettingsRouteRef.current = isSettingsRoute;
      return;
    }

    if (isSettingsRoute && !wasSettingsRouteRef.current) {
      pausedAtRef.current = Date.now();
    } else if (!isSettingsRoute && wasSettingsRouteRef.current && pausedAtRef.current) {
      const pausedMs = Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
      const latestEndsAt = useStore.getState().kioskSessionEndsAt;
      if (latestEndsAt) {
        setKioskSessionEndsAt(latestEndsAt + pausedMs);
      }
    }
    wasSettingsRouteRef.current = isSettingsRoute;
  }, [isSettingsRoute, isKioskActive, kioskStep, kioskSessionEndsAt, setKioskSessionEndsAt]);

  // Active Kiosk Session Timer: 2m/1m toast warnings + 60s Preview grace period + lockout
  useEffect(() => {
    if (!isKioskActive || kioskStep !== 'active' || !kioskSessionEndsAt || isSettingsRoute) {
      return;
    }

    const tick = () => {
      const remaining = kioskSessionEndsAt - Date.now();

      if (kioskSessionDurationMs > 2 * 60 * 1000 && remaining <= 2 * 60 * 1000 && remaining > 60 * 1000 && !warned2mRef.current) {
        warned2mRef.current = true;
        showToast(i18n.t('toasts.kioskWarn2m'), 'warning');
      }

      if (kioskSessionDurationMs > 60 * 1000 && remaining <= 60 * 1000 && remaining > 0 && !warned1mRef.current) {
        warned1mRef.current = true;
        showToast(i18n.t('toasts.kioskWarn1m'), 'warning');
      }

      if (remaining <= 0) {
        if (location.pathname.startsWith('/preview') && !kioskGraceUsed) {
          setKioskGraceUsed(true);
          setKioskSessionEndsAt(Date.now() + 60 * 1000);
          showToast(i18n.t('toasts.kioskGrace'), 'warning');
          return;
        }
        resetKioskSessionToStart();
        showToast(i18n.t('toasts.kioskEnded'), 'info');
        navigate('/', { replace: true });
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [
    isKioskActive,
    kioskStep,
    kioskSessionEndsAt,
    kioskSessionDurationMs,
    kioskGraceUsed,
    isSettingsRoute,
    location.pathname,
    navigate,
    resetKioskSessionToStart,
    setKioskGraceUsed,
    setKioskSessionEndsAt,
    showToast
  ]);

  const advanceFromGate = (current) => {
    let next = getNextKioskGate(current, kioskSettings);
    if (next === 'payment') {
      const kioskState = useKioskStore.getState();
      if (kioskState.operationMode === 'free_event') {
        next = getNextKioskGate('payment', kioskSettings);
      } else if (kioskState.authorizedBoothPass && !kioskState.pendingVoucher?.isFree) {
        next = getNextKioskGate('payment', kioskSettings);
      } else if (!kioskState.pendingVoucher?.isFree && kioskState.freeSessionCredits > 0) {
        kioskState.consumeFreeSessionForTemplate(null);
        next = getNextKioskGate('payment', kioskSettings);
      }
    }
    setKioskStep(next);
    if (next === 'active') {
      startKioskSessionTimer();
      if (location.pathname !== '/') {
        navigate('/');
      }
    }
  };

  const needsPinOnboarding = isElectron() && !hasSettingsPin();
  const isPrinterSettingsRoute =
    isSettingsRoute && new URLSearchParams(location.search).get('tab') === 'printer';

  if (needsPinOnboarding && !isPrinterSettingsRoute) {
    return <Navigate to="/profile?tab=printer" replace />;
  }

  return (
    <>
      <Suspense fallback={null}>
      <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={isElectron() ? <CatalogScreen navigate={navigate} /> : <LandingScreen navigate={navigate} />}
        />
        <Route
          path="/id"
          element={isElectron() ? <CatalogScreen navigate={navigate} /> : <LandingScreen navigate={navigate} />}
        />
        <Route
          path="/id/"
          element={isElectron() ? <CatalogScreen navigate={navigate} /> : <LandingScreen navigate={navigate} />}
        />
        <Route 
          path="/editor" 
          element={
            isKioskActive && kioskSettings?.disableEditing ? (
              <Navigate to="/" replace />
            ) : (
              <ProtectedRoute>
                <EditorScreen navigate={navigate} />
              </ProtectedRoute>
            )
          } 
        />
        <Route
          path="/catalog"
          element={isElectron() ? <Navigate to={`/${location.search}`} replace /> : <CatalogScreen navigate={navigate} />}
        />
        <Route path="/share" element={<Navigate to={`/${location.search}`} replace />} />
        <Route path="/download" element={<DownloadScreen />} />
        <Route path="/id/download" element={<DownloadScreen />} />
        <Route path="/products" element={<ProductsScreen />} />
        <Route path="/id/products" element={<ProductsScreen />} />
        <Route path="/info" element={<InfoScreen />} />
        <Route path="/id/info" element={<InfoScreen />} />
        <Route path="/s/:sessionId" element={<ShareSessionScreen />} />
        <Route path="/payment/:templateId" element={<PaymentScreen navigate={navigate} />} />
        <Route path="/booth" element={<BoothScreen navigate={navigate} />} />
        <Route path="/booth/:templateId" element={<BoothScreen navigate={navigate} />} />
        <Route path="/preview" element={<PreviewScreen navigate={navigate} />} />
        <Route path="/preview/:sessionId" element={<PreviewScreen navigate={navigate} />} />
        <Route 
          path="/profile" 
          element={
            <ProtectedRoute redirectTo="/">
              <ProfileScreen navigate={navigate} />
            </ProtectedRoute>
          } 
        />
        <Route
          path="/auth"
          element={
            isKioskActive && kioskSettings?.disableLogin ? (
              <Navigate to="/" replace />
            ) : (
              <AuthScreen navigate={navigate} />
            )
          }
        />
        <Route path="/reset-password" element={<ResetPasswordScreen navigate={navigate} />} />
        <Route path="/privacy" element={<PrivacyScreen />} />
        <Route path="/terms" element={<TermsScreen />} />
      </Routes>
      </AnimatePresence>
      </Suspense>
      <KioskWelcomeScreen
        isOpen={Boolean(isKioskActive && !isSettingsRoute && kioskStep === 'welcome')}
        settings={kioskSettings}
        onStart={() => advanceFromGate('welcome')}
        onOpenSettings={() => navigate('/profile?tab=printer')}
      />
      <KioskTermsScreen
        isOpen={Boolean(isKioskActive && !isSettingsRoute && kioskStep === 'terms')}
        settings={kioskSettings}
        onAccept={() => advanceFromGate('terms')}
        onBack={() => setKioskStep(getFirstKioskGate(kioskSettings))}
        onOpenSettings={() => navigate('/profile?tab=printer')}
      />
      <KioskPaymentScreen
        isOpen={Boolean(isKioskActive && !isSettingsRoute && kioskStep === 'payment')}
        settings={kioskSettings}
        onPaid={() => advanceFromGate('payment')}
        onCancel={() => setKioskStep(getFirstKioskGate(kioskSettings))}
        onOpenSettings={() => navigate('/profile?tab=printer')}
      />
      <KioskSplashScreen
        isOpen={Boolean(isKioskActive && !isSettingsRoute && kioskStep === 'splash')}
        settings={kioskSettings}
        onStart={() => advanceFromGate('splash')}
        onOpenSettings={() => navigate('/profile?tab=printer')}
      />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ViewportGuard>
        <AppContent />
        <StorageNoticeDialog />
        <TutorialOverlay />
        <Toast />
        <UpdateManager />
        <KioskRuntimeManager />
        <Analytics />
      </ViewportGuard>
    </BrowserRouter>
  );
}
