import React, { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { isElectron } from '../core/platform.js';

function readAnalyticsConsent() {
  if (typeof window === 'undefined') return false;
  if (isElectron()) return true;
  try {
    return window.localStorage.getItem('ibooth-cookie-consent') === 'true';
  } catch {
    return false;
  }
}

export function AnalyticsGate() {
  const [enabled, setEnabled] = useState(readAnalyticsConsent);

  useEffect(() => {
    const sync = () => setEnabled(readAnalyticsConsent());
    sync();
    window.addEventListener('ibooth:cookie-consent-resolved', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('ibooth:cookie-consent-resolved', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (!enabled) return null;
  return <Analytics />;
}
