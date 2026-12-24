export const CANVAS_PRESETS = [
  { id: "strip-51x152", name: "Photo Strip 51 x 152 mm", width: 602, height: 1795, mmWidth: 51, mmHeight: 152, dpi: 300 },
  { id: "strip-2x6", name: "Photo Strip 2 x 6 in", width: 600, height: 1800, mmWidth: 50.8, mmHeight: 152.4, dpi: 300 },
  { id: "print-4x6-portrait", name: "Print 4 x 6 in Portrait", width: 1200, height: 1800, mmWidth: 101.6, mmHeight: 152.4, dpi: 300 },
  { id: "print-4x6-landscape", name: "Print 6 x 4 in Landscape", width: 1800, height: 1200, mmWidth: 152.4, mmHeight: 101.6, dpi: 300 },
  { id: "square-4x4", name: "Square 4 x 4 in", width: 1200, height: 1200, mmWidth: 101.6, mmHeight: 101.6, dpi: 300 }
];

export const TEMPLATE_THEMES = [
  "General",
  "Wedding",
  "Birthday",
  "Graduation",
  "Anniversary",
  "Party & Festival",
  "Corporate",
  "Baby & Bridal Shower",
  "Retro & Vintage",
  "Seasonal & Holiday",
  "Movie",
  "Other"
];

export const TEMPLATE_COLOR_STYLES = [
  "Light",
  "Dark",
  "Monochrome",
  "Colorful"
];

export const DEFAULT_PRESET_ID = "strip-51x152";
export const OUTPUT = CANVAS_PRESETS.find((preset) => preset.id === DEFAULT_PRESET_ID);
export const STORAGE_KEY = "photobooth-desktop-template";
export const SESSION_KEY = "photobooth-desktop-session";
export const THEME_KEY = "photobooth-desktop-theme";
export const PRINTER_SETTINGS_KEY = "photobooth-printer-settings";
export const CAMERA_SETTINGS_KEY = "photobooth-camera-settings";
export const DEFAULT_CAMERA_SETTINGS = {
  deviceId: '',
  deviceLabel: ''
};
export const KIOSK_SETTINGS_KEY = "photobooth-kiosk-settings";
export const DEFAULT_KIOSK_SETTINGS = {
  enabled: false,
  // Access & Header controls (kiosk mode only)
  disableEditing: true,
  disableLogin: true,
  disableLanguageSwitch: false,
  disableThemeSwitch: false,
  disableTutorial: false,
  // Catalog & Navigation (kiosk mode only)
  disableCloudTemplates: false,
  disableCatalogFilters: false,
  disableTemplateSocial: false,
  allowBackToCatalog: false,
  // Camera Booth controls (kiosk mode only)
  disableCameraSelect: true,
  disableEffects: false,
  disableRetake: false,
  disableMirrorToggle: false,
  disableTimerControl: false,
  disableAutoMode: false,
  // Preview, Print & Share (kiosk mode only)
  disablePrinting: false,
  disableQrShare: false,
  allowDirectDownload: false,
  disableLiveOutputs: false,
  disableBackToBooth: false,
  // Welcome screen
  welcomeEnabled: true,
  welcomeTitle: 'Welcome to iBooth',
  welcomeSubtitle: 'Tap anywhere to start your photo session',
  welcomeButtonText: 'Start Photo Session',
  welcomeLogoUrl: '',
  welcomeBackgroundType: 'image',
  welcomeBackgroundColor: '#0f172a',
  welcomeBackgroundImage: '/mainsite_bg.jpg',
  welcomeAccentColor: '#6d28d9',
  welcomeTextColor: '#ffffff',
  welcomeOverlayOpacity: 0.45,
  // Session timer (minutes; 0 = unlimited / timer hidden)
  sessionDurationMinutes: 10,
  // Print limit (0 = unlimited)
  maxPrintCopies: 0,
  // T&C & Privacy gate
  termsEnabled: true,
  termsTitle: 'Terms & Privacy',
  customTermsMarkdown: '',
  // Payment (Midtrans QRIS)
  paymentEnabled: true,
  paymentMerchantName: 'iBooth Studio',
  paymentAmountIdr: 25000,
  paymentReprintAmountIdr: 15000,
  paymentAcquirer: 'gopay',
  paymentTimeoutSeconds: 300,
  paymentReprintAmountIdr: 15000,
  paymentSubtitle: 'Scan the QRIS code with your e-wallet or mobile banking app',
  // Main UI branding overrides (kiosk mode only)
  mainUiAccentColor: '#6d28d9',
  mainUiBrandName: '',
  mainUiLogoUrl: '',
  mainUiTheme: 'inherit'
};
export const EXPORT_SETTINGS_KEY = "photobooth-export-settings";
export const DEFAULT_EXPORT_SETTINGS = {
  format: 'png',
  ppi: 300,
  colorMode: 'rgb',
  includeBleed: false,
  bleed: 2,
  bleedColor: '#ffffff'
};

export function getCanvasPreset(id) {
  return CANVAS_PRESETS.find((preset) => preset.id === id) || OUTPUT;
}

export function getTemplatePreset(template) {
  return getCanvasPreset(template?.presetId);
}

export function formatMm(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function getInitialTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Ignore storage access failures and fall back to system/light.
  }

  try {
    if (window.matchMedia?.("(prefers-color-scheme: dark)")?.matches) return "dark";
  } catch {
    // Ignore matchMedia failures.
  }

  return "light";
}

export function applyTheme(theme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}
