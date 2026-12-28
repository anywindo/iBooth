import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router-dom';
import { useStore, storeFinalSession, clearFinalSession } from '../core/useStore.js';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import TemplateCanvas, { drawTemplateToCanvas } from '../components/TemplateCanvas.jsx';
import Dialog from '../components/Dialog.jsx';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Camera, Square, RotateCcw, Timer, FlipHorizontal, Check, Trash2, Maximize2, Minimize2, Repeat, Home, SwitchCamera, Upload } from 'lucide-react';
import { fileToPhotoDataUrl, ACCEPTED_PHOTO_TYPES } from '../core/uploadPhoto.js';
import rioImage from '../assets/rio.jpg';
import shutterBeepSound from '../assets/SHUTTER BEEP.mp3';
import shutterSound from '../assets/SHUTTER.mp3';
import chromeLutUrl from '../assets/luts/Chrome.cube?url';
import disposableLutUrl from '../assets/luts/Disposable.cube?url';
import g200LutUrl from '../assets/luts/G200.cube?url';
import goldenLutUrl from '../assets/luts/Golden.cube?url';
import p400LutUrl from '../assets/luts/P400.cube?url';
import viceLutUrl from '../assets/luts/Vice.cube?url';
import { loadLut, applyLutToCanvas, applyLutToImageData, createWebGlLutRenderer } from '../core/lut.js';
import { applyDuotoneToCanvas, applyDuotoneToImageData, createWebGlDuotoneRenderer } from '../core/duotone.js';
import { DuotoneBubble } from '../components/DuotoneBubble.jsx';
import { createLiveRingBuffer } from '../core/liveCapture.js';
import { useTutorialStore, canAutoStartTutorial } from '../store/tutorialStore.js';
import { Select } from '../components/ui/Select.jsx';
import { useIsMobilePortrait } from '../hooks/useIsMobilePortrait.js';



const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function createSession(template) {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    templateId: template.id,
    slotIds: template.slots.map((slot) => slot.id),
    currentIndex: 0,
    captures: template.slots.map(() => null)
  };
}

function sessionMatchesTemplate(session, template) {
  return Boolean(
    session
    && session.templateId === template.id
    && Array.isArray(session.captures)
    && session.captures.length === template.slots.length
    && Array.isArray(session.slotIds)
    && session.slotIds.length === template.slots.length
    && session.slotIds.every((id, index) => id === template.slots[index]?.id)
  );
}

function hasAllRequiredCaptures(session, template) {
  return template.slots.length > 0
    && template.slots.every((_, index) => Boolean(session.captures[index]));
}

const EFFECTS = [
  { name: 'Normal', filter: 'none' },
  { name: 'Kodachrome', filter: 'none', lut: chromeLutUrl },
  { name: 'Disposable', filter: 'none', lut: disposableLutUrl },
  { name: 'Gold 200', filter: 'none', lut: g200LutUrl },
  { name: 'Golden', filter: 'none', lut: goldenLutUrl },
  { name: 'Portra 400', filter: 'none', lut: p400LutUrl },
  { name: 'Vice', filter: 'none', lut: viceLutUrl },
  { name: 'Duo Tone', filter: 'none', duotone: true },
  { name: 'Jakarta', filter: 'contrast(110%) brightness(110%) saturate(130%) sepia(20%)' },
  { name: 'Rio de Janeiro', filter: 'contrast(130%) saturate(150%) brightness(110%)', overlay: rioImage, blendMode: 'screen', overlaySize: '100% 100%' },
  { name: 'Paris', filter: 'contrast(90%) brightness(110%) sepia(30%) grayscale(20%)' },
  { name: 'Tokyo', filter: 'contrast(120%) saturate(85%) hue-rotate(15deg) brightness(105%)' },
  { name: 'Oslo', filter: 'contrast(110%) brightness(120%) saturate(90%) hue-rotate(10deg)' },
  { name: 'Melbourne', filter: 'contrast(120%) sepia(15%) saturate(110%)' },
  { name: 'New York', filter: 'contrast(110%) saturate(80%) brightness(95%)' },
  { name: 'Cairo', filter: 'sepia(40%) contrast(110%) saturate(120%) brightness(110%)' },
  { name: 'Jaipur', filter: 'sepia(20%) saturate(140%) hue-rotate(-10deg) contrast(110%)' },
  { name: 'Grayscale', filter: 'grayscale(100%)' },
  { name: 'B&W Contrast', filter: 'grayscale(100%) contrast(150%)' },
  { name: 'Sepia', filter: 'sepia(100%)' },
  { name: 'Sepia Contrast', filter: 'sepia(100%) brightness(88%) contrast(132%)' },
  { name: 'Vintage', filter: 'sepia(50%) contrast(120%) brightness(90%) saturate(120%)' },
  { name: 'Dreamy', filter: 'blur(1px) contrast(120%) brightness(110%)' },
  { name: 'Faded', filter: 'contrast(80%) brightness(120%) saturate(80%)' },
];

// CPU-filtered thumbnails are throttled and frozen while shooting so the main preview keeps full frame rate
const EFFECT_THUMB_INTERVAL_MS = 250;

function EffectCell({ effect, stream, sourceVideoRef, isActive, isMirrored, duotoneColors, cellRef, onSelect, paused }) {
  const videoRef = useRef(null);
  const lutCanvasRef = useRef(null);
  const nameWrapRef = useRef(null);
  const nameTextRef = useRef(null);
  const duotoneColorsRef = useRef(duotoneColors);
  const pausedRef = useRef(paused);
  const [marqueeOverflow, setMarqueeOverflow] = useState(0);
  const usesCanvas = Boolean(effect.lut || effect.duotone);

  useEffect(() => {
    duotoneColorsRef.current = duotoneColors;
  }, [duotoneColors]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const wrapEl = nameWrapRef.current;
    const textEl = nameTextRef.current;
    if (!wrapEl || !textEl) return;

    const measure = () => {
      const cs = window.getComputedStyle(wrapEl);
      const innerWidth = wrapEl.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      const diff = Math.ceil(textEl.scrollWidth - innerWidth);
      setMarqueeOverflow(diff > 1 ? diff : 0);
    };

    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (observer) observer.observe(wrapEl);
    window.addEventListener('resize', measure);
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [effect.name]);

  useEffect(() => {
    if (!usesCanvas && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [usesCanvas, stream]);

  useEffect(() => {
    if (!usesCanvas || !stream) return;
    let cancelled = false;
    let intervalId = null;

    if (effect.duotone) {
      const drawThumb = () => {
        const video = sourceVideoRef?.current;
        const canvas = lutCanvasRef.current;
        if (pausedRef.current || document.hidden) return;
        if (!video || !canvas || video.readyState < 2) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        const vw = video.videoWidth || 160;
        const vh = video.videoHeight || 90;
        const cw = canvas.width;
        const ch = canvas.height;
        const scale = Math.max(cw / vw, ch / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.drawImage(video, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
        const imageData = ctx.getImageData(0, 0, cw, ch);
        const colors = duotoneColorsRef.current || { shadow: '#1a1b4b', highlight: '#ff6b6b' };
        applyDuotoneToImageData(imageData, colors.shadow, colors.highlight);
        ctx.putImageData(imageData, 0, 0);
      };
      drawThumb();
      intervalId = setInterval(drawThumb, EFFECT_THUMB_INTERVAL_MS);
      return () => {
        cancelled = true;
        if (intervalId) clearInterval(intervalId);
      };
    }

    loadLut(effect.lut).then((lut) => {
      if (cancelled || !lut) return;
      const drawThumb = () => {
        const video = sourceVideoRef?.current;
        const canvas = lutCanvasRef.current;
        if (pausedRef.current || document.hidden) return;
        if (!video || !canvas || video.readyState < 2) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        const vw = video.videoWidth || 160;
        const vh = video.videoHeight || 90;
        const cw = canvas.width;
        const ch = canvas.height;
        const scale = Math.max(cw / vw, ch / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.drawImage(video, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
        const imageData = ctx.getImageData(0, 0, cw, ch);
        applyLutToImageData(imageData, lut);
        ctx.putImageData(imageData, 0, 0);
      };
      drawThumb();
      intervalId = setInterval(drawThumb, EFFECT_THUMB_INTERVAL_MS);
    });

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [usesCanvas, effect.lut, effect.duotone, stream, sourceVideoRef]);

  return (
    <motion.button 
      ref={cellRef}
      type="button" 
      className={`effect-cell ${isActive ? 'active' : ''}`} 
      onClick={() => onSelect(effect)}
      variants={{
        hidden: { opacity: 0, scale: 0.9 },
        visible: { opacity: 1, scale: 1 }
      }}
    >
      <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden' }}>
        {usesCanvas ? (
          <canvas
            ref={lutCanvasRef}
            width={160}
            height={100}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', background: '#111', transform: isMirrored ? 'scaleX(-1)' : 'none' }}
          />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted disablePictureInPicture disableRemotePlayback style={{ filter: effect.filter, transform: isMirrored ? 'scaleX(-1)' : 'none', pointerEvents: 'none' }} />
        )}
        {effect.overlay && (
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            backgroundImage: `url(${effect.overlay})`,
            backgroundSize: effect.overlaySize || 'cover',
            backgroundPosition: 'center',
            mixBlendMode: effect.blendMode || 'normal',
            pointerEvents: 'none'
          }} />
        )}
      </div>
      <div
        ref={nameWrapRef}
        className={`effect-name ${marqueeOverflow > 0 ? 'is-overflowing' : ''}`}
      >
        <span
          ref={nameTextRef}
          className={`effect-name-text ${marqueeOverflow > 0 ? 'is-marquee' : ''}`}
          style={
            marqueeOverflow > 0
              ? {
                  '--marquee-distance': `-${marqueeOverflow}px`,
                  '--marquee-duration': `${Math.max(3.5, marqueeOverflow / 16 + 2.4).toFixed(2)}s`,
                }
              : undefined
          }
        >
          {effect.name}
        </span>
      </div>
    </motion.button>
  );
}

export default function BoothScreen({ navigate }) {
  const { t } = useTranslation();
  const isMobilePortrait = useIsMobilePortrait();
  const location = useLocation();
  const { templateId: routeTemplateId } = useParams();
  const returnTo = location.state?.returnTo || '/';
  const videoRef = useRef(null);
  const lutPreviewCanvasRef = useRef(null);
  const previewWrapRef = useRef(null);
  const template = useStore((store) => store.template);
  const fetchTemplateById = useStore((store) => store.fetchTemplateById);
  const cameraStream = useStore((store) => store.cameraStream);
  const cameraSettings = useStore((store) => store.cameraSettings);
  const isKioskActive = useStore((store) => store.isKioskActive);
  const kioskSettings = useStore((store) => store.kioskSettings);
  const hideBackToCatalog = Boolean(isKioskActive && !kioskSettings?.allowBackToCatalog);
  const hideCameraSelect = Boolean(isKioskActive && kioskSettings?.disableCameraSelect);
  const hideEffects = Boolean(isKioskActive && kioskSettings?.disableEffects);
  const disableRetake = Boolean(isKioskActive && kioskSettings?.disableRetake);
  const hideMirrorToggle = Boolean(isKioskActive && kioskSettings?.disableMirrorToggle);
  const hideTimerControl = Boolean(isKioskActive && kioskSettings?.disableTimerControl);
  const hideAutoMode = Boolean(isKioskActive && kioskSettings?.disableAutoMode);
  const disableLiveOutputs = Boolean(isKioskActive && kioskSettings?.disableLiveOutputs);
  const isTutorialDisabled = Boolean(isKioskActive && kioskSettings?.disableTutorial);
  const setCameraStream = useStore((store) => store.setCameraStream);
  const booth = useStore((store) => store.booth);
  const setBooth = useStore((store) => store.setBooth);
  const clearSessionMedia = useStore((store) => store.clearSessionMedia);
  const showToast = useStore((store) => store.showToast);
  const incrementUsage = useStore((store) => store.incrementUsage);
  const stopCameraStream = useStore((store) => store.stopCameraStream);
  const startStageIfFirstVisit = useTutorialStore((s) => s.startStageIfFirstVisit);

  useEffect(() => {
    if (isTutorialDisabled) return;
    let timerId = null;

    const scheduleStart = () => {
      timerId = setTimeout(() => {
        startStageIfFirstVisit('booth');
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

  useEffect(() => {
    if (template?.id) incrementUsage(template.id);
  }, [template?.id, incrementUsage]);

  useEffect(() => {
    if (routeTemplateId && template?.id !== routeTemplateId) {
      fetchTemplateById(routeTemplateId);
    }
  }, [routeTemplateId, template?.id, fetchTemplateById]);

  const [countdown, setCountdown] = useState(null);
  const [flash, setFlash] = useState(false);
  const [previewScale, setPreviewScale] = useState(1);
  const [activeEffect, setActiveEffect] = useState(EFFECTS[0]);
  const [duotoneColors, setDuotoneColors] = useState({ shadow: '#1a1b4b', highlight: '#ff6b6b' });
  const [isDuotoneOpen, setIsDuotoneOpen] = useState(false);
  const [availableCameras, setAvailableCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [isAutoCapturing, setIsAutoCapturing] = useState(false);
  const [autoMode, setAutoMode] = useState(false);
  const [timerDuration, setTimerDuration] = useState(3);
  const [isMirrored, setIsMirrored] = useState(true);
  const [facingMode, setFacingMode] = useState('user');
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [previewedShotIndex, setPreviewedShotIndex] = useState(null);
  const activeEffectRef = useRef(activeEffect);
  const isMirroredRef = useRef(isMirrored);
  const duotoneColorsRef = useRef(duotoneColors);
  const duotoneRendererRef = useRef(null);
  const effectsListRef = useRef(null);
  const duotoneCellRef = useRef(null);
  const ringBufferRef = useRef(null);
  const liveClipPromisesRef = useRef([]);
  const countdownIntervalRef = useRef(null);
  const autoCaptureTimeoutRef = useRef(null);
  const countdownAudioRef = useRef(new Audio(shutterBeepSound));
  const shutterAudioRef = useRef(new Audio(shutterSound));
  const isCountdownRunningRef = useRef(false);
  const newSessionRef = useRef(null);
  const uploadInputRef = useRef(null);
  if (!newSessionRef.current || !sessionMatchesTemplate(newSessionRef.current, template)) {
    newSessionRef.current = createSession(template);
  }
  const session = sessionMatchesTemplate(booth, template) ? booth : newSessionRef.current;
  const isComplete = hasAllRequiredCaptures(session, template);
  const capturedCount = session.captures.filter(Boolean).length;
  const totalSlots = template.slots.length;
  const previewShotSrc =
    previewedShotIndex !== null ? session.captures[previewedShotIndex] || null : null;

  useEffect(() => {
    if (capturedCount === 0) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [capturedCount]);
  const TIMER_OPTIONS = [0, 3, 5, 10];
  const cycleTimerDuration = () => {
    const idx = TIMER_OPTIONS.indexOf(timerDuration);
    setTimerDuration(TIMER_OPTIONS[(idx + 1) % TIMER_OPTIONS.length]);
  };

  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    const existingMedia = useStore.getState().sessionMedia;
    if (
      existingMedia &&
      existingMedia.sessionId === session.id &&
      Array.isArray(existingMedia.liveClips)
    ) {
      liveClipPromisesRef.current = template.slots.map((_, index) => {
        const clip = existingMedia.liveClips[index];
        return clip ? Promise.resolve(clip) : null;
      });
    }
  }, [session.id, template?.slots?.length]);

  useEffect(() => {
    activeEffectRef.current = activeEffect;
  }, [activeEffect]);

  useEffect(() => {
    isMirroredRef.current = isMirrored;
  }, [isMirrored]);

  useEffect(() => {
    duotoneColorsRef.current = duotoneColors;
    if (duotoneRendererRef.current) {
      duotoneRendererRef.current.setColors(duotoneColors.shadow, duotoneColors.highlight);
    }
  }, [duotoneColors]);

  useEffect(() => {
    if (!cameraStream) {
      return;
    }
    const rb = createLiveRingBuffer({
      videoRef,
      lutCanvasRef: lutPreviewCanvasRef,
      getEffect: () => activeEffectRef.current,
      getIsMirrored: () => isMirroredRef.current,
      fps: 20,
      preMs: 2500,
      postMs: 500,
      width: 640,
      height: 360,
    });
    ringBufferRef.current = rb;
    rb.start();
    return () => {
      rb.dispose();
      if (ringBufferRef.current === rb) ringBufferRef.current = null;
    };
  }, [cameraStream]);

  function clearCountdownInterval() {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    isCountdownRunningRef.current = false;
    if (countdownAudioRef.current) {
      countdownAudioRef.current.pause();
      countdownAudioRef.current.currentTime = 0;
    }
  }

  function clearAutoCaptureTimeout() {
    if (autoCaptureTimeoutRef.current) {
      clearTimeout(autoCaptureTimeoutRef.current);
      autoCaptureTimeoutRef.current = null;
    }
  }

  useEffect(() => {
    if (booth !== session) setBooth(session);
  }, [booth, session, setBooth]);

  useEffect(() => {
    async function loadCameras() {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          console.warn('Camera access requires HTTPS or localhost.');
          return;
        }
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        tempStream.getTracks().forEach(t => t.stop());
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');
        setAvailableCameras(videoDevices);
        if (videoDevices.length > 0 && !selectedCameraId) {
          const preferredById = cameraSettings?.deviceId
            ? videoDevices.find((d) => d.deviceId === cameraSettings.deviceId)
            : null;
          const preferredByLabel = !preferredById && cameraSettings?.deviceLabel
            ? videoDevices.find((d) => d.label === cameraSettings.deviceLabel)
            : null;
          const initialCam = (preferredById || preferredByLabel || videoDevices[0]).deviceId;
          setSelectedCameraId(initialCam);
          startCamera(initialCam);
        }
      } catch (e) {
        console.error('Failed to load cameras', e);
      }
    }
    loadCameras();
  }, []);

  const handleCameraChange = (e) => {
    const newId = e.target.value;
    setSelectedCameraId(newId);
    startCamera(newId);
  };

  useEffect(() => {
    if (videoRef.current && cameraStream) videoRef.current.srcObject = cameraStream;
  }, [cameraStream]);

  // Real-time WebGL 3D LUT / Duo Tone live preview
  useEffect(() => {
    if ((!activeEffect.lut && !activeEffect.duotone) || !cameraStream) return;
    const canvas = lutPreviewCanvasRef.current;
    if (!canvas) return;

    if (activeEffect.duotone) {
      const renderer = createWebGlDuotoneRenderer(canvas);
      if (!renderer) return;
      duotoneRendererRef.current = renderer;
      renderer.setColors(duotoneColorsRef.current.shadow, duotoneColorsRef.current.highlight);

      let cancelled = false;
      let rafId = null;
      const tick = () => {
        if (cancelled) return;
        renderer.render(videoRef.current, isMirroredRef.current);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      return () => {
        cancelled = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (duotoneRendererRef.current === renderer) duotoneRendererRef.current = null;
        renderer.destroy();
      };
    }

    const renderer = createWebGlLutRenderer(canvas);
    if (!renderer) return;

    let cancelled = false;
    let rafId = null;

    loadLut(activeEffect.lut).then((lut) => {
      if (cancelled || !lut) return;
      renderer.setLut(lut);
      const tick = () => {
        if (cancelled) return;
        renderer.render(videoRef.current, isMirrored);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      renderer.destroy();
    };
  }, [activeEffect.lut, activeEffect.duotone, cameraStream, isMirrored]);

  useEffect(() => () => stopCameraStream(), [stopCameraStream]);

  useEffect(() => {
    const node = previewWrapRef.current;
    if (!node) return;
    const resize = () => {
      const availableWidth = Math.max(120, node.clientWidth);
      const availableHeight = Math.max(120, node.clientHeight);
      setPreviewScale(Math.min(availableWidth / template.width, availableHeight / template.height, 1));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [template.width, template.height, isPreviewMaximized]);

  const keydownHandlerRef = useRef(null);

  useEffect(() => {
    keydownHandlerRef.current = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (pendingNavigation) {
        if (event.key === 'Escape') {
          event.preventDefault();
          setPendingNavigation(null);
        }
        return;
      }

      if (event.key === 'Escape') {
        stopAutoCapture();
        return;
      }

      if (isAutoCapturing || countdown) return;

      const currentSession = sessionRef.current;

      if (event.code === 'Space') {
        event.preventDefault();
        if (autoMode && !hideAutoMode) {
          if (!hasAllRequiredCaptures(currentSession, template)) {
            setIsAutoCapturing(true);
          }
        } else if (!currentSession.captures[currentSession.currentIndex]) {
          captureWithCountdown();
        }
        return;
      }

      if (event.key.toLowerCase() === 'r' && !disableRetake) {
        retakeCurrent();
        return;
      }

      if (event.key === 'ArrowLeft') {
        moveSlot(-1);
        return;
      }

      if (event.key === 'ArrowRight') {
        moveSlot(1);
        return;
      }

      if (event.key === 'Enter') {
        event.preventDefault();
        if (hasAllRequiredCaptures(currentSession, template)) {
          finishSession();
        } else if (currentSession.captures[currentSession.currentIndex]) {
          moveSlot(1);
        }
      }
    };
  });

  useEffect(() => {
    const handler = (event) => keydownHandlerRef.current?.(event);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (hideEffects) {
      setActiveEffect(EFFECTS[0]);
      setIsDuotoneOpen(false);
    }
  }, [hideEffects]);

  useEffect(() => {
    if (hideAutoMode && autoMode) {
      setAutoMode(false);
    }
  }, [hideAutoMode, autoMode]);

  async function startCamera(deviceIdParam, facingOverride) {
    const deviceId = typeof deviceIdParam === 'string' ? deviceIdParam : selectedCameraId;
    const targetFacing = facingOverride || facingMode;
    if (cameraStream && !deviceId && !facingOverride) return;
    if (cameraStream) stopCameraStream();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCountdown(t('booth.noHttps'));
        return;
      }
      const constraints = isMobilePortrait && !deviceId
        ? { video: { facingMode: { ideal: targetFacing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }
        : { video: { width: 1280, height: 720 }, audio: false };
      if (deviceId) {
        constraints.video.deviceId = { exact: deviceId };
      }
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (firstErr) {
        if (isMobilePortrait && !deviceId) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: targetFacing }, audio: false });
        } else {
          throw firstErr;
        }
      }
      setCameraStream(stream);
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      setCountdown(t('booth.cameraBlocked'));
      setTimeout(() => setCountdown(null), 1400);
    }
  }

  function handleToggleFacingMode() {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setIsMirrored(nextFacing === 'user');
    startCamera('', nextFacing);
  }

  function updateSession(updates) {
    const nextSession = { ...sessionRef.current, ...updates };
    sessionRef.current = nextSession;
    setBooth(nextSession);
  }

  function moveSlot(direction) {
    const current = sessionRef.current;
    const total = template.slots.length;
    if (total <= 0) return;
    const nextIndex = clamp(current.currentIndex + direction, 0, total - 1);
    updateSession({ currentIndex: nextIndex });
    setPreviewedShotIndex(current.captures[nextIndex] ? nextIndex : null);
  }

  function selectSlot(index) {
    const current = sessionRef.current;
    const total = template.slots.length;
    if (total <= 0) return;
    const nextIndex = clamp(index, 0, total - 1);
    updateSession({ currentIndex: nextIndex });
    setPreviewedShotIndex(current.captures[nextIndex] ? nextIndex : null);
  }

  function swapSlots(fromIndex, toIndex) {
    const current = sessionRef.current;
    const total = template.slots.length;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= total ||
      toIndex >= total ||
      !current.captures[fromIndex]
    ) {
      return;
    }

    const captures = [...current.captures];
    const tempCapture = captures[fromIndex];
    captures[fromIndex] = captures[toIndex];
    captures[toIndex] = tempCapture;

    if (Array.isArray(liveClipPromisesRef.current)) {
      const clips = [...liveClipPromisesRef.current];
      const tempClip = clips[fromIndex] ?? null;
      clips[fromIndex] = clips[toIndex] ?? null;
      clips[toIndex] = tempClip;
      liveClipPromisesRef.current = clips;
    }

    setPreviewedShotIndex(toIndex);
    updateSession({ captures, currentIndex: toIndex });
  }

  function retakeCurrent() {
    const current = sessionRef.current;
    const idx = current.currentIndex;
    if (!current.captures[idx]) return;
    const captures = [...current.captures];
    captures[idx] = null;
    if (liveClipPromisesRef.current) {
      liveClipPromisesRef.current[idx] = null;
    }
    setPreviewedShotIndex((prev) => (prev === idx ? null : prev));
    updateSession({ captures });
  }

  function resetAllCaptures() {
    liveClipPromisesRef.current = template.slots.map(() => null);
    setPreviewedShotIndex(null);
    updateSession({
      captures: template.slots.map(() => null),
      currentIndex: 0
    });
  }

  function stopAutoCapture() {
    setIsAutoCapturing(false);
    setCountdown(null);
    clearCountdownInterval();
    clearAutoCaptureTimeout();
  }

  function handleUploadClick() {
    uploadInputRef.current?.click();
  }

  async function handleUploadChange(event) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const result = await fileToPhotoDataUrl(file);
    if (!result.ok) {
      const messageKey = result.code === 'type'
        ? 'booth.uploadInvalidType'
        : result.code === 'size'
          ? 'booth.uploadTooLarge'
          : 'booth.uploadDecodeFailed';
      showToast(t(messageKey), 'error');
      return;
    }

    stopAutoCapture();
    const currentSession = sessionRef.current;
    const slotIndex = clamp(currentSession.currentIndex, 0, template.slots.length - 1);
    const captures = [...currentSession.captures];
    captures[slotIndex] = result.dataUrl;
    if (Array.isArray(liveClipPromisesRef.current)) {
      liveClipPromisesRef.current[slotIndex] = null;
    }
    let nextIndex = slotIndex;
    const nextAfter = captures.findIndex((capture, index) => index > slotIndex && !capture);
    const firstEmpty = captures.findIndex((capture) => !capture);
    if (nextAfter !== -1) nextIndex = nextAfter;
    else if (firstEmpty !== -1) nextIndex = firstEmpty;
    setPreviewedShotIndex(slotIndex);
    updateSession({ captures, currentIndex: nextIndex });
  }

  function handleCaptureClick() {
    if (autoMode) {
      if (isComplete || isAutoCapturing) return;
      setIsAutoCapturing(true);
      return;
    }
    captureWithCountdown();
  }

  function captureWithCountdown() {
    if (isCountdownRunningRef.current) return;
    if (!videoRef.current?.srcObject) {
      startCamera();
      return;
    }
    clearAutoCaptureTimeout();
    clearCountdownInterval();

    if (timerDuration === 0) {
      captureFrame();
      return;
    }

    let value = timerDuration;
    isCountdownRunningRef.current = true;
    setCountdown(value);

    if (countdownAudioRef.current) {
      countdownAudioRef.current.currentTime = 0;
      countdownAudioRef.current.play().catch(err => console.error('Audio play failed', err));
    }

    countdownIntervalRef.current = setInterval(() => {
      value -= 1;
      if (value > 0) {
        setCountdown(value);
        if (countdownAudioRef.current) {
          countdownAudioRef.current.currentTime = 0;
          countdownAudioRef.current.play().catch(err => console.error('Audio play failed', err));
        }
        return;
      }
      clearCountdownInterval();
      setCountdown(null);
      captureFrame();
    }, 1000);
  }

  async function captureFrame() {
    if (shutterAudioRef.current) {
      shutterAudioRef.current.currentTime = 0;
      shutterAudioRef.current.play().catch(err => console.error('Shutter audio play failed', err));
    }
    const video = videoRef.current;
    if (!video) return;

    const currentSession = sessionRef.current;
    const captureSlotIndex = currentSession.currentIndex;
    if (ringBufferRef.current) {
      liveClipPromisesRef.current[captureSlotIndex] = ringBufferRef.current.captureClip();
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (isMirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    if (activeEffect.filter !== 'none') {
      ctx.filter = activeEffect.filter;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    if (activeEffect.lut) {
      const lut = await loadLut(activeEffect.lut);
      if (lut) {
        applyLutToCanvas(canvas, lut);
      }
    } else if (activeEffect.duotone) {
      applyDuotoneToCanvas(canvas, duotoneColorsRef.current.shadow, duotoneColorsRef.current.highlight);
    }
    
    if (activeEffect.overlay) {
      ctx.filter = 'none';
      ctx.globalCompositeOperation = activeEffect.blendMode || 'source-over';
      await new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve();
        };
        img.src = activeEffect.overlay;
      });
      ctx.globalCompositeOperation = 'source-over'; // Reset
    }
    
    const latestSession = sessionRef.current;
    const captures = [...latestSession.captures];
    captures[captureSlotIndex] = canvas.toDataURL('image/png');
    setFlash(true);
    setTimeout(() => setFlash(false), 220);
    setPreviewedShotIndex(captureSlotIndex);
    updateSession({
      captures,
      currentIndex: captureSlotIndex < template.slots.length - 1 ? captureSlotIndex + 1 : captureSlotIndex
    });
  }

  useEffect(() => {
    if (isAutoCapturing && !countdown) {
      const currentSession = sessionRef.current;
      if (hasAllRequiredCaptures(currentSession, template)) {
        setIsAutoCapturing(false);
        clearAutoCaptureTimeout();
      } else if (!currentSession.captures[currentSession.currentIndex]) {
        clearAutoCaptureTimeout();
        autoCaptureTimeoutRef.current = setTimeout(() => {
          autoCaptureTimeoutRef.current = null;
          captureWithCountdown();
        }, 1200); // 1.2s delay before starting next countdown
      } else {
        clearAutoCaptureTimeout();
        const nextUncaptured = currentSession.captures.findIndex(c => !c);
        if (nextUncaptured !== -1) selectSlot(nextUncaptured);
      }
    } else {
      clearAutoCaptureTimeout();
    }
    return () => clearAutoCaptureTimeout();
  }, [isAutoCapturing, countdown, session.captures, session.currentIndex]);

  useEffect(() => {
    return () => {
      clearCountdownInterval();
      clearAutoCaptureTimeout();
    };
  }, []);

  async function finishSession() {
    const currentSession = sessionRef.current;
    if (!hasAllRequiredCaptures(currentSession, template)) return;
    
    const startTime = performance.now();
    
    const canvas = document.createElement('canvas');
    canvas.width = template.width;
    canvas.height = template.height;
    const [, liveClips] = await Promise.all([
      drawTemplateToCanvas(template, canvas, currentSession.captures, -1),
      disableLiveOutputs
        ? Promise.resolve([])
        : Promise.all(
            template.slots.map((_, index) => {
              const p = liveClipPromisesRef.current[index];
              return p ? p.catch(() => null) : Promise.resolve(null);
            })
          ),
    ]);
    
    const endTime = performance.now();
    useStore.getState().logTemplateEvent(template.id, 'render', {
      render_time_ms: Math.round(endTime - startTime),
      photoCount: template.slots.length
    });
    
    canvas.toBlob((blob) => {
      useStore.getState().setSessionMedia({
        sessionId: currentSession.id,
        template,
        stillCaptures: [...currentSession.captures],
        liveClips,
        stillStripBlob: blob,
        liveVideoBlob: null,
        liveReelBlob: null,
        loopGifBlob: null,
        shareInfo: null,
      });

      const sessionToStore = { ...currentSession };
      delete sessionToStore.captures; // Remove massive base64 arrays to save space
      storeFinalSession({ 
        ...sessionToStore, 
        image: URL.createObjectURL(blob), 
        templateName: template.name 
      });
      navigate(`/preview/${currentSession.id}`, { state: { returnTo } });
    }, 'image/png');
  }

  const handleGoHome = () => {
    if (capturedCount > 0) {
      setPendingNavigation(() => () => navigate('/'));
      return;
    }
    liveClipPromisesRef.current = [];
    setBooth(null);
    clearSessionMedia();
    clearFinalSession();
    navigate('/');
  };

  const menu = (
    <button
      type="button"
      className="menu-dropdown-button booth-home-button"
      onClick={handleGoHome}
      title={t('booth.returnHome')}
      aria-label={t('booth.home')}
      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
    >
      <Home size={16} />
      <span>{t('booth.home')}</span>
    </button>
  );

  return (
    <AppShell
      title="iBooth"
      menu={hideBackToCatalog ? null : menu}
      hideAuthButton={true}
      onBack={hideBackToCatalog ? undefined : () => setPendingNavigation(() => () => navigate(returnTo))}
      onNavigateAttempt={hideBackToCatalog ? undefined : (action) => setPendingNavigation(() => action)}
    >
      <main className="booth-layout">
        <section className={`booth-main ${isPreviewMaximized ? 'is-maximized' : ''}`}>
          <div className={`camera-pane ${hideEffects ? 'no-effects' : ''}`}>
            {!hideEffects && (
            <aside className="effects-sidebar" data-tour="booth-effects">
              <div className="effects-sidebar-title">{t('booth.effects')}</div>
              <motion.div 
                ref={effectsListRef}
                className="effects-list"
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: {},
                  visible: {
                    transition: { staggerChildren: 0.05 }
                  }
                }}
              >
                {EFFECTS.map(eff => (
                  <EffectCell 
                    key={eff.name} 
                    effect={eff} 
                    stream={cameraStream} 
                    sourceVideoRef={videoRef}
                    isActive={activeEffect.name === eff.name}
                    isMirrored={isMirrored}
                    duotoneColors={eff.duotone ? duotoneColors : undefined}
                    cellRef={eff.duotone ? duotoneCellRef : undefined}
                    paused={isAutoCapturing || Boolean(countdown)}
                    onSelect={(f) => {
                      if (f.duotone) {
                        if (activeEffect.duotone) {
                          setIsDuotoneOpen((prev) => !prev);
                        } else {
                          setActiveEffect(f);
                          setIsDuotoneOpen(true);
                        }
                      } else {
                        setActiveEffect(f);
                        setIsDuotoneOpen(false);
                      }
                    }} 
                  />
                ))}
              </motion.div>
            </aside>
            )}
            <AnimatePresence>
              {!hideEffects && activeEffect.duotone && isDuotoneOpen && (
                <DuotoneBubble
                  duotoneColors={duotoneColors}
                  onChangeColors={setDuotoneColors}
                  onClose={() => setIsDuotoneOpen(false)}
                  triggerRef={duotoneCellRef}
                  scrollContainerRef={effectsListRef}
                />
              )}
            </AnimatePresence>
            <motion.div 
              className="camera-preview-stage"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ position: 'relative', display: 'flex', width: '100%', height: '100%' }}>
                <video ref={videoRef} autoPlay playsInline muted disablePictureInPicture disableRemotePlayback style={{ 
                  filter: activeEffect.filter !== 'none' ? activeEffect.filter : 'none', 
                  width: '100%', 
                  height: '100%', 
                  objectFit: 'contain',
                  transform: isMirrored ? 'scaleX(-1)' : 'none',
                  opacity: activeEffect.lut || activeEffect.duotone ? 0 : 1,
                  position: activeEffect.lut || activeEffect.duotone ? 'absolute' : 'relative',
                  pointerEvents: 'none'
                }} />
                {(activeEffect.lut || activeEffect.duotone) && (
                  <canvas
                    ref={lutPreviewCanvasRef}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      display: 'block'
                    }}
                  />
                )}
                {activeEffect.overlay && (
                  <div style={{
                    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                    backgroundImage: `url(${activeEffect.overlay})`,
                    backgroundSize: activeEffect.overlaySize || 'cover',
                    backgroundPosition: 'center',
                    mixBlendMode: activeEffect.blendMode || 'normal',
                    pointerEvents: 'none'
                  }} />
                )}
              </div>
              <AnimatePresence>
                {countdown && (
                  <motion.div 
                    className="countdown show"
                    key={countdown}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1.2, opacity: 1 }}
                    exit={{ scale: 2, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {countdown}
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {flash && (
                  <motion.div 
                    className="flash show"
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                  />
                )}
              </AnimatePresence>
              <div className="camera-preview-gradient" aria-hidden="true" />
              <button
                type="button"
                className={`primary booth-preview-capture ${isAutoCapturing ? 'is-stop' : ''}`}
                data-tour="booth-capture"
                onClick={isAutoCapturing ? stopAutoCapture : handleCaptureClick}
                disabled={!isAutoCapturing && (!!countdown || (autoMode ? isComplete : !!session.captures[session.currentIndex]))}
                title={isAutoCapturing
                  ? t('booth.stopAuto')
                  : autoMode
                    ? t('booth.takeAll')
                    : t('booth.takeOne')}
              >
                {isAutoCapturing ? <><Square size={20} /> {t('booth.stop')}</> : <><Camera size={22} /> {t('booth.capture')}</>}
              </button>
              <div className="camera-overlay-left" data-tour="booth-controls">
                {!isMobilePortrait && (
                <button
                  type="button"
                  className="camera-maximize-btn"
                  onClick={() => setIsPreviewMaximized((prev) => !prev)}
                  title={isPreviewMaximized ? t('booth.showStrip') : t('booth.maximize')}
                  aria-label={isPreviewMaximized ? t('booth.showStrip') : t('booth.maximize')}
                >
                  {isPreviewMaximized ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                )}

                {isMobilePortrait && !hideCameraSelect && (
                <button
                  type="button"
                  className="camera-overlay-btn"
                  onClick={handleToggleFacingMode}
                  title={t('booth.flipCamera')}
                  aria-label={t('booth.flipCamera')}
                >
                  <SwitchCamera size={18} />
                </button>
                )}

                {!hideMirrorToggle && (
                <button
                  type="button"
                  className={`camera-overlay-btn ${isMirrored ? 'active' : ''}`}
                  aria-pressed={isMirrored}
                  aria-label={isMirrored ? t('booth.mirrorOn') : t('booth.mirrorOff')}
                  onClick={() => setIsMirrored(!isMirrored)}
                  title={isMirrored ? t('booth.mirrorOnTitle') : t('booth.mirrorOffTitle')}
                >
                  <FlipHorizontal size={18} />
                </button>
                )}

                {!hideTimerControl && (
                <button
                  type="button"
                  className={`camera-overlay-pill ${timerDuration > 0 ? 'active' : ''}`}
                  onClick={cycleTimerDuration}
                  title={t('booth.timerTitle')}
                  aria-label={t('booth.countdownAria', { value: timerDuration === 0 ? t('booth.noDelay') : t('booth.seconds', { count: timerDuration }) })}
                >
                  <Timer size={17} />
                  <span>{timerDuration === 0 ? t('booth.noDelay') : `${timerDuration}s`}</span>
                </button>
                )}

                {!hideAutoMode && (
                <button
                  type="button"
                  className={`camera-overlay-pill ${autoMode ? 'active' : ''}`}
                  aria-pressed={autoMode}
                  disabled={isAutoCapturing || !!countdown || isComplete}
                  onClick={() => setAutoMode((prev) => !prev)}
                  title={t('booth.autoTitle')}
                >
                  <Repeat size={17} />
                  <span>{t('booth.auto')}</span>
                </button>
                )}
              </div>
              {!isMobilePortrait && !hideCameraSelect && availableCameras.length > 0 && (
                <Select variant="camera" className="camera-select" value={selectedCameraId} onChange={handleCameraChange}>
                  {availableCameras.map(cam => (
                    <option key={cam.deviceId} value={cam.deviceId}>
                      {cam.label || t('booth.camera', { number: availableCameras.indexOf(cam) + 1 })}
                    </option>
                  ))}
                </Select>
              )}
            </motion.div>
          </div>
          <motion.div 
            className="strip-pane booth-preview-pane"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <div className="strip-pane-header">
              <span className="strip-pane-progress">
                {isComplete ? t('booth.allReady', { count: totalSlots }) : t('booth.shotOf', { current: Math.min(capturedCount + 1, totalSlots), total: totalSlots })}
              </span>
              <span className="strip-pane-hint">{t('booth.tapSlot')}</span>
            </div>

            <div className="booth-shot-preview">
              {previewShotSrc ? (
                <>
                  <motion.img
                    key={`shot-preview-${previewedShotIndex}`}
                    src={previewShotSrc}
                    alt={t('booth.shotPreviewLabel', { number: previewedShotIndex + 1 })}
                    className="booth-shot-preview-img"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.18 }}
                  />
                  <span className="booth-shot-preview-label">
                    {t('booth.shotPreviewLabel', { number: previewedShotIndex + 1 })}
                  </span>
                </>
              ) : (
                <div className="booth-shot-preview-empty">
                  <Camera size={24} />
                  <span>{t('booth.shotPreviewEmpty')}</span>
                </div>
              )}
            </div>

            <motion.div 
              ref={previewWrapRef} 
              className="booth-preview-canvas-wrap"
              data-tour="booth-strip"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <TemplateCanvas
                className="preview-canvas"
                template={template}
                captures={session.captures}
                activeIndex={session.currentIndex}
                onSlotClick={isAutoCapturing || countdown ? undefined : (index) => {
                  if (disableRetake && session.captures[index]) return;
                  selectSlot(index);
                }}
                onSlotSwap={isAutoCapturing || countdown || disableRetake ? undefined : swapSlots}
                style={{ width: template.width * previewScale, height: template.height * previewScale }}
              />
            </motion.div>
            <div className="strip-pane-actions" role="group" aria-label={t('booth.actionsAria')}>
              <button
                type="button"
                className="booth-finish-btn"
                data-tour="booth-finish"
                onClick={finishSession}
                disabled={!isComplete}
                title={isComplete ? t('booth.finishTitle') : t('booth.finishHint')}
              >
                <Check size={20} />
                <span>{t('booth.finish')}</span>
              </button>

              {(!disableRetake || !isMobilePortrait) && (
              <div className="strip-pane-secondary-row">
                {!disableRetake && (
                <button
                  type="button"
                  className="booth-secondary-action"
                  onClick={retakeCurrent}
                  disabled={!session.captures[session.currentIndex]}
                  title={t('booth.retakeTitle')}
                >
                  <RotateCcw size={18} />
                  <span>{t('booth.retake')}</span>
                </button>
                )}

                {!isMobilePortrait && (
                <button
                  type="button"
                  className="booth-secondary-action"
                  onClick={handleUploadClick}
                  title={t('booth.uploadTitle')}
                >
                  <Upload size={18} />
                  <span>{t('booth.upload')}</span>
                </button>
                )}

                {!disableRetake && (
                <button
                  type="button"
                  className="booth-secondary-action booth-danger-text"
                  onClick={resetAllCaptures}
                  disabled={!session.captures.some(Boolean)}
                  title={t('booth.resetAllTitle')}
                >
                  <Trash2 size={18} />
                  <span>{t('booth.resetAll')}</span>
                </button>
                )}

                {!isMobilePortrait && (
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept={ACCEPTED_PHOTO_TYPES}
                  onChange={handleUploadChange}
                  style={{ display: 'none' }}
                />
                )}
              </div>
              )}
            </div>
          </motion.div>
        </section>
      </main>

      <Dialog
        isOpen={Boolean(pendingNavigation)}
        onClose={() => setPendingNavigation(null)}
        title={t('booth.discardTitle')}
        size="sm"
        footer={
          <>
            <Button onClick={() => setPendingNavigation(null)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => {
              const action = pendingNavigation;
              setPendingNavigation(null);
              liveClipPromisesRef.current = [];
              setBooth(null);
              clearSessionMedia();
              clearFinalSession();
              if (action) action();
            }}>{t('common.exit')}</Button>
          </>
        }
      >
        {t('booth.discardMessage')}
      </Dialog>
    </AppShell>
  );
}
