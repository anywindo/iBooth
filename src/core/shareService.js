import { supabase } from '../utils/supabase.js';
import { isElectron } from './platform.js';

const DEFAULT_R2_PUBLIC_URL = 'https://cdn.arwndoprtma.space';
const DEFAULT_PUBLIC_APP_URL = 'https://ibooth.arwndoprtma.space';

export function getR2PublicUrl() {
  return (import.meta.env.VITE_R2_PUBLIC_URL || DEFAULT_R2_PUBLIC_URL).replace(/\/+$/, '');
}

/**
 * Rewrite legacy *.r2.dev asset URLs to the configured public R2 origin.
 */
export function normalizeR2Url(url) {
  if (!url || typeof url !== 'string') return url;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.endsWith('.r2.dev')) {
      return `${getR2PublicUrl()}${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // Ignore non-URL strings
  }
  return url;
}

export function getPublicAppUrl() {
  if (import.meta.env.VITE_PUBLIC_APP_URL) {
    return import.meta.env.VITE_PUBLIC_APP_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && !isElectron() && window.location.origin.startsWith('http')) {
    return window.location.origin;
  }
  return DEFAULT_PUBLIC_APP_URL;
}

async function uploadBlobToPresignedUrl(putUrl, contentType, blob) {
  if (isElectron() && window.electronAPI?.media?.uploadPresigned) {
    const buffer = new Uint8Array(await blob.arrayBuffer());
    return window.electronAPI.media.uploadPresigned({
      putUrl,
      contentType,
      data: buffer,
    });
  }

  const res = await fetch(putUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
    },
    body: blob,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upload failed (${res.status}): ${text.slice(0, 160)}`);
  }
  return { ok: true, status: res.status };
}

async function dataUrlToJpegBlob(dataUrl, quality = 0.92) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width || 1280;
  canvas.height = img.naturalHeight || img.height || 720;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode photo JPEG'))),
      'image/jpeg',
      quality
    );
  });
}

/**
 * Upload still strip, live strip video, live photo reel, loop GIF, single photos, and manifest.json to Cloudflare R2.
 */
export async function uploadSessionToR2({
  sessionId,
  templateName,
  stillStripBlob,
  liveVideoBlob,
  liveReelBlob,
  loopGifBlob,
  stillCaptures = [],
  onProgress,
}) {
  if (!sessionId) throw new Error('Missing sessionId for upload');
  if (!stillStripBlob) throw new Error('Missing photo strip image');

  const safeSessionId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  const fileItems = [
    { name: 'strip.png', contentType: 'image/png', blob: stillStripBlob },
  ];

  if (liveVideoBlob) {
    const isWebm = liveVideoBlob.type.includes('webm');
    fileItems.push({
      name: isWebm ? 'live.webm' : 'live.mp4',
      contentType: isWebm ? 'video/webm' : 'video/mp4',
      blob: liveVideoBlob,
    });
  }

  if (liveReelBlob) {
    const isWebm = liveReelBlob.type.includes('webm');
    fileItems.push({
      name: isWebm ? 'live-reel.webm' : 'live-reel.mp4',
      contentType: isWebm ? 'video/webm' : 'video/mp4',
      blob: liveReelBlob,
    });
  }

  if (loopGifBlob) {
    fileItems.push({
      name: 'loop.gif',
      contentType: 'image/gif',
      blob: loopGifBlob,
    });
  }

  const validStills = (stillCaptures || []).filter(Boolean).slice(0, 16);
  if (validStills.length > 0) {
    const singleBlobs = await Promise.all(
      validStills.map((src) => dataUrlToJpegBlob(src, 0.92).catch(() => null))
    );
    singleBlobs.forEach((blob, idx) => {
      if (blob) {
        fileItems.push({
          name: `photo_${idx + 1}.jpg`,
          contentType: 'image/jpeg',
          blob,
        });
      }
    });
  }

  // Manifest placeholder so presign can sign manifest.json alongside media
  const manifestDraft = {
    sessionId: safeSessionId,
    templateName: templateName || 'iBooth Photo',
    createdAt: now.toISOString(),
    expiresAt,
    files: {},
  };

  const presignFiles = [
    ...fileItems.map((f) => ({ name: f.name, contentType: f.contentType, size: f.blob.size })),
    { name: 'manifest.json', contentType: 'application/json', size: 2048 },
  ];

  if (onProgress) onProgress('Signing upload URLs...');
  const { data, error } = await supabase.functions.invoke('r2-presign', {
    body: { sessionId: safeSessionId, files: presignFiles },
  });

  if (error || !data?.uploads) {
    throw new Error(error?.message || data?.error || 'Failed to get R2 upload URLs');
  }

  // Server mints the sessionId (never trust the client-supplied one) so nobody
  // can obtain PUT URLs for an existing session. Fall back to the client ID
  // only while an older deployed function (without sessionId in response) runs.
  const serverSessionId = data.sessionId || safeSessionId;
  manifestDraft.sessionId = serverSessionId;

  const uploadByName = Object.fromEntries(data.uploads.map((u) => [u.name, u]));
  const publicBase = getR2PublicUrl();

  const photoUrls = [];
  for (const item of fileItems) {
    const meta = uploadByName[item.name];
    if (!meta) continue;
    const publicUrl = meta.key ? `${publicBase}/${meta.key}` : normalizeR2Url(meta.publicUrl);
    if (item.name === 'strip.png') manifestDraft.files.strip = publicUrl;
    if (item.name.startsWith('live.')) manifestDraft.files.liveVideo = publicUrl;
    if (item.name.startsWith('live-reel.')) manifestDraft.files.liveReel = publicUrl;
    if (item.name === 'loop.gif') manifestDraft.files.loopGif = publicUrl;
    if (item.name.startsWith('photo_')) photoUrls.push(publicUrl);
  }
  if (photoUrls.length > 0) {
    manifestDraft.files.photos = photoUrls;
  }

  const manifestBlob = new Blob([JSON.stringify(manifestDraft, null, 2)], {
    type: 'application/json',
  });
  const allUploads = [
    ...fileItems,
    { name: 'manifest.json', contentType: 'application/json', blob: manifestBlob },
  ];

  if (onProgress) onProgress('Uploading to cloud...');
  await Promise.all(
    allUploads.map((item) => {
      const meta = uploadByName[item.name];
      if (!meta) return Promise.resolve();
      return uploadBlobToPresignedUrl(meta.putUrl, item.contentType, item.blob);
    })
  );

  const shareUrl = `${getPublicAppUrl()}/s/${serverSessionId}`;
  const manifestMeta = uploadByName['manifest.json'];
  const r2Keys = allUploads
    .map((item) => uploadByName[item.name]?.key)
    .filter((key) => typeof key === 'string' && key.length > 0);
  const totalSizeBytes = allUploads.reduce(
    (sum, item) => sum + (Number(item.blob?.size) || 0),
    0
  );

  return {
    sessionId: serverSessionId,
    templateName: manifestDraft.templateName,
    shareUrl,
    expiresAt,
    manifestUrl: manifestMeta?.key ? `${publicBase}/${manifestMeta.key}` : normalizeR2Url(manifestMeta?.publicUrl),
    files: manifestDraft.files,
    r2Keys,
    totalSizeBytes,
  };
}
