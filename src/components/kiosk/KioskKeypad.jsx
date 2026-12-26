import React from 'react';
import { motion } from 'framer-motion';
import { Delete } from 'lucide-react';
import { KIOSK_KEYBOARD_ROWS } from './kioskTheme.js';

export function KioskKeypadKey({
  children,
  onPress,
  disabled,
  wide = false,
  label,
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onPress();
      }}
      style={{
        gridColumn: wide ? 'span 2' : undefined,
        height: 'clamp(62px, 8.2vh, 92px)',
        minWidth: 0,
        minHeight: 'auto',
        padding: 0,
        borderRadius: 12,
        border: '1px solid #cbd5e1',
        background: wide ? '#f1f5f9' : '#ffffff',
        color: wide ? '#334155' : '#0f172a',
        fontSize: 'clamp(22px, 2.2vw, 30px)',
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        boxShadow: '0 1px 0 #cbd5e1',
        touchAction: 'manipulation',
      }}
    >
      {children}
    </motion.button>
  );
}

export function KioskKeypad({
  disabled = false,
  backspaceDisabled = false,
  backspaceLabel,
  onChar,
  onBackspace,
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
        gap: 10,
      }}
    >
      {KIOSK_KEYBOARD_ROWS.flatMap((row, rowIdx) => {
        const keys = row.map((char) => (
          <KioskKeypadKey
            key={char}
            label={char}
            disabled={disabled}
            onPress={() => onChar(char)}
          >
            {char}
          </KioskKeypadKey>
        ));
        if (rowIdx === KIOSK_KEYBOARD_ROWS.length - 1) {
          keys.push(
            <KioskKeypadKey
              key="backspace"
              wide
              label={backspaceLabel}
              disabled={disabled || backspaceDisabled}
              onPress={onBackspace}
            >
              <Delete size={28} />
            </KioskKeypadKey>
          );
        }
        return keys;
      })}
    </div>
  );
}
