import React, { useEffect, useState } from 'react';
import { useStore } from '../core/useStore';
import { isElectron } from '../core/platform.js';
import defaultLogo from '../assets/ibootlogo-cb.png';
import whiteLogo from '../assets/ibootlogo-cw.png';
import iconLogo from '../assets/favicon.png';

const MIN_WIDTH = 1024;
const MIN_HEIGHT = 576; // 1024 x 576 = 16:9 landscape
const MIN_ASPECT_RATIO = 16 / 9 - 0.01; // Allow tiny rounding tolerance for 16:9 viewports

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

function getViewportState() {
  if (typeof window === 'undefined') {
    return { blocked: false, reason: null, width: 1920, height: 1080 };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const aspectRatio = height > 0 ? width / height : 0;
  const isPortrait = width <= height;

  if (isElectron()) {
    return {
      blocked: isPortrait,
      reason: isPortrait ? 'portrait' : null,
      width,
      height,
    };
  }

  if (detectMobileDevice()) {
    return { blocked: true, reason: 'mobile', width, height };
  }

  if (isPortrait) {
    return { blocked: true, reason: 'portrait', width, height };
  }

  if (width < MIN_WIDTH || height < MIN_HEIGHT || aspectRatio < MIN_ASPECT_RATIO) {
    return { blocked: true, reason: 'aspect', width, height };
  }

  return { blocked: false, reason: null, width, height };
}

export function ViewportGuard({ children }) {
  const theme = useStore((store) => store.theme);
  const [viewport, setViewport] = useState(getViewportState);

  useEffect(() => {
    const update = () => setViewport(getViewportState());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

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
  const title = isMobile ? 'Unavailable on Mobile' : 'Landscape Display Required';
  const description = isMobile
    ? 'iBooth is designed for desktop and widescreen booths and is not available on mobile devices.'
    : 'iBooth requires a widescreen landscape viewport of at least 16:9 (min. 1024 × 576). Rotate your device or widen your browser window to continue.';

  return (
    <div className="viewport-guard" role="alert" aria-live="polite">
      <div className="viewport-guard-card">
        <div className="viewport-guard-brand">
          <img src={iconLogo} alt="iBooth Icon" style={{ width: '30px', height: '30px', borderRadius: '8px', objectFit: 'contain' }} />
          <img src={theme === 'dark' ? whiteLogo : defaultLogo} alt="iBooth" style={{ width: 'auto', height: '24px', objectFit: 'contain' }} />
        </div>

        <h1 className="viewport-guard-title">{title}</h1>
        <p className="viewport-guard-desc">{description}</p>

        <div className="viewport-guard-meta">
          <span>
            Current: <strong>{viewport.width} × {viewport.height}</strong>
          </span>
          <span className="viewport-guard-dot" aria-hidden="true">•</span>
          <span>
            Minimum: <strong>16:9 Landscape ({MIN_WIDTH} × {MIN_HEIGHT})</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
