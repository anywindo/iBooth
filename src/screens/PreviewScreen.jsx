import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore, loadFinalSession } from '../core/useStore.js';
import { formatMm, getTemplatePreset } from '../core/constants.js';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import TemplateCanvas from '../components/TemplateCanvas.jsx';
import Dialog from '../components/Dialog.jsx';
import { motion, AnimatePresence } from 'framer-motion';
import { Printer, Download, ArrowLeft, RotateCcw, LogOut, SlidersHorizontal, ChevronDown, ZoomIn, ZoomOut, Maximize, Minus, Plus, QrCode, Film, Image as ImageIcon, Images, Copy, Check, Loader2 } from 'lucide-react';
import QRCode from 'qrcode';
import { isElectron } from '../core/platform.js';
import { renderLiveStripMp4, renderPhotoLoopGif } from '../core/liveEncoder.js';
import { uploadSessionToR2 } from '../core/shareService.js';

function slug(value) {
  return String(value || 'photobooth-strip')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'photobooth-strip';
}

function canPlayH264() {
  if (typeof document === 'undefined') return false;
  const v = document.createElement('video');
  return v.canPlayType('video/mp4; codecs="avc1.42E01E"') !== '';
}

function LiveCanvasPlayer({ frames, size }) {
  const playerCanvasRef = useRef(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!frames || frames.length === 0 || !size?.width || !size?.height) return;
    let cancelled = false;
    let timerId = null;
    let bitmaps = [];

    Promise.all(frames.map((blob) => createImageBitmap(blob))).then((decoded) => {
      if (cancelled) {
        decoded.forEach((b) => b.close());
        return;
      }
      bitmaps = decoded;
      const canvas = playerCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      let idx = 0;
      const drawCurrent = () => {
        if (cancelled || bitmaps.length === 0) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmaps[idx], 0, 0, canvas.width, canvas.height);
      };

      drawCurrent();
      if (!paused) {
        const intervalMs = Math.max(16, Math.round(1000 / (size.fps || 20)));
        timerId = setInterval(() => {
          idx = (idx + 1) % bitmaps.length;
          drawCurrent();
        }, intervalMs);
      }
    });

    return () => {
      cancelled = true;
      if (timerId) clearInterval(timerId);
      bitmaps.forEach((b) => b.close());
    };
  }, [frames, size, paused]);

  if (!size?.width || !size?.height) return null;

  return (
    <canvas
      ref={playerCanvasRef}
      width={size.width}
      height={size.height}
      onClick={() => setPaused((p) => !p)}
      title={paused ? 'Click to play' : 'Click to pause'}
      className="preview-media-player"
      style={{ cursor: 'pointer' }}
    />
  );
}

export default function PreviewScreen({ navigate }) {
  const location = useLocation();
  const returnTo = location.state?.returnTo || '/';
  const paneRef = useRef(null);
  const canvasRef = useRef(null);
  const template = useStore((store) => store.template);
  const logTemplateEvent = useStore((store) => store.logTemplateEvent);
  const setBooth = useStore((store) => store.setBooth);
  const previewZoom = useStore((store) => store.previewZoom);
  const setPreviewZoom = useStore((store) => store.setPreviewZoom);
  const sessionMedia = useStore((store) => store.sessionMedia);
  const setSessionMedia = useStore((store) => store.setSessionMedia);
  const clearSessionMedia = useStore((store) => store.clearSessionMedia);
  const showToast = useStore((store) => store.showToast);
  const [fitZoom, setFitZoom] = useState(previewZoom);
  const session = loadFinalSession();
  const preset = getTemplatePreset(template);
  const output = useMemo(() => ({
    width: session.width || template.width,
    height: session.height || template.height,
    mmWidth: session.mmWidth || preset.mmWidth,
    mmHeight: session.mmHeight || preset.mmHeight,
    dpi: session.dpi || preset.dpi,
    bleed: session.bleed || template.bleed || 2,
    bleedColor: session.bleedColor || template.bleedColor || '#ffffff',
    enableBleed: session.enableBleed ?? template.enableBleed ?? false
  }), [session.width, session.height, session.mmWidth, session.mmHeight, session.dpi, session.bleed, session.bleedColor, session.enableBleed, template.width, template.height, template.bleed, template.bleedColor, template.enableBleed, preset]);

  const exportSettings = useStore((store) => store.exportSettings);
  const [filename, setFilename] = useState(slug(session.templateName || template.name));
  const [format, setFormat] = useState(exportSettings?.format || 'png');
  const [ppi, setPpi] = useState(exportSettings?.ppi || output.dpi);
  const [showExportSettings, setShowExportSettings] = useState(false);
  const [colorMode, setColorMode] = useState(exportSettings?.colorMode || 'rgb');
  const [includeBleed, setIncludeBleed] = useState(
    typeof exportSettings?.includeBleed === 'boolean' ? exportSettings.includeBleed : output.enableBleed
  );
  const [previewBleed, setPreviewBleed] = useState(
    typeof exportSettings?.bleed === 'number' ? exportSettings.bleed : output.bleed
  );
  const [previewBleedColor, setPreviewBleedColor] = useState(
    exportSettings?.bleedColor || output.bleedColor
  );
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showNewSessionDialog, setShowNewSessionDialog] = useState(false);
  const [printCopies, setPrintCopies] = useState(1);

  // Live Photo & QR Share state
  const [activeTab, setActiveTab] = useState('photo'); // 'photo' | 'live' | 'gif'
  const [liveStatus, setLiveStatus] = useState('idle'); // 'idle' | 'encoding' | 'ready' | 'error'
  const [gifStatus, setGifStatus] = useState('idle'); // 'idle' | 'encoding' | 'ready' | 'error'
  const [liveVideoUrl, setLiveVideoUrl] = useState(null);
  const [videoPlayFailed, setVideoPlayFailed] = useState(false);
  const [loopGifUrl, setLoopGifUrl] = useState(null);
  const [showQrDialog, setShowQrDialog] = useState(false);
  const [qrStatus, setQrStatus] = useState('idle'); // 'idle' | 'uploading' | 'ready' | 'error'
  const [qrStatusText, setQrStatusText] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const liveEncodePromiseRef = useRef(null);
  const gifEncodePromiseRef = useRef(null);

  const scale = ppi / output.dpi;
  const imageWidth = Math.round(output.width * scale);
  const imageHeight = Math.round(output.height * scale);
  const bleedPixels = includeBleed ? Math.round(previewBleed / 25.4 * ppi) : 0;
  const exportWidth = imageWidth + 2 * bleedPixels;
  const exportHeight = imageHeight + 2 * bleedPixels;
  const targetWidth = session.image ? exportWidth : output.width;
  const targetHeight = session.image ? exportHeight : output.height;
  const minZoom = Math.min(0.1, fitZoom || 0.1);

  useEffect(() => {
    const node = paneRef.current;
    if (!node) return;
    const resize = () => {
      const availableWidth = Math.max(160, node.clientWidth - 72);
      const availableHeight = Math.max(160, node.clientHeight - 72);
      const nextFitZoom = Math.min(availableWidth / targetWidth, availableHeight / targetHeight, 1);
      setFitZoom(nextFitZoom);
      setPreviewZoom(nextFitZoom);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [targetWidth, targetHeight, setPreviewZoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !session.image) return;
    const image = new Image();
    image.onload = () => {
      const context = canvas.getContext('2d');
      context.clearRect(0, 0, canvas.width, canvas.height);
      
      const bPixels = includeBleed ? Math.round((previewBleed || 0) / 25.4 * ppi) : 0;
      const innerWidth = canvas.width - 2 * bPixels;
      const innerHeight = canvas.height - 2 * bPixels;
      
      if (format === 'jpeg') {
        context.fillStyle = '#ffffff';
        context.fillRect(bPixels, bPixels, innerWidth, innerHeight);
      }
      
      if (includeBleed && bPixels > 0) {
        context.fillStyle = previewBleedColor || '#ffffff';
        context.fillRect(0, 0, canvas.width, bPixels); // Top
        context.fillRect(0, canvas.height - bPixels, canvas.width, bPixels); // Bottom
        context.fillRect(0, bPixels, bPixels, canvas.height - 2 * bPixels); // Left
        context.fillRect(canvas.width - bPixels, bPixels, bPixels, canvas.height - 2 * bPixels); // Right
      }
      
      context.drawImage(image, bPixels, bPixels, innerWidth, innerHeight);
    };
    image.src = session.image;
  }, [session.image, includeBleed, previewBleed, previewBleedColor, output.dpi, format, ppi]);

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;

    const handleWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const zoomSensitivity = 0.005;
        const zoomChange = e.deltaY * -zoomSensitivity;
        setPreviewZoom((prev) => Math.min(Math.max(minZoom, prev + zoomChange), 1.6));
      }
    };

    pane.addEventListener('wheel', handleWheel, { passive: false });
    return () => pane.removeEventListener('wheel', handleWheel);
  }, [setPreviewZoom, minZoom]);

  // Background encode Live Strip MP4 & N-Photo Loop GIF when entering PreviewScreen
  useEffect(() => {
    let cancelled = false;
    const hasClips = Array.isArray(sessionMedia.liveClips) && sessionMedia.liveClips.some((c) => c?.frames?.length > 0);
    const hasStills = Array.isArray(sessionMedia.stillCaptures) && sessionMedia.stillCaptures.some(Boolean);

    if (sessionMedia.liveVideoBlob) {
      setLiveStatus('ready');
    } else if (hasClips && sessionMedia.template) {
      setLiveStatus('encoding');
      const p = renderLiveStripMp4({
        template: sessionMedia.template,
        liveClips: sessionMedia.liveClips,
        stillCaptures: sessionMedia.stillCaptures,
        loopCount: 2,
        onCompositedFrames: ({ frames, width, height, fps }) => {
          if (!cancelled) {
            setSessionMedia({
              livePreviewFrames: frames,
              livePreviewSize: { width, height, fps },
            });
          }
        },
      })
        .then((blob) => {
          if (!cancelled) {
            setSessionMedia({ liveVideoBlob: blob });
            setLiveStatus('ready');
          }
          return blob;
        })
        .catch((err) => {
          console.error('[Preview] Live MP4 encode failed:', err);
          if (!cancelled) setLiveStatus('error');
          return null;
        });
      liveEncodePromiseRef.current = p;
    }

    if (sessionMedia.loopGifBlob) {
      setGifStatus('ready');
    } else if (hasStills) {
      setGifStatus('encoding');
      const p = renderPhotoLoopGif({
        stillCaptures: sessionMedia.stillCaptures,
        delayMs: 600,
        maxWidth: 720,
      })
        .then((blob) => {
          if (!cancelled) {
            setSessionMedia({ loopGifBlob: blob });
            setGifStatus('ready');
          }
          return blob;
        })
        .catch((err) => {
          console.error('[Preview] Loop GIF encode failed:', err);
          if (!cancelled) setGifStatus('error');
          return null;
        });
      gifEncodePromiseRef.current = p;
    }

    return () => {
      cancelled = true;
    };
  }, [sessionMedia.sessionId]);

  // Manage object URLs for Live Video & Loop GIF previews
  useEffect(() => {
    setVideoPlayFailed(false);
    if (!sessionMedia.liveVideoBlob) {
      setLiveVideoUrl(null);
      return;
    }
    const url = URL.createObjectURL(sessionMedia.liveVideoBlob);
    setLiveVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [sessionMedia.liveVideoBlob]);

  useEffect(() => {
    if (!sessionMedia.loopGifBlob) {
      setLoopGifUrl(null);
      return;
    }
    const url = URL.createObjectURL(sessionMedia.loopGifBlob);
    setLoopGifUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [sessionMedia.loopGifBlob]);

  function triggerBlobDownload(blob, outFilename) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = outFilename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleDownloadActive() {
    const base = filename || 'photobooth';
    if (activeTab === 'live' && sessionMedia.liveVideoBlob) {
      const ext = sessionMedia.liveVideoBlob.type.includes('webm') ? 'webm' : 'mp4';
      triggerBlobDownload(sessionMedia.liveVideoBlob, `${base}-live.${ext}`);
      return;
    }
    if (activeTab === 'gif' && sessionMedia.loopGifBlob) {
      triggerBlobDownload(sessionMedia.loopGifBlob, `${base}-loop.gif`);
      return;
    }
    await downloadFinal();
  }

  async function handleDownloadAll() {
    const base = filename || 'photobooth';
    await downloadFinal();
    if (sessionMedia.liveVideoBlob) {
      const ext = sessionMedia.liveVideoBlob.type.includes('webm') ? 'webm' : 'mp4';
      setTimeout(() => triggerBlobDownload(sessionMedia.liveVideoBlob, `${base}-live.${ext}`), 200);
    }
    if (sessionMedia.loopGifBlob) {
      setTimeout(() => triggerBlobDownload(sessionMedia.loopGifBlob, `${base}-loop.gif`), 400);
    }
  }

  async function getStillStripBlobForShare() {
    if (sessionMedia.stillStripBlob) return sessionMedia.stillStripBlob;
    if (canvasRef.current) {
      return new Promise((resolve) => canvasRef.current.toBlob(resolve, 'image/png'));
    }
    return null;
  }

  async function handleGetQrCode() {
    setShowQrDialog(true);
    if (sessionMedia.shareInfo?.shareUrl) {
      if (!qrDataUrl) {
        const dataUrl = await QRCode.toDataURL(sessionMedia.shareInfo.shareUrl, { width: 320, margin: 2 });
        setQrDataUrl(dataUrl);
      }
      setQrStatus('ready');
      return;
    }

    try {
      setQrStatus('uploading');
      setQrStatusText('Finalizing Live Photo & GIF...');

      const [stillStripBlob, liveVideoBlob, loopGifBlob] = await Promise.all([
        getStillStripBlobForShare(),
        sessionMedia.liveVideoBlob
          ? Promise.resolve(sessionMedia.liveVideoBlob)
          : (liveEncodePromiseRef.current || Promise.resolve(null)),
        sessionMedia.loopGifBlob
          ? Promise.resolve(sessionMedia.loopGifBlob)
          : (gifEncodePromiseRef.current || Promise.resolve(null)),
      ]);

      const activeSessionId = sessionMedia.sessionId || session.id || (crypto.randomUUID ? crypto.randomUUID() : `s_${Date.now()}`);
      const shareInfo = await uploadSessionToR2({
        sessionId: activeSessionId,
        templateName: session.templateName || template.name,
        stillStripBlob,
        liveVideoBlob,
        loopGifBlob,
        onProgress: (msg) => setQrStatusText(msg),
      });

      const dataUrl = await QRCode.toDataURL(shareInfo.shareUrl, { width: 320, margin: 2 });
      setSessionMedia({ shareInfo });
      setQrDataUrl(dataUrl);
      setQrStatus('ready');
    } catch (err) {
      console.error('[Preview] QR upload failed:', err);
      setQrStatus('error');
      setQrStatusText(err?.message || 'Upload failed');
      showToast(`QR share failed: ${err?.message || 'Upload error'}`, 'danger');
    }
  }

  async function downloadFinal() {
    if (!session.image) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = exportWidth;
    offscreen.height = exportHeight;
    const ctx = offscreen.getContext('2d');

    ctx.clearRect(0, 0, exportWidth, exportHeight);
    if (format === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bleedPixels, bleedPixels, imageWidth, imageHeight);
    }
    
    if (includeBleed && bleedPixels > 0) {
      ctx.fillStyle = previewBleedColor || '#ffffff';
      ctx.fillRect(0, 0, exportWidth, bleedPixels);
      ctx.fillRect(0, exportHeight - bleedPixels, exportWidth, bleedPixels);
      ctx.fillRect(0, bleedPixels, bleedPixels, exportHeight - 2 * bleedPixels);
      ctx.fillRect(exportWidth - bleedPixels, bleedPixels, bleedPixels, exportHeight - 2 * bleedPixels);
    }
    
    logTemplateEvent(template.id, 'export', { format, resolution: ppi, colorMode });

    const img = new Image();
    img.onload = async () => {
      ctx.drawImage(img, bleedPixels, bleedPixels, imageWidth, imageHeight);
      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';

      // If CMYK mode, convert colours to CMYK gamut
      if (colorMode === 'cmyk') {
        if (isElectron()) {
          // Electron: use sharp for accurate CMYK conversion
          try {
            const dataUrl = offscreen.toDataURL(mimeType, 1.0);
            const cmykDataUrl = await window.electronAPI.print.convertToCmyk(dataUrl);
            const link = document.createElement('a');
            link.href = cmykDataUrl;
            link.download = `${filename || 'photobooth'}.${format}`;
            link.click();
            return;
          } catch (err) {
            console.error('CMYK conversion failed, falling back to canvas conversion:', err);
          }
        }

        // Browser / fallback: RGB→CMYK→RGB round-trip via canvas pixels
        const imageData = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
        const pixels = imageData.data;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i] / 255;
          const g = pixels[i + 1] / 255;
          const b = pixels[i + 2] / 255;
          const k = 1 - Math.max(r, g, b);
          if (k >= 1) {
            pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
          } else {
            const c = (1 - r - k) / (1 - k);
            const m = (1 - g - k) / (1 - k);
            const y = (1 - b - k) / (1 - k);
            pixels[i]     = Math.round(255 * (1 - c) * (1 - k));
            pixels[i + 1] = Math.round(255 * (1 - m) * (1 - k));
            pixels[i + 2] = Math.round(255 * (1 - y) * (1 - k));
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }

      offscreen.toBlob((blob) => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${filename || 'photobooth'}.${format}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }, mimeType, 1.0);
    };
    img.src = session.image;
  }

  function printFinal() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // For CMYK mode, create a converted copy of the canvas
    let printCanvas = canvas;
    if (colorMode === 'cmyk') {
      printCanvas = document.createElement('canvas');
      printCanvas.width = canvas.width;
      printCanvas.height = canvas.height;
      const pCtx = printCanvas.getContext('2d');
      pCtx.drawImage(canvas, 0, 0);
      const imageData = pCtx.getImageData(0, 0, printCanvas.width, printCanvas.height);
      const pixels = imageData.data;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i] / 255;
        const g = pixels[i + 1] / 255;
        const b = pixels[i + 2] / 255;
        const k = 1 - Math.max(r, g, b);
        if (k >= 1) {
          pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
        } else {
          const c = (1 - r - k) / (1 - k);
          const m = (1 - g - k) / (1 - k);
          const y = (1 - b - k) / (1 - k);
          pixels[i]     = Math.round(255 * (1 - c) * (1 - k));
          pixels[i + 1] = Math.round(255 * (1 - m) * (1 - k));
          pixels[i + 2] = Math.round(255 * (1 - y) * (1 - k));
        }
      }
      pCtx.putImageData(imageData, 0, 0);
    }

    // Perform strip doubling side-by-side on 4x6 sheet if this is a 2x6 strip preset (height/width ratio > 2.2)
    const isStrip = output.width > 0 && (output.height / output.width) > 2.2;
    let finalCanvas = printCanvas;

    if (isStrip) {
      const doubleCanvas = document.createElement('canvas');
      doubleCanvas.width = printCanvas.width * 2;
      doubleCanvas.height = printCanvas.height;
      const dCtx = doubleCanvas.getContext('2d');
      dCtx.drawImage(printCanvas, 0, 0);
      dCtx.drawImage(printCanvas, printCanvas.width, 0);
      finalCanvas = doubleCanvas;
    }
    
    const ps = useStore.getState().printerSettings;
    logTemplateEvent(template.id, 'print', { 
      copies: ps.enabled ? (ps.copies || 1) : 1, 
      colorMode 
    });

    const rawCopies = Math.max(1, printCopies || 1);
    const targetCopies = isStrip ? Math.ceil(rawCopies / 2) : rawCopies;

    if (isElectron()) {
      const ps = useStore.getState().printerSettings;
      const showToast = useStore.getState().showToast;
      showToast('Sending to printer...', 'info');

      window.electronAPI.print.printImage({
        imagePath: finalCanvas.toDataURL('image/png'),
        silent: ps.enabled && !!ps.deviceName,
        deviceName: ps.enabled ? ps.deviceName : '',
        copies: targetCopies,
        printerOptions: ps.enabled && ps.deviceName ? (ps.optionsByPrinter?.[ps.deviceName] || {}) : {}
      })
      .then(() => {
        showToast('Printed successfully!', 'success');
      })
      .catch(err => {
        console.error('Print failed:', err);
        showToast(`Print failed: ${err.message || err}`, 'danger');
      });
      return;
    }

    const win = window.open('', '_blank', 'width=900,height=1200');
    if (!win) return;
    const dataUrl = finalCanvas.toDataURL('image/png');
    const pagesHtml = Array.from({ length: targetCopies }, () => `<div class="print-page"><img src="${dataUrl}" /></div>`).join('');
    win.document.write(`
      <html>
        <head>
          <title>Print Photobooth Strip</title>
          <style>
            @page { margin: 0; }
            html, body { margin: 0; padding: 0; width: 100%; font-size: 0; line-height: 0; }
            .print-page { width: 100vw; height: 100vh; overflow: hidden; page-break-after: always; break-after: page; page-break-inside: avoid; break-inside: avoid; }
            .print-page:last-child { page-break-after: auto; break-after: auto; }
            .print-page img { width: 100%; height: 100%; display: block; object-fit: fill; }
          </style>
        </head>
        <body>${pagesHtml}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  return (
    <AppShell
      title="Preview"
      hideAuthButton={true}
      onBack={() => navigate(`/booth/${template.id}`, { state: { returnTo } })}
      onNavigateAttempt={(action) => {
        setShowExitDialog(true);
      }}
    >
      <main className="preview-layout preview-touch-layout">
        <motion.section
          ref={paneRef}
          className="final-pane preview-touch-stage"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          <div className="preview-mode-tabs" role="tablist" aria-label="Output format preview">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'photo'}
              className={`preview-mode-tab ${activeTab === 'photo' ? 'active' : ''}`}
              onClick={() => setActiveTab('photo')}
            >
              <ImageIcon size={16} />
              <span>Photo</span>
            </button>
            {(liveStatus !== 'idle' || liveVideoUrl) && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'live'}
                className={`preview-mode-tab ${activeTab === 'live' ? 'active' : ''}`}
                onClick={() => setActiveTab('live')}
              >
                {liveStatus === 'encoding' ? <Loader2 size={16} className="spin" /> : <Film size={16} />}
                <span>Live Video</span>
              </button>
            )}
            {(gifStatus !== 'idle' || loopGifUrl) && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'gif'}
                className={`preview-mode-tab ${activeTab === 'gif' ? 'active' : ''}`}
                onClick={() => setActiveTab('gif')}
              >
                {gifStatus === 'encoding' ? <Loader2 size={16} className="spin" /> : <Images size={16} />}
                <span>Loop GIF</span>
              </button>
            )}
          </div>

          <div className="preview-stage-viewport">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, type: 'spring' }}
              style={{
                display: activeTab === 'photo' ? 'flex' : 'none',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              {session.image ? (
                <canvas
                  ref={canvasRef}
                  className="preview-canvas"
                  width={exportWidth}
                  height={exportHeight}
                  style={{
                    width: exportWidth * previewZoom,
                    height: exportHeight * previewZoom
                  }}
                />
              ) : (
                <TemplateCanvas className="preview-canvas" template={template} style={{ width: output.width * previewZoom, height: output.height * previewZoom }} />
              )}
            </motion.div>

            {activeTab === 'live' && (
              <div className="preview-media-wrap">
                {liveVideoUrl && canPlayH264() && !videoPlayFailed ? (
                  <video
                    src={liveVideoUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    controls
                    onError={() => setVideoPlayFailed(true)}
                    className="preview-media-player"
                  />
                ) : sessionMedia.livePreviewFrames?.length > 0 ? (
                  <LiveCanvasPlayer
                    frames={sessionMedia.livePreviewFrames}
                    size={sessionMedia.livePreviewSize}
                  />
                ) : (
                  <div className="preview-media-loading">
                    <Loader2 size={28} className="spin" />
                    <span>{liveStatus === 'error' ? 'Live Video unavailable for this session.' : 'Rendering Live Photostrip...'}</span>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'gif' && (
              <div className="preview-media-wrap">
                {loopGifUrl ? (
                  <img
                    src={loopGifUrl}
                    alt="N-Photo Loop GIF"
                    className="preview-media-player"
                  />
                ) : (
                  <div className="preview-media-loading">
                    <Loader2 size={28} className="spin" />
                    <span>{gifStatus === 'error' ? 'Loop GIF unavailable for this session.' : 'Creating Photo Loop GIF...'}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          {activeTab === 'photo' && (
            <div className="zoom-hud touch-zoom-hud">
              <button type="button" className="touch-zoom-btn" title="Zoom out" aria-label="Zoom out" onClick={() => setPreviewZoom(Math.max(minZoom, previewZoom / 1.15))}>
                <ZoomOut size={18} />
              </button>
              <button type="button" className="touch-zoom-btn touch-zoom-label" title="Fit to screen" onClick={() => setPreviewZoom(fitZoom)}>
                <Maximize size={16} />
                <span>Fit</span>
              </button>
              <button type="button" className="touch-zoom-btn touch-zoom-label" title="100%" onClick={() => setPreviewZoom(1)}>
                <span>{Math.round(previewZoom * 100)}%</span>
              </button>
              <button type="button" className="touch-zoom-btn" title="Zoom in" aria-label="Zoom in" onClick={() => setPreviewZoom(Math.min(1.6, previewZoom * 1.15))}>
                <ZoomIn size={18} />
              </button>
            </div>
          )}
        </motion.section>

        <aside className="export-pane preview-touch-sidebar">
          <div className="preview-touch-header">
            <h1 className="preview-touch-title">Your Photo is Ready</h1>
            <p className="preview-touch-subtitle">
              {exportWidth} × {exportHeight} px · {formatMm(output.mmWidth + (includeBleed ? previewBleed * 2 : 0))} × {formatMm(output.mmHeight + (includeBleed ? previewBleed * 2 : 0))} mm · {ppi} DPI
            </p>
          </div>

          {/* Primary Touch Actions */}
          <div className="preview-touch-primary-actions">
            <div className="touch-copies-control">
              <span className="touch-copies-label">Print Copies</span>
              <div className="touch-copies-stepper">
                <button
                  type="button"
                  className="touch-copies-btn"
                  aria-label="Decrease copies"
                  disabled={printCopies <= 1}
                  onClick={() => setPrintCopies((c) => Math.max(1, c - 1))}
                >
                  <Minus size={18} />
                </button>
                <span className="touch-copies-value" aria-live="polite">{printCopies}</span>
                <button
                  type="button"
                  className="touch-copies-btn"
                  aria-label="Increase copies"
                  disabled={printCopies >= 99}
                  onClick={() => setPrintCopies((c) => Math.min(99, c + 1))}
                >
                  <Plus size={18} />
                </button>
              </div>
            </div>
            <button type="button" className="primary touch-action-btn touch-action-hero" onClick={printFinal}>
              <Printer size={22} />
              <span>{printCopies > 1 ? `Print ${printCopies} Copies` : 'Print Photo'}</span>
            </button>
            <button type="button" className="touch-action-btn touch-action-qr" onClick={handleGetQrCode}>
              <QrCode size={20} />
              <span>Get QR Code</span>
            </button>
            <div className="preview-download-row">
              <button
                type="button"
                className="touch-action-btn touch-action-secondary"
                onClick={handleDownloadActive}
                disabled={(activeTab === 'live' && !sessionMedia.liveVideoBlob) || (activeTab === 'gif' && !sessionMedia.loopGifBlob)}
              >
                <Download size={20} />
                <span>
                  {activeTab === 'live'
                    ? 'Download MP4'
                    : activeTab === 'gif'
                      ? 'Download GIF'
                      : `Download ${format.toUpperCase()}`}
                </span>
              </button>
              {(sessionMedia.liveVideoBlob || sessionMedia.loopGifBlob) && (
                <button
                  type="button"
                  className="touch-action-btn touch-action-subtle preview-download-all-btn"
                  onClick={handleDownloadAll}
                  title="Download Photo, Live Video, and Loop GIF"
                >
                  All
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Export Settings */}
          <div className="touch-settings-card">
            <button
              type="button"
              className="touch-settings-trigger"
              onClick={() => setShowExportSettings((prev) => !prev)}
              aria-expanded={showExportSettings}
            >
              <span className="touch-settings-trigger-left">
                <SlidersHorizontal size={18} />
                <span>Export Settings</span>
              </span>
              <ChevronDown
                size={18}
                style={{
                  transform: showExportSettings ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 150ms ease'
                }}
              />
            </button>

            <AnimatePresence initial={false}>
              {showExportSettings && (
                <motion.div
                  className="touch-settings-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  style={{ overflow: 'hidden' }}
                >
                  <div className="touch-settings-fields">
                    <label className="touch-field">
                      <span>File Name</span>
                      <input className="touch-input" value={filename} onChange={e => setFilename(e.target.value)} />
                    </label>

                    <div className="touch-field">
                      <span>Format</span>
                      <div className="touch-segmented">
                        {['png', 'jpeg'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`touch-seg-btn ${format === opt ? 'active' : ''}`}
                            onClick={() => setFormat(opt)}
                          >
                            {opt.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="touch-field">
                      <span>Quality (PPI)</span>
                      <div className="touch-segmented">
                        {[150, 300, 600].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`touch-seg-btn ${ppi === opt ? 'active' : ''}`}
                            onClick={() => setPpi(opt)}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="touch-field">
                      <span>Color Mode</span>
                      <div className="touch-segmented">
                        {[
                          { id: 'rgb', label: 'RGB (Digital)' },
                          { id: 'cmyk', label: 'CMYK (Print)' }
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={`touch-seg-btn ${colorMode === opt.id ? 'active' : ''}`}
                            onClick={() => setColorMode(opt.id)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`touch-toggle-row ${includeBleed ? 'active' : ''}`}
                      onClick={() => setIncludeBleed(!includeBleed)}
                      aria-pressed={includeBleed}
                    >
                      <span>Include Print Bleed</span>
                      <span className={`touch-switch ${includeBleed ? 'on' : ''}`}>
                        <span className="touch-switch-knob" />
                      </span>
                    </button>

                    {includeBleed && (
                      <>
                        <div className="form-grid">
                          <label className="touch-field">
                            <span>Bleed (mm)</span>
                            <input
                              className="touch-input"
                              type="number"
                              min="0"
                              step="0.5"
                              value={previewBleed ?? 2}
                              onChange={(event) => setPreviewBleed(Math.max(0, Number(event.target.value) || 0))}
                            />
                          </label>
                          <label className="touch-field">
                            <span>Bleed Color</span>
                            <input
                              className="touch-input"
                              type="color"
                              value={previewBleedColor || '#ffffff'}
                              onChange={(event) => setPreviewBleedColor(event.target.value)}
                              style={{ padding: '4px' }}
                            />
                          </label>
                        </div>
                        <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.45, color: 'var(--muted)' }}>
                          Compensates for borderless printer overscan/cropping (~3–5 mm per edge) so your original photo isn&apos;t cut off when printing.
                        </p>
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="preview-touch-spacer" />

          {/* Secondary Navigation Touch Actions */}
          <div className="preview-touch-footer-actions">
            <button
              type="button"
              className="touch-action-btn touch-action-subtle"
              onClick={() => navigate(`/booth/${template.id}`, { state: { returnTo } })}
            >
              <ArrowLeft size={18} />
              <span>Back to Booth</span>
            </button>
            <div className="preview-touch-footer-row">
              <button
                type="button"
                className="touch-action-btn touch-action-subtle"
                onClick={() => setShowNewSessionDialog(true)}
              >
                <RotateCcw size={18} />
                <span>New Session</span>
              </button>
              <button
                type="button"
                className="touch-action-btn touch-action-danger"
                onClick={() => setShowExitDialog(true)}
              >
                <LogOut size={18} />
                <span>Exit</span>
              </button>
            </div>
          </div>
        </aside>
      </main>

      <Dialog
        isOpen={showNewSessionDialog}
        onClose={() => setShowNewSessionDialog(false)}
        title="Start New Session?"
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowNewSessionDialog(false)}>Cancel</Button>
            <Button variant="warning" onClick={() => {
              setShowNewSessionDialog(false);
              clearSessionMedia();
              setBooth(null);
              navigate(`/booth/${template.id}`, { state: { returnTo } });
            }}>New Session</Button>
          </>
        }
      >
        Are you sure you want to start a new session? Your current photos will be discarded.
      </Dialog>

      <Dialog
        isOpen={showExitDialog}
        onClose={() => setShowExitDialog(false)}
        title="Discard Photos & Exit?"
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowExitDialog(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => {
              setShowExitDialog(false);
              clearSessionMedia();
              setBooth(null);
              navigate(returnTo);
            }}>Exit</Button>
          </>
        }
      >
        Are you sure you want to exit? Your current photos will be discarded.
      </Dialog>

      <Dialog
        isOpen={showQrDialog}
        onClose={() => setShowQrDialog(false)}
        title="Scan QR to Download"
        size="sm"
        footer={
          <Button onClick={() => setShowQrDialog(false)}>Close</Button>
        }
      >
        <div className="qr-share-modal-body">
          {qrStatus === 'uploading' && (
            <div className="qr-share-loading">
              <Loader2 size={32} className="spin" />
              <p>{qrStatusText || 'Uploading...'}</p>
            </div>
          )}
          {qrStatus === 'error' && (
            <div className="qr-share-error">
              <p>{qrStatusText || 'Could not upload session.'}</p>
              <Button variant="primary" onClick={handleGetQrCode}>Retry</Button>
            </div>
          )}
          {qrStatus === 'ready' && qrDataUrl && (
            <>
              <div className="qr-code-frame">
                <img src={qrDataUrl} alt="Session Download QR Code" className="qr-code-img" />
              </div>
              <p className="qr-share-hint">
                Scan with your phone camera to save your Photo Strip, Live Video, and Loop GIF.
              </p>
              {sessionMedia.shareInfo?.shareUrl && (
                <div className="qr-link-row">
                  <input
                    type="text"
                    readOnly
                    value={sessionMedia.shareInfo.shareUrl}
                    className="touch-input"
                  />
                  <button
                    type="button"
                    className="touch-action-btn touch-action-subtle qr-copy-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(sessionMedia.shareInfo.shareUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                  >
                    {copiedLink ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
              )}
              <p className="qr-expiry-note">Files are automatically deleted after 24 hours.</p>
            </>
          )}
        </div>
      </Dialog>
    </AppShell>
  );
}
