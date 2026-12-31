import React, { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  Info,
  Camera,
  Printer,
  WifiSlash,
  HardDrives,
  PaintBrush,
  Receipt,
  Timer,
  LockKey,
  Monitor,
  Broadcast,
  Ticket,
  SlidersHorizontal,
  BellRinging,
  UsersThree
} from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { KioskPromo } from '../components/KioskPromo.jsx';
import './DownloadScreen.css';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import midtransLogo from '../assets/midtrans_logo.webp';

const COMPARE_ROWS = ['audience', 'platform', 'operation', 'internet', 'editor', 'print', 'share', 'payment', 'manage', 'status'];
const KIOSK_RELEASES_URL = 'https://github.com/anywindo/iBooth-Kiosk/releases';
const DASH_URL = 'https://dash.ibooth.arwndoprtma.space';

export default function ProductsScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { hash } = useLocation();
  const scrollRef = useRef(null);

  useEffect(() => {
    const scroller = scrollRef.current;
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (!scroller || !target || !scroller.contains(target)) return;
    const offset = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    const gap = target.classList.contains('dl-kiosk-band') ? 0 : 32;
    scroller.scrollTo({ top: Math.max(0, offset - gap), behavior: 'instant' });
  }, [hash]);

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

  const feature = (icon, key) => ({
    key,
    icon,
    title: t(`products.${key}Title`),
    desc: t(`products.${key}Desc`)
  });

  const ecosystem = [
    {
      id: 'web',
      icon: Globe,
      title: t('products.webTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      use: t('products.webUse'),
      cta: t('products.webCta'),
      onClick: () => navigate('/catalog'),
      features: [
        feature(SquaresFour, 'cap4'),
        feature(FrameCorners, 'webEditor'),
        feature(Camera, 'webCapture'),
        feature(Palette, 'cap3'),
        feature(FilmStrip, 'cap2'),
        feature(DownloadSimple, 'webExport')
      ]
    },
    {
      id: 'desktop',
      icon: Desktop,
      title: t('products.desktopTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      use: t('products.desktopUse'),
      cta: t('products.desktopCta'),
      onClick: () => navigate('/download'),
      features: [
        feature(WifiSlash, 'desktopOffline'),
        feature(Printer, 'desktopPrint'),
        feature(QrCode, 'cap5'),
        feature(ShieldCheck, 'cap6'),
        feature(HardDrives, 'desktopLocal'),
        feature(FrameCorners, 'desktopCore')
      ]
    },
    {
      id: 'kiosk',
      icon: Storefront,
      title: t('products.kioskTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      usesMidtrans: true,
      use: t('products.kioskUse'),
      cta: t('products.kioskCta'),
      onClick: () => navigate('/download#kiosk-mode'),
      headerLink: { href: KIOSK_RELEASES_URL, label: t('download.kioskDownloadBtn') },
      features: [
        feature(PaintBrush, 'kioskWelcome'),
        feature(Receipt, 'kioskPayment'),
        feature(Timer, 'kioskTimer'),
        feature(Printer, 'kioskPrint'),
        feature(LockKey, 'kioskLock'),
        feature(QrCode, 'kioskOutput')
      ]
    },
    {
      id: 'dashboard',
      icon: ChartLineUp,
      title: t('products.dashTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      usesMidtrans: true,
      use: t('products.dashUse'),
      cta: t('products.dashCta'),
      href: DASH_URL,
      onClick: null,
      headerLink: { href: DASH_URL, label: 'dash.ibooth.arwndoprtma.space' },
      features: [
        feature(Monitor, 'dashDevices'),
        feature(Broadcast, 'dashRemote'),
        feature(Ticket, 'dashPayment'),
        feature(ChartLineUp, 'dashReports'),
        feature(SlidersHorizontal, 'dashKiosk'),
        feature(FrameCorners, 'dashTemplates'),
        feature(BellRinging, 'dashAlerts'),
        feature(UsersThree, 'dashTeam')
      ]
    }
  ];

  const renderAppBody = (item) => (
    <>
      <div className="dl-group dl-cap-grid">
        {item.features.map((cap) => {
          const CapIcon = cap.icon;
          return (
            <article key={cap.key} className="dl-cap-cell">
              <span className="dl-feature-icon" aria-hidden="true">
                <CapIcon size={22} weight="duotone" />
              </span>
              <div className="dl-cap-text">
                <h3>{cap.title}</h3>
                <p>{cap.desc}</p>
              </div>
            </article>
          );
        })}
      </div>

      {item.usesMidtrans && (
        <div className="dl-powered-by-wrap">
          <div className="dl-powered-by">
            <span className="dl-powered-by-brand">
              <span>{t('products.poweredBy')}</span>
              <span className="dl-powered-by-logo">
                <img src={midtransLogo} alt="Midtrans" loading="lazy" />
              </span>
            </span>
            <span className="dl-powered-by-note">{t('products.poweredByNote')}</span>
          </div>
          <p className="dl-midtrans-notice" role="note">
            {t('products.midtransSandboxNotice')}
          </p>
        </div>
      )}
    </>
  );

  const renderAppHeader = (item) => {
    const Icon = item.icon;
    return (
      <div className="dl-section-header">
        <div className="dl-eco-title-line">
          <span className="dl-platform-icon" aria-hidden="true">
            <Icon size={22} weight="duotone" />
          </span>
          <h2 id={`products-${item.id}-title`}>{item.title}</h2>
          <span className={`dl-eco-status${item.isUpcoming ? ' is-upcoming' : ''}`}>
            {item.isUpcoming ? t('products.dashCta') : item.status}
          </span>
        </div>
        {item.headerLink && (
          <a
            className="dl-text-link"
            href={item.headerLink.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {item.headerLink.label} ↗
          </a>
        )}
      </div>
    );
  };

  const renderAppSection = (item) => (
    <section
      key={item.id}
      id={`products-${item.id}`}
      className="dl-section dl-app-section"
      aria-labelledby={`products-${item.id}-title`}
    >
      {renderAppHeader(item)}
      {renderAppBody(item)}
    </section>
  );

  const kioskIndex = ecosystem.findIndex((item) => item.id === 'kiosk');

  return (
    <AppShell title={t('products.title')} hideAuthButton menu={productsMenu}>
      <div className="dl-page">
        <InteractiveDots />

        <div className="dl-scroll" ref={scrollRef}>
          <motion.div
            className="dl-page-transition"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reduceMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : -6, transition: { duration: reduceMotion ? 0.08 : 0.14, ease: [0.4, 0, 1, 1] } }}
          >
          <div className="dl-container dl-container-lead">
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

                      {item.href ? (
                        <a
                          className="dl-btn dl-btn-primary dl-btn-sm"
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>{item.cta}</span>
                          <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                        </a>
                      ) : item.cta ? (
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

            {/* Per-app sections */}
            {ecosystem.slice(0, kioskIndex).map(renderAppSection)}
          </div>

          {ecosystem.slice(kioskIndex).map((item) => (
            <section
              key={item.id}
              id={`products-${item.id}`}
              className="dl-kiosk-band"
              aria-labelledby={`products-${item.id}-title`}
            >
              <KioskPromo
                embedded
                variant={item.id === 'dashboard' ? 'dash' : 'kiosk'}
                headingId={`products-${item.id}-promo-title`}
              />
              <div className="dl-container dl-kiosk-band-body">
                <div className="dl-section">
                  {renderAppHeader(item)}
                  {renderAppBody(item)}
                </div>
              </div>
            </section>
          ))}

          <div className="dl-container dl-container-continued">
            {/* Version comparison */}
            <section className="dl-section dl-app-section" aria-labelledby="products-compare-title">
              <div className="dl-section-header dl-section-header-stack">
                <h2 id="products-compare-title">{t('products.compare.title')}</h2>
                <p className="dl-section-sub">{t('products.compare.subtitle')}</p>
              </div>

              <div
                className="dl-group dl-compare-table-wrap"
                role="region"
                aria-labelledby="products-compare-title"
                tabIndex={0}
              >
                <table className="dl-compare-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('products.compare.feature')}</th>
                      {ecosystem.map((item) => {
                        const Icon = item.icon;
                        return (
                          <th key={item.id} scope="col">
                            <span className="dl-compare-table-app">
                              <Icon size={18} weight="duotone" aria-hidden="true" />
                              {item.title}
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARE_ROWS.map((row) => (
                      <tr key={row} className={row === 'audience' ? 'is-highlight' : undefined}>
                        <th scope="row">{t(`products.compare.rows.${row}.label`)}</th>
                        {ecosystem.map((item) => (
                          <td key={item.id}>{t(`products.compare.rows.${row}.${item.id}`)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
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
