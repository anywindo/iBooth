import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore, loadFinalSession, clearFinalSession } from '../core/useStore.js';
import { formatMm, getTemplatePreset } from '../core/constants.js';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import TemplateCanvas from '../components/TemplateCanvas.jsx';
import Dialog from '../components/Dialog.jsx';
import { KioskPaymentScreen } from '../components/KioskPaymentScreen.jsx';
import { motion, AnimatePresence } from 'framer-motion';
import { Printer, Download, ArrowLeft, RotateCcw, LogOut, SlidersHorizontal, ChevronDown, ZoomIn, ZoomOut, Maximize, Minus, Plus, QrCode, Film, Image as ImageIcon, Images, Copy, Check, Loader2, Play, Pause, Clapperboard } from 'lucide-react';
import QRCode from 'qrcode';
import { isElectron } from '../core/platform.js';
import { useKioskStore, isPaywallActive } from '../store/kioskStore.js';
import { renderLiveStripMp4, renderLiveReelMp4, renderPhotoLoopGif } from '../core/liveEncoder.js';
import { uploadSessionToR2 } from '../core/shareService.js';
import { reportSharedOutput } from '../core/kioskApi.js';
import { useTutorialStore, canAutoStartTutorial } from '../store/tutorialStore.js';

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

function LiveCanvasPlayer({ frames, size, zoom = 1, paused = false, onTogglePause }) {
  const playerCanvasRef = useRef(null);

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
      onClick={onTogglePause}
      title={paused ? 'Click to play' : 'Click to pause'}
      className="preview-canvas"
      style={{ width: size.width * zoom, height: size.height * zoom, cursor: 'pointer', display: 'block' }}
    />
  );
}

function GifCanvasPlayer({ stillCaptures, gifUrl, width, height, zoom, delayMs = 600 }) {
  const gifCanvasRef = useRef(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const validSrcs = (stillCaptures || []).filter(Boolean);
    if (validSrcs.length === 0 || !width || !height) return;

    let cancelled = false;
    let timerId = null;

    Promise.all(
      validSrcs.map(
        (src) =>
          new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
          })
      )
    ).then((loaded) => {
      if (cancelled) return;
      const images = loaded.filter(Boolean);
      const canvas = gifCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx || images.length === 0) return;

      let idx = 0;
      const drawFrame = () => {
        if (cancelled) return;
        const img = images[idx];
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const scale = Math.max(width / iw, height / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      };

      drawFrame();
      if (!paused && images.length > 1) {
        timerId = setInterval(() => {
          idx = (idx + 1) % images.length;
          drawFrame();
        }, delayMs);
      }
    });

    return () => {
      cancelled = true;
      if (timerId) clearInterval(timerId);
    };
  }, [stillCaptures, width, height, paused, delayMs]);

  const validCount = (stillCaptures || []).filter(Boolean).length;
  if (validCount === 0 && gifUrl) {
    return (
      <img
        src={gifUrl}
        alt="N-Photo Loop GIF"
        className="preview-canvas"
        style={{ width: width * zoom, height: height * zoom }}
      />
    );
  }

  return (
    <canvas
      ref={gifCanvasRef}
      width={width}
      height={height}
      onClick={() => setPaused((p) => !p)}
      title={paused ? 'Click to play' : 'Click to pause'}
      className="preview-canvas"
      style={{ width: width * zoom, height: height * zoom, cursor: 'pointer' }}
    />
  );
}

export default function PreviewScreen({ navigate }) {
  const { t } = useTranslation();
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
  const [showFinishKioskDialog, setShowFinishKioskDialog] = useState(false);
  const isKioskActive = useStore((s) => s.isKioskActive);
  const kioskSettings = useStore((s) => s.kioskSettings);
  const resetKioskSessionToStart = useStore((s) => s.resetKioskSessionToStart);
  const hideBackToCatalog = Boolean(isKioskActive && !kioskSettings?.allowBackToCatalog);
  const disablePrinting = Boolean(isKioskActive && kioskSettings?.disablePrinting);
  const disableQrShare = Boolean(isKioskActive && kioskSettings?.disableQrShare);
  const showDirectDownload = !isKioskActive || Boolean(kioskSettings?.allowDirectDownload);
  const disableLiveOutputs = Boolean(isKioskActive && kioskSettings?.disableLiveOutputs);
  const disableBackToBooth = Boolean(isKioskActive && kioskSettings?.disableBackToBooth);
  const isTutorialDisabled = Boolean(isKioskActive && kioskSettings?.disableTutorial);
  const [showNewSessionDialog, setShowNewSessionDialog] = useState(false);
  const [printCopies, setPrintCopies] = useState(1);
  const [printState, setPrintState] = useState('idle'); // 'idle' | 'printing' | 'printed'
  const [showReprintPayment, setShowReprintPayment] = useState(false);
  const kioskReprintPaymentRequired = Boolean(isKioskActive && kioskSettings?.paymentEnabled);
  const dashReprintPriceIdr = useKioskStore((s) => s.reprintPriceIdr);
  const kioskReprintAmount =
    Number.isInteger(dashReprintPriceIdr) && dashReprintPriceIdr >= 1000
      ? dashReprintPriceIdr
      : Number(kioskSettings?.paymentReprintAmountIdr ?? 15000) || 0;
  const kioskReprintPrice = (() => {
    try {
      return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(kioskReprintAmount);
    } catch {
      return `Rp ${kioskReprintAmount.toLocaleString('id-ID')}`;
    }
  })();
  const kioskPrintLocked = Boolean(isKioskActive && printState === 'printed' && !kioskReprintPaymentRequired);
  const isBackToBoothLocked = isKioskActive && printState !== 'idle';
  const configuredMaxCopies = isKioskActive ? (Number(kioskSettings?.maxPrintCopies) || 0) : 0;
  const maxAllowedCopies = configuredMaxCopies > 0 ? Math.min(99, configuredMaxCopies) : 99;

  useEffect(() => {
    setPrintCopies((c) => Math.min(c, maxAllowedCopies));
  }, [maxAllowedCopies]);

  // Live Photo & QR Share state
  const [activeTab, setActiveTab] = useState('photo'); // 'photo' | 'live' | 'reel' | 'gif'
  const [liveStatus, setLiveStatus] = useState('idle'); // 'idle' | 'encoding' | 'ready' | 'error'
  const [reelStatus, setReelStatus] = useState('idle'); // 'idle' | 'encoding' | 'ready' | 'error'
  const [gifStatus, setGifStatus] = useState('idle'); // 'idle' | 'encoding' | 'ready' | 'error'
  const [liveVideoUrl, setLiveVideoUrl] = useState(null);
  const [videoPlayFailed, setVideoPlayFailed] = useState(false);
  const [liveReelUrl, setLiveReelUrl] = useState(null);
  const [reelPlayFailed, setReelPlayFailed] = useState(false);
  const [loopGifUrl, setLoopGifUrl] = useState(null);
  const [gifSize, setGifSize] = useState({ width: 720, height: 405 });
  const [showQrDialog, setShowQrDialog] = useState(false);
  const [qrStatus, setQrStatus] = useState('idle'); // 'idle' | 'uploading' | 'ready' | 'error'
  const [qrStatusText, setQrStatusText] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const liveEncodePromiseRef = useRef(null);
  const reelEncodePromiseRef = useRef(null);
  const gifEncodePromiseRef = useRef(null);
  const liveVideoRef = useRef(null);
  const [liveVideoPaused, setLiveVideoPaused] = useState(false);
  const reelVideoRef = useRef(null);
  const [reelVideoPaused, setReelVideoPaused] = useState(false);

  function toggleLivePlayback() {
    if (activeTab === 'reel') {
      if (reelVideoRef.current) {
        if (reelVideoRef.current.paused) {
          reelVideoRef.current.play().catch(() => { });
          setReelVideoPaused(false);
        } else {
          reelVideoRef.current.pause();
          setReelVideoPaused(true);
        }
        return;
      }
      setReelVideoPaused((p) => !p);
      return;
    }

    if (liveVideoRef.current) {
      if (liveVideoRef.current.paused) {
        liveVideoRef.current.play().catch(() => { });
        setLiveVideoPaused(false);
      } else {
        liveVideoRef.current.pause();
        setLiveVideoPaused(true);
      }
      return;
    }
    setLiveVideoPaused((p) => !p);
  }

  const scale = ppi / output.dpi;
  const imageWidth = Math.round(output.width * scale);
  const imageHeight = Math.round(output.height * scale);
  const bleedPixels = includeBleed ? Math.round(previewBleed / 25.4 * ppi) : 0;
  const exportWidth = imageWidth + 2 * bleedPixels;
  const exportHeight = imageHeight + 2 * bleedPixels;
  const targetWidth = session.image ? exportWidth : output.width;
  const targetHeight = session.image ? exportHeight : output.height;
  const liveSize = sessionMedia.livePreviewSize?.width && sessionMedia.livePreviewSize?.height
    ? sessionMedia.livePreviewSize
    : { width: output.width, height: output.height, fps: 20 };
  const reelSize = sessionMedia.liveReelPreviewSize?.width && sessionMedia.liveReelPreviewSize?.height
    ? sessionMedia.liveReelPreviewSize
    : { width: 640, height: 360, fps: 20 };
  const stageTargetWidth = activeTab === 'gif'
    ? gifSize.width
    : activeTab === 'live'
      ? liveSize.width
      : activeTab === 'reel'
        ? reelSize.width
        : targetWidth;
  const stageTargetHeight = activeTab === 'gif'
    ? gifSize.height
    : activeTab === 'live'
      ? liveSize.height
      : activeTab === 'reel'
        ? reelSize.height
        : targetHeight;
  const minZoom = Math.min(0.1, fitZoom || 0.1);

  useEffect(() => {
    const firstStill = sessionMedia.stillCaptures?.find(Boolean);
    if (!firstStill) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const iw = img.naturalWidth || img.width || 16;
      const ih = img.naturalHeight || img.height || 9;
      const width = Math.min(720, iw);
      const height = Math.max(2, Math.round(width / (iw / ih)));
      setGifSize({ width, height });
    };
    img.src = firstStill;
    return () => {
      cancelled = true;
    };
  }, [sessionMedia.stillCaptures]);

  useEffect(() => {
    const node = paneRef.current;
    if (!node) return;
    const resize = () => {
      const availableWidth = Math.max(160, node.clientWidth - 72);
      const availableHeight = Math.max(160, node.clientHeight - 72);
      if (!(stageTargetWidth > 0) || !(stageTargetHeight > 0)) return;
      const nextFitZoom = Math.min(availableWidth / stageTargetWidth, availableHeight / stageTargetHeight, 1);
      if (!Number.isFinite(nextFitZoom) || nextFitZoom <= 0) return;
      setFitZoom(nextFitZoom);
      setPreviewZoom(nextFitZoom);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [stageTargetWidth, stageTargetHeight, setPreviewZoom]);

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

  useEffect(() => {
    if (!session.image && !sessionMedia.stillStripBlob) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [session.image, sessionMedia.stillStripBlob]);

  const startStageIfFirstVisit = useTutorialStore((s) => s.startStageIfFirstVisit);

  useEffect(() => {
    if (isTutorialDisabled) return;
    let timerId = null;

    const scheduleStart = () => {
      timerId = setTimeout(() => {
        startStageIfFirstVisit('preview');
      }, 500);
    };

    if (canAutoStartTutorial()) {
      scheduleStart();
      return () => {
        if (timerId) clearTimeout(timerId);
      };
    }

    const handleConsentResolved = () => {
      scheduleStart();
    };
    window.addEventListener('ibooth:cookie-consent-resolved', handleConsentResolved, { once: true });
    return () => {
      if (timerId) clearTimeout(timerId);
      window.removeEventListener('ibooth:cookie-consent-resolved', handleConsentResolved);
    };
  }, [isTutorialDisabled, startStageIfFirstVisit]);

  // Background encode Live Strip MP4 & N-Photo Loop GIF when entering PreviewScreen
  useEffect(() => {
    if (disableLiveOutputs) {
      setActiveTab('photo');
      return;
    }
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

    if (sessionMedia.liveReelBlob) {
      setReelStatus('ready');
    } else if (hasClips) {
      setReelStatus('encoding');
      const p = renderLiveReelMp4({
        liveClips: sessionMedia.liveClips,
        onCompositedFrames: ({ frames, width, height, fps }) => {
          if (!cancelled) {
            setSessionMedia({
              liveReelPreviewFrames: frames,
              liveReelPreviewSize: { width, height, fps },
            });
          }
        },
      })
        .then((blob) => {
          if (!cancelled) {
            setSessionMedia({ liveReelBlob: blob });
            setReelStatus('ready');
          }
          return blob;
        })
        .catch((err) => {
          console.error('[Preview] Live Reel encode failed:', err);
          if (!cancelled) setReelStatus('error');
          return null;
        });
      reelEncodePromiseRef.current = p;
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
  }, [sessionMedia.sessionId, disableLiveOutputs]);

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
    setReelPlayFailed(false);
    if (!sessionMedia.liveReelBlob) {
      setLiveReelUrl(null);
      return;
    }
    const url = URL.createObjectURL(sessionMedia.liveReelBlob);
    setLiveReelUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [sessionMedia.liveReelBlob]);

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
    if (activeTab === 'reel' && sessionMedia.liveReelBlob) {
      const ext = sessionMedia.liveReelBlob.type.includes('webm') ? 'webm' : 'mp4';
      triggerBlobDownload(sessionMedia.liveReelBlob, `${base}-live-photo.${ext}`);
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
    if (sessionMedia.liveReelBlob) {
      const ext = sessionMedia.liveReelBlob.type.includes('webm') ? 'webm' : 'mp4';
      setTimeout(() => triggerBlobDownload(sessionMedia.liveReelBlob, `${base}-live-photo.${ext}`), 350);
    }
    if (sessionMedia.loopGifBlob) {
      setTimeout(() => triggerBlobDownload(sessionMedia.loopGifBlob, `${base}-loop.gif`), 500);
    }
  }

  function downloadSingleCapture(src, index) {
    if (!src) return;
    const base = filename || 'photobooth';
    const link = document.createElement('a');
    link.href = src;
    link.download = `${base}-photo-${index + 1}.png`;
    link.click();
  }

  function downloadAllSingles() {
    const valid = (sessionMedia.stillCaptures || []).filter(Boolean);
    valid.forEach((src, idx) => {
      setTimeout(() => downloadSingleCapture(src, idx), idx * 180);
    });
  }

  async function getStillStripBlobForShare() {
    if (sessionMedia.stillStripBlob) return sessionMedia.stillStripBlob;
    if (canvasRef.current) {
      return new Promise((resolve) => canvasRef.current.toBlob(resolve, 'image/png'));
    }
    return null;
  }

  async function handleGetQrCode() {
    if (!isElectron()) return;
    setShowQrDialog(true);
    if (sessionMedia.shareInfo?.shareUrl) {
      if (!qrDataUrl) {
        const dataUrl = await QRCode.toDataURL(sessionMedia.shareInfo.shareUrl, { width: 480, margin: 2 });
        setQrDataUrl(dataUrl);
      }
      setQrStatus('ready');
      return;
    }

    try {
      setQrStatus('uploading');
      setQrStatusText('Finalizing Live Photo & GIF...');

      const [stillStripBlob, liveVideoBlob, liveReelBlob, loopGifBlob] = await Promise.all([
        getStillStripBlobForShare(),
        sessionMedia.liveVideoBlob
          ? Promise.resolve(sessionMedia.liveVideoBlob)
          : (liveEncodePromiseRef.current || Promise.resolve(null)),
        sessionMedia.liveReelBlob
          ? Promise.resolve(sessionMedia.liveReelBlob)
          : (reelEncodePromiseRef.current || Promise.resolve(null)),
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
        liveReelBlob,
        loopGifBlob,
        stillCaptures: sessionMedia.stillCaptures,
        onProgress: (msg) => setQrStatusText(msg),
      });

      const dataUrl = await QRCode.toDataURL(shareInfo.shareUrl, { width: 480, margin: 2 });
      setSessionMedia({ shareInfo });
      setQrDataUrl(dataUrl);
      setQrStatus('ready');

      const dashDeviceId = useKioskStore.getState().deviceId;
      if (dashDeviceId) {
        reportSharedOutput({
          deviceId: dashDeviceId,
          sessionId: shareInfo.sessionId,
          templateName: shareInfo.templateName,
          shareUrl: shareInfo.shareUrl,
          manifestUrl: shareInfo.manifestUrl,
          stripUrl: shareInfo.files?.strip || null,
          liveVideoUrl: shareInfo.files?.liveVideo || null,
          liveReelUrl: shareInfo.files?.liveReel || null,
          loopGifUrl: shareInfo.files?.loopGif || null,
          photoUrls: Array.isArray(shareInfo.files?.photos) ? shareInfo.files.photos : [],
          r2Keys: Array.isArray(shareInfo.r2Keys) ? shareInfo.r2Keys : [],
          totalSizeBytes: shareInfo.totalSizeBytes || 0,
          expiresAt: shareInfo.expiresAt,
        }).catch((err) => {
          console.warn('[Preview] Failed to report shared output to Dash:', err);
        });
      }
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
            pixels[i] = Math.round(255 * (1 - c) * (1 - k));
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

  function handlePrintClick() {
    if (printState === 'printing') return;
    if (printState === 'printed' && kioskReprintPaymentRequired) {
      setShowReprintPayment(true);
      return;
    }
    printFinal();
  }

  function printFinal(force = false) {
    if (printState === 'printing') return;
    if (!force && printState !== 'idle') return;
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
          pixels[i] = Math.round(255 * (1 - c) * (1 - k));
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
      const bPixels = includeBleed ? bleedPixels : 0;
      const stripInnerWidth = Math.max(1, printCanvas.width - 2 * bPixels);
      const doubleCanvas = document.createElement('canvas');
      doubleCanvas.width = stripInnerWidth * 2 + 2 * bPixels;
      doubleCanvas.height = printCanvas.height;
      const dCtx = doubleCanvas.getContext('2d');
      // Left strip: outer left bleed + strip content (no inner right bleed)
      dCtx.drawImage(
        printCanvas,
        0, 0, bPixels + stripInnerWidth, printCanvas.height,
        0, 0, bPixels + stripInnerWidth, printCanvas.height
      );
      // Right strip: strip content + outer right bleed (no inner left bleed)
      dCtx.drawImage(
        printCanvas,
        bPixels, 0, stripInnerWidth + bPixels, printCanvas.height,
        bPixels + stripInnerWidth, 0, stripInnerWidth + bPixels, printCanvas.height
      );
      finalCanvas = doubleCanvas;
    }

    const ps = useStore.getState().printerSettings;
    logTemplateEvent(template.id, 'print', {
      copies: ps.enabled ? (ps.copies || 1) : 1,
      colorMode
    });

    const rawCopies = Math.min(maxAllowedCopies, Math.max(1, printCopies || 1));
    const targetCopies = isStrip ? Math.ceil(rawCopies / 2) : rawCopies;

    if (isElectron()) {
      const ps = useStore.getState().printerSettings;
      const showToast = useStore.getState().showToast;
      setPrintState('printing');
      showToast(t('toasts.sendingToPrinter'), 'info');

      window.electronAPI.print.printImage({
        imagePath: finalCanvas.toDataURL('image/png'),
        silent: ps.enabled && !!ps.deviceName,
        deviceName: ps.enabled ? ps.deviceName : '',
        copies: targetCopies,
        printerOptions: ps.enabled && ps.deviceName ? (ps.optionsByPrinter?.[ps.deviceName] || {}) : {}
      })
        .then(() => {
          setPrintState('printed');
          showToast(t('toasts.printedSuccess'), 'success');
          useKioskStore.getState().recordPrintJob(targetCopies);
        })
        .catch(err => {
          setPrintState('idle');
          console.error('Print failed:', err);
          showToast(t('toasts.printFailed', { error: err.message || err }), 'danger');
        });
      return;
    }

    setPrintState('printed');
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
      title={t('preview.title')}
      hideAuthButton={true}
      onBack={hideBackToCatalog ? undefined : () => navigate(`/booth/${template.id}`, { state: { returnTo } })}
      onNavigateAttempt={(action) => {
        if (hideBackToCatalog) {
          setShowFinishKioskDialog(true);
        } else {
          setShowExitDialog(true);
        }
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
          <div className="preview-mode-tabs" data-tour="preview-tabs" role="tablist" aria-label={t('preview.outputFormatAria')}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'photo'}
              className={`preview-mode-tab ${activeTab === 'photo' ? 'active' : ''}`}
              onClick={() => setActiveTab('photo')}
            >
              <ImageIcon size={16} />
              <span>{t('preview.tabPhoto')}</span>
            </button>
            {!disableLiveOutputs && (liveStatus !== 'idle' || liveVideoUrl) && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'live'}
                className={`preview-mode-tab ${activeTab === 'live' ? 'active' : ''}`}
                onClick={() => setActiveTab('live')}
              >
                {liveStatus === 'encoding' ? <Loader2 size={16} className="spin" /> : <Film size={16} />}
                <span>{t('preview.tabLiveStrip')}</span>
              </button>
            )}
            {!disableLiveOutputs && (reelStatus !== 'idle' || liveReelUrl) && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'reel'}
                className={`preview-mode-tab ${activeTab === 'reel' ? 'active' : ''}`}
                onClick={() => setActiveTab('reel')}
              >
                {reelStatus === 'encoding' ? <Loader2 size={16} className="spin" /> : <Clapperboard size={16} />}
                <span>{t('preview.tabLivePhoto')}</span>
              </button>
            )}
            {!disableLiveOutputs && (gifStatus !== 'idle' || loopGifUrl) && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'gif'}
                className={`preview-mode-tab ${activeTab === 'gif' ? 'active' : ''}`}
                onClick={() => setActiveTab('gif')}
              >
                {gifStatus === 'encoding' ? <Loader2 size={16} className="spin" /> : <Images size={16} />}
                <span>{t('preview.tabLoopGif')}</span>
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
              (liveVideoUrl && canPlayH264() && !videoPlayFailed) || sessionMedia.livePreviewFrames?.length > 0 ? (
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.25 }}
                  style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                >
                  {liveVideoUrl && canPlayH264() && !videoPlayFailed ? (
                    <video
                      ref={liveVideoRef}
                      src={liveVideoUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      disablePictureInPicture
                      onClick={toggleLivePlayback}
                      onPlay={() => setLiveVideoPaused(false)}
                      onPause={() => setLiveVideoPaused(true)}
                      onError={() => setVideoPlayFailed(true)}
                      title={liveVideoPaused ? 'Click to play' : 'Click to pause'}
                      className="preview-canvas"
                      style={{
                        width: liveSize.width * previewZoom,
                        height: liveSize.height * previewZoom,
                        cursor: 'pointer',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <LiveCanvasPlayer
                      frames={sessionMedia.livePreviewFrames}
                      size={liveSize}
                      zoom={previewZoom}
                      paused={liveVideoPaused}
                      onTogglePause={toggleLivePlayback}
                    />
                  )}
                  {liveVideoPaused && (
                    <button
                      type="button"
                      onClick={toggleLivePlayback}
                      aria-label="Play live video"
                      style={{
                        position: 'absolute',
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(0, 0, 0, 0.58)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Play size={24} />
                    </button>
                  )}
                </motion.div>
              ) : (
                <div className="preview-media-wrap">
                  <div className="preview-media-loading">
                    <Loader2 size={28} className="spin" />
                    <span>{liveStatus === 'error' ? t('preview.liveUnavailable') : t('preview.renderingLiveStrip')}</span>
                  </div>
                </div>
              )
            )}

            {activeTab === 'reel' && (
              (liveReelUrl && canPlayH264() && !reelPlayFailed) || sessionMedia.liveReelPreviewFrames?.length > 0 ? (
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.25 }}
                  style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                >
                  {!(sessionMedia.liveReelPreviewFrames?.length > 0) && liveReelUrl && canPlayH264() && !reelPlayFailed ? (
                    <video
                      ref={reelVideoRef}
                      src={liveReelUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      disablePictureInPicture
                      onClick={toggleLivePlayback}
                      onPlay={() => setReelVideoPaused(false)}
                      onPause={() => setReelVideoPaused(true)}
                      onError={() => setReelPlayFailed(true)}
                      title={reelVideoPaused ? 'Click to play' : 'Click to pause'}
                      className="preview-canvas"
                      style={{
                        width: reelSize.width * previewZoom,
                        height: reelSize.height * previewZoom,
                        cursor: 'pointer',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <LiveCanvasPlayer
                      frames={sessionMedia.liveReelPreviewFrames}
                      size={reelSize}
                      zoom={previewZoom}
                      paused={reelVideoPaused}
                      onTogglePause={toggleLivePlayback}
                    />
                  )}
                  {reelVideoPaused && (
                    <button
                      type="button"
                      onClick={toggleLivePlayback}
                      aria-label="Play live photo"
                      style={{
                        position: 'absolute',
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(0, 0, 0, 0.58)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Play size={24} />
                    </button>
                  )}
                </motion.div>
              ) : (
                <div className="preview-media-wrap">
                  <div className="preview-media-loading">
                    <Loader2 size={28} className="spin" />
                    <span>{reelStatus === 'error' ? t('preview.livePhotoUnavailable') : t('preview.compilingLivePhoto')}</span>
                  </div>
                </div>
              )
            )}

            {activeTab === 'gif' && (
              (sessionMedia.stillCaptures?.some(Boolean) || loopGifUrl) ? (
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.25 }}
                  style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                >
                  <GifCanvasPlayer
                    stillCaptures={sessionMedia.stillCaptures}
                    gifUrl={loopGifUrl}
                    width={gifSize.width}
                    height={gifSize.height}
                    zoom={previewZoom}
                    delayMs={600}
                  />
                </motion.div>
              ) : (
                <div className="preview-media-wrap">
                  <div className="preview-media-loading">
                    <Loader2 size={28} className="spin" />
                    <span>{gifStatus === 'error' ? t('preview.gifUnavailable') : t('preview.creatingGif')}</span>
                  </div>
                </div>
              )
            )}
          </div>
          <div className="zoom-hud touch-zoom-hud">
            {(activeTab === 'live' || activeTab === 'reel') && (
              <button
                type="button"
                className="touch-zoom-btn"
                title={(activeTab === 'reel' ? reelVideoPaused : liveVideoPaused) ? 'Play' : 'Pause'}
                aria-label={(activeTab === 'reel' ? reelVideoPaused : liveVideoPaused) ? 'Play' : 'Pause'}
                onClick={toggleLivePlayback}
              >
                {(activeTab === 'reel' ? reelVideoPaused : liveVideoPaused) ? <Play size={18} /> : <Pause size={18} />}
              </button>
            )}
            <button type="button" className="touch-zoom-btn" title={t('preview.zoomOut')} aria-label={t('preview.zoomOut')} onClick={() => setPreviewZoom(Math.max(minZoom, previewZoom / 1.15))}>
              <ZoomOut size={18} />
            </button>
            <button type="button" className="touch-zoom-btn touch-zoom-label" title="Fit to screen" onClick={() => setPreviewZoom(fitZoom)}>
              <Maximize size={16} />
              <span>Fit</span>
            </button>
            <button type="button" className="touch-zoom-btn touch-zoom-label" title="100%" onClick={() => setPreviewZoom(1)}>
              <span>{Math.round(previewZoom * 100)}%</span>
            </button>
            <button type="button" className="touch-zoom-btn" title={t('preview.zoomIn')} aria-label={t('preview.zoomIn')} onClick={() => setPreviewZoom(Math.min(1.6, previewZoom * 1.15))}>
              <ZoomIn size={18} />
            </button>
          </div>
        </motion.section>

        <aside className="export-pane preview-touch-sidebar">
          <div className="preview-touch-header">
            <h1 className="preview-touch-title">{t('preview.readyTitle')}</h1>
            <p className="preview-touch-subtitle">
              {exportWidth} × {exportHeight} px · {formatMm(output.mmWidth + (includeBleed ? previewBleed * 2 : 0))} × {formatMm(output.mmHeight + (includeBleed ? previewBleed * 2 : 0))} mm · {ppi} DPI
            </p>
          </div>

          {/* Primary Touch Actions */}
          <div className="preview-touch-primary-actions" data-tour="preview-actions">
            {!disablePrinting && (
              <>
                <div className="touch-copies-control">
                  <span className="touch-copies-label">{t('preview.printCopies')}</span>
                  <div className="touch-copies-stepper">
                    <button
                      type="button"
                      className="touch-copies-btn"
                      aria-label={t('preview.decreaseCopies')}
                      disabled={printState === 'printing' || printCopies <= 1}
                      onClick={() => setPrintCopies((c) => Math.max(1, c - 1))}
                    >
                      <Minus size={18} />
                    </button>
                    <span className="touch-copies-value" aria-live="polite">{printCopies}</span>
                    <button
                      type="button"
                      className="touch-copies-btn"
                      aria-label={t('preview.increaseCopies')}
                      disabled={printState === 'printing' || printCopies >= maxAllowedCopies}
                      onClick={() => setPrintCopies((c) => Math.min(maxAllowedCopies, c + 1))}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="primary touch-action-btn touch-action-hero"
                  onClick={handlePrintClick}
                  disabled={printState === 'printing' || kioskPrintLocked}
                  style={(printState === 'printing' || kioskPrintLocked) ? { opacity: 0.5, filter: 'grayscale(1)', cursor: 'not-allowed' } : undefined}
                >
                  <Printer size={22} />
                  <span>
                    {printState === 'printing'
                      ? t('kiosk.print.printing')
                      : printState === 'printed'
                        ? (kioskReprintPaymentRequired ? t('kiosk.print.reprint') : t('kiosk.print.printed'))
                        : printCopies > 1
                          ? t('preview.printCopiesCount', { count: printCopies })
                          : t('preview.printPhoto')}
                  </span>
                </button>
                {kioskReprintPaymentRequired && kioskReprintAmount > 0 && (
                  <p className="preview-reprint-notice">
                    {t('kiosk.print.reprintNotice', { price: kioskReprintPrice })}
                  </p>
                )}
              </>
            )}
            {isElectron() && !disableQrShare && (
              <button type="button" className="touch-action-btn touch-action-qr" onClick={handleGetQrCode}>
                <QrCode size={20} />
                <span>{t('preview.getQrCode')}</span>
              </button>
            )}
            {showDirectDownload && (
              <div className="preview-download-row">
                <button
                  type="button"
                  className="touch-action-btn touch-action-secondary"
                  onClick={handleDownloadActive}
                  disabled={
                    (activeTab === 'live' && !sessionMedia.liveVideoBlob)
                    || (activeTab === 'reel' && !sessionMedia.liveReelBlob)
                    || (activeTab === 'gif' && !sessionMedia.loopGifBlob)
                  }
                >
                  <Download size={20} />
                  <span>
                    {activeTab === 'live'
                      ? t('preview.downloadStripMp4')
                      : activeTab === 'reel'
                        ? t('preview.downloadLivePhoto')
                        : activeTab === 'gif'
                          ? t('preview.downloadGif')
                          : t('preview.downloadFormat', { format: format.toUpperCase() })}
                  </span>
                </button>
                {(sessionMedia.liveVideoBlob || sessionMedia.liveReelBlob || sessionMedia.loopGifBlob) && (
                  <button
                    type="button"
                    className="touch-action-btn touch-action-subtle preview-download-all-btn"
                    onClick={handleDownloadAll}
                    title={t('preview.downloadAllTitle')}
                  >
                    {t('preview.all')}
                  </button>
                )}
              </div>
            )}
          </div>

          {showDirectDownload && sessionMedia.stillCaptures?.some(Boolean) && (
            <div className="preview-singles-card">
              <div className="preview-singles-head">
                <span>{t('preview.individualPhotos', { count: sessionMedia.stillCaptures.filter(Boolean).length })}</span>
                <button type="button" className="preview-singles-save-all" onClick={downloadAllSingles}>
                  {t('preview.saveAll')}
                </button>
              </div>
              <div className="preview-singles-grid">
                {sessionMedia.stillCaptures.map((src, idx) =>
                  src ? (
                    <button
                      key={idx}
                      type="button"
                      className="preview-single-thumb"
                      onClick={() => downloadSingleCapture(src, idx)}
                      title={`Download Photo ${idx + 1}`}
                    >
                      <img src={src} alt={`Photo ${idx + 1}`} />
                      <span className="preview-single-badge">
                        <Download size={12} />
                        <span>{idx + 1}</span>
                      </span>
                    </button>
                  ) : null
                )}
              </div>
            </div>
          )}

          {/* Collapsible Export Settings */}
          {showDirectDownload && (
            <div className="touch-settings-card" data-tour="preview-export-settings">
            <button
              type="button"
              className="touch-settings-trigger"
              onClick={() => setShowExportSettings((prev) => !prev)}
              aria-expanded={showExportSettings}
            >
              <span className="touch-settings-trigger-left">
                <SlidersHorizontal size={18} />
                <span>{t('preview.exportSettings')}</span>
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
                      <span>{t('preview.fileName')}</span>
                      <input className="touch-input" value={filename} onChange={e => setFilename(e.target.value)} />
                    </label>

                    <div className="touch-field">
                      <span>{t('preview.format')}</span>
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
                      <span>{t('preview.qualityPpi')}</span>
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
                      <span>{t('preview.colorMode')}</span>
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
                      <span>{t('preview.includePrintBleed')}</span>
                      <span className={`touch-switch ${includeBleed ? 'on' : ''}`}>
                        <span className="touch-switch-knob" />
                      </span>
                    </button>

                    {includeBleed && (
                      <>
                        <div className="form-grid">
                          <label className="touch-field">
                            <span>{t('preview.bleedMm')}</span>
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
                            <span>{t('preview.bleedColor')}</span>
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
                          {t('preview.bleedHint')}
                        </p>
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          )}

          <div className="preview-touch-spacer" />

          {/* Secondary Navigation Touch Actions */}
          <div className="preview-touch-footer-actions">
            {!disableBackToBooth && (
              <button
                type="button"
                className="touch-action-btn touch-action-subtle"
                disabled={isBackToBoothLocked}
                style={isBackToBoothLocked ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                onClick={() => {
                  if (isBackToBoothLocked) return;
                  navigate(`/booth/${template.id}`, { state: { returnTo } });
                }}
              >
                <ArrowLeft size={18} />
                <span>{t('preview.backToBooth')}</span>
              </button>
            )}
            {isKioskActive ? (
              <button
                type="button"
                className="primary touch-action-btn"
                onClick={() => setShowFinishKioskDialog(true)}
                style={{ backgroundColor: 'var(--accent)', color: '#ffffff', borderColor: 'var(--accent)' }}
              >
                <span>{t('kiosk.finish.button')}</span>
              </button>
            ) : (
              <div className="preview-touch-footer-row">
                <button
                  type="button"
                  className="touch-action-btn touch-action-subtle"
                  onClick={() => setShowNewSessionDialog(true)}
                >
                  <RotateCcw size={18} />
                  <span>{t('preview.newSession')}</span>
                </button>
                <button
                  type="button"
                  className="touch-action-btn touch-action-danger"
                  onClick={() => setShowExitDialog(true)}
                >
                  <LogOut size={18} />
                  <span>{t('common.exit')}</span>
                </button>
              </div>
            )}
          </div>
        </aside>
      </main>

      <Dialog
        isOpen={showNewSessionDialog}
        onClose={() => setShowNewSessionDialog(false)}
        title={t('preview.newSessionTitle')}
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowNewSessionDialog(false)}>{t('common.cancel')}</Button>
            <Button variant="warning" onClick={() => {
              setShowNewSessionDialog(false);
              clearSessionMedia();
              clearFinalSession();
              setBooth(null);
              if (isPaywallActive()) {
                useKioskStore.getState().clearBoothPass();
                navigate(template?.id ? `/payment/${template.id}` : '/', { state: { returnTo } });
              } else {
                navigate(`/booth/${template.id}`, { state: { returnTo } });
              }
            }}>{t('preview.newSession')}</Button>
          </>
        }
      >
        {t('preview.newSessionMessage')}
      </Dialog>

      <Dialog
        isOpen={showExitDialog}
        onClose={() => setShowExitDialog(false)}
        title={t('preview.discardTitle')}
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowExitDialog(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => {
              setShowExitDialog(false);
              clearSessionMedia();
              clearFinalSession();
              setBooth(null);
              navigate(returnTo);
            }}>{t('common.exit')}</Button>
          </>
        }
      >
        {t('preview.discardMessage')}
      </Dialog>

      <Dialog
        isOpen={showFinishKioskDialog}
        onClose={() => setShowFinishKioskDialog(false)}
        title={t('kiosk.finish.title')}
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowFinishKioskDialog(false)}>{t('common.cancel')}</Button>
            <Button
              variant="primary"
              onClick={() => {
                setShowFinishKioskDialog(false);
                resetKioskSessionToStart();
                navigate('/', { replace: true });
              }}
            >
              {t('kiosk.finish.button')}
            </Button>
          </>
        }
      >
        {t('kiosk.finish.message')}
      </Dialog>

      {isElectron() && (
        <Dialog
          isOpen={showQrDialog}
          onClose={() => setShowQrDialog(false)}
          title={t('preview.scanQrTitle')}
          size="md"
          footer={
            <Button onClick={() => setShowQrDialog(false)}>{t('preview.close')}</Button>
          }
        >
          <div className="qr-share-modal-body">
            {qrStatus === 'uploading' && (
              <div className="qr-share-loading">
                <Loader2 size={32} className="spin" />
                <p>{qrStatusText || t('preview.uploading')}</p>
              </div>
            )}
            {qrStatus === 'error' && (
              <div className="qr-share-error">
                <p>{qrStatusText || t('preview.uploadFailed')}</p>
                <Button variant="primary" onClick={handleGetQrCode}>{t('preview.retry')}</Button>
              </div>
            )}
            {qrStatus === 'ready' && qrDataUrl && (
              <>
                <div className="qr-code-frame">
                  <img src={qrDataUrl} alt="Session Download QR Code" className="qr-code-img" />
                </div>
                <p className="qr-share-hint">
                  {t('preview.qrHint')}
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
                <p className="qr-expiry-note">{t('preview.qrExpiryNote')}</p>
              </>
            )}
          </div>
        </Dialog>
      )}

      {kioskReprintPaymentRequired && (
        <KioskPaymentScreen
          isOpen={showReprintPayment}
          settings={kioskSettings}
          transactionType="reprint"
          amount={kioskReprintAmount}
          onPaid={() => {
            setShowReprintPayment(false);
            printFinal(true);
          }}
          onCancel={() => setShowReprintPayment(false)}
        />
      )}
    </AppShell>
  );
}
