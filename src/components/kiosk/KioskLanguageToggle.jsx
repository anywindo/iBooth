import React from 'react';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../../i18n.js';
import { hexToRgba } from './kioskTheme.js';

const VARIANT_STYLE = {
  welcome: ({ color }) => ({
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 3,
    gap: 6,
    padding: '8px 14px',
    border: `1px solid ${hexToRgba(color, 0.18)}`,
    borderRadius: 999,
    background: hexToRgba(color, 0.12),
    color,
    fontSize: 13,
    iconSize: 16,
  }),
  splash: ({ color }) => ({
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 3,
    gap: 6,
    padding: '8px 12px',
    border: 'none',
    borderRadius: 10,
    background: 'transparent',
    color,
    fontSize: 13,
    iconSize: 17,
  }),
  header: () => ({
    gap: 8,
    padding: '12px 14px',
    border: 'none',
    borderRadius: 10,
    background: 'transparent',
    color: '#334155',
    fontSize: 16,
    iconSize: 22,
  }),
};

export function KioskLanguageToggle({
  variant = 'header',
  color,
  onClick,
}) {
  const { t, i18n } = useTranslation();
  const preset = (VARIANT_STYLE[variant] || VARIANT_STYLE.header)({ color });
  const { iconSize, ...style } = preset;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
        toggleLanguage();
      }}
      aria-label={t('common.language')}
      title={t('common.language')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        minHeight: 'auto',
        minWidth: 'auto',
        boxShadow: 'none',
        fontWeight: 700,
        cursor: 'pointer',
        ...style,
      }}
    >
      <Languages size={iconSize} />
      <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
    </button>
  );
}
