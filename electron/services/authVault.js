import { app, safeStorage } from 'electron';
import fs from 'fs';
import path from 'path';

function getVaultFilePath() {
  const dir = path.join(app.getPath('userData'), 'auth');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  return path.join(dir, 'auth-vault.json');
}

function readVaultMap() {
  const filePath = getVaultFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore corrupted vault file
  }
  return {};
}

function writeVaultMap(map) {
  try {
    fs.writeFileSync(getVaultFilePath(), JSON.stringify(map, null, 2), { mode: 0o600 });
    return true;
  } catch (err) {
    console.error('[Auth] Failed to write auth-vault.json:', err?.message || err);
    return false;
  }
}

export function getAuthItem(key) {
  if (typeof key !== 'string' || !key) return null;
  const vault = readVaultMap();
  const raw = vault[key];
  if (typeof raw !== 'string') return null;

  try {
    if (raw.startsWith('enc:v1:')) {
      if (!safeStorage.isEncryptionAvailable()) return null;
      const buf = Buffer.from(raw.slice('enc:v1:'.length), 'base64');
      return safeStorage.decryptString(buf);
    }
    if (raw.startsWith('b64:v1:')) {
      return Buffer.from(raw.slice('b64:v1:'.length), 'base64').toString('utf8');
    }
  } catch (err) {
    console.warn('[Auth] Failed to decrypt auth item:', err?.message || err);
    return null;
  }
  return null;
}

export function setAuthItem(key, value) {
  if (typeof key !== 'string' || !key) return false;
  const vault = readVaultMap();
  const str = String(value ?? '');
  try {
    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(str).toString('base64');
      vault[key] = `enc:v1:${encrypted}`;
    } else {
      vault[key] = `b64:v1:${Buffer.from(str, 'utf8').toString('base64')}`;
    }
    return writeVaultMap(vault);
  } catch (err) {
    console.error('[Auth] Failed to encrypt auth item:', err?.message || err);
    return false;
  }
}

export function removeAuthItem(key) {
  if (typeof key !== 'string' || !key) return false;
  const vault = readVaultMap();
  if (!(key in vault)) return true;
  delete vault[key];
  return writeVaultMap(vault);
}
