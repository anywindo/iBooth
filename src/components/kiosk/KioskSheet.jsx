import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export function KioskSheet({
  isOpen,
  onClose,
  ariaLabel,
  children,
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="voucher-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            e.stopPropagation();
            onClose?.();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9100,
            background: 'rgba(2, 6, 23, 0.72)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            cursor: 'default',
          }}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              borderRadius: 0,
              background: '#111525',
              borderTop: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 -24px 60px rgba(0, 0, 0, 0.5)',
              color: '#f8fafc',
              padding: '16px 24px 28px',
              textAlign: 'left',
              position: 'relative',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                width: 44,
                height: 5,
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.18)',
                margin: '0 auto 16px',
              }}
            />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
