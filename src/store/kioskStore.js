import { create } from 'zustand';
import { getLocalMediaUrl, isElectron } from '../core/platform.js';
import {
  acknowledgeKioskCommand,
  deleteKioskTemplate,
  fetchKioskCommand,
  fetchKioskManagedTemplates,
  registerKioskDevice,
  sendKioskHeartbeat,
  upsertKioskTemplate,
} from '../core/kioskApi.js';
import { resolveDeviceLockState } from '../core/deviceSchedule.js';
import { useAuthStore } from './authStore.js';
import { getFirstKioskGate, useStore } from '../core/useStore.js';
import { DEFAULT_EXPORT_SETTINGS, DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import notifSound from '../assets/notif.mp3';

const processedCommandIds = new Set();
const cancelledCommandIds = new Set();

export const KIOSK_GO_HOME_EVENT = 'ibooth:kiosk-go-home';

export function requestKioskHome() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(KIOSK_GO_HOME_EVENT));
  if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
    window.history.replaceState(window.history.state, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
}
let templateSyncChain = Promise.resolve();
let hasInitialTemplateSynced = false;
let localTemplateListenerAttached = false;

async function repairIdlessLocalTemplates() {
  if (
    !window.electronAPI?.templates?.list ||
    !window.electronAPI?.templates?.save
  ) {
    return false;
  }
  const rawList = await window.electronAPI.templates.list().catch(() => []);
  if (!Array.isArray(rawList)) return false;
  const idless = rawList.filter(
    (t) => t && typeof t === 'object' && (typeof t.id !== 'string' || !t.id.trim())
  );
  if (idless.length === 0) return false;

  for (const tpl of idless) {
    const origId = tpl.id;
    await window.electronAPI.templates
      .save({
        ...tpl,
        id: crypto.randomUUID(),
        dirtyForDash: true,
      })
      .catch(() => {});
    if (window.electronAPI?.templates?.delete) {
      await window.electronAPI.templates.delete(origId).catch(() => {});
    }
  }
  return true;
}

async function resolveRendererFrameForDashPush(tpl) {
  const rawFrame = typeof tpl?.frameImage === 'string' ? tpl.frameImage.trim() : '';
  if (!rawFrame) return '';
  if (
    rawFrame.startsWith('data:image/') ||
    rawFrame.startsWith('https://') ||
    rawFrame.startsWith('http://')
  ) {
    return rawFrame;
  }

  const baseName = rawFrame.split(/[\\/]/).pop() || '';
  if (tpl?.remoteFrameUrl && baseName.startsWith('dash_')) {
    return tpl.remoteFrameUrl;
  }

  try {
    const mediaUrl = getLocalMediaUrl(rawFrame);
    const res = await fetch(mediaUrl);
    if (!res.ok) return tpl?.remoteFrameUrl || '';
    const blob = await res.blob();
    if (blob.size > 10 * 1024 * 1024) return '';
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve(tpl?.remoteFrameUrl || '');
      reader.readAsDataURL(blob);
    });
  } catch {
    return tpl?.remoteFrameUrl || '';
  }
}

function normalizeExportSettings(raw, fallback = DEFAULT_EXPORT_SETTINGS) {
  const base = {
    ...DEFAULT_EXPORT_SETTINGS,
    ...(fallback && typeof fallback === 'object' ? fallback : {}),
  };
  const input = raw && typeof raw === 'object' ? raw : {};

  const format =
    input.format === 'jpeg' || input.format === 'png' ? input.format : base.format;
  const parsedPpi = Number(input.ppi);
  const ppi = [150, 300, 600].includes(parsedPpi) ? parsedPpi : base.ppi;
  const colorMode =
    input.colorMode === 'cmyk' || input.colorMode === 'rgb'
      ? input.colorMode
      : base.colorMode;
  const includeBleed =
    typeof input.includeBleed === 'boolean'
      ? input.includeBleed
      : Boolean(base.includeBleed);
  const parsedBleed = Number(input.bleed);
  const bleed =
    input.bleed !== undefined && Number.isFinite(parsedBleed)
      ? Math.min(25, Math.max(0, parsedBleed))
      : Number(base.bleed ?? 2);
  const bleedColor =
    typeof input.bleedColor === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(input.bleedColor.trim())
      ? input.bleedColor.trim()
      : base.bleedColor || '#ffffff';

  return { format, ppi, colorMode, includeBleed, bleed, bleedColor };
}

const KIOSK_OPTION_BOOL_KEYS = [
  'disableLogin',
  'disableEditing',
  'disableLanguageSwitch',
  'disableThemeSwitch',
  'disableTutorial',
  'disableCloudTemplates',
  'disableCatalogFilters',
  'disableTemplateSocial',
  'allowBackToCatalog',
  'disableCameraSelect',
  'disableEffects',
  'disableRetake',
  'disableMirrorToggle',
  'disableTimerControl',
  'disableAutoMode',
  'disablePrinting',
  'disableQrShare',
  'allowDirectDownload',
  'disableLiveOutputs',
  'disableBackToBooth',
];

function normalizeKioskOptions(
  raw,
  fallback = DEFAULT_KIOSK_SETTINGS,
  kioskActiveFallback = false
) {
  const base = {
    ...DEFAULT_KIOSK_SETTINGS,
    ...(fallback && typeof fallback === 'object' ? fallback : {}),
  };
  const input = raw && typeof raw === 'object' ? raw : {};

  const parsedDuration = Number(input.sessionDurationMinutes);
  const sessionDurationMinutes =
    input.sessionDurationMinutes !== undefined && Number.isFinite(parsedDuration)
      ? Math.min(120, Math.max(0, Math.round(parsedDuration)))
      : Math.min(120, Math.max(0, Math.round(Number(base.sessionDurationMinutes ?? 10) || 0)));

  const parsedMaxCopies = Number(input.maxPrintCopies);
  const maxPrintCopies =
    input.maxPrintCopies !== undefined && Number.isFinite(parsedMaxCopies)
      ? Math.min(20, Math.max(0, Math.round(parsedMaxCopies)))
      : Math.min(20, Math.max(0, Math.round(Number(base.maxPrintCopies ?? 0) || 0)));

  const out = {
    kioskActive:
      typeof input.kioskActive === 'boolean'
        ? input.kioskActive
        : Boolean(kioskActiveFallback),
    sessionDurationMinutes,
    maxPrintCopies,
    termsEnabled:
      typeof input.termsEnabled === 'boolean'
        ? input.termsEnabled
        : Boolean(base.termsEnabled),
    termsTitle:
      typeof input.termsTitle === 'string'
        ? input.termsTitle.trim().slice(0, 120) || 'Terms & Privacy'
        : base.termsTitle || 'Terms & Privacy',
    customTermsMarkdown:
      typeof input.customTermsMarkdown === 'string'
        ? input.customTermsMarkdown.slice(0, 16000)
        : String(base.customTermsMarkdown || ''),
  };

  for (const key of KIOSK_OPTION_BOOL_KEYS) {
    out[key] =
      typeof input[key] === 'boolean' ? input[key] : Boolean(base[key]);
  }

  return out;
}

function normalizeBrandingOptions(raw, fallback = DEFAULT_KIOSK_SETTINGS) {
  const base = {
    ...DEFAULT_KIOSK_SETTINGS,
    ...(fallback && typeof fallback === 'object' ? fallback : {}),
  };
  const input = raw && typeof raw === 'object' ? raw : {};

  const pickColor = (val, def) => {
    if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
      return val.trim();
    }
    return def;
  };

  const pickImageUrl = (val, def) => {
    if (typeof val === 'string') {
      return val.slice(0, 350_000);
    }
    return typeof def === 'string' ? def.slice(0, 350_000) : '';
  };

  const parsedOpacity = Number(input.welcomeOverlayOpacity);
  const welcomeOverlayOpacity =
    input.welcomeOverlayOpacity !== undefined && Number.isFinite(parsedOpacity)
      ? Math.round(Math.min(1, Math.max(0, parsedOpacity)) * 100) / 100
      : Math.round(Math.min(1, Math.max(0, Number(base.welcomeOverlayOpacity ?? 0.45))) * 100) / 100;

  return {
    welcomeEnabled:
      typeof input.welcomeEnabled === 'boolean'
        ? input.welcomeEnabled
        : Boolean(base.welcomeEnabled),
    welcomeTitle:
      typeof input.welcomeTitle === 'string'
        ? input.welcomeTitle.slice(0, 120)
        : String(base.welcomeTitle ?? 'Welcome to iBooth'),
    welcomeSubtitle:
      typeof input.welcomeSubtitle === 'string'
        ? input.welcomeSubtitle.slice(0, 240)
        : String(base.welcomeSubtitle ?? 'Tap anywhere to start your photo session'),
    welcomeButtonText:
      typeof input.welcomeButtonText === 'string'
        ? input.welcomeButtonText.slice(0, 80)
        : String(base.welcomeButtonText ?? 'Start Photo Session'),
    welcomeLogoUrl: pickImageUrl(input.welcomeLogoUrl, base.welcomeLogoUrl),
    welcomeBackgroundType:
      input.welcomeBackgroundType === 'color' || input.welcomeBackgroundType === 'image'
        ? input.welcomeBackgroundType
        : base.welcomeBackgroundType === 'color'
          ? 'color'
          : 'image',
    welcomeBackgroundColor: pickColor(
      input.welcomeBackgroundColor,
      base.welcomeBackgroundColor || '#0f172a'
    ),
    welcomeBackgroundImage: pickImageUrl(
      input.welcomeBackgroundImage,
      base.welcomeBackgroundImage
    ),
    welcomeAccentColor: pickColor(
      input.welcomeAccentColor ?? input.mainUiAccentColor,
      base.welcomeAccentColor || base.mainUiAccentColor || '#6d28d9'
    ),
    welcomeTextColor: pickColor(
      input.welcomeTextColor,
      base.welcomeTextColor || '#ffffff'
    ),
    welcomeOverlayOpacity,
    mainUiBrandName:
      typeof input.mainUiBrandName === 'string'
        ? input.mainUiBrandName.slice(0, 80)
        : String(base.mainUiBrandName ?? ''),
    mainUiTheme:
      input.mainUiTheme === 'inherit' ||
      input.mainUiTheme === 'light' ||
      input.mainUiTheme === 'dark'
        ? input.mainUiTheme
        : base.mainUiTheme === 'light' || base.mainUiTheme === 'dark'
          ? base.mainUiTheme
          : 'inherit',
    mainUiLogoUrl: pickImageUrl(input.mainUiLogoUrl, base.mainUiLogoUrl),
    mainUiAccentColor: pickColor(
      input.welcomeAccentColor ?? input.mainUiAccentColor,
      base.welcomeAccentColor || base.mainUiAccentColor || '#6d28d9'
    ),
  };
}

function playNotifTone() {
  try {
    const audio = new Audio(notifSound);
    audio.volume = 0.7;
    audio.play().catch(() => {});
  } catch {
    // Ignore audio playback errors
  }
}

function createTestPrintDataUrl({ deviceName, deviceId }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#6000ff';
  ctx.fillRect(0, 0, canvas.width, 180);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('iBooth Test Print', 80, 110);

  ctx.fillStyle = '#111118';
  ctx.font = 'bold 42px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`Mesin: ${deviceName || 'iBooth Kiosk'}`, 80, 320);

  ctx.fillStyle = '#5a5a6e';
  ctx.font = '32px monospace';
  ctx.fillText(`Device ID: ${deviceId || '-'}`, 80, 390);
  ctx.fillText(
    `Waktu (WIB): ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`,
    80,
    450
  );

  // CMYK & RGB calibration bars
  const swatches = ['#00bcd4', '#e91e63', '#ffeb3b', '#111118', '#ef4444', '#22c55e', '#3b82f6'];
  const barW = Math.floor((canvas.width - 160) / swatches.length);
  swatches.forEach((color, idx) => {
    ctx.fillStyle = color;
    ctx.fillRect(80 + idx * barW, 560, barW - 12, 160);
  });

  ctx.strokeStyle = '#d2d2df';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, canvas.width - 80, canvas.height - 80);

  return canvas.toDataURL('image/png');
}

function getUserMediaWithTimeout(constraints, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Kamera timeout saat membuka perangkat'));
    }, timeoutMs);

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((stream) => {
        clearTimeout(timer);
        if (settled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        settled = true;
        resolve(stream);
      })
      .catch((err) => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        reject(err);
      });
  });
}

// The test photo only needs to reach the dashboard once; afterwards it's dropped from hardware_config
const CAMERA_TEST_SNAPSHOT_TTL_MS = 2 * 60 * 1000;
const HARDWARE_CONFIG_RESEND_MS = 10 * 60 * 1000;
let lastSentHardwareConfig = { json: null, at: 0 };
let heartbeatChain = Promise.resolve();
let heartbeatActive = false;
let commandChain = Promise.resolve();
const HARDWARE_SETTING_SLICES = [
  'cameraSettings',
  'printerSettings',
  'exportSettings',
  'kioskOptions',
  'brandingOptions',
];
const lastHardwareSliceMs = Object.fromEntries(
  HARDWARE_SETTING_SLICES.map((slice) => [slice, 0])
);

function shouldApplyHardwareSlice(slice, createdMs) {
  if (!Number.isFinite(createdMs) || createdMs <= 0) return true;
  if (createdMs < (lastHardwareSliceMs[slice] || 0)) return false;
  lastHardwareSliceMs[slice] = createdMs;
  return true;
}

function cameraTestForHeartbeat(test) {
  if (!test?.snapshotDataUrl) return test;
  const testedAtMs = new Date(test.testedAt).getTime();
  if (Number.isFinite(testedAtMs) && Date.now() - testedAtMs <= CAMERA_TEST_SNAPSHOT_TTL_MS) {
    return test;
  }
  const { snapshotDataUrl: _snapshot, ...rest } = test;
  return rest;
}

async function captureCameraTestSnapshot(
  targetDeviceId,
  { minTimestampMs = 0, commandId = null } = {}
) {
  const makeTestedAt = () =>
    new Date(Math.max(Date.now(), Number(minTimestampMs) || 0)).toISOString();

  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      error: 'API kamera (getUserMedia) tidak tersedia di perangkat ini.',
      testedAt: makeTestedAt(),
      ...(commandId ? { commandId } : {}),
    };
  }

  let stream = null;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.style.position = 'fixed';
  video.style.left = '-9999px';
  video.style.top = '-9999px';
  video.style.width = '1px';
  video.style.height = '1px';
  video.style.opacity = '0';
  video.style.pointerEvents = 'none';
  if (document.body) {
    document.body.appendChild(video);
  }

  try {
    try {
      const constraints = targetDeviceId
        ? { video: { deviceId: { exact: targetDeviceId } }, audio: false }
        : { video: true, audio: false };
      stream = await getUserMediaWithTimeout(constraints, 6000);
    } catch {
      if (!targetDeviceId) throw new Error('Kamera tidak dapat diakses');
      stream = await getUserMediaWithTimeout({ video: true, audio: false }, 6000);
    }

    const readyPromise = new Promise((resolve, reject) => {
      let done = false;
      const cleanup = () => {
        video.onloadeddata = null;
        video.oncanplay = null;
        video.onerror = null;
      };
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cleanup();
        resolve();
      };
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error('Kamera timeout saat memuat preview'));
      }, 4500);

      video.onloadeddata = finish;
      video.oncanplay = finish;
      video.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error('Gagal membaca stream kamera'));
      };
    });

    video.srcObject = stream;
    video.play().catch(() => {});

    if (video.readyState < 2) {
      await readyPromise;
    }

    await new Promise((resolve) => setTimeout(resolve, 200));

    const rawW = video.videoWidth || 640;
    const rawH = video.videoHeight || 480;
    const maxW = 480;
    const scale = rawW > maxW ? maxW / rawW : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(rawW * scale));
    canvas.height = Math.max(1, Math.round(rawH * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }

    const track = stream.getVideoTracks()[0];
    return {
      ok: true,
      deviceLabel: track?.label || 'Kamera Aktif',
      width: rawW,
      height: rawH,
      snapshotDataUrl: canvas.toDataURL('image/jpeg', 0.68),
      testedAt: makeTestedAt(),
      ...(commandId ? { commandId } : {}),
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'Gagal mengakses kamera',
      testedAt: makeTestedAt(),
      ...(commandId ? { commandId } : {}),
    };
  } finally {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    video.srcObject = null;
    if (video.parentNode) {
      video.parentNode.removeChild(video);
    }
  }
}

// A registered device only charges while kiosk mode is running; desktop mode is always free
export function isPaywallActive() {
  return (
    isElectron() &&
    Boolean(useKioskStore.getState().kioskModeEnabled) &&
    Boolean(useStore.getState().isKioskActive)
  );
}

export const useKioskStore = create((set, get) => ({
  initialized: false,
  deviceId: '',
  deviceName: 'iBooth Kiosk',
  kioskModeEnabled: false,
  kioskUuid: null,
  tenantId: null,
  merchantName: '',
  defaultPriceIdr: 25000,
  reprintPriceIdr: null,
  operationMode: 'paid',
  licenseStatus: 'active',
  licenseExpiresAt: null,
  maintenanceMode: false,
  maintenanceMessage: null,
  maintenanceModeRaw: false,
  maintenanceMessageRaw: null,
  operatingHoursEnabled: false,
  openTime: null,
  closeTime: null,
  closedBySchedule: false,
  printCount: 0,
  paperCapacity: 0,
  cameraStatus: 'unknown',
  printerStatus: 'unknown',
  lastCameraTest: null,
  lastHeartbeatAt: null,
  syncError: null,
  isSyncing: false,
  freeSessionCredits: 0,
  authorizedBoothPass: null,
  pendingVoucher: null,
  pendingVoucherCode: null,
  remoteUnlockUntil: 0,
  rememberMe: true,
  rememberedEmail: '',

  initKiosk: async () => {
    if (!isElectron() || !window.electronAPI?.kiosk?.getState) {
      set({ initialized: true });
      return;
    }

    if (typeof window !== 'undefined' && !localTemplateListenerAttached) {
      localTemplateListenerAttached = true;
      window.addEventListener('ibooth:local-templates-changed', () => {
        get().syncTemplatesWithDash({ silent: true }).catch(() => {});
      });
    }

    try {
      const diskState = await window.electronAPI.kiosk.getState();
      set({
        initialized: true,
        deviceId: diskState.deviceId || '',
        deviceName: diskState.deviceName || 'iBooth Kiosk',
        kioskModeEnabled: Boolean(diskState.kioskModeEnabled),
        kioskUuid: diskState.kioskUuid || null,
        tenantId: diskState.tenantId || null,
        merchantName: diskState.merchantName || '',
        defaultPriceIdr: Number(diskState.defaultPriceIdr) || 25000,
        printCount: Number(diskState.printCount) || 0,
        paperCapacity: Number(diskState.paperCapacity) || 0,
        rememberMe: diskState.rememberMe !== false,
        rememberedEmail: diskState.rememberedEmail || '',
      });
    } catch (err) {
      console.warn('[KioskStore] Failed to initialize kiosk state:', err);
      set({ initialized: true });
    }
  },

  persistPartial: async (partial) => {
    set(partial);
    if (isElectron() && window.electronAPI?.kiosk?.saveState) {
      await window.electronAPI.kiosk.saveState(partial).catch(() => {});
    }
  },

  probeHardwareStatuses: async () => {
    const storeState = useStore.getState();
    const cam = storeState.cameraSettings || { deviceId: '', deviceLabel: '' };
    const ps = storeState.printerSettings || { enabled: false, deviceName: '', optionsByPrinter: {} };

    let cameraStatus = 'unknown';
    let cameras = [];
    try {
      if (navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        cameraStatus = videoInputs.length > 0 ? 'ready' : 'missing';
        cameras = videoInputs.map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      }
    } catch {
      cameraStatus = 'error';
    }

    let printerStatus = 'manual';
    let printers = [];
    const printerOptionsByName = {};
    try {
      if (window.electronAPI?.print?.getPrinters) {
        const rawPrinters = await window.electronAPI.print.getPrinters();
        printers = Array.isArray(rawPrinters)
          ? rawPrinters.map((p) => ({
              name: p.name,
              isDefault: Boolean(p.isDefault),
            }))
          : [];
        if (ps?.enabled && ps?.deviceName) {
          const found = printers.some((p) => p.name === ps.deviceName);
          printerStatus = found ? 'ready' : 'offline';
        }

        if (window.electronAPI?.print?.getPrinterOptions && printers.length > 0) {
          const realPrinters = printers.filter(
            (p) => p.name !== 'Save as PDF' && p.name !== 'Dummy Printer (Test)'
          );
          const orderedNames = [
            ...(ps?.deviceName && realPrinters.some((p) => p.name === ps.deviceName)
              ? [ps.deviceName]
              : []),
            ...realPrinters.map((p) => p.name).filter((n) => n !== ps?.deviceName),
          ].slice(0, 10);

          await Promise.all(
            orderedNames.map(async (name) => {
              try {
                const opts = await window.electronAPI.print.getPrinterOptions(name);
                if (Array.isArray(opts)) {
                  printerOptionsByName[name] = opts;
                }
              } catch {
                // Ignore per-printer option fetch failure
              }
            })
          );
        }
      }
    } catch {
      printerStatus = 'error';
    }

    const exportSettings = normalizeExportSettings(storeState.exportSettings);
    let kioskActive = Boolean(storeState.isKioskActive);
    if (isElectron() && window.electronAPI?.kiosk?.get) {
      kioskActive = Boolean(
        await window.electronAPI.kiosk.get().catch(() => kioskActive)
      );
    }
    const kioskOptions = normalizeKioskOptions(
      storeState.kioskSettings,
      DEFAULT_KIOSK_SETTINGS,
      kioskActive
    );
    const brandingOptions = normalizeBrandingOptions(
      storeState.kioskSettings,
      DEFAULT_KIOSK_SETTINGS
    );

    let localTemplates = [];
    if (isElectron() && window.electronAPI?.templates?.list) {
      try {
        const rawList = await window.electronAPI.templates.list();
        if (Array.isArray(rawList)) {
          localTemplates = rawList.slice(0, 100).map((t) => ({
            id: String(t.id || ''),
            name: String(t.name || 'Untitled').slice(0, 120),
            presetId: String(t.presetId || t.preset_id || 'strip-51x152'),
            updatedAt: t.updated_at || null,
            managedByDash: Boolean(t.managedByDash),
          }));
        }
      } catch {
        localTemplates = [];
      }
    }

    const hardwareConfig = {
      cameras,
      cameraSettings: {
        deviceId: cam.deviceId || '',
        deviceLabel: cam.deviceLabel || '',
      },
      printers,
      printerSettings: {
        enabled: Boolean(ps.enabled),
        deviceName: ps.deviceName || '',
        optionsByPrinter: ps.optionsByPrinter || {},
      },
      printerOptionsByName,
      exportSettings,
      kioskOptions,
      brandingOptions,
      localTemplates,
      ...(get().lastCameraTest ? { cameraTest: cameraTestForHeartbeat(get().lastCameraTest) } : {}),
    };

    set({ cameraStatus, printerStatus });
    return { cameraStatus, printerStatus, hardwareConfig };
  },

  registerDevice: async ({ customName } = {}) => {
    if (!isElectron()) return { ok: false, error: 'Hanya tersedia di aplikasi desktop.' };
    if (!get().initialized) {
      await get().initKiosk();
    }

    const { deviceId, deviceName, paperCapacity } = get();
    const targetName = (customName ?? deviceName ?? 'iBooth Kiosk').trim() || 'iBooth Kiosk';

    set({ isSyncing: true, syncError: null });
    lastSentHardwareConfig = { json: null, at: 0 };
    try {
      const res = await registerKioskDevice({
        deviceId,
        deviceName: targetName,
        paperCapacity,
      });

      const device = res.device;
      const tenant = res.tenant;
      const hasOpMode =
        device.operation_mode === 'free_event' || device.operation_mode === 'paid';
      const nextOpMode = hasOpMode ? device.operation_mode : get().operationMode;
      const lockState = resolveDeviceLockState(device, get());

      const persisted = {
        kioskUuid: device.id,
        tenantId: tenant.id,
        deviceName: device.device_name,
        merchantName: tenant.merchant_name,
        defaultPriceIdr: tenant.default_price_idr,
        printCount: device.print_count,
        paperCapacity: device.paper_capacity,
        kioskModeEnabled: true,
      };

      set({
        ...persisted,
        operationMode: nextOpMode,
        licenseStatus: device.license_status,
        licenseExpiresAt: device.license_expires_at,
        ...lockState,
        lastHeartbeatAt: new Date().toISOString(),
        syncError: null,
        isSyncing: false,
      });

      const curKioskSettings = useStore.getState().kioskSettings;
      if (hasOpMode && curKioskSettings && curKioskSettings.paymentEnabled !== (nextOpMode === 'paid')) {
        useStore.getState().setKioskSettings({
          ...curKioskSettings,
          paymentEnabled: nextOpMode === 'paid',
        });
      }

      if (window.electronAPI?.kiosk?.saveState) {
        await window.electronAPI.kiosk.saveState(persisted);
      }

      return { ok: true, device, tenant };
    } catch (err) {
      const msg = err?.message || 'Gagal mendaftarkan perangkat ke iBooth Dash.';
      set({ isSyncing: false, syncError: msg });
      return { ok: false, error: msg, code: err?.code };
    }
  },

  sendHeartbeat: async () => {
    // A command handled inside the current heartbeat may need to publish its result
    // before that heartbeat finishes. Waiting on the chain here would deadlock.
    if (heartbeatActive) {
      // Publish the latest hardware state, but do not pull commands again.
      // The in-flight command is what requested this heartbeat, and dispatching
      // it again would wait on the same command queue.
      return get().sendHeartbeatNow({ dispatchCommands: false });
    }
    // One heartbeat at a time so an older in-flight request cannot overwrite newer hardware_config
    const run = heartbeatChain.then(async () => {
      heartbeatActive = true;
      try {
        return await get().sendHeartbeatNow();
      } finally {
        heartbeatActive = false;
      }
    });
    heartbeatChain = run.then(
      () => {},
      () => {}
    );
    return run;
  },

  sendHeartbeatNow: async ({ dispatchCommands = true } = {}) => {
    if (!isElectron() || !get().deviceId) return null;
    const user = useAuthStore.getState().user;
    if (!user || user.id === 'local') return null;

    set({ isSyncing: true });
    try {
      useStore.getState().syncKioskSettingsFromStorage?.();
      const { cameraStatus, printerStatus, hardwareConfig } =
        await get().probeHardwareStatuses();
      const telemetry =
        (await window.electronAPI?.kiosk?.getSystemTelemetry?.().catch(() => null)) || {};
      const printerName = useStore.getState().printerSettings?.deviceName || null;
      const { deviceId, printCount, paperCapacity, kioskModeEnabled } = get();
      const hardwareConfigJson = JSON.stringify(hardwareConfig);
      const shouldSendHardwareConfig =
        hardwareConfigJson !== lastSentHardwareConfig.json ||
        Date.now() - lastSentHardwareConfig.at >= HARDWARE_CONFIG_RESEND_MS;
      const res = await sendKioskHeartbeat({
        deviceId,
        cameraStatus,
        printerStatus,
        printCount,
        paperCapacity,
        appVersion: telemetry.appVersion,
        osPlatform: telemetry.osPlatform,
        diskFreeMb: telemetry.diskFreeMb,
        uptimeSeconds: telemetry.uptimeSeconds,
        printerName,
        hardwareConfig: shouldSendHardwareConfig ? hardwareConfig : undefined,
      });
      if (shouldSendHardwareConfig) {
        lastSentHardwareConfig = { json: hardwareConfigJson, at: Date.now() };
      }

      const hasServerOpMode =
        res.operationMode === 'free_event' || res.operationMode === 'paid';
      const serverOpMode = hasServerOpMode ? res.operationMode : get().operationMode;
      const nextKioskUuid = res.kioskUuid || get().kioskUuid;
      const persisted = {
        kioskUuid: nextKioskUuid,
        merchantName: res.merchantName || get().merchantName,
        defaultPriceIdr: Number(res.defaultPriceIdr) || get().defaultPriceIdr,
        ...(nextKioskUuid && !kioskModeEnabled ? { kioskModeEnabled: true } : {}),
      };

      set({
        ...persisted,
        reprintPriceIdr:
          typeof res.reprintPriceIdr === 'number' ? res.reprintPriceIdr : null,
        operationMode: serverOpMode,
        licenseStatus: res.licenseStatus,
        licenseExpiresAt: res.licenseExpiresAt,
        ...(typeof res.maintenanceModeRaw === 'boolean' ||
        typeof res.operatingHoursEnabled === 'boolean'
          ? resolveDeviceLockState(
              {
                maintenanceModeRaw:
                  typeof res.maintenanceModeRaw === 'boolean'
                    ? res.maintenanceModeRaw
                    : Boolean(res.maintenanceMode) && !res.closedBySchedule,
                maintenanceMessageRaw:
                  res.maintenanceMessageRaw !== undefined
                    ? res.maintenanceMessageRaw || null
                    : res.closedBySchedule
                      ? null
                      : res.maintenanceMessage || null,
                operatingHoursEnabled: res.operatingHoursEnabled,
                openTime: res.openTime,
                closeTime: res.closeTime,
              },
              get()
            )
          : {
              maintenanceMode: Boolean(res.maintenanceMode),
              maintenanceMessage: res.maintenanceMessage || null,
              closedBySchedule: Boolean(res.closedBySchedule),
            }),
        lastHeartbeatAt: new Date().toISOString(),
        syncError: null,
        isSyncing: false,
      });

      const curKioskSettings = useStore.getState().kioskSettings;
      if (
        hasServerOpMode &&
        curKioskSettings &&
        curKioskSettings.paymentEnabled !== (serverOpMode === 'paid')
      ) {
        useStore.getState().setKioskSettings({
          ...curKioskSettings,
          paymentEnabled: serverOpMode === 'paid',
        });
      }

      if (window.electronAPI?.kiosk?.saveState) {
        await window.electronAPI.kiosk.saveState(persisted);
      }

      if (dispatchCommands && Array.isArray(res.pendingCommands)) {
        for (const cmd of res.pendingCommands) {
          await get().handleIncomingCommand(cmd);
        }
      }

      if (!hasInitialTemplateSynced) {
        get().syncTemplatesWithDash({ silent: true }).catch(() => {});
      } else if (window.electronAPI?.templates?.getPendingSync) {
        window.electronAPI.templates
          .getPendingSync()
          .then(async (pending) => {
            if (
              (pending?.upsertTemplates?.length || 0) > 0 ||
              (pending?.deletedIds?.length || 0) > 0
            ) {
              get().syncTemplatesWithDash({ silent: true }).catch(() => {});
              return;
            }
            const rawList = await window.electronAPI.templates
              .list?.()
              .catch(() => []);
            if (
              Array.isArray(rawList) &&
              rawList.some(
                (t) =>
                  t &&
                  (typeof t.id !== 'string' ||
                    !t.id.trim() ||
                    !t.managedByDash ||
                    Boolean(t.dirtyForDash))
              )
            ) {
              get().syncTemplatesWithDash({ silent: true }).catch(() => {});
            }
          })
          .catch(() => {});
      } else if (window.electronAPI?.templates?.list) {
        window.electronAPI.templates
          .list()
          .then((rawList) => {
            if (
              Array.isArray(rawList) &&
              rawList.some((t) => t && (!t.managedByDash || Boolean(t.dirtyForDash)))
            ) {
              get().syncTemplatesWithDash({ silent: true }).catch(() => {});
            }
          })
          .catch(() => {});
      }

      return res;
    } catch (err) {
      const msg = err?.message || 'Heartbeat gagal';
      if (err?.code === 'DEVICE_NOT_REGISTERED' || err?.code === 'DEVICE_TENANT_MISMATCH') {
        await get().persistPartial({ kioskUuid: null });
      }
      set({ isSyncing: false, syncError: msg });
      return null;
    }
  },

  syncTemplatesWithDash: ({ silent = false } = {}) => {
    const run = templateSyncChain.then(() =>
      get().syncTemplatesWithDashNow({ silent })
    );
    templateSyncChain = run.then(
      () => {},
      () => {}
    );
    return run;
  },

  syncTemplatesWithDashNow: async ({ silent = false } = {}) => {
    if (!isElectron()) {
      return { ok: false, error: 'Hanya tersedia di aplikasi desktop.' };
    }
    const deviceId = get().deviceId;
    const user = useAuthStore.getState().user;
    if (!deviceId || !user || user.id === 'local') {
      return { ok: false, error: 'Perangkat kiosk belum terdaftar atau belum login.' };
    }
    if (!window.electronAPI?.templates?.syncManaged) {
      return { ok: false, error: 'Template sync is unavailable.' };
    }

    await repairIdlessLocalTemplates().catch(() => false);

    const hasNativePendingSync = Boolean(
      window.electronAPI?.templates?.getPendingSync
    );

    let upsertTemplates = [];
    let deletedIds = [];
    if (hasNativePendingSync) {
      const pending = await window.electronAPI.templates.getPendingSync();
      upsertTemplates = Array.isArray(pending?.upsertTemplates)
        ? pending.upsertTemplates
        : [];
      deletedIds = Array.isArray(pending?.deletedIds)
        ? pending.deletedIds
        : [];
    } else if (window.electronAPI?.templates?.list) {
      const rawList = await window.electronAPI.templates.list();
      const dirtyList = Array.isArray(rawList)
        ? rawList.filter(
            (t) => t && (!t.managedByDash || Boolean(t.dirtyForDash))
          )
        : [];
      upsertTemplates = await Promise.all(
        dirtyList.map(async (t) => ({
          ...t,
          _origId: t.id,
          id: t.id || crypto.randomUUID(),
          frameImage: await resolveRendererFrameForDashPush(t),
        }))
      );
    }

    const syncedLocalIds = [];
    const deletedOrigIds = [];
    const pushErrors = [];
    for (const tpl of upsertTemplates) {
      const { _origId, ...cleanTpl } = tpl;
      try {
        await upsertKioskTemplate({
          deviceId,
          template: cleanTpl,
          localId: cleanTpl.id,
          clientUpdatedAt: cleanTpl.updated_at,
        });
        syncedLocalIds.push(cleanTpl.id);
        deletedOrigIds.push(_origId);
      } catch (err) {
        const msg = err?.message || 'Push failed';
        pushErrors.push(msg);
        console.warn(
          '[KioskStore] Failed to push local template to Dash:',
          cleanTpl?.id,
          msg
        );
      }
    }

    if (!hasNativePendingSync && window.electronAPI?.templates?.delete) {
      for (const origId of deletedOrigIds) {
        await window.electronAPI.templates.delete(origId).catch(() => {});
      }
    }

    const ackDeletedIds = [];
    for (const delId of deletedIds) {
      try {
        await deleteKioskTemplate({ deviceId, templateId: delId });
        ackDeletedIds.push(delId);
      } catch (err) {
        console.warn(
          '[KioskStore] Failed to delete template on Dash:',
          delId,
          err?.message || err
        );
      }
    }

    const payload = await fetchKioskManagedTemplates({ deviceId });
    const result = await window.electronAPI.templates.syncManaged({
      templates: Array.isArray(payload?.templates) ? payload.templates : [],
      replaceManaged: true,
      syncedAt: payload?.syncedAt,
      ackDeletedIds,
      syncedLocalIds,
    });

    hasInitialTemplateSynced = true;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ibooth:templates-synced'));
    }

    get().sendHeartbeat().catch(() => {});

    if (
      upsertTemplates.length > 0 &&
      syncedLocalIds.length === 0 &&
      pushErrors.length > 0
    ) {
      return {
        ok: false,
        error: pushErrors[0],
        count: Number(result?.count) || 0,
      };
    }

    const count = Number(result?.count) || 0;
    if (!silent) {
      useStore
        .getState()
        .showToast(`${count} template lokal disinkronkan dua arah.`, 'success');
    }

    return {
      ok: true,
      count,
      pushed: syncedLocalIds.length,
      deleted: ackDeletedIds.length,
    };
  },

  recordPrintJob: async (copies = 1) => {
    if (!isElectron() || !window.electronAPI?.kiosk?.incrementPrintCount) return;
    try {
      const updated = await window.electronAPI.kiosk.incrementPrintCount(copies);
      set({ printCount: Number(updated.printCount) || 0 });
      if (get().kioskUuid || get().kioskModeEnabled) {
        get().sendHeartbeat().catch(() => {});
      }
    } catch (err) {
      console.warn('[KioskStore] Failed to record print job:', err);
    }
  },

  refreshScheduleLock: () => {
    const lockState = resolveDeviceLockState(
      {
        maintenanceModeRaw: get().maintenanceModeRaw,
        maintenanceMessageRaw: get().maintenanceMessageRaw,
        operatingHoursEnabled: get().operatingHoursEnabled,
        openTime: get().openTime,
        closeTime: get().closeTime,
      },
      get()
    );
    if (
      lockState.maintenanceMode === get().maintenanceMode &&
      lockState.maintenanceMessage === get().maintenanceMessage &&
      lockState.closedBySchedule === get().closedBySchedule
    ) {
      return;
    }
    set(lockState);
  },

  markRemoteCommandCancelled: (commandId) => {
    if (!commandId) return;
    cancelledCommandIds.add(commandId);
    processedCommandIds.add(commandId);
  },

  applyRealtimeDeviceUpdate: (row) => {
    if (!row || typeof row !== 'object') return;
    const hasOpMode =
      row.operation_mode === 'free_event' || row.operation_mode === 'paid';
    const nextOpMode = hasOpMode ? row.operation_mode : get().operationMode;
    const persisted = {
      deviceName: row.device_name ?? get().deviceName,
      printCount: Number.isInteger(row.print_count) ? row.print_count : get().printCount,
      paperCapacity: Number.isInteger(row.paper_capacity) ? row.paper_capacity : get().paperCapacity,
      kioskModeEnabled: true,
    };

    set({
      ...persisted,
      operationMode: nextOpMode,
      defaultPriceIdr:
        Number.isInteger(row.price_override_idr) && row.price_override_idr >= 1000
          ? row.price_override_idr
          : get().defaultPriceIdr,
      reprintPriceIdr:
        Number.isInteger(row.reprint_price_override_idr) &&
        row.reprint_price_override_idr >= 1000
          ? row.reprint_price_override_idr
          : get().reprintPriceIdr,
      licenseStatus: row.license_status ?? get().licenseStatus,
      licenseExpiresAt: row.license_expires_at ?? null,
      ...resolveDeviceLockState(row, get()),
    });

    const curKioskSettings = useStore.getState().kioskSettings;
    if (hasOpMode && curKioskSettings && curKioskSettings.paymentEnabled !== (nextOpMode === 'paid')) {
      useStore.getState().setKioskSettings({
        ...curKioskSettings,
        paymentEnabled: nextOpMode === 'paid',
      });
    }

    if (isElectron() && window.electronAPI?.kiosk?.saveState) {
      window.electronAPI.kiosk.saveState(persisted).catch(() => {});
    }
  },

  applyRealtimeDeviceUnbind: async () => {
    set({
      syncError: 'Perangkat telah dilepas (unbind) dari dashboard pemilik.',
    });
    await get().persistPartial({ kioskUuid: null });
  },

  handleIncomingCommand: async (cmd) => {
    if (!cmd?.id || processedCommandIds.has(cmd.id) || cancelledCommandIds.has(cmd.id)) {
      return;
    }
    const run = commandChain.then(() => get().applyIncomingCommand(cmd));
    commandChain = run.then(
      () => {},
      () => {}
    );
    return run;
  },

  isRemoteCommandPending: async (cmd) => {
    if (!cmd?.id || cancelledCommandIds.has(cmd.id)) return false;
    if (typeof cmd.status === 'string' && cmd.status !== 'pending') return false;

    const deviceId = get().deviceId;
    if (!deviceId) return false;

    try {
      const res = await fetchKioskCommand({ commandId: cmd.id, deviceId });
      return res?.command?.status === 'pending';
    } catch {
      // Lookup can fail if Dash is briefly unreachable or an older server lacks GET.
      // Heartbeat only delivers pending rows, so keep the local pending hint.
      return typeof cmd.status !== 'string' || cmd.status === 'pending';
    }
  },

  ackRemoteCommand: async (commandId) => {
    const deviceId = get().deviceId;
    if (!deviceId || !commandId) return false;
    try {
      await acknowledgeKioskCommand({ commandId, deviceId });
      return true;
    } catch (err) {
      if (err?.code === 'COMMAND_NOT_PENDING' || err?.status === 409) {
        cancelledCommandIds.add(commandId);
        return false;
      }
      console.warn('[KioskStore] Failed to ack command:', err?.message || err);
      return false;
    }
  },

  applyIncomingCommand: async (cmd) => {
    if (!cmd?.id || processedCommandIds.has(cmd.id) || cancelledCommandIds.has(cmd.id)) {
      return;
    }
    processedCommandIds.add(cmd.id);

    const isStale =
      Boolean(cmd.created_at) &&
      Date.now() - new Date(cmd.created_at).getTime() > 10 * 60 * 1000;
    if (isStale) return;

    const stillPending = await get().isRemoteCommandPending(cmd);
    if (!stillPending) return;

    const ackAfterApply = async () => {
      await get().ackRemoteCommand(cmd.id);
    };

    if (cmd.command_type === 'grant_free_session') {
      const count = Math.min(10, Math.max(1, Number(cmd.payload?.count) || 1));
      const note =
        typeof cmd.payload?.note === 'string' && cmd.payload.note.trim()
          ? ` (${cmd.payload.note.trim()})`
          : '';
      set((state) => ({ freeSessionCredits: state.freeSessionCredits + count }));
      playNotifTone();
      useStore
        .getState()
        .showToast(`${count} Sesi Gratis diberikan oleh operator!${note}`, 'success');
      await ackAfterApply();
    } else if (cmd.command_type === 'reset_to_idle') {
      set({ authorizedBoothPass: null });
      useStore.getState().resetKioskSessionToStart();
      requestKioskHome();
      useStore.getState().showToast('Layar kiosk di-reset ke awal oleh operator.', 'info');
      await ackAfterApply();
    } else if (cmd.command_type === 'test_print') {
      const ps = useStore.getState().printerSettings;
      if (!isElectron() || !window.electronAPI?.print?.printImage || !ps?.deviceName) {
        useStore
          .getState()
          .showToast('Test print gagal: printer belum dipilih di pengaturan kiosk.', 'error');
        await ackAfterApply();
        return;
      }
      const dataUrl = createTestPrintDataUrl({
        deviceName: get().deviceName,
        deviceId: get().deviceId,
      });
      if (!dataUrl) {
        await ackAfterApply();
        return;
      }
      try {
        await window.electronAPI.print.printImage({
          imagePath: dataUrl,
          deviceName: ps.deviceName,
          copies: 1,
          silent: true,
          printerOptions: ps?.optionsByPrinter?.[ps.deviceName] || {},
        });
        await get().recordPrintJob(1);
        useStore.getState().showToast('Test print jarak jauh dikirim ke printer.', 'success');
      } catch (err) {
        useStore
          .getState()
          .showToast(err?.message || 'Test print gagal dijalankan.', 'error');
      }
      await ackAfterApply();
    } else if (cmd.command_type === 'reload_ui') {
      // Ack before reload so the command does not run again after the UI comes back.
      const acked = await get().ackRemoteCommand(cmd.id);
      if (!acked && cancelledCommandIds.has(cmd.id)) return;
      if (isElectron() && window.electronAPI?.kiosk?.reload) {
        await window.electronAPI.kiosk.reload();
      } else {
        window.location.reload();
      }
    } else if (cmd.command_type === 'restart_app') {
      const acked = await get().ackRemoteCommand(cmd.id);
      if (!acked && cancelledCommandIds.has(cmd.id)) return;
      if (isElectron() && window.electronAPI?.kiosk?.restart) {
        await window.electronAPI.kiosk.restart();
      } else {
        window.location.reload();
      }
    } else if (cmd.command_type === 'unlock_settings') {
      const minutes = Math.min(30, Math.max(1, Number(cmd.payload?.minutes) || 5));
      set({ remoteUnlockUntil: Date.now() + minutes * 60 * 1000 });
      playNotifTone();
      useStore
        .getState()
        .showToast(`Akses Setelan dibuka jarak jauh selama ${minutes} menit oleh operator.`, 'success');
      await ackAfterApply();
    } else if (cmd.command_type === 'test_camera') {
      const targetCamId =
        (typeof cmd.payload?.deviceId === 'string' && cmd.payload.deviceId) ||
        useStore.getState().cameraSettings?.deviceId ||
        '';
      const cmdCreatedMs = cmd.created_at ? new Date(cmd.created_at).getTime() : 0;
      const minTimestampMs =
        Number.isFinite(cmdCreatedMs) && cmdCreatedMs > 0 ? cmdCreatedMs + 1000 : 0;

      useStore
        .getState()
        .showToast('Operator sedang menguji kamera dari jarak jauh. Foto uji akan diambil.', 'info');
      const result = await captureCameraTestSnapshot(targetCamId, {
        minTimestampMs,
        commandId: cmd.id,
      });
      set({ lastCameraTest: result });
      if (result.ok) {
        useStore
          .getState()
          .showToast(
            `Tes kamera jarak jauh berhasil (${result.width}x${result.height}).`,
            'success'
          );
      } else {
        useStore
          .getState()
          .showToast(`Tes kamera gagal: ${result.error}`, 'error');
      }
      await get().sendHeartbeat().catch(() => {});
      await ackAfterApply();
    } else if (cmd.command_type === 'update_hardware_settings') {
      const createdMs = cmd.created_at ? new Date(cmd.created_at).getTime() : 0;
      const payload = cmd.payload || {};
      const store = useStore.getState();
      let updatedHardware = false;
      let updatedExport = false;
      let updatedKioskOptions = false;
      let updatedBranding = false;

      if (
        payload.cameraSettings &&
        typeof payload.cameraSettings === 'object' &&
        shouldApplyHardwareSlice('cameraSettings', createdMs)
      ) {
        store.setCameraSettings({
          deviceId: String(payload.cameraSettings.deviceId || ''),
          deviceLabel: String(payload.cameraSettings.deviceLabel || ''),
        });
        updatedHardware = true;
      }

      if (
        payload.printerSettings &&
        typeof payload.printerSettings === 'object' &&
        shouldApplyHardwareSlice('printerSettings', createdMs)
      ) {
        const curPrinter = store.printerSettings || {};
        const nextOptionsByPrinter =
          payload.printerSettings.optionsByPrinter &&
          typeof payload.printerSettings.optionsByPrinter === 'object'
            ? {
                ...(curPrinter.optionsByPrinter || {}),
                ...payload.printerSettings.optionsByPrinter,
              }
            : curPrinter.optionsByPrinter || {};

        store.setPrinterSettings({
          ...curPrinter,
          enabled: Boolean(payload.printerSettings.enabled),
          deviceName: String(payload.printerSettings.deviceName || ''),
          optionsByPrinter: nextOptionsByPrinter,
        });
        updatedHardware = true;
      }

      if (
        payload.exportSettings &&
        typeof payload.exportSettings === 'object' &&
        shouldApplyHardwareSlice('exportSettings', createdMs)
      ) {
        const nextExport = normalizeExportSettings(
          payload.exportSettings,
          store.exportSettings || DEFAULT_EXPORT_SETTINGS
        );
        store.setExportSettings(nextExport);
        updatedExport = true;
      }

      if (
        payload.kioskOptions &&
        typeof payload.kioskOptions === 'object' &&
        shouldApplyHardwareSlice('kioskOptions', createdMs)
      ) {
        const curKiosk = store.kioskSettings || DEFAULT_KIOSK_SETTINGS;
        const normalized = normalizeKioskOptions(
          payload.kioskOptions,
          curKiosk,
          Boolean(store.isKioskActive)
        );
        const { kioskActive: _ignoredActive, ...kioskSettingFields } = normalized;
        store.setKioskSettings({ ...curKiosk, ...kioskSettingFields });

        if (
          typeof payload.kioskOptions.kioskActive === 'boolean' &&
          isElectron() &&
          window.electronAPI?.kiosk?.set
        ) {
          const actualState = await window.electronAPI.kiosk
            .set(payload.kioskOptions.kioskActive)
            .catch(() => null);
          if (actualState !== null) {
            const enabled = Boolean(actualState);
            store.setIsKioskActive(enabled);
            const merged = { ...useStore.getState().kioskSettings, enabled };
            store.setKioskSettings(merged);
            if (enabled) {
              const firstGate = getFirstKioskGate(merged);
              store.setKioskStep(firstGate);
              if (firstGate === 'active') {
                store.startKioskSessionTimer();
              } else {
                store.clearKioskSessionTimer();
              }
            } else {
              store.setKioskStep('none');
              store.clearKioskSessionTimer();
            }
          }
        }
        updatedKioskOptions = true;
      }

      if (
        payload.brandingOptions &&
        typeof payload.brandingOptions === 'object' &&
        shouldApplyHardwareSlice('brandingOptions', createdMs)
      ) {
        const curKiosk = useStore.getState().kioskSettings || DEFAULT_KIOSK_SETTINGS;
        const nextBranding = normalizeBrandingOptions(payload.brandingOptions, curKiosk);
        store.setKioskSettings({ ...curKiosk, ...nextBranding });
        updatedBranding = true;
      }

      if (
        updatedHardware ||
        updatedExport ||
        updatedKioskOptions ||
        updatedBranding
      ) {
        playNotifTone();
        if (
          updatedBranding &&
          !updatedHardware &&
          !updatedExport &&
          !updatedKioskOptions
        ) {
          store.showToast('Pengaturan Branding & Sambutan diperbarui dari Dashboard.', 'success');
        } else if (
          updatedKioskOptions &&
          !updatedHardware &&
          !updatedExport &&
          !updatedBranding
        ) {
          store.showToast('Opsi Mode Kiosk diperbarui dari Dashboard.', 'success');
        } else if (
          updatedExport &&
          !updatedHardware &&
          !updatedKioskOptions &&
          !updatedBranding
        ) {
          store.showToast('Setelan ekspor default diperbarui dari Dashboard.', 'success');
        } else {
          store.showToast('Pengaturan perangkat diperbarui dari Dashboard.', 'success');
        }
        get().sendHeartbeat().catch(() => {});
      }
      await ackAfterApply();
    } else if (cmd.command_type === 'sync_local_templates') {
      const payload = cmd.payload && typeof cmd.payload === 'object' ? cmd.payload : {};
      const store = useStore.getState();
      let synced = false;
      if (isElectron() && window.electronAPI?.templates?.syncManaged) {
        try {
          const syncRes = await get().syncTemplatesWithDash({ silent: true });
          if (syncRes?.ok) {
            playNotifTone();
            const count = Number(syncRes.count) || 0;
            store.showToast(`${count} template lokal disinkronkan dengan Dashboard.`, 'success');
            synced = true;
          }
        } catch (err) {
          console.warn('[KioskStore] Two-way sync failed on command, falling back to pull:', err?.message || err);
        }

        if (!synced) {
          try {
            const result = await window.electronAPI.templates.syncManaged(payload);
            playNotifTone();
            const count = Number(result?.count) || 0;
            store.showToast(`${count} template lokal disinkronkan dari Dashboard.`, 'success');
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('ibooth:templates-synced'));
            }
            get().sendHeartbeat().catch(() => {});
            synced = true;
          } catch (err) {
            console.warn('[KioskStore] Failed to sync managed templates:', err?.message || err);
          }
        }
      }
      if (!synced) {
        processedCommandIds.delete(cmd.id);
        return;
      }
      await ackAfterApply();
    } else if (cmd.command_type === 'force_logout') {
      // MUST await ack BEFORE logout() revokes the Supabase JWT
      const acked = await get().ackRemoteCommand(cmd.id);
      if (!acked && cancelledCommandIds.has(cmd.id)) return;
      set({
        authorizedBoothPass: null,
        freeSessionCredits: 0,
        syncError: 'Sesi dikeluarkan jarak jauh (Force Logout) dari Dashboard.',
      });
      await get().persistPartial({ kioskUuid: null, tenantId: null });
      await useAuthStore.getState().logout();
    }
  },

  setRememberMe: async (enabled, email = null) => {
    const nextEnabled = Boolean(enabled);
    const partial = {
      rememberMe: nextEnabled,
      ...(nextEnabled && typeof email === 'string'
        ? { rememberedEmail: email.trim() }
        : !nextEnabled
          ? { rememberedEmail: '' }
          : {}),
    };
    await get().persistPartial(partial);
  },

  grantBoothPass: ({ id, templateId, type }) => {
    set({
      authorizedBoothPass: {
        id,
        templateId,
        type,
        grantedAt: Date.now(),
      },
    });
  },

  consumeFreeSessionForTemplate: (templateId) => {
    const credits = get().freeSessionCredits;
    if (credits <= 0) return false;
    set({
      freeSessionCredits: credits - 1,
      authorizedBoothPass: {
        id: `free-${Date.now()}`,
        templateId,
        type: 'free',
        grantedAt: Date.now(),
      },
    });
    return true;
  },

  hasValidBoothPass: (templateId) => {
    if (!isPaywallActive()) return true;
    if (get().operationMode === 'free_event') return true;
    const pass = get().authorizedBoothPass;
    if (!pass) return false;
    if (templateId && pass.templateId && pass.templateId !== templateId) {
      return false;
    }
    return true;
  },

  clearBoothPass: () => {
    set({ authorizedBoothPass: null });
  },

  setPendingVoucher: (voucher) => {
    set({
      pendingVoucher: voucher || null,
      pendingVoucherCode: voucher?.code
        ? String(voucher.code).trim().toUpperCase()
        : null,
    });
  },

  clearPendingVoucher: () => {
    set({ pendingVoucher: null, pendingVoucherCode: null });
  },

  setPendingVoucherCode: (code) => {
    set({
      pendingVoucherCode: code ? String(code).trim().toUpperCase() : null,
    });
  },

  clearPendingVoucherCode: () => {
    set({ pendingVoucher: null, pendingVoucherCode: null });
  },

  resetLocalBindingOnLogout: async () => {
    set({
      authorizedBoothPass: null,
      pendingVoucher: null,
      pendingVoucherCode: null,
      freeSessionCredits: 0,
      remoteUnlockUntil: 0,
      operationMode: 'paid',
      syncError: null,
      licenseStatus: 'active',
      maintenanceMode: false,
      maintenanceMessage: null,
      maintenanceModeRaw: false,
      maintenanceMessageRaw: null,
      operatingHoursEnabled: false,
      openTime: null,
      closeTime: null,
      closedBySchedule: false,
    });
    await get().persistPartial({
      kioskUuid: null,
      tenantId: null,
      merchantName: '',
    });
  },
}));
