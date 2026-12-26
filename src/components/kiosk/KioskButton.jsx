import React from 'react';
import { motion } from 'framer-motion';

const BASE = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

export function KioskButton({
  variant = 'accent',
  accent = '#6d28d9',
  textColor = '#ffffff',
  disabled = false,
  motionButton = false,
  motionProps,
  type = 'button',
  style,
  children,
  onClick,
  ...props
}) {
  let variantStyle = {};

  if (variant === 'accent') {
    variantStyle = {
      ...BASE,
      gap: 8,
      padding: '16px 40px',
      borderRadius: 999,
      border: 'none',
      backgroundColor: disabled ? '#cbd5e1' : accent,
      color: disabled ? '#64748b' : textColor,
      fontSize: 18,
      fontWeight: 700,
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'background-color 0.2s ease',
    };
  } else if (variant === 'accentBusy') {
    variantStyle = {
      ...BASE,
      gap: 8,
      padding: '16px 40px',
      borderRadius: 999,
      border: 'none',
      backgroundColor: accent,
      color: textColor,
      fontSize: 18,
      fontWeight: 700,
      cursor: disabled ? 'wait' : 'pointer',
    };
  } else if (variant === 'compact') {
    variantStyle = {
      ...BASE,
      gap: 8,
      marginTop: 6,
      padding: '10px 18px',
      borderRadius: 999,
      border: 'none',
      backgroundColor: accent,
      color: textColor,
      fontSize: 14,
      fontWeight: 700,
    };
  } else if (variant === 'outline') {
    variantStyle = {
      ...BASE,
      gap: 8,
      padding: '14px 22px',
      borderRadius: 12,
      border: '1px solid #cbd5e1',
      background: '#ffffff',
      color: '#334155',
      fontSize: 18,
      fontWeight: 600,
    };
  } else if (variant === 'text') {
    variantStyle = {
      ...BASE,
      gap: 8,
      padding: '8px 0',
      border: 'none',
      background: 'transparent',
      color: '#475569',
      fontSize: 18,
      fontWeight: 600,
    };
  } else if (variant === 'sheet') {
    variantStyle = {
      width: '100%',
      height: 68,
      marginTop: 6,
      borderRadius: 999,
      border: 'none',
      backgroundColor: disabled ? '#cbd5e1' : accent,
      color: disabled ? '#64748b' : textColor,
      fontSize: 20,
      fontWeight: 700,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'background-color 0.2s ease',
    };
  } else if (variant === 'splash') {
    variantStyle = {
      marginTop: 18,
      padding: '18px 46px',
      borderRadius: 999,
      border: 'none',
      backgroundColor: accent,
      color: textColor,
      fontSize: 'clamp(16px, 2vw, 20px)',
      fontWeight: 700,
      cursor: 'pointer',
      boxShadow: '0 14px 34px rgba(0, 0, 0, 0.28)',
    };
  } else if (variant === 'welcome') {
    variantStyle = {
      marginTop: 22,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 12,
      padding: '20px 30px 20px 44px',
      borderRadius: 999,
      border: 'none',
      backgroundColor: accent,
      color: textColor,
      fontSize: 'clamp(17px, 2vw, 21px)',
      fontWeight: 700,
      cursor: 'pointer',
      boxShadow: 'none',
      letterSpacing: '0.01em',
    };
  }

  const shared = {
    type,
    disabled,
    onClick,
    style: { ...variantStyle, ...style },
    ...props,
  };

  if (motionButton) {
    return (
      <motion.button {...shared} {...motionProps}>
        {children}
      </motion.button>
    );
  }

  return (
    <button {...shared}>
      {children}
    </button>
  );
}
