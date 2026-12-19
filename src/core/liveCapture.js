// Frame-accurate rolling ring buffer for Live Photo capture (2.5s pre + 0.5s post @ 20fps)

/**
 * Create an offscreen rolling ring buffer that continuously captures
 * composited webcam frames (including mirror, CSS filter / WebGL LUT, and overlay).
 */
export function createLiveRingBuffer({
  videoRef,
  lutCanvasRef,
  getEffect,
  getIsMirrored,
  fps = 20,
  preMs = 2500,
  postMs = 500,
  width = 640,
  height = 360,
  jpegQuality = 0.82,
}) {
  const preCount = Math.max(1, Math.round((preMs / 1000) * fps));
  const postCount = Math.max(1, Math.round((postMs / 1000) * fps));
  const intervalMs = Math.max(16, Math.round(1000 / fps));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const overlayCache = new Map();
  let ring = [];
  let pendingCollectors = [];
  let timerId = null;
  let isEncodingFrame = false;
  let disposed = false;

  function getOverlayImage(src) {
    if (!src) return null;
    const cached = overlayCache.get(src);
    if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    overlayCache.set(src, img);
    return null;
  }

  function drawCover(source, sw, sh, mirror) {
    const scale = Math.max(width / sw, height / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;

    ctx.save();
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, dx, dy, dw, dh);
    ctx.restore();
  }

  function captureOneFrame() {
    if (disposed || isEncodingFrame || !ctx) return;

    const video = videoRef?.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;

    const effect = (typeof getEffect === 'function' ? getEffect() : null) || { filter: 'none' };
    const isMirrored = typeof getIsMirrored === 'function' ? Boolean(getIsMirrored()) : true;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';

    const lutCanvas = lutCanvasRef?.current;
    if ((effect.lut || effect.duotone) && lutCanvas && lutCanvas.width > 0 && lutCanvas.height > 0) {
      // WebGL LUT / Duo Tone renderer already bakes isMirrored into lutCanvas
      drawCover(lutCanvas, lutCanvas.width, lutCanvas.height, false);
    } else {
      ctx.filter = effect.filter && effect.filter !== 'none' ? effect.filter : 'none';
      drawCover(video, video.videoWidth, video.videoHeight, isMirrored);
      ctx.filter = 'none';
    }

    if (effect.overlay) {
      const overlayImg = getOverlayImage(effect.overlay);
      if (overlayImg) {
        ctx.globalCompositeOperation = effect.blendMode || 'source-over';
        ctx.drawImage(overlayImg, 0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    isEncodingFrame = true;
    canvas.toBlob(
      (blob) => {
        isEncodingFrame = false;
        if (disposed || !blob) return;

        ring.push(blob);
        if (ring.length > preCount) {
          ring.shift();
        }

        if (pendingCollectors.length > 0) {
          const remaining = [];
          for (const collector of pendingCollectors) {
            collector.postFrames.push(blob);
            if (collector.postFrames.length >= postCount) {
              clearTimeout(collector.timeoutId);
              collector.resolve({
                frames: [...collector.preFrames, ...collector.postFrames],
                fps,
                width,
                height,
                durationMs: preMs + postMs,
              });
            } else {
              remaining.push(collector);
            }
          }
          pendingCollectors = remaining;
        }
      },
      'image/jpeg',
      jpegQuality
    );
  }

  function start() {
    if (disposed || timerId !== null) return;
    timerId = setInterval(captureOneFrame, intervalMs);
  }

  function stop() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    // Resolve any pending collectors immediately with whatever frames we have
    if (pendingCollectors.length > 0) {
      for (const collector of pendingCollectors) {
        clearTimeout(collector.timeoutId);
        collector.resolve({
          frames: [...collector.preFrames, ...collector.postFrames],
          fps,
          width,
          height,
          durationMs: preMs + postMs,
        });
      }
      pendingCollectors = [];
    }
  }

  function captureClip() {
    if (disposed) {
      return Promise.resolve({ frames: [], fps, width, height, durationMs: preMs + postMs });
    }
    const preFrames = [...ring];
    return new Promise((resolve) => {
      const collector = {
        preFrames,
        postFrames: [],
        resolve,
        timeoutId: null,
      };
      collector.timeoutId = setTimeout(() => {
        pendingCollectors = pendingCollectors.filter((c) => c !== collector);
        resolve({
          frames: [...collector.preFrames, ...collector.postFrames],
          fps,
          width,
          height,
          durationMs: preMs + postMs,
        });
      }, postMs + 600);
      pendingCollectors.push(collector);
    });
  }

  function dispose() {
    disposed = true;
    stop();
    ring = [];
    overlayCache.clear();
  }

  return {
    start,
    stop,
    dispose,
    captureClip,
  };
}
