import React, { useEffect, useMemo } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AnalyticsGate } from './components/AnalyticsGate.jsx';
import LandingScreen from './screens/LandingScreen.jsx';
import BoothScreen from './screens/BoothScreen.jsx';
import PreviewScreen from './screens/PreviewScreen.jsx';
import CatalogScreen from './screens/CatalogScreen.jsx';
import NotFoundScreen from './screens/NotFoundScreen.jsx';
const loadEditorScreen = () => import('./screens/EditorScreen.jsx');
const loadProfileScreen = () => import('./screens/ProfileScreen.jsx');
const EditorScreen = React.lazy(loadEditorScreen);
const ProfileScreen = React.lazy(loadProfileScreen);
const ResetPasswordScreen = React.lazy(() => import('./screens/ResetPasswordScreen.jsx'));
const AuthScreen = React.lazy(() => import('./screens/AuthScreen.jsx'));
const PrivacyScreen = React.lazy(() => import('./screens/PrivacyScreen.jsx'));
const TermsScreen = React.lazy(() => import('./screens/TermsScreen.jsx'));
const CookieScreen = React.lazy(() => import('./screens/CookieScreen.jsx'));
const LicenseScreen = React.lazy(() => import('./screens/LicenseScreen.jsx'));
const SecurityScreen = React.lazy(() => import('./screens/SecurityScreen.jsx'));
const DownloadScreen = React.lazy(() => import('./screens/DownloadScreen.jsx'));
const InfoScreen = React.lazy(() => import('./screens/InfoScreen.jsx'));
const ProductsScreen = React.lazy(() => import('./screens/ProductsScreen.jsx'));
const ShareSessionScreen = React.lazy(() => import('./screens/ShareSessionScreen.jsx'));
const TemplatesHubScreen = React.lazy(() => import('./screens/TemplatesHubScreen.jsx'));
const SeoLandingScreen = React.lazy(() => import('./screens/SeoLandingScreen.jsx'));
const BlogScreen = React.lazy(() => import('./screens/BlogScreen.jsx'));
const CreatorsScreen = React.lazy(() => import('./screens/CreatorsScreen.jsx'));
import Toast from './components/Toast.jsx';
import { StorageNoticeDialog } from './components/StorageNoticeDialog.jsx';
import { TutorialOverlay } from './components/TutorialOverlay.jsx';
import { useAuthStore } from './store/authStore';
import { isElectron } from './core/platform.js';
import { UpdateManager } from './components/UpdateManager.jsx';
import { ViewportGuard } from './components/ViewportGuard.jsx';
import { usePageSeo } from './hooks/usePageSeo.js';
import { getRouteSeoConfig } from './utils/seo.js';
import { setLanguage } from './i18n.js';

const ProtectedRoute = ({ children, redirectTo = '/' }) => {
  const { isAuthenticated, isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading && !isElectron()) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: '#fff' }}>Loading iBooth...</div>;
  }
  
  if (!isAuthenticated && !isElectron()) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }
  return children;
};

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const checkAuth = useAuthStore(state => state.checkAuth);

  const seoConfig = useMemo(() => {
    const cfg = getRouteSeoConfig(location.pathname);
    return cfg.managedByScreen ? null : cfg;
  }, [location.pathname]);

  usePageSeo(seoConfig);

  useEffect(() => {
    // The /id routes show the Indonesian site.
    if (location.pathname === '/id' || location.pathname.startsWith('/id/')) {
      setLanguage('id');
    }
  }, [location.pathname]);

  // Warm the editor and settings on desktop so opening them doesn't wait on a chunk
  useEffect(() => {
    if (!isElectron()) return undefined;
    const warm = () => {
      loadProfileScreen().catch(() => {});
      loadEditorScreen().catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(warm, 2000);
    return () => clearTimeout(timer);
  }, []);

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

  return (
    <React.Suspense fallback={null}>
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
            <ProtectedRoute>
              <EditorScreen navigate={navigate} />
            </ProtectedRoute>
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
        <Route path="/templates" element={<TemplatesHubScreen />} />
        <Route path="/templates/:slug" element={<TemplatesHubScreen />} />
        <Route path="/id/template" element={<TemplatesHubScreen />} />
        <Route path="/id/template/:slug" element={<TemplatesHubScreen />} />
        <Route path="/features/online-photobooth" element={<SeoLandingScreen />} />
        <Route path="/features/template-editor" element={<SeoLandingScreen />} />
        <Route path="/features/desktop-printing" element={<SeoLandingScreen />} />
        <Route path="/solutions/wedding" element={<SeoLandingScreen />} />
        <Route path="/solutions/photobooth-business" element={<SeoLandingScreen />} />
        <Route path="/id/solusi/bisnis-photobooth" element={<SeoLandingScreen />} />
        <Route path="/blog" element={<BlogScreen />} />
        <Route path="/blog/:slug" element={<BlogScreen />} />
        <Route path="/id/blog" element={<BlogScreen />} />
        <Route path="/id/blog/:slug" element={<BlogScreen />} />
        <Route path="/creators" element={<CreatorsScreen />} />
        <Route path="/creators/:creatorKey" element={<CreatorsScreen />} />
        <Route path="/s/:sessionId" element={<ShareSessionScreen />} />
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
        <Route path="/auth" element={<AuthScreen navigate={navigate} />} />
        <Route path="/reset-password" element={<ResetPasswordScreen navigate={navigate} />} />
        <Route path="/privacy" element={<PrivacyScreen />} />
        <Route path="/id/privacy" element={<PrivacyScreen />} />
        <Route path="/terms" element={<TermsScreen />} />
        <Route path="/id/terms" element={<TermsScreen />} />
        <Route path="/cookies" element={<CookieScreen />} />
        <Route path="/id/cookies" element={<CookieScreen />} />
        <Route path="/security" element={<SecurityScreen />} />
        <Route path="/id/security" element={<SecurityScreen />} />
        <Route path="/license" element={<LicenseScreen />} />
        <Route path="/id/license" element={<LicenseScreen />} />
        <Route path="/error/:code" element={<NotFoundScreen />} />
        <Route path="/id/error/:code" element={<NotFoundScreen />} />
        <Route path="*" element={<NotFoundScreen />} />
      </Routes>
    </AnimatePresence>
    </React.Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ViewportGuard>
        <AppContent />
        {!isElectron() && <StorageNoticeDialog />}
        <TutorialOverlay />
        <Toast />
        <UpdateManager />
        <AnalyticsGate />
      </ViewportGuard>
    </BrowserRouter>
  );
}
