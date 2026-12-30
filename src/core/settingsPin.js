const SETTINGS_PIN_KEY = 'ibooth-settings-pin-hash';
const SETTINGS_PIN_LENGTH_KEY = 'ibooth-settings-pin-length';
const PIN_REGEX = /^\d{4,8}$/;

export function isValidPinFormat(pin) {
  return typeof pin === 'string' && PIN_REGEX.test(pin.trim());
}

export function hasSettingsPin() {
  try {
    return Boolean(localStorage.getItem(SETTINGS_PIN_KEY));
  } catch {
    return false;
  }
}

export function recordSettingsPinLength(pin) {
  try {
    const len = String(pin).trim().length;
    if (len >= 4 && len <= 8) {
      localStorage.setItem(SETTINGS_PIN_LENGTH_KEY, String(len));
    }
  } catch {
    // ignore storage errors
  }
}

export function getSettingsPinLength() {
  try {
    const stored = Number(localStorage.getItem(SETTINGS_PIN_LENGTH_KEY));
    if (stored >= 4 && stored <= 8) return stored;
  } catch {
    // ignore storage errors
  }
  return null;
}

async function hashPin(pin) {
  const normalized = String(pin).trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`ibooth-pin-v1:${normalized}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback if SubtleCrypto is unavailable
  let h = 2166136261;
  const str = `ibooth-pin-v1:${normalized}`;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

export async function saveSettingsPin(pin) {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN must be 4 to 8 digits.');
  }
  const hashed = await hashPin(pin);
  localStorage.setItem(SETTINGS_PIN_KEY, hashed);
  localStorage.setItem(SETTINGS_PIN_LENGTH_KEY, String(String(pin).trim().length));
}

export function clearSettingsPin() {
  localStorage.removeItem(SETTINGS_PIN_KEY);
  localStorage.removeItem(SETTINGS_PIN_LENGTH_KEY);
}

export async function verifySettingsPin(pin) {
  try {
    const stored = localStorage.getItem(SETTINGS_PIN_KEY);
    if (!stored) return false;
    const hashed = await hashPin(pin);
    return hashed === stored;
  } catch {
    return false;
  }
}
