import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { House, SquaresFour } from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { usePageSeo } from '../hooks/usePageSeo.js';
import { buildUrl } from '../utils/seo.js';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import './DownloadScreen.css';

export const ERROR_CODES = [
  '400', '401', '403', '404', '408', '409', '410', '422', '429', '431', '451',
  '500', '501', '502', '503', '504', '507', '508',
];

export default function NotFoundScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const params = useParams();
  const reduceMotion = useReducedMotion();
  const lang = i18n.language === 'en' ? 'en' : 'id';

  const code = ERROR_CODES.includes(params.code) ? params.code : '404';
  const fallbackInfo = { name: t('errorPage.codes.404.name'), heading: t('errorPage.codes.404.heading'), subtitle: t('errorPage.codes.404.subtitle') };
  const info = t(`errorPage.codes.${code}`, { returnObjects: true });
  const { name, heading, subtitle } = info && typeof info === 'object' ? info : fallbackInfo;

  usePageSeo({
    lang,
    title: `${name} (${code}) – iBooth`,
    description: subtitle,
    canonical: buildUrl(lang === 'en' ? `/error/${code}` : `/id/error/${code}`),
    robots: 'noindex, nofollow',
  });

  return (
    <AppShell title={name} hideTutorial>
      <div className="dl-page">
        <InteractiveDots />

        <div className="dl-scroll">
          <motion.div
            className="dl-page-transition nf-transition"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reduceMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : -6, transition: { duration: reduceMotion ? 0.08 : 0.14, ease: [0.4, 0, 1, 1] } }}
          >
            <div className="dl-container">
              <section className="dl-hero nf-hero" aria-labelledby="nf-title">
                <p className="nf-code" aria-hidden="true">{code}</p>
                <h1 id="nf-title">{heading}</h1>
                <p className="dl-subtitle">{subtitle}</p>
                <div className="dl-hero-cta">
                  <div className="dl-hero-btn-row">
                    <button type="button" className="dl-btn dl-btn-primary dl-btn-lg" onClick={() => navigate('/')}>
                      <House size={18} weight="fill" aria-hidden="true" />
                      <span>{t('errorPage.home')}</span>
                    </button>
                    <button
                      type="button"
                      className="dl-btn dl-btn-secondary dl-btn-lg"
                      onClick={(e) => sweepToCatalog(e, navigate)}
                    >
                      <SquaresFour size={18} weight="bold" aria-hidden="true" />
                      <span>{t('errorPage.catalog')}</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>
            <SiteFooter variant="rich" />
          </motion.div>
        </div>
      </div>
    </AppShell>
  );
}
