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
            background: 'rgba(15, 23, 42, 0.56)',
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
              maxWidth: 920,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderBottomLeftRadius: 0,
              borderBottomRightRadius: 0,
              background: '#ffffff',
              borderTop: '1px solid #e2e8f0',
              boxShadow: '0 -16px 40px rgba(15, 23, 42, 0.12)',
              color: '#0f172a',
              padding: '14px 28px 28px',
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
                background: '#cbd5e1',
                margin: '0 auto 14px',
              }}
            />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
