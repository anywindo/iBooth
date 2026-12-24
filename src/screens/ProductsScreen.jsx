import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import {
  FrameCorners,
  FilmStrip,
  Palette,
  SquaresFour,
  QrCode,
  ShieldCheck,
  Globe,
  Desktop,
  Storefront,
  ChartLineUp,
  ArrowRight,
  ArrowUpRight,
  Cube,
  DownloadSimple,
  House,
  Info
} from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import './DownloadScreen.css';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';

export default function ProductsScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const productsMenu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: t('landingNav.home'), icon: House, active: false, onClick: () => navigate('/') },
        { label: t('landingNav.products'), icon: Cube, active: true, onClick: () => navigate('/products') },
        { label: t('landingNav.catalog'), icon: SquaresFour, active: false, featured: true, onClick: (e) => sweepToCatalog(e, navigate) },
        { label: t('landingNav.downloads'), icon: DownloadSimple, active: false, onClick: () => navigate('/download') },
        { label: t('landingNav.info'), icon: Info, active: false, onClick: () => navigate('/info') }
      ].map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            aria-label={item.label}
            title={item.featured ? item.label : undefined}
            aria-current={item.active ? 'page' : undefined}
            className={`dl-top-nav-btn${item.active ? ' is-active' : ''}${item.featured ? ' is-featured' : ''}`}
          >
            <Icon
              size={item.featured ? 20 : 19}
              weight={item.featured || item.active ? 'fill' : 'regular'}
              className={item.featured ? 'dl-top-nav-featured-icon' : 'dl-top-nav-icon'}
              aria-hidden="true"
            />
            <span className="dl-top-nav-label">{item.label}</span>
            {item.featured && (
              <ArrowUpRight size={13} weight="bold" className="dl-top-nav-launch" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </nav>
  );

  const workflow = [
    { num: '01', title: t('products.wf1Title'), desc: t('products.wf1Desc') },
    { num: '02', title: t('products.wf2Title'), desc: t('products.wf2Desc') },
    { num: '03', title: t('products.wf3Title'), desc: t('products.wf3Desc') },
    { num: '04', title: t('products.wf4Title'), desc: t('products.wf4Desc') }
  ];

  const capabilities = [
    { icon: FrameCorners, title: t('products.cap1Title'), desc: t('products.cap1Desc') },
    { icon: FilmStrip, title: t('products.cap2Title'), desc: t('products.cap2Desc') },
    { icon: Palette, title: t('products.cap3Title'), desc: t('products.cap3Desc') },
    { icon: SquaresFour, title: t('products.cap4Title'), desc: t('products.cap4Desc') },
    { icon: QrCode, title: t('products.cap5Title'), desc: t('products.cap5Desc') },
    { icon: ShieldCheck, title: t('products.cap6Title'), desc: t('products.cap6Desc') }
  ];

  const ecosystem = [
    {
      id: 'web',
      icon: Globe,
      title: t('products.webTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      use: t('products.webUse'),
      cta: t('products.webCta'),
      onClick: () => navigate('/catalog')
    },
    {
      id: 'desktop',
      icon: Desktop,
      title: t('products.desktopTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      use: t('products.desktopUse'),
      cta: t('products.desktopCta'),
      onClick: () => navigate('/download')
    },
    {
      id: 'kiosk',
      icon: Storefront,
      title: t('products.kioskTitle'),
      status: t('products.statusUpcoming'),
      isUpcoming: true,
      use: t('products.kioskUse'),
      cta: t('products.kioskCta'),
      onClick: () => navigate('/download#kiosk-mode')
    },
    {
      id: 'dashboard',
      icon: ChartLineUp,
      title: t('products.dashTitle'),
      status: t('products.statusUpcoming'),
      isUpcoming: true,
      use: t('products.dashUse'),
      cta: null,
      onClick: null
    }
  ];

  return (
    <AppShell title={t('products.title')} hideAuthButton menu={productsMenu}>
      <div className="dl-page">
        <InteractiveDots />

        <div className="dl-scroll">
          <motion.div
            className="dl-page-transition"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reduceMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : -6, transition: { duration: reduceMotion ? 0.08 : 0.14, ease: [0.4, 0, 1, 1] } }}
          >
          <div className="dl-container">
            <section className="dl-hero" aria-labelledby="products-hero-title">
              <h1 id="products-hero-title">{t('products.heading')}</h1>
              <p className="dl-subtitle">{t('products.subtitle')}</p>
            </section>

            {/* Concise Ecosystem Guide */}
            <section className="dl-section" aria-labelledby="products-eco-title">
              <div className="dl-section-header dl-section-header-stack">
                <h2 id="products-eco-title">{t('products.ecoTitle')}</h2>
                <p className="dl-section-sub">{t('products.ecoSubtitle')}</p>
              </div>

              <div className="dl-group dl-list">
                {ecosystem.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      className={`dl-list-row dl-eco-row${item.isUpcoming ? ' is-upcoming' : ''}`}
                    >
                      <div className="dl-version-info">
                        <span className="dl-platform-icon" aria-hidden="true">
                          <Icon size={20} weight="duotone" />
                        </span>
                        <div className="dl-eco-copy">
                          <div className="dl-eco-title-line">
                            <h3>{item.title}</h3>
                            <span className={`dl-eco-status${item.isUpcoming ? ' is-upcoming' : ''}`}>
                              {item.status}
                            </span>
                          </div>
                          <p>{item.use}</p>
                        </div>
                      </div>

                      {item.cta ? (
                        <button
                          type="button"
                          className={`dl-btn ${item.isUpcoming ? 'dl-btn-secondary' : 'dl-btn-primary'} dl-btn-sm`}
                          onClick={item.onClick}
                        >
                          <span>{item.cta}</span>
                          <ArrowRight size={14} weight="bold" aria-hidden="true" />
                        </button>
                      ) : (
                        <span className="dl-eco-soon">{t('products.dashCta')}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Session Workflow */}
            <section className="dl-section" aria-labelledby="products-workflow-title">
              <div className="dl-section-header">
                <h2 id="products-workflow-title">{t('products.workflowTitle')}</h2>
              </div>

              <div className="dl-group dl-wf-grid">
                {workflow.map((step) => (
                  <div key={step.num} className="dl-wf-step">
                    <span className="dl-wf-num">{step.num}</span>
                    <h3>{step.title}</h3>
                    <p>{step.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Core Capabilities */}
            <section className="dl-section" aria-labelledby="products-cap-title">
              <div className="dl-section-header dl-section-header-stack">
                <h2 id="products-cap-title">{t('products.capTitle')}</h2>
                <p className="dl-section-sub">{t('products.capSubtitle')}</p>
              </div>

              <div className="dl-group dl-cap-grid">
                {capabilities.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <article key={cap.title} className="dl-cap-cell">
                      <span className="dl-feature-icon" aria-hidden="true">
                        <Icon size={22} weight="duotone" />
                      </span>
                      <div className="dl-cap-text">
                        <h3>{cap.title}</h3>
                        <p>{cap.desc}</p>
                      </div>
                    </article>
                  );
                })}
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
