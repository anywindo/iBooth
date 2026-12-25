import React from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { hexToRgba } from './kioskTheme.js';

export function KioskCodeField({
  value,
  placeholder,
  error = false,
  accent,
  busy = false,
  shakeKey = 0,
  clearLabel,
  onClear,
}) {
  return (
    <motion.div
      key={shakeKey}
      animate={shakeKey > 0 ? { x: [0, -10, 10, -7, 7, -3, 0] } : undefined}
      transition={{ duration: 0.42 }}
      style={{
        position: 'relative',
        height: 86,
        borderRadius: 18,
        border: `2px dashed ${error ? 'rgba(248, 113, 113, 0.75)' : value ? hexToRgba(accent, 0.75, 'rgba(255, 255, 255, 0.3)') : 'rgba(255, 255, 255, 0.2)'}`,
        background: error ? 'rgba(248, 113, 113, 0.08)' : 'rgba(255, 255, 255, 0.04)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 64px',
        transition: 'border-color 0.2s, background 0.2s',
      }}
    >
      <span
        style={{
          fontSize: value.length > 16 ? 26 : 36,
          fontWeight: 800,
          letterSpacing: '0.16em',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          color: value ? '#f8fafc' : 'rgba(248, 250, 252, 0.28)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: 'inline-flex',
          alignItems: 'center',
        }}
      >
        {value || placeholder}
        {!busy && (
          <motion.span
            aria-hidden="true"
            animate={{ opacity: [1, 0, 1] }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            style={{
              display: 'inline-block',
              width: 3,
              height: '1.05em',
              marginLeft: value ? 4 : 10,
              borderRadius: 2,
              background: accent,
            }}
          />
        )}
      </span>
      {value && !busy && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClear?.();
          }}
          aria-label={clearLabel}
          style={{
            position: 'absolute',
            right: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 32,
            height: 32,
            minHeight: 'auto',
            minWidth: 'auto',
            padding: 0,
            border: 'none',
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.12)',
            color: 'rgba(248, 250, 252, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'none',
            cursor: 'pointer',
          }}
        >
          <X size={16} />
        </button>
      )}
    </motion.div>
  );
}
