import React from 'react';
import { Delete } from 'lucide-react';
import { KIOSK_KEYBOARD_ROWS } from './kioskTheme.js';

const SEARCH_MAX_LENGTH = 48;

export function KioskVirtualKeyboard({
  value,
  onChange,
  onClose,
  spaceLabel,
  backspaceLabel,
  clearLabel,
  doneLabel,
}) {
  const pressKey = (next) => {
    onChange(next.slice(0, SEARCH_MAX_LENGTH));
  };

  const append = (char) => {
    pressKey(`${value}${char}`);
  };

  return (
    <div
      className="kiosk-virtual-keyboard"
      role="group"
      aria-label={doneLabel}
      onPointerDown={(event) => event.preventDefault()}
    >
      <div className="kiosk-virtual-keyboard-rows">
        {KIOSK_KEYBOARD_ROWS.map((row) => (
          <div key={row.join('')} className="kiosk-virtual-keyboard-row">
            {row.map((char) => (
              <button
                key={char}
                type="button"
                className="kiosk-virtual-key"
                onClick={() => append(char.toLowerCase())}
              >
                {char}
              </button>
            ))}
          </div>
        ))}
        <div className="kiosk-virtual-keyboard-row kiosk-virtual-keyboard-actions">
          <button
            type="button"
            className="kiosk-virtual-key kiosk-virtual-key-wide"
            onClick={() => append(' ')}
          >
            {spaceLabel}
          </button>
          <button
            type="button"
            className="kiosk-virtual-key"
            aria-label={backspaceLabel}
            disabled={!value}
            onClick={() => pressKey(value.slice(0, -1))}
          >
            <Delete size={20} />
          </button>
          <button
            type="button"
            className="kiosk-virtual-key kiosk-virtual-key-muted"
            disabled={!value}
            onClick={() => pressKey('')}
          >
            {clearLabel}
          </button>
          <button
            type="button"
            className="kiosk-virtual-key kiosk-virtual-key-done"
            onClick={onClose}
          >
            {doneLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
