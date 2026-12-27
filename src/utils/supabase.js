import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

if (!isSupabaseConfigured) {
  console.warn('[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY; running in offline-only mode.');
}

const memoryStorage = new Map();

const hasElectronSafeVault = () =>
  typeof window !== 'undefined' && Boolean(window.electronAPI?.auth?.getItem);

const readCookie = (key) => {
  if (typeof document === 'undefined') return null;
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp('(?:^|; )' + escapedKey + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
};

const clearCookie = (key) => {
  if (typeof document === 'undefined') return;
  document.cookie = `${key}=; max-age=0; path=/; SameSite=Lax`;
};

const readLegacyPlaintext = (key) => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return readCookie(key);
};

const clearLegacyPlaintext = (key) => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
  clearCookie(key);
};

// In Electron, store Supabase session tokens encrypted via safeStorage (keychain/DPAPI).
// On web, use localStorage (no 4 KB cookie limit) with cookie/memory fallback.
const authStorage = {
  getItem: (key) => {
    if (hasElectronSafeVault()) {
      return (async () => {
        const encryptedValue = await window.electronAPI.auth.getItem(key);
        if (encryptedValue !== null) return encryptedValue;

        const legacy = readLegacyPlaintext(key);
        if (legacy !== null) {
          await window.electronAPI.auth.setItem(key, legacy);
          clearLegacyPlaintext(key);
          return legacy;
        }
        return null;
      })();
    }

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = window.localStorage.getItem(key);
        if (stored !== null) return stored;

        const legacyCookie = readCookie(key);
        if (legacyCookie !== null) {
          window.localStorage.setItem(key, legacyCookie);
          clearCookie(key);
          return legacyCookie;
        }
        return null;
      }
    } catch {
      // Fall through to memory/cookie fallback
    }
    if (memoryStorage.has(key)) return memoryStorage.get(key);
    return readCookie(key);
  },
  setItem: (key, value) => {
    if (hasElectronSafeVault()) {
      return (async () => {
        await window.electronAPI.auth.setItem(key, value);
        clearLegacyPlaintext(key);
      })();
    }

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        clearCookie(key);
        return;
      }
    } catch {
      // Fall through to memory fallback
    }
    memoryStorage.set(key, value);
  },
  removeItem: (key) => {
    if (hasElectronSafeVault()) {
      return (async () => {
        await window.electronAPI.auth.removeItem(key);
        clearLegacyPlaintext(key);
        memoryStorage.delete(key);
      })();
    }

    clearLegacyPlaintext(key);
    memoryStorage.delete(key);
  }
};

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'placeholder-anon-key',
  {
    auth: {
      storageKey: 'ibooth-auth-cookie',
      storage: authStorage,
      autoRefreshToken: isSupabaseConfigured,
      persistSession: isSupabaseConfigured,
      detectSessionInUrl: isSupabaseConfigured
    }
  }
);
