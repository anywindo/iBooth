import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowSquareOut,
  ArrowUpRight,
  ArrowsOutSimple,
  Code,
  Cookie,
  Cube,
  DownloadSimple,
  FileText,
  GithubLogo,
  House,
  Info,
  Scales,
  ShieldCheck,
  SquaresFour,
  X
} from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { CreditsSandbox } from '../components/CreditsSandbox.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { useStore } from '../core/useStore.js';
import packageJson from '../../package.json';
import './DownloadScreen.css';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import { legalPath } from '../utils/legalPaths.js';

const REPO_URL = 'https://github.com/anywindo/iBooth';

export default function InfoScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const goLegal = (page) => navigate(legalPath(page, i18n.language));
  const reduceMotion = useReducedMotion();
  const [templatesList, setTemplatesList] = useState([]);
  const [isCanvasMaximized, setIsCanvasMaximized] = useState(false);
  const [inlineCanvasHost, setInlineCanvasHost] = useState(null);
  const [fsCanvasHost, setFsCanvasHost] = useState(null);
  const fetchTemplates = useStore((store) => store.fetchTemplates);
  const fetchCloudTemplates = useStore((store) => store.fetchCloudTemplates);

  useEffect(() => {
    let active = true;
    const loadTemplates = async () => {
      try {
        const res = navigator.onLine ? await fetchCloudTemplates() : await fetchTemplates();
        if (!active) return;
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          setTemplatesList(res.data);
        } else {
          setTemplatesList(JSON.parse(localStorage.getItem('templates') || '[]'));
        }
      } catch {
        if (!active) return;
        setTemplatesList(JSON.parse(localStorage.getItem('templates') || '[]'));
      }
    };
    loadTemplates();
    return () => {
      active = false;
    };
  }, [fetchTemplates, fetchCloudTemplates]);

  useEffect(() => {
    if (!isCanvasMaximized) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !document.querySelector('.credits-inspector')) {
        setIsCanvasMaximized(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCanvasMaximized]);

  const canvasContent = (
    <div className="dl-info-canvas-inner">
      <button
        type="button"
        className="dl-info-canvas-toggle"
        onClick={() => setIsCanvasMaximized((prev) => !prev)}
        aria-label={isCanvasMaximized ? t('info.minimizeCanvas') : t('info.maximizeCanvas')}
        title={isCanvasMaximized ? t('info.minimizeCanvas') : t('info.maximizeCanvas')}
        aria-expanded={isCanvasMaximized}
      >
        {isCanvasMaximized ? (
          <X size={18} weight="bold" aria-hidden="true" />
        ) : (
          <ArrowsOutSimple size={18} weight="bold" aria-hidden="true" />
        )}
      </button>
      <CreditsSandbox templates={templatesList} showSidebar={isCanvasMaximized} />
    </div>
  );

  const infoMenu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: t('landingNav.home'), icon: House, active: false, onClick: () => navigate('/') },
        { label: t('landingNav.products'), icon: Cube, active: false, onClick: () => navigate('/products') },
        { label: t('landingNav.catalog'), icon: SquaresFour, active: false, featured: true, onClick: (e) => sweepToCatalog(e, navigate) },
        { label: t('landingNav.downloads'), icon: DownloadSimple, active: false, onClick: () => navigate('/download') },
        { label: t('landingNav.info'), icon: Info, active: true, onClick: () => navigate('/info') }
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

  return (
    <AppShell title={t('info.title')} hideAuthButton menu={infoMenu}>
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
            <section className="dl-hero" aria-labelledby="info-hero-title">
              <h1 id="info-hero-title">{t('info.heading')}</h1>
              <p className="dl-subtitle">{t('info.subtitle')}</p>
              <p className="dl-hero-note dl-info-meta">
                <span>v{packageJson.version}</span>
                <span aria-hidden="true">·</span>
                <span>AGPL-3.0</span>
                <span aria-hidden="true">·</span>
                <span>Web, macOS, Windows &amp; Linux</span>
              </p>
            </section>

            <section className="dl-section" aria-labelledby="info-repo-heading">
              <div className="dl-section-header">
                <h2 id="info-repo-heading">{t('info.repoTitle')}</h2>
              </div>

              <div className="dl-group dl-info-oss-grid">
                <article className="dl-info-oss-cell">
                  <div className="dl-info-oss-head">
                    <span className="dl-feature-icon" aria-hidden="true">
                      <GithubLogo size={22} weight="duotone" />
                    </span>
                    <div className="dl-info-oss-copy">
                      <h3>{t('info.repoName')}</h3>
                      <p>{t('info.repoDesc')}</p>
                    </div>
                  </div>

                  <a
                    className="dl-btn dl-btn-secondary dl-btn-sm"
                    href={REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>{t('info.repoBtn')}</span>
                    <ArrowSquareOut size={15} weight="bold" aria-hidden="true" />
                  </a>
                </article>

                <article className="dl-info-oss-cell is-highlight">
                  <div className="dl-info-oss-head">
                    <span className="dl-feature-icon" aria-hidden="true">
                      <Code size={22} weight="duotone" />
                    </span>
                    <div className="dl-info-oss-copy">
                      <h3>{t('info.contributeName')}</h3>
                      <p>{t('info.contributeDesc')}</p>
                    </div>
                  </div>

                  <a
                    className="dl-btn dl-btn-primary dl-btn-sm"
                    href={`${REPO_URL}/issues`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>{t('info.contributeBtn')}</span>
                    <ArrowSquareOut size={15} weight="bold" aria-hidden="true" />
                  </a>
                </article>
              </div>
            </section>

            <section className="dl-section" aria-labelledby="info-contrib-heading">
              <div className="dl-section-header dl-section-header-stack">
                <h2 id="info-contrib-heading">{t('info.contributorsTitle')}</h2>
                <p className="dl-section-sub">{t('info.contributorsNotice')}</p>
              </div>

              <div ref={setInlineCanvasHost} className="dl-group dl-info-canvas" />
            </section>

            <section className="dl-section" aria-labelledby="info-legal-heading">
              <div className="dl-section-header">
                <h2 id="info-legal-heading">{t('info.legalTitle')}</h2>
              </div>

              <div className="dl-group dl-list dl-info-legal-list">
                <div className="dl-list-row">
                  <div className="dl-version-info">
                    <span className="dl-platform-icon" aria-hidden="true">
                      <Scales size={20} weight="duotone" />
                    </span>
                    <div>
                      <h3>{t('info.licenseName')}</h3>
                      <p>{t('info.licenseDesc')}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="dl-btn dl-btn-secondary dl-btn-sm"
                    onClick={() => goLegal('license')}
                  >
                    <span>{t('info.openBtn')}</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>

                <div className="dl-list-row">
                  <div className="dl-version-info">
                    <span className="dl-platform-icon" aria-hidden="true">
                      <ShieldCheck size={20} weight="duotone" />
                    </span>
                    <div>
                      <h3>{t('info.privacyName')}</h3>
                      <p>{t('info.privacyDesc')}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="dl-btn dl-btn-secondary dl-btn-sm"
                    onClick={() => goLegal('privacy')}
                  >
                    <span>{t('info.openBtn')}</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>

                <div className="dl-list-row">
                  <div className="dl-version-info">
                    <span className="dl-platform-icon" aria-hidden="true">
                      <FileText size={20} weight="duotone" />
                    </span>
                    <div>
                      <h3>{t('info.termsName')}</h3>
                      <p>{t('info.termsDesc')}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="dl-btn dl-btn-secondary dl-btn-sm"
                    onClick={() => goLegal('terms')}
                  >
                    <span>{t('info.openBtn')}</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>

                <div className="dl-list-row">
                  <div className="dl-version-info">
                    <span className="dl-platform-icon" aria-hidden="true">
                      <Cookie size={20} weight="duotone" />
                    </span>
                    <div>
                      <h3>{t('info.cookieName')}</h3>
                      <p>{t('info.cookieDesc')}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="dl-btn dl-btn-secondary dl-btn-sm"
                    onClick={() => goLegal('cookies')}
                  >
                    <span>{t('info.openBtn')}</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>

                <div className="dl-list-row">
                  <div className="dl-version-info">
                    <span className="dl-platform-icon" aria-hidden="true">
                      <ShieldCheck size={20} weight="duotone" />
                    </span>
                    <div>
                      <h3>{t('info.securityName')}</h3>
                      <p>{t('info.securityDesc')}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="dl-btn dl-btn-secondary dl-btn-sm"
                    onClick={() => goLegal('security')}
                  >
                    <span>{t('info.openBtn')}</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </section>

            <section className="dl-section" aria-labelledby="info-faq-heading">
              <div className="dl-section-header">
                <h2 id="info-faq-heading">{t('download.faqTitle')}</h2>
              </div>

              <div className="dl-group dl-accordion">
                <details>
                  <summary>{t('download.faqOfflineSummary')}</summary>
                  <div className="dl-details-body">
                    <p>{t('download.faqOfflineDesc')}</p>
                  </div>
                </details>

                <details>
                  <summary>{t('download.faqWebSummary')}</summary>
                  <div className="dl-details-body">
                    <p>{t('download.faqWebDesc')}</p>
                  </div>
                </details>

                <details>
                  <summary>{t('download.faqPrinterSummary')}</summary>
                  <div className="dl-details-body">
                    <p>{t('download.faqPrinterDesc')}</p>
                  </div>
                </details>

                <details>
                  <summary>{t('download.faqBrandingSummary')}</summary>
                  <div className="dl-details-body">
                    <p>{t('download.faqBrandingDesc')}</p>
                  </div>
                </details>

                <details>
                  <summary>{t('download.faqPrivacySummary')}</summary>
                  <div className="dl-details-body">
                    <p>{t('download.faqPrivacyDesc')}</p>
                  </div>
                </details>

                <details>
                  <summary>{t('download.faqKioskDiffSummary')}</summary>
                  <div className="dl-details-body">
                    <p>{t('download.faqKioskDiffDesc')}</p>
                  </div>
                </details>

                <details>
                  <summary>{t('download.faqPriceSummary')}</summary>
                  <div className="dl-details-body">
                    <p>{t('download.faqPriceDesc')}</p>
                  </div>
                </details>
              </div>
            </section>
          </div>
          <SiteFooter variant="rich" />
          </motion.div>
        </div>

        <div
          ref={setFsCanvasHost}
          className={`dl-info-canvas-fs${isCanvasMaximized ? ' is-open' : ''}`}
          role={isCanvasMaximized ? 'dialog' : undefined}
          aria-modal={isCanvasMaximized || undefined}
          aria-label={isCanvasMaximized ? t('info.contributorsTitle') : undefined}
          aria-hidden={!isCanvasMaximized || undefined}
        />
        {(isCanvasMaximized ? fsCanvasHost : inlineCanvasHost) &&
          createPortal(canvasContent, isCanvasMaximized ? fsCanvasHost : inlineCanvasHost)}
      </div>
    </AppShell>
  );
}
