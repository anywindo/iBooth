import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

if (!isSupabaseConfigured) {
  console.warn('[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY; running in offline-only mode.');
}

const memoryStorage = new Map();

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

// Use localStorage (no 4 KB cookie limit that silently drops Google OAuth sessions),
// migrating any existing cookie session and falling back to memory if unavailable.
const authStorage = {
  getItem: (key) => {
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
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
    memoryStorage.delete(key);
    clearCookie(key);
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
