import { supabase } from '../utils/supabase.js';
import { isElectron } from './platform.js';

const DEFAULT_R2_PUBLIC_URL = 'https://pub-2f9622402b71435981edd3e839b0137d.r2.dev';
const DEFAULT_PUBLIC_APP_URL = 'https://ibooth.arwndoprtma.space';

export function getR2PublicUrl() {
  return (import.meta.env.VITE_R2_PUBLIC_URL || DEFAULT_R2_PUBLIC_URL).replace(/\/+$/, '');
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

/**
 * Upload still strip, live video, loop GIF, and manifest.json to Cloudflare R2 via presigned URLs.
 */
export async function uploadSessionToR2({
  sessionId,
  templateName,
  stillStripBlob,
  liveVideoBlob,
  loopGifBlob,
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

  if (loopGifBlob) {
    fileItems.push({
      name: 'loop.gif',
      contentType: 'image/gif',
      blob: loopGifBlob,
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

  const uploadByName = Object.fromEntries(data.uploads.map((u) => [u.name, u]));

  for (const item of fileItems) {
    const meta = uploadByName[item.name];
    if (!meta) continue;
    if (item.name === 'strip.png') manifestDraft.files.strip = meta.publicUrl;
    if (item.name.startsWith('live.')) manifestDraft.files.liveVideo = meta.publicUrl;
    if (item.name === 'loop.gif') manifestDraft.files.loopGif = meta.publicUrl;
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

  const shareUrl = `${getPublicAppUrl()}/s/${safeSessionId}`;
  return {
    sessionId: safeSessionId,
    shareUrl,
    expiresAt,
    manifestUrl: uploadByName['manifest.json']?.publicUrl,
  };
}
