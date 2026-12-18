import React, { useEffect, useRef } from 'react';

const UNIT_CONFIG = {
  px: { steps: [25, 50, 100, 200, 500, 1000], getPpu: () => 1 },
  mm: { steps: [5, 10, 20, 50, 100], getPpu: (dpi) => dpi / 25.4 },
  in: { steps: [0.25, 0.5, 1, 2, 5], getPpu: (dpi) => dpi }
};

function pickMajorStep(steps, ppu, zoom) {
  for (const step of steps) {
    if (step * ppu * zoom >= 56) return step;
  }
  return steps[steps.length - 1];
}

function formatTickLabel(value, unit) {
  if (unit === 'in') {
    return Number(value.toFixed(2)).toString();
  }
  return String(Math.round(value));
}

export function CanvasRulers({
  viewport,
  stageLeft,
  stageTop,
  zoom,
  theme,
  unit = 'px',
  dpi = 300,
  cursorCanvasPos,
  onCycleUnit,
  onStartCreateGuide
}) {
  const rulerHRef = useRef(null);
  const rulerVRef = useRef(null);

  useEffect(() => {
    const canvasH = rulerHRef.current;
    const canvasV = rulerVRef.current;
    if (!canvasH || !canvasV) return;

    const ctxH = canvasH.getContext('2d');
    const ctxV = canvasV.getContext('2d');
    if (!ctxH || !ctxV) return;

    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(0, viewport.width);
    const h = Math.max(0, viewport.height);

    canvasH.width = w * dpr;
    canvasH.height = 24 * dpr;
    canvasH.style.width = `${w}px`;
    canvasH.style.height = '24px';
    ctxH.setTransform(dpr, 0, 0, dpr, 0, 0);

    canvasV.width = 24 * dpr;
    canvasV.height = h * dpr;
    canvasV.style.width = '24px';
    canvasV.style.height = `${h}px`;
    ctxV.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark = theme === 'dark';
    const bgColor = isDark ? 'rgba(18, 22, 27, 0.96)' : 'rgba(251, 251, 247, 0.94)';
    const textColor = isDark ? '#9aa5b2' : '#64748b';
    const tickColor = isDark ? '#2b3440' : '#cbd5e1';
    const accentColor = '#06b6d4';

    ctxH.fillStyle = bgColor;
    ctxH.fillRect(0, 0, w, 24);
    ctxV.fillStyle = bgColor;
    ctxV.fillRect(0, 0, 24, h);

    ctxH.strokeStyle = tickColor;
    ctxH.lineWidth = 1;
    ctxH.fillStyle = textColor;
    ctxH.font = '9px Inter, sans-serif';
    ctxH.textAlign = 'left';
    ctxH.textBaseline = 'top';

    ctxV.strokeStyle = tickColor;
    ctxV.lineWidth = 1;
    ctxV.fillStyle = textColor;
    ctxV.font = '9px Inter, sans-serif';
    ctxV.textAlign = 'left';
    ctxV.textBaseline = 'top';

    const cfg = UNIT_CONFIG[unit] || UNIT_CONFIG.px;
    const ppu = cfg.getPpu(dpi);
    const majorStep = pickMajorStep(cfg.steps, ppu, zoom);
    const stepSizePx = majorStep * ppu * zoom;

    // Horizontal ruler ticks
    const startIdxX = Math.floor(-stageLeft / stepSizePx);
    const endIdxX = Math.ceil((w - stageLeft) / stepSizePx);
    for (let i = startIdxX; i <= endIdxX; i++) {
      const x = stageLeft + i * stepSizePx;
      if (x >= 0 && x <= w) {
        ctxH.beginPath();
        ctxH.moveTo(x, 11);
        ctxH.lineTo(x, 24);
        ctxH.stroke();
        ctxH.fillText(formatTickLabel(i * majorStep, unit), x + 3, 2);
      }

      for (let j = 1; j < 10; j++) {
        const subX = x + j * (stepSizePx / 10);
        if (subX >= 0 && subX <= w) {
          ctxH.beginPath();
          ctxH.moveTo(subX, j === 5 ? 16 : 20);
          ctxH.lineTo(subX, 24);
          ctxH.stroke();
        }
      }
    }

    // Vertical ruler ticks
    const startIdxY = Math.floor(-stageTop / stepSizePx);
    const endIdxY = Math.ceil((h - stageTop) / stepSizePx);
    for (let i = startIdxY; i <= endIdxY; i++) {
      const y = stageTop + i * stepSizePx;
      if (y >= 0 && y <= h) {
        ctxV.beginPath();
        ctxV.moveTo(11, y);
        ctxV.lineTo(24, y);
        ctxV.stroke();
        ctxV.save();
        ctxV.translate(3, y + 3);
        ctxV.rotate(-Math.PI / 2);
        ctxV.fillText(formatTickLabel(i * majorStep, unit), 0, 0);
        ctxV.restore();
      }

      for (let j = 1; j < 10; j++) {
        const subY = y + j * (stepSizePx / 10);
        if (subY >= 0 && subY <= h) {
          ctxV.beginPath();
          ctxV.moveTo(j === 5 ? 16 : 20, subY);
          ctxV.lineTo(24, subY);
          ctxV.stroke();
        }
      }
    }

    // Live cursor position markers on rulers
    if (cursorCanvasPos) {
      const cx = stageLeft + cursorCanvasPos.x * zoom;
      const cy = stageTop + cursorCanvasPos.y * zoom;

      if (cx >= 0 && cx <= w) {
        ctxH.strokeStyle = accentColor;
        ctxH.lineWidth = 1.5;
        ctxH.beginPath();
        ctxH.moveTo(cx, 0);
        ctxH.lineTo(cx, 24);
        ctxH.stroke();
      }

      if (cy >= 0 && cy <= h) {
        ctxV.strokeStyle = accentColor;
        ctxV.lineWidth = 1.5;
        ctxV.beginPath();
        ctxV.moveTo(0, cy);
        ctxV.lineTo(24, cy);
        ctxV.stroke();
      }
    }
  }, [viewport, stageLeft, stageTop, zoom, theme, unit, dpi, cursorCanvasPos]);

  return (
    <>
      <button
        type="button"
        className="ruler-corner"
        onClick={onCycleUnit}
        title="Click to switch ruler unit (px / mm / in)"
      >
        {unit}
      </button>
      <canvas
        ref={rulerHRef}
        className="ruler-x"
        onPointerDown={(e) => onStartCreateGuide('h', e)}
        title="Drag down to add horizontal guide"
      />
      <canvas
        ref={rulerVRef}
        className="ruler-y"
        onPointerDown={(e) => onStartCreateGuide('v', e)}
        title="Drag right to add vertical guide"
      />
    </>
  );
}
