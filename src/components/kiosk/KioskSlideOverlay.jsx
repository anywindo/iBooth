import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KIOSK_SLIDE_TRANSITION } from './kioskTheme.js';

export function KioskSlideOverlay({
  isOpen,
  zIndex,
  style,
  children,
  ...motionProps
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={KIOSK_SLIDE_TRANSITION}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex,
            WebkitAppRegion: 'no-drag',
            overflow: 'hidden',
            ...style,
          }}
          {...motionProps}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
