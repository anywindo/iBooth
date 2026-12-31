import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const sortedImages = (modules) => Object.keys(modules)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .map((key) => modules[key]);

const VARIANTS = {
  kiosk: {
    images: sortedImages(import.meta.glob('../assets/hero_kiosk/*.{png,jpg,jpeg,webp}', { eager: true, import: 'default' })),
    lead: 'download.kioskTitleLead',
    title: 'download.kioskTitle',
    desc: 'download.kioskDesc',
    alt: 'download.kioskPreviewAlt'
  },
  dash: {
    images: sortedImages(import.meta.glob('../assets/hero_dash/*.{png,jpg,jpeg,webp}', { eager: true, import: 'default' })),
    lead: 'products.dashHeroLead',
    title: 'products.dashHeroTitle',
    desc: 'products.dashHeroDesc',
    alt: 'products.dashHeroAlt'
  }
};

export function KioskPromo({ id, headingId = 'dl-kiosk-heading', embedded = false, variant = 'kiosk' }) {
  const { t } = useTranslation();
  const promo = VARIANTS[variant];
  const images = promo.images;
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % images.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [images]);

  const Root = embedded ? 'div' : 'section';

  return (
    <Root
      id={id}
      className={`dl-kiosk-promo dl-promo-${variant}`}
      aria-labelledby={embedded ? undefined : headingId}
    >
      <div className="dl-kiosk-top">
        <div className="dl-kiosk-copy">
          <h2 id={headingId}>
            <span className="dl-kiosk-title-lead">{t(promo.lead)}</span>{' '}
            {t(promo.title)}
          </h2>
          <p className="dl-kiosk-desc">{t(promo.desc)}</p>

          {!embedded && (
            <div className="dl-kiosk-actions">
              <a
                className="dl-btn dl-btn-light"
                href="https://github.com/anywindo/iBooth-Kiosk/releases"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('download.kioskCtaGithub')}
              </a>
            </div>
          )}
        </div>

        <div className="dl-promo-media">
          <div className="dl-hero-slides">
            {images.map((src, idx) => (
              <img
                key={src}
                src={src}
                alt={`${t(promo.alt)} (${idx + 1}/${images.length})`}
                className={`dl-promo-img${idx === heroIndex ? ' is-active' : ''}`}
                loading={idx === 0 && !embedded ? 'eager' : 'lazy'}
              />
            ))}
          </div>
          {images.length > 1 && (
            <div className="dl-hero-dots" role="tablist" aria-label={t(promo.alt)}>
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === heroIndex}
                  aria-label={`Slide ${idx + 1}`}
                  className={`dl-hero-dot${idx === heroIndex ? ' is-active' : ''}`}
                  onClick={() => setHeroIndex(idx)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </Root>
  );
}
