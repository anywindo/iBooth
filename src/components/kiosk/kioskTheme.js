export const KIOSK_SLIDE_TRANSITION = {
  duration: 0.32,
  ease: [0.22, 1, 0.36, 1],
};

export const KIOSK_FOOTER_HEIGHT = 96;

export const KIOSK_KEYBOARD_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '_'],
];

export function parseHex(hexColor) {
  if (!hexColor || typeof hexColor !== 'string') return null;
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return null;
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return { r, g, b };
}

export function getContrastTextColor(hexColor) {
  const rgb = parseHex(hexColor);
  if (!rgb) return '#ffffff';
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
}

export function hexToRgba(hexColor, alpha, fallback = `rgba(255, 255, 255, ${alpha})`) {
  const rgb = parseHex(hexColor);
  if (!rgb) return fallback;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}
