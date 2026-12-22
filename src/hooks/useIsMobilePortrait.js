import { useEffect, useState } from 'react';
import { isElectron } from '../core/platform.js';

export const MOBILE_PORTRAIT_MAX_WIDTH = 768;

/**
 * Returns true when running in a web browser on a narrow portrait viewport.
 * Always returns false on SSR or inside Electron.
 */
export function isMobilePortraitViewport() {
  if (typeof window === 'undefined') return false;
  if (isElectron()) return false;
  return window.innerWidth <= window.innerHeight;
}

/**
 * Reactive hook that tracks whether the current viewport is a mobile portrait screen.
 */
export function useIsMobilePortrait() {
  const [isMobilePortrait, setIsMobilePortrait] = useState(isMobilePortraitViewport);

  useEffect(() => {
    const update = () => setIsMobilePortrait(isMobilePortraitViewport());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isMobilePortrait;
}
