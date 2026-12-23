import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, X } from 'lucide-react';
import { useIsMobilePortrait } from '../hooks/useIsMobilePortrait.js';

const DUOTONE_PRESETS = [
  { name: 'Coral Night', shadow: '#1A1B4B', highlight: '#FF6B6B' },
  { name: 'Cyberpunk', shadow: '#1E0B36', highlight: '#00F5D4' },
  { name: 'Emerald', shadow: '#0B2B26', highlight: '#4ADE80' },
  { name: 'Rose Gold', shadow: '#3B0D1D', highlight: '#FDA4AF' },
  { name: 'Amber Noir', shadow: '#1C1917', highlight: '#FBBF24' },
  { name: 'Oceanic', shadow: '#0C1B33', highlight: '#38BDF8' },
  { name: 'Lavender', shadow: '#2E1065', highlight: '#E879F9' },
  { name: 'Mint Cream', shadow: '#134E4A', highlight: '#FDE68A' },
  { name: 'Crimson', shadow: '#1A0505', highlight: '#F43F5E' },
  { name: 'Monochrome', shadow: '#09090B', highlight: '#F8FAFC' },
];

const HIGHLIGHT_SWATCHES = [
  '#FFFFFF', '#FFE4B5', '#FF6B6B', '#FB7185',
  '#F472B6', '#FDBA74', '#FACC15', '#A3E635',
  '#2DD4BF', '#38BDF8', '#A78BFA', '#C084FC',
];

const SHADOW_SWATCHES = [
  '#000000', '#0F172A', '#1A1B4B', '#312E81',
  '#4C1D95', '#581C87', '#701A75', '#881337',
  '#7C2D12', '#14532D', '#134E4A', '#1E3A8A',
];

function hexToHsv(hex) {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToHex(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function DuotoneBubble({
  duotoneColors,
  onChangeColors,
  onClose,
  triggerRef,
  scrollContainerRef,
}) {
  const isMobilePortrait = useIsMobilePortrait();
  const [activeStop, setActiveStop] = useState('highlight');
  const activeHex = duotoneColors[activeStop];
  const [hsv, setHsv] = useState(() => hexToHsv(activeHex));
  const panelRef = useRef(null);
  const svRef = useRef(null);
  const hueRef = useRef(null);

  // Sync HSV when switching stops or swapping colors
  useEffect(() => {
    setHsv(hexToHsv(duotoneColors[activeStop]));
  }, [activeStop, duotoneColors[activeStop]]);

  // Dismiss when clicking outside the modal or pressing Escape,
  // while keeping it open when scrolling the effects filter list
  useEffect(() => {
    const handlePointerDown = (e) => {
      if (panelRef.current?.contains(e.target)) return;
      if (triggerRef?.current?.contains(e.target)) return;
      if (scrollContainerRef?.current && e.target === scrollContainerRef.current) return;
      if (e.pointerType !== 'mouse' && scrollContainerRef?.current?.contains(e.target)) return;
      onClose();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, triggerRef, scrollContainerRef]);

  const updateStopHex = useCallback(
    (hex) => {
      onChangeColors((prev) => ({ ...prev, [activeStop]: hex }));
    },
    [activeStop, onChangeColors]
  );

  const handleSvPointer = useCallback(
    (e) => {
      const el = svRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
      setHsv((prev) => {
        const next = { ...prev, s, v };
        updateStopHex(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    },
    [updateStopHex]
  );

  const handleHuePointer = useCallback(
    (e) => {
      const el = hueRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const h = Math.max(0, Math.min(359.9, ((e.clientX - rect.left) / rect.width) * 360));
      setHsv((prev) => {
        const next = { ...prev, h };
        updateStopHex(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    },
    [updateStopHex]
  );

  const bindDrag = (handler) => (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    handler(e);
  };

  const swatches = activeStop === 'highlight' ? HIGHLIGHT_SWATCHES : SHADOW_SWATCHES;
  const hueBg = `hsl(${Math.round(hsv.h)}, 100%, 50%)`;

  return (
    <motion.div
      ref={panelRef}
      className="duotone-bubble"
      initial={isMobilePortrait ? { opacity: 0, y: '100%' } : { opacity: 0, x: -16 }}
      animate={isMobilePortrait ? { opacity: 1, y: 0 } : { opacity: 1, x: 0 }}
      exit={isMobilePortrait ? { opacity: 0, y: '100%' } : { opacity: 0, x: -16 }}
      transition={isMobilePortrait ? { type: 'spring', damping: 28, stiffness: 280 } : { duration: 0.16, ease: 'easeOut' }}
      role="dialog"
      aria-label="Duo Tone color controls"
    >
      <div className="duotone-bubble-header">
        <span className="duotone-bubble-title">Duo Tone</span>
        <div className="duotone-bubble-actions">
          <button
            type="button"
            className="duotone-icon-btn"
            onClick={() =>
              onChangeColors((prev) => ({ shadow: prev.highlight, highlight: prev.shadow }))
            }
            title="Swap colors"
            aria-label="Swap highlight and shadow colors"
          >
            <ArrowLeftRight size={14} />
          </button>
          <button
            type="button"
            className="duotone-icon-btn"
            onClick={onClose}
            title="Close"
            aria-label="Close Duo Tone controls"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="duotone-bubble-body">
        <div
          className="duotone-gradient-bar"
          style={{
            background: `linear-gradient(90deg, ${duotoneColors.shadow} 0%, ${duotoneColors.highlight} 100%)`,
          }}
        />

        <div className="duotone-section-label">Presets</div>
        <div className="duotone-presets-grid">
          {DUOTONE_PRESETS.map((preset) => {
            const isActive =
              duotoneColors.shadow.toLowerCase() === preset.shadow.toLowerCase() &&
              duotoneColors.highlight.toLowerCase() === preset.highlight.toLowerCase();
            return (
              <button
                key={preset.name}
                type="button"
                className={`duotone-preset-btn ${isActive ? 'is-active' : ''}`}
                onClick={() =>
                  onChangeColors({ shadow: preset.shadow, highlight: preset.highlight })
                }
                aria-pressed={isActive}
              >
                <span
                  className="duotone-preset-swatch"
                  style={{
                    background: `linear-gradient(135deg, ${preset.shadow} 0%, ${preset.highlight} 100%)`,
                  }}
                />
                <span className="duotone-preset-name">{preset.name}</span>
              </button>
            );
          })}
        </div>

        <div className="duotone-section-label">Custom</div>
        <div className="duotone-stop-list">
          <button
            type="button"
            className={`duotone-picker-row ${activeStop === 'highlight' ? 'is-active' : ''}`}
            onClick={() => setActiveStop('highlight')}
            aria-pressed={activeStop === 'highlight'}
          >
            <span className="duotone-picker-label">Highlight</span>
            <span className="duotone-picker-control">
              <span className="duotone-hex">{duotoneColors.highlight.toUpperCase()}</span>
              <span
                className="duotone-swatch-preview"
                style={{ background: duotoneColors.highlight }}
              />
            </span>
          </button>

          <button
            type="button"
            className={`duotone-picker-row ${activeStop === 'shadow' ? 'is-active' : ''}`}
            onClick={() => setActiveStop('shadow')}
            aria-pressed={activeStop === 'shadow'}
          >
            <span className="duotone-picker-label">Shadow</span>
            <span className="duotone-picker-control">
              <span className="duotone-hex">{duotoneColors.shadow.toUpperCase()}</span>
              <span
                className="duotone-swatch-preview"
                style={{ background: duotoneColors.shadow }}
              />
            </span>
          </button>
        </div>

        <div
          ref={svRef}
          className="duotone-sv-pad"
          style={{ backgroundColor: hueBg }}
          onPointerDown={bindDrag(handleSvPointer)}
          onPointerMove={(e) => {
            if (e.buttons === 1) handleSvPointer(e);
          }}
        >
          <div className="duotone-sv-white" />
          <div className="duotone-sv-black" />
          <div
            className="duotone-sv-thumb"
            style={{
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
              backgroundColor: activeHex,
            }}
          />
        </div>

        <div
          ref={hueRef}
          className="duotone-hue-slider"
          onPointerDown={bindDrag(handleHuePointer)}
          onPointerMove={(e) => {
            if (e.buttons === 1) handleHuePointer(e);
          }}
        >
          <div
            className="duotone-hue-thumb"
            style={{
              left: `${(hsv.h / 360) * 100}%`,
              backgroundColor: hueBg,
            }}
          />
        </div>

        <div className="duotone-swatches">
          {swatches.map((swatch) => {
            const isSelected = activeHex.toLowerCase() === swatch.toLowerCase();
            return (
              <button
                key={swatch}
                type="button"
                className={`duotone-swatch-btn ${isSelected ? 'is-selected' : ''}`}
                style={{ backgroundColor: swatch }}
                onClick={() => updateStopHex(swatch)}
                aria-label={`Select color ${swatch}`}
              />
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
