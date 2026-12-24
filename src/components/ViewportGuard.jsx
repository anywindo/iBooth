import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../core/useStore';
import { isElectron } from '../core/platform.js';
import { Button } from './Button.jsx';
import defaultLogo from '../assets/ibootlogo-cb.png';
import whiteLogo from '../assets/ibootlogo-cw.png';
import iconLogo from '../assets/favicon.png';

const MIN_WIDTH = 1024;
const MIN_HEIGHT = 576; // 1024 x 576 = 16:9 landscape minimum

function detectMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa = /Android.*Mobile|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const coarseSmallScreen =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches &&
    Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight) < 600;
  return mobileUa || Boolean(coarseSmallScreen);
}

function isMobileExemptPath(pathname = '') {
  const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
  return path.startsWith('/s/') || path === '/download' || path === '/id/download' || path === '/privacy' || path === '/terms' || path === '/cookies' || path === '/id/cookies' || path === '/license';
}

function isDesktopOnlyPath(pathname = '') {
  const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
  return path === '/editor' || path.startsWith('/editor/');
}

function getViewportState(pathname = '') {
  if (isMobileExemptPath(pathname)) {
    return { blocked: false, reason: null, width: 1920, height: 1080 };
  }
  if (typeof window === 'undefined') {
    return { blocked: false, reason: null, width: 1920, height: 1080 };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isPortrait = width <= height;

  if (isElectron()) {
    return {
      blocked: isPortrait,
      reason: isPortrait ? 'portrait' : null,
      width,
      height,
    };
  }

  if (isPortrait) {
    if (isDesktopOnlyPath(pathname)) {
      return { blocked: true, reason: 'editor_desktop_only', width, height };
    }
    return { blocked: false, reason: null, width, height };
  }

  if (width < MIN_WIDTH || height < MIN_HEIGHT) {
    return { blocked: true, reason: 'size', width, height };
  }

  return { blocked: false, reason: null, width, height };
}

export function ViewportGuard({ children }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useStore((store) => store.theme);
  const [viewport, setViewport] = useState(() => getViewportState(location.pathname));

  useEffect(() => {
    const update = () => setViewport(getViewportState(location.pathname));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle('viewport-blocked', viewport.blocked);
    return () => {
      document.body.classList.remove('viewport-blocked');
    };
  }, [viewport.blocked]);

  if (!viewport.blocked) {
    return children;
  }

  const isMobile = viewport.reason === 'mobile';
  const isEditorDesktopOnly = viewport.reason === 'editor_desktop_only';
  const title = isEditorDesktopOnly
    ? t('viewport.editorDesktopTitle')
    : isMobile
      ? t('viewport.mobileTitle')
      : t('viewport.landscapeTitle');
  const description = isEditorDesktopOnly
    ? t('viewport.editorDesktopDesc')
    : isMobile
      ? t('viewport.mobileDesc')
      : t('viewport.landscapeDesc');

  return (
    <div className="viewport-guard" role="alert" aria-live="polite">
      <div className="viewport-guard-card">
        <div className="viewport-guard-brand">
          <img src={iconLogo} alt="iBooth Icon" style={{ width: '30px', height: '30px', borderRadius: '8px', objectFit: 'contain' }} />
          <img src={theme === 'dark' ? whiteLogo : defaultLogo} alt="iBooth" style={{ width: 'auto', height: '24px', objectFit: 'contain' }} />
        </div>

        <h1 className="viewport-guard-title">{title}</h1>
        <p className="viewport-guard-desc">{description}</p>

        {isEditorDesktopOnly ? (
          <Button variant="primary" onClick={() => navigate('/')} style={{ minHeight: '44px', padding: '0 20px' }}>
            {t('viewport.backToCatalog')}
          </Button>
        ) : (
          <div className="viewport-guard-meta">
            <span>
              {t('viewport.current')}: <strong>{viewport.width} × {viewport.height}</strong>
            </span>
            <span className="viewport-guard-dot" aria-hidden="true">•</span>
            <span>
              {t('viewport.minimum')}: <strong>{t('viewport.minDimensions', { width: MIN_WIDTH, height: MIN_HEIGHT })}</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
