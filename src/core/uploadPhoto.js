export const ACCEPTED_PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

const ALLOWED_TYPES = new Set(ACCEPTED_PHOTO_TYPES.split(','));
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 2560;
const JPEG_QUALITY = 0.92;

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Fall back to an <img> element below.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Validate, decode, downscale and encode an uploaded image file.
 * Returns { ok: true, dataUrl } or { ok: false, code: 'type' | 'size' | 'decode' }.
 */
export async function fileToPhotoDataUrl(file) {
  if (!file) return { ok: false, code: 'decode' };
  const type = (file.type || '').toLowerCase();
  if (!ALLOWED_TYPES.has(type)) {
    return { ok: false, code: 'type' };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, code: 'size' };
  }

  let bitmap;
  try {
    bitmap = await decodeImage(file);
  } catch {
    return { ok: false, code: 'decode' };
  }

  const sourceWidth = bitmap.width || bitmap.naturalWidth || 0;
  const sourceHeight = bitmap.height || bitmap.naturalHeight || 0;
  if (!sourceWidth || !sourceHeight) {
    bitmap.close?.();
    return { ok: false, code: 'decode' };
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close?.();
    return { ok: false, code: 'decode' };
  }
  // JPEG has no transparency. Fill white for transparent PNG or WebP images.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return { ok: false, code: 'decode' };
  }
  return { ok: true, dataUrl };
}
