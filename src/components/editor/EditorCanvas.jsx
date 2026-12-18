import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Magnet, Ruler, Upload, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../Button.jsx';
import { uid, useStore } from '../../core/useStore.js';
import { getLocalMediaUrl } from '../../core/platform.js';
import { clamp, computeSnapResult } from './editorUtils.js';
import { CanvasRulers } from './CanvasRulers.jsx';

const HANDLE_DIRECTIONS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function EditorCanvas({
  template,
  selectedSlotId,
  zoom,
  pan,
  theme,
  setZoom,
  setPan,
  setSelectedSlotId,
  commitTemplate,
  onUpdateSlot,
  onUploadFrameFile
}) {
  const { t } = useTranslation();
  const scrollerRef = useRef(null);
  const stageRef = useRef(null);
  const hasAutoFittedRef = useRef(false);

  const [viewport, setViewport] = useState({ width: 860, height: 844 });
  const [showSamplePhotos, setShowSamplePhotos] = useState(true);
  const [frameOpacity, setFrameOpacity] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [rulerUnit, setRulerUnit] = useState('px');
  const [guides, setGuides] = useState([]);
  const [activeGuideId, setActiveGuideId] = useState(null);
  const [cursorCanvasPos, setCursorCanvasPos] = useState(null);
  const [snapGuides, setSnapGuides] = useState([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const spacePressedRef = useRef(false);

  const dpi = template.dpi || 300;
  const cycleRulerUnit = () => {
    setRulerUnit((prev) => (prev === 'px' ? 'mm' : prev === 'mm' ? 'in' : 'px'));
  };

  const formatGuidePos = (posPx) => {
    if (rulerUnit === 'mm') return `${((posPx / dpi) * 25.4).toFixed(1)}mm`;
    if (rulerUnit === 'in') return `${(posPx / dpi).toFixed(2)}in`;
    return `${Math.round(posPx)}px`;
  };

  const stageLeft = (viewport.width - template.width * zoom) / 2 + pan.x;
  const stageTop = (viewport.height - template.height * zoom) / 2 + pan.y;

  const fitStage = (vp = viewport) => {
    const widthFit = (vp.width - 72) / template.width;
    const heightFit = (vp.height - 72) / template.height;
    setPan({ x: 0, y: 0 });
    setZoom(clamp(Math.min(widthFit, heightFit), 0.18, 1));
  };

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    const resize = () => {
      const next = { width: node.clientWidth, height: node.clientHeight };
      setViewport(next);
      if (!hasAutoFittedRef.current && next.width > 0 && next.height > 0) {
        hasAutoFittedRef.current = true;
        const widthFit = (next.width - 72) / template.width;
        const heightFit = (next.height - 72) / template.height;
        setPan({ x: 0, y: 0 });
        setZoom(clamp(Math.min(widthFit, heightFit), 0.18, 1));
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [template.width, template.height, setPan, setZoom]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        spacePressedRef.current = true;
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') {
        spacePressedRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    let touchStartDist = 0;
    let touchStartZoom = 1;
    let touchStartPan = { x: 0, y: 0 };
    let touchStartMidpoint = { x: 0, y: 0 };

    const handleWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = scroller.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const currentZoom = useStore.getState().zoom;
        const currentPan = useStore.getState().pan;

        const zoomFactor = e.deltaY > 0 ? 0.94 : 1.06;
        const nextZoom = clamp(currentZoom * zoomFactor, 0.18, 2.25);
        if (nextZoom !== currentZoom) {
          const nextPanX = currentPan.x + (mouseX - rect.width / 2 - currentPan.x) * (1 - nextZoom / currentZoom);
          const nextPanY = currentPan.y + (mouseY - rect.height / 2 - currentPan.y) * (1 - nextZoom / currentZoom);
          setZoom(nextZoom);
          setPan({ x: nextPanX, y: nextPanY });
        }
      }
    };

    const handleTouchStart = (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchStartDist = Math.hypot(dx, dy);
        touchStartZoom = useStore.getState().zoom;
        touchStartPan = useStore.getState().pan;
        const rect = scroller.getBoundingClientRect();
        touchStartMidpoint = {
          x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left,
          y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top
        };
      }
    };

    const handleTouchMove = (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const nextZoom = clamp(touchStartZoom * (dist / touchStartDist), 0.18, 2.25);
        const rect = scroller.getBoundingClientRect();
        const nextPanX = touchStartPan.x + (touchStartMidpoint.x - rect.width / 2 - touchStartPan.x) * (1 - nextZoom / touchStartZoom);
        const nextPanY = touchStartPan.y + (touchStartMidpoint.y - rect.height / 2 - touchStartPan.y) * (1 - nextZoom / touchStartZoom);
        setZoom(nextZoom);
        setPan({ x: nextPanX, y: nextPanY });
      }
    };

    scroller.addEventListener('wheel', handleWheel, { passive: false });
    scroller.addEventListener('touchstart', handleTouchStart, { passive: false });
    scroller.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      scroller.removeEventListener('wheel', handleWheel);
      scroller.removeEventListener('touchstart', handleTouchStart);
      scroller.removeEventListener('touchmove', handleTouchMove);
    };
  }, [setZoom, setPan]);

  const pointerToCanvas = (event) => {
    const rect = stageRef.current.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / zoom,
      y: (event.clientY - rect.top) / zoom
    };
  };

  const trackGuideDrag = (guideId, orientation) => {
    const maxBound = orientation === 'h' ? template.height : template.width;
    setActiveGuideId(guideId);

    const move = (moveEvent) => {
      const point = pointerToCanvas(moveEvent);
      const rawPos = Math.round(orientation === 'h' ? point.y : point.x);
      setGuides((prev) => prev.map((g) => (g.id === guideId ? { ...g, pos: rawPos } : g)));
    };

    const up = (upEvent) => {
      const point = pointerToCanvas(upEvent);
      const finalPos = Math.round(orientation === 'h' ? point.y : point.x);
      if (finalPos < 0 || finalPos > maxBound) {
        setGuides((prev) => prev.filter((g) => g.id !== guideId));
      }
      setActiveGuideId(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const startCreateGuide = (orientation, event) => {
    event.preventDefault();
    event.stopPropagation();
    const id = uid();
    const point = pointerToCanvas(event);
    const initialPos = Math.round(orientation === 'h' ? point.y : point.x);
    setGuides((prev) => [...prev, { id, orientation, pos: initialPos }]);
    trackGuideDrag(id, orientation);
  };

  const startMoveGuide = (guide, event) => {
    event.preventDefault();
    event.stopPropagation();
    trackGuideDrag(guide.id, guide.orientation);
  };

  const startSlotPointer = (event, slot) => {
    if (spacePressedRef.current) return;
    event.stopPropagation();

    if (selectedSlotId !== slot.id) {
      setSelectedSlotId(slot.id);
    }

    const handle = event.target.dataset.handle;
    const initial = { ...slot };
    const aspect = initial.width / initial.height;
    const pointerId = event.pointerId;
    event.currentTarget.setPointerCapture(pointerId);

    const start = pointerToCanvas(event);
    let committed = false;

    const move = (moveEvent) => {
      const point = pointerToCanvas(moveEvent);
      const dx = point.x - start.x;
      const dy = point.y - start.y;

      if (!committed && (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)) {
        commitTemplate();
        committed = true;
      }
      if (!committed) return;

      const updates = {};
      if (!handle) {
        const rawX = clamp(initial.x + dx, 0, template.width - initial.width);
        const rawY = clamp(initial.y + dy, 0, template.height - initial.height);

        if (snapEnabled && !moveEvent.altKey) {
          const otherSlots = template.slots.filter((s) => s.id !== slot.id);
          const snapped = computeSnapResult(
            { x: rawX, y: rawY, width: initial.width, height: initial.height },
            otherSlots,
            template.width,
            template.height,
            guides
          );
          updates.x = snapped.x;
          updates.y = snapped.y;
          setSnapGuides(snapped.guides);
        } else {
          updates.x = rawX;
          updates.y = rawY;
          setSnapGuides([]);
        }
      } else {
        const isCorner = handle.length === 2;
        if (moveEvent.shiftKey && isCorner) {
          // Aspect-ratio locked corner resize
          const rawW = handle.includes('e')
            ? initial.width + dx
            : initial.width - dx;
          const maxW = handle.includes('e')
            ? template.width - initial.x
            : initial.x + initial.width;
          let nextW = clamp(rawW, 60, maxW);
          let nextH = nextW / aspect;
          if (nextH < 60) {
            nextH = 60;
            nextW = nextH * aspect;
          }
          const maxH = handle.includes('s')
            ? template.height - initial.y
            : initial.y + initial.height;
          if (nextH > maxH) {
            nextH = maxH;
            nextW = nextH * aspect;
          }

          updates.width = nextW;
          updates.height = nextH;
          if (handle.includes('w')) updates.x = initial.x + initial.width - nextW;
          if (handle.includes('n')) updates.y = initial.y + initial.height - nextH;
        } else {
          if (handle.includes('e')) updates.width = initial.width + dx;
          if (handle.includes('s')) updates.height = initial.height + dy;
          if (handle.includes('w')) {
            const nextX = clamp(initial.x + dx, 0, initial.x + initial.width - 60);
            updates.x = nextX;
            updates.width = initial.width + initial.x - nextX;
          }
          if (handle.includes('n')) {
            const nextY = clamp(initial.y + dy, 0, initial.y + initial.height - 60);
            updates.y = nextY;
            updates.height = initial.height + initial.y - nextY;
          }
        }
      }

      onUpdateSlot(slot.id, updates, false);
    };

    const up = () => {
      setSnapGuides([]);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const startPan = (event) => {
    if (!spacePressedRef.current && event.target.closest('.slot-box')) return;
    const start = { x: event.clientX, y: event.clientY, pan };
    let moved = false;
    setIsPanning(true);

    const move = (moveEvent) => {
      const dx = moveEvent.clientX - start.x;
      const dy = moveEvent.clientY - start.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
      setPan({
        x: start.pan.x + dx,
        y: start.pan.y + dy
      });
    };

    const up = () => {
      setIsPanning(false);
      if (!moved && !event.target.closest('.slot-box')) {
        setSelectedSlotId(null);
      }
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const handleWorkspaceDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFrameFile(file);
    }
  };

  return (
    <motion.section
      className="workspace"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
      onDragOver={(e) => {
        if (e.dataTransfer.types?.includes('Files')) {
          e.preventDefault();
          setIsDraggingOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsDraggingOver(false);
        }
      }}
      onDrop={handleWorkspaceDrop}
      onPointerMove={(e) => {
        if (stageRef.current) {
          setCursorCanvasPos(pointerToCanvas(e));
        }
      }}
      onPointerLeave={() => setCursorCanvasPos(null)}
    >
      {showRulers && (
        <CanvasRulers
          viewport={viewport}
          stageLeft={stageLeft}
          stageTop={stageTop}
          zoom={zoom}
          theme={theme}
          unit={rulerUnit}
          dpi={dpi}
          cursorCanvasPos={cursorCanvasPos}
          onCycleUnit={cycleRulerUnit}
          onStartCreateGuide={startCreateGuide}
        />
      )}

      <div
        ref={scrollerRef}
        className={`canvas-scroller ${showRulers ? 'with-rulers' : ''} ${isPanning ? 'panning' : ''}`}
        onPointerDown={startPan}
      >
        <div
          ref={stageRef}
          className="template-stage"
          style={{
            width: template.width,
            height: template.height,
            left: stageLeft,
            top: stageTop,
            transform: `scale(${zoom})`
          }}
        >
          {/* 1. Base Canvas Surface */}
          <div className="stage-base" />

          {/* 2. Slot Photo Preview Layer (below frame) */}
          <div className="slot-photo-layer">
            {template.slots.map((slot) => (
              <div
                key={`photo-${slot.id}`}
                className="slot-photo-box"
                style={{
                  left: slot.x,
                  top: slot.y,
                  width: slot.width,
                  height: slot.height,
                  borderRadius: slot.radius,
                  transform: `rotate(${slot.rotation}deg)`
                }}
              >
                {showSamplePhotos && (
                  <img
                    src="/photo-placeholder.webp"
                    alt=""
                    draggable={false}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: slot.fit || 'cover',
                      display: 'block'
                    }}
                  />
                )}
              </div>
            ))}
          </div>

          {/* 3. Frame Artwork Overlay (above photos, matching final print output) */}
          {template.frameImage && (
            <div className="frame-overlay-layer" style={{ opacity: frameOpacity }}>
              <img
                src={getLocalMediaUrl(template.frameImage)}
                alt=""
                draggable={false}
                style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }}
              />
            </div>
          )}

          {/* 4. Interactive Slot Selection & Resize Handles (always on top) */}
          <div className="slot-layer">
            {template.slots.map((slot, index) => (
              <div
                key={slot.id}
                className={`slot-box ${slot.id === selectedSlotId ? 'selected' : ''}`}
                onPointerDown={(event) => startSlotPointer(event, slot)}
                style={{
                  left: slot.x,
                  top: slot.y,
                  width: slot.width,
                  height: slot.height,
                  borderRadius: slot.radius,
                  transform: `rotate(${slot.rotation}deg)`
                }}
              >
                <span className="slot-label">{index + 1}</span>
                {slot.id === selectedSlotId &&
                  HANDLE_DIRECTIONS.map((dir) => (
                    <span key={dir} className={`handle ${dir}`} data-handle={dir} />
                  ))}
              </div>
            ))}
          </div>

          {/* 5. Smart Snap Alignment Guides */}
          {snapGuides.length > 0 && (
            <div className="snap-guides-layer">
              {snapGuides.map((guide, i) => (
                <div
                  key={`${guide.orientation}-${i}`}
                  className={`snap-guide ${guide.orientation}`}
                  style={
                    guide.orientation === 'v'
                      ? { left: guide.pos }
                      : { top: guide.pos }
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* 6. Draggable User Guides (full-workspace, visible outside frame) */}
        {guides.length > 0 && (
          <div className="user-guides-layer">
            {guides.map((guide) => (
              <div
                key={guide.id}
                className={`user-guide ${guide.orientation} ${activeGuideId === guide.id ? 'active' : ''}`}
                style={
                  guide.orientation === 'v'
                    ? { left: stageLeft + guide.pos * zoom }
                    : { top: stageTop + guide.pos * zoom }
                }
                onPointerDown={(e) => startMoveGuide(guide, e)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setGuides((prev) => prev.filter((g) => g.id !== guide.id));
                }}
                title="Drag to move · Double-click to remove"
              >
                <span className="user-guide-line" />
                <span className="user-guide-badge">{formatGuidePos(guide.pos)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Drag-and-drop Frame Overlay */}
      {isDraggingOver && (
        <div className="canvas-drop-overlay">
          <div className="canvas-drop-card">
            <Upload size={28} />
            <strong>{t('editor.dropFrameHint', 'Drop frame image to upload & auto-match slots')}</strong>
          </div>
        </div>
      )}

      {/* Bottom-Left Preview & Snap HUD */}
      <div className="preview-hud">
        <Button
          variant={showSamplePhotos ? 'primary' : 'ghost'}
          onClick={() => setShowSamplePhotos((v) => !v)}
          title={t('editor.previewPhotos', 'Preview sample photos inside slots')}
        >
          {showSamplePhotos ? <Eye size={14} /> : <EyeOff size={14} />}
          <span>{t('editor.previewPhotos', 'Preview')}</span>
        </Button>

        <Button
          variant={snapEnabled ? 'primary' : 'ghost'}
          onClick={() => setSnapEnabled((v) => !v)}
          title={t('editor.snapGuides', 'Smart snap guides (hold Alt to bypass)')}
        >
          <Magnet size={14} />
          <span>{t('editor.snapGuides', 'Snap')}</span>
        </Button>

        <Button
          variant={showRulers ? 'primary' : 'ghost'}
          onClick={() => setShowRulers((v) => !v)}
          title={t('editor.rulers', 'Toggle pixel rulers')}
        >
          <Ruler size={14} />
          <span>{t('editor.rulers', 'Rulers')}</span>
        </Button>

        {guides.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => setGuides([])}
            title={t('editor.clearGuides', 'Clear all guides')}
          >
            <X size={14} />
            <span>{t('editor.clearGuides', 'Guides')} ({guides.length})</span>
          </Button>
        )}

        {template.frameImage && (
          <label className="opacity-slider-control" title={t('editor.frameOpacity', 'Frame Opacity')}>
            <span>{t('editor.frameOpacity', 'Frame')}</span>
            <input
              type="range"
              min="0.15"
              max="1"
              step="0.05"
              value={frameOpacity}
              onChange={(e) => setFrameOpacity(Number(e.target.value))}
            />
          </label>
        )}
      </div>

      {/* Bottom-Right Zoom HUD */}
      <div className="zoom-hud">
        <Button
          variant="icon"
          title={t('preview.zoomOut')}
          onClick={() => setZoom(clamp(zoom / 1.15, 0.18, 2.25))}
        >
          -
        </Button>
        <Button title={t('preview.fitToScreen')} onClick={() => fitStage()}>
          {t('preview.fit')}
        </Button>
        <Button title="100%" onClick={() => setZoom(1)}>
          100%
        </Button>
        <Button
          variant="icon"
          title={t('preview.zoomIn')}
          onClick={() => setZoom(clamp(zoom * 1.15, 0.18, 2.25))}
        >
          +
        </Button>
        <span className="zoom-value">{Math.round(zoom * 100)}%</span>
      </div>
    </motion.section>
  );
}
