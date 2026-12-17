import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Delete, ArrowLeft, Check } from 'lucide-react';
import { isValidPinFormat } from '../core/settingsPin.js';

const MAX_PIN_LENGTH = 8;
const MIN_PIN_LENGTH = 4;

export function PinLockOverlay({
  mode = 'unlock', // 'unlock' | 'setup'
  pinLength = null, // saved PIN length (4-8) for unlock mode
  onVerify,
  onSetup,
  onCancel,
}) {
  const [pin, setPin] = useState('');
  const [setupStep, setSetupStep] = useState(1); // 1 = enter new PIN, 2 = confirm PIN
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const triggerError = useCallback((msg) => {
    setError(msg);
    setShakeKey((k) => k + 1);
  }, []);

  const handleDigit = useCallback(
    (digit) => {
      if (isBusy) return;
      setError('');
      setPin((prev) => (prev.length < MAX_PIN_LENGTH ? prev + digit : prev));
    },
    [isBusy]
  );

  const handleBackspace = useCallback(() => {
    if (isBusy) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  }, [isBusy]);

  const handleClear = useCallback(() => {
    if (isBusy) return;
    setError('');
    setPin('');
  }, [isBusy]);

  const handleSubmit = useCallback(async () => {
    if (isBusy) return;

    if (mode === 'setup') {
      if (setupStep === 1) {
        if (!isValidPinFormat(pin)) {
          triggerError(`PIN must be ${MIN_PIN_LENGTH} to ${MAX_PIN_LENGTH} digits.`);
          return;
        }
        setFirstPin(pin);
        setPin('');
        setError('');
        setSetupStep(2);
        return;
      }

      if (pin !== firstPin) {
        triggerError('PINs do not match. Try again.');
        setPin('');
        return;
      }

      setIsBusy(true);
      try {
        await onSetup(pin);
      } catch (err) {
        triggerError(err?.message || 'Failed to save PIN.');
      } finally {
        setIsBusy(false);
      }
      return;
    }

    // Unlock mode
    if (pin.length < MIN_PIN_LENGTH) {
      triggerError(`Enter at least ${MIN_PIN_LENGTH} digits.`);
      return;
    }

    setIsBusy(true);
    try {
      const ok = await onVerify(pin);
      if (!ok) {
        triggerError('Incorrect PIN. Please try again.');
        setPin('');
      }
    } finally {
      setIsBusy(false);
    }
  }, [isBusy, mode, setupStep, pin, firstPin, onSetup, onVerify, triggerError]);

  // Support physical keyboard input alongside the touch keypad
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (mode === 'setup' && setupStep === 2) {
          setSetupStep(1);
          setFirstPin('');
          setPin('');
          setError('');
        } else if (onCancel) {
          onCancel();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, handleSubmit, mode, setupStep, onCancel]);

  const title =
    mode === 'setup'
      ? setupStep === 1
        ? 'Create Settings PIN'
        : 'Confirm Settings PIN'
      : 'Enter Settings PIN';

  const subtitle =
    mode === 'setup'
      ? setupStep === 1
        ? 'Choose a 4 to 8 digit PIN to protect Settings.'
        : 'Re-enter your new PIN to confirm.'
      : 'Settings are locked. Enter your PIN to continue.';

  const baseDotCount =
    mode === 'unlock' && pinLength
      ? Math.min(MAX_PIN_LENGTH, Math.max(MIN_PIN_LENGTH, pinLength))
      : MIN_PIN_LENGTH;
  const dotCount = Math.min(
    MAX_PIN_LENGTH,
    Math.max(baseDotCount, pin.length)
  );

  return (
    <motion.div
      className="pin-fullscreen-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <button
        type="button"
        className="pin-back-btn"
        onClick={() => {
          if (mode === 'setup' && setupStep === 2) {
            setSetupStep(1);
            setFirstPin('');
            setPin('');
            setError('');
          } else if (onCancel) {
            onCancel();
          }
        }}
      >
        <ArrowLeft size={18} />
        <span>{mode === 'setup' && setupStep === 2 ? 'Back' : 'Cancel'}</span>
      </button>

      <div className="pin-fullscreen-content">
        <div className="pin-lock-badge">
          <Lock size={26} />
        </div>

        <h1 className="pin-lock-title">{title}</h1>
        <p className="pin-lock-subtitle">{subtitle}</p>

        <motion.div
          key={shakeKey}
          className={`pin-dots-row ${error ? 'has-error' : ''}`}
          animate={shakeKey > 0 ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : {}}
          transition={{ duration: 0.35 }}
          aria-label={`${pin.length} digits entered`}
        >
          {Array.from({ length: dotCount }).map((_, idx) => (
            <span
              key={idx}
              className={`pin-dot ${idx < pin.length ? 'filled' : ''}`}
            />
          ))}
        </motion.div>

        <div className="pin-error-slot" role="alert">
          <AnimatePresence mode="wait">
            {error && (
              <motion.span
                key={error}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="pin-error-text"
              >
                {error}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="pin-keypad" role="group" aria-label="PIN Keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              className="pin-key"
              disabled={isBusy}
              onClick={() => handleDigit(digit)}
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            className="pin-key pin-key-action"
            disabled={isBusy || pin.length === 0}
            onClick={handleClear}
          >
            Clear
          </button>

          <button
            type="button"
            className="pin-key"
            disabled={isBusy}
            onClick={() => handleDigit('0')}
          >
            0
          </button>

          <button
            type="button"
            className="pin-key pin-key-action"
            aria-label="Backspace"
            disabled={isBusy || pin.length === 0}
            onClick={handleBackspace}
          >
            <Delete size={22} />
          </button>
        </div>

        <button
          type="button"
          className="primary pin-submit-btn"
          disabled={isBusy || pin.length < MIN_PIN_LENGTH}
          onClick={handleSubmit}
        >
          <Check size={20} />
          <span>
            {isBusy
              ? 'Please wait...'
              : mode === 'setup'
                ? setupStep === 1
                  ? 'Continue'
                  : 'Save PIN & Unlock'
                : 'Unlock Settings'}
          </span>
        </button>
      </div>
    </motion.div>
  );
}
