import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { drawTemplateFrameSync, loadTemplateFrameImage } from '../components/TemplateCanvas.jsx';
import { isElectron } from './platform.js';

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function canvasToUint8Array(canvas, mimeType = 'image/jpeg', quality = 0.88) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode canvas frame'));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      mimeType,
      quality
    );
  });
}

function computeEvenExportSize(templateWidth, templateHeight, maxDim = 1080) {
  const ratio = templateWidth / templateHeight;
  let w;
  let h;
  if (templateHeight >= templateWidth) {
    h = Math.min(templateHeight, maxDim);
    w = Math.round(h * ratio);
  } else {
    w = Math.min(templateWidth, maxDim);
    h = Math.round(w / ratio);
  }
  w = Math.max(2, Math.floor(w / 2) * 2);
  h = Math.max(2, Math.floor(h / 2) * 2);
  return { outWidth: w, outHeight: h, scale: w / templateWidth };
}

async function pickAvcCodec(width, height) {
  if (typeof VideoEncoder === 'undefined') return null;
  const candidates = width * height > 921600
    ? ['avc1.640028', 'avc1.4d0028', 'avc1.420028']
    : ['avc1.64001f', 'avc1.4d001f', 'avc1.42001f'];

  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: 2_800_000,
        framerate: 20,
      });
      if (support.supported) return codec;
    } catch {
      // try next
    }
  }
  return null;
}

async function encodeWithWebCodecs({ compositedJpegs, width, height, fps, loopCount, onProgress }) {
  const codec = await pickAvcCodec(width, height);
  if (!codec) {
    throw new Error('WebCodecs H.264 not supported');
  }

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width,
      height,
    },
    fastStart: 'in-memory',
  });

  let encoderError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err;
    },
  });

  encoder.configure({
    codec,
    width,
    height,
    bitrate: 2_800_000,
    framerate: fps,
    hardwareAcceleration: 'prefer-hardware',
  });

  const frameDurationUs = Math.round(1_000_000 / fps);
  const totalFrames = compositedJpegs.length * loopCount;
  let frameIndex = 0;

  for (let loop = 0; loop < loopCount; loop++) {
    for (let i = 0; i < compositedJpegs.length; i++) {
      if (encoderError) throw encoderError;
      const blob = new Blob([compositedJpegs[i]], { type: 'image/jpeg' });
      const bitmap = await createImageBitmap(blob);
      const videoFrame = new VideoFrame(bitmap, {
        timestamp: frameIndex * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(videoFrame, { keyFrame: frameIndex % fps === 0 });
      videoFrame.close();
      bitmap.close();
      frameIndex++;
      if (onProgress) onProgress(0.5 + 0.5 * (frameIndex / totalFrames));
    }
  }

  await encoder.flush();
  encoder.close();
  if (encoderError) throw encoderError;
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

async function encodeWithMediaRecorder({ compositedJpegs, width, height, fps, loopCount }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const mimeType = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
  });

  recorder.start();
  const intervalMs = Math.round(1000 / fps);
  for (let loop = 0; loop < loopCount; loop++) {
    for (let i = 0; i < compositedJpegs.length; i++) {
      const bitmap = await createImageBitmap(new Blob([compositedJpegs[i]], { type: 'image/jpeg' }));
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }
  recorder.stop();
  return done;
}

/**
 * Composite all N live slots simultaneously inside the template layout and encode as MP4.
 */
export async function renderLiveStripMp4({
  template,
  liveClips = [],
  stillCaptures = [],
  loopCount = 2,
  fps = 20,
  onProgress,
  onCompositedFrames,
}) {
  if (!template || !template.slots?.length) {
    throw new Error('Missing template for Live Strip encoding');
  }

  const hasAnyLiveClip = liveClips.some((clip) => clip && Array.isArray(clip.frames) && clip.frames.length > 0);
  if (!hasAnyLiveClip) {
    throw new Error('No live video clips captured in this session');
  }

  const { outWidth, outHeight, scale } = computeEvenExportSize(template.width, template.height, 1080);

  const [frameImage, fallbackStills] = await Promise.all([
    loadTemplateFrameImage(template),
    Promise.all(
      template.slots.map((_, index) =>
        stillCaptures[index] ? loadImageElement(stillCaptures[index]).catch(() => null) : Promise.resolve(null)
      )
    ),
  ]);

  const maxFrames = Math.max(
    1,
    ...liveClips.map((c) => (c?.frames?.length ? c.frames.length : 0))
  );
  const frameCount = Math.min(60, maxFrames);

  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');

  const compositedJpegs = [];
  for (let f = 0; f < frameCount; f++) {
    const bitmapsToClose = [];
    const slotImages = await Promise.all(
      template.slots.map(async (_, slotIdx) => {
        const clip = liveClips[slotIdx];
        if (clip && clip.frames && clip.frames.length > 0) {
          const mappedIdx = Math.min(
            clip.frames.length - 1,
            Math.floor((f / frameCount) * clip.frames.length)
          );
          const bmp = await createImageBitmap(clip.frames[mappedIdx]);
          bitmapsToClose.push(bmp);
          return bmp;
        }
        return fallbackStills[slotIdx];
      })
    );

    drawTemplateFrameSync(template, ctx, slotImages, frameImage, scale, -1);

    for (const bmp of bitmapsToClose) {
      bmp.close();
    }

    const jpegBytes = await canvasToUint8Array(canvas, 'image/jpeg', 0.88);
    compositedJpegs.push(jpegBytes);
    if (onProgress) onProgress(0.5 * ((f + 1) / frameCount));
  }

  if (typeof onCompositedFrames === 'function') {
    onCompositedFrames({
      frames: compositedJpegs.map((bytes) => new Blob([bytes], { type: 'image/jpeg' })),
      width: outWidth,
      height: outHeight,
      fps,
    });
  }

  // Electron native FFmpeg path (preferred)
  if (isElectron() && window.electronAPI?.media?.isFfmpegAvailable) {
    try {
      const available = await window.electronAPI.media.isFfmpegAvailable();
      if (available) {
        const mp4Bytes = await window.electronAPI.media.encodeLiveStripMp4({
          frames: compositedJpegs,
          fps,
          loopCount,
        });
        if (onProgress) onProgress(1);
        return new Blob([mp4Bytes], { type: 'video/mp4' });
      }
    } catch (err) {
      console.warn('[liveEncoder] Electron FFmpeg failed, falling back to Web encoder:', err);
    }
  }

  // WebCodecs + mp4-muxer path
  try {
    return await encodeWithWebCodecs({
      compositedJpegs,
      width: outWidth,
      height: outHeight,
      fps,
      loopCount,
      onProgress,
    });
  } catch (err) {
    console.warn('[liveEncoder] WebCodecs failed, falling back to MediaRecorder:', err);
    return encodeWithMediaRecorder({
      compositedJpegs,
      width: outWidth,
      height: outHeight,
      fps,
      loopCount,
    });
  }
}

/**
 * Create a full-bleed N-photo flipbook Loop GIF from the session's still captures.
 */
export async function renderPhotoLoopGif({ stillCaptures = [], delayMs = 600, maxWidth = 720 }) {
  const validSrcs = stillCaptures.filter(Boolean);
  if (validSrcs.length === 0) {
    throw new Error('No still captures available for GIF');
  }

  const images = await Promise.all(validSrcs.map((src) => loadImageElement(src)));
  const first = images[0];
  const aspect = (first.naturalWidth || first.width || 16) / (first.naturalHeight || first.height || 9);
  const width = Math.min(maxWidth, first.naturalWidth || first.width || maxWidth);
  const height = Math.max(2, Math.round(width / aspect));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const drawCoverFrame = (img) => {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(width / iw, height / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
  };

  if (isElectron() && window.electronAPI?.media?.isFfmpegAvailable) {
    try {
      const available = await window.electronAPI.media.isFfmpegAvailable();
      if (available) {
        const pngFrames = [];
        for (const img of images) {
          drawCoverFrame(img);
          pngFrames.push(await canvasToUint8Array(canvas, 'image/png'));
        }
        const gifBytes = await window.electronAPI.media.encodeLoopGif({
          frames: pngFrames,
          delayMs,
          maxWidth,
        });
        return new Blob([gifBytes], { type: 'image/gif' });
      }
    } catch (err) {
      console.warn('[liveEncoder] Electron FFmpeg GIF failed, falling back to Worker:', err);
    }
  }

  const rgbaBuffers = [];
  for (const img of images) {
    drawCoverFrame(img);
    const imageData = ctx.getImageData(0, 0, width, height);
    rgbaBuffers.push(imageData.data.buffer.slice(0));
  }

  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/gifEncoder.worker.js', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (e) => {
      worker.terminate();
      if (e.data?.ok) {
        resolve(new Blob([e.data.buffer], { type: 'image/gif' }));
      } else {
        reject(new Error(e.data?.error || 'GIF worker failed'));
      }
    };

    worker.onerror = (err) => {
      worker.terminate();
      reject(err);
    };

    worker.postMessage({ frames: rgbaBuffers, width, height, delayMs }, rgbaBuffers);
  });
}

/**
 * Compile all N 3s live clips sequentially into a single full-bleed MP4 video (Live Photo Reel).
 */
export async function renderLiveReelMp4({
  liveClips = [],
  fps = 20,
  onProgress,
  onCompositedFrames,
}) {
  const validClips = liveClips.filter((c) => c && Array.isArray(c.frames) && c.frames.length > 0);
  if (validClips.length === 0) {
    throw new Error('No live video clips captured for Live Photo reel');
  }

  // Normalise to a 16-aligned size (hardware H.264 encoders can emit black
  // frames for non-macroblock-aligned dimensions such as 640x360).
  const srcW = validClips[0].width || 640;
  const srcH = validClips[0].height || 360;
  const width = Math.max(16, Math.round(Math.min(1280, Math.max(srcW, 960)) / 16) * 16);
  const height = Math.max(16, Math.round((width * srcH) / srcW / 16) * 16);

  // Re-composite every frame onto a canvas (same as Live Strip) so the encoder
  // always receives clean, correctly sized, opaque JPEGs.
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const allBlobs = [];
  const jpegBytesList = [];
  for (const clip of validClips) {
    for (const frameBlob of clip.frames) {
      let bmp;
      try {
        bmp = await createImageBitmap(frameBlob);
      } catch {
        continue;
      }
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bmp, 0, 0, width, height);
      bmp.close();
      const bytes = await canvasToUint8Array(canvas, 'image/jpeg', 0.88);
      jpegBytesList.push(bytes);
      allBlobs.push(new Blob([bytes], { type: 'image/jpeg' }));
    }
  }
  if (jpegBytesList.length === 0) {
    throw new Error('Live Photo frames could not be decoded');
  }

  if (typeof onCompositedFrames === 'function') {
    onCompositedFrames({
      frames: allBlobs,
      width,
      height,
      fps,
    });
  }

  if (onProgress) onProgress(0.4);

  if (isElectron() && window.electronAPI?.media?.isFfmpegAvailable) {
    try {
      const available = await window.electronAPI.media.isFfmpegAvailable();
      if (available) {
        const mp4Bytes = await window.electronAPI.media.encodeLiveStripMp4({
          frames: jpegBytesList,
          fps,
          loopCount: 1,
        });
        if (onProgress) onProgress(1);
        return new Blob([mp4Bytes], { type: 'video/mp4' });
      }
    } catch (err) {
      console.warn('[liveEncoder] Electron FFmpeg reel failed, falling back to Web encoder:', err);
    }
  }

  try {
    return await encodeWithWebCodecs({
      compositedJpegs: jpegBytesList,
      width,
      height,
      fps,
      loopCount: 1,
      onProgress,
    });
  } catch (err) {
    console.warn('[liveEncoder] WebCodecs reel failed, falling back to MediaRecorder:', err);
    return encodeWithMediaRecorder({
      compositedJpegs: jpegBytesList,
      width,
      height,
      fps,
      loopCount: 1,
    });
  }
}
