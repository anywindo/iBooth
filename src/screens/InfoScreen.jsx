import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowSquareOut,
  ArrowUpRight,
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
  SquaresFour
} from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { CreditsSandbox } from '../components/CreditsSandbox.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { useStore } from '../core/useStore.js';
import packageJson from '../../package.json';
import './DownloadScreen.css';

const REPO_URL = 'https://github.com/anywindo/iBooth';

export default function InfoScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [templatesList, setTemplatesList] = useState([]);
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

  const infoMenu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: t('landingNav.home'), icon: House, active: false, onClick: () => navigate('/') },
        { label: t('landingNav.products'), icon: Cube, active: false, onClick: () => navigate('/products') },
        { label: t('landingNav.catalog'), icon: SquaresFour, active: false, featured: true, onClick: () => navigate('/catalog') },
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
          <div className="dl-info-page-wrap">
            <div className="dl-info-split">
              {/* Left: Information */}
              <div className="dl-info-left">
                <div className="dl-info-content">
                  <section className="dl-info-hero" aria-labelledby="info-hero-title">
                    <h1 id="info-hero-title">{t('info.heading')}</h1>
                    <p className="dl-info-subtitle">{t('info.subtitle')}</p>
                    <p className="dl-info-meta">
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

                    <div className="dl-group dl-list">
                      <div className="dl-list-row">
                        <div className="dl-version-info">
                          <span className="dl-platform-icon" aria-hidden="true">
                            <GithubLogo size={20} weight="duotone" />
                          </span>
                          <div>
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
                          <ArrowSquareOut size={16} weight="bold" />
                        </a>
                      </div>

                      <div className="dl-list-row dl-info-contribute-row">
                        <div className="dl-version-info">
                          <span className="dl-platform-icon" aria-hidden="true">
                            <Code size={20} weight="duotone" />
                          </span>
                          <div>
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
                          <ArrowSquareOut size={16} weight="bold" />
                        </a>
                      </div>
                    </div>
                  </section>

                  <section className="dl-section" aria-labelledby="info-legal-heading">
                    <div className="dl-section-header">
                      <h2 id="info-legal-heading">{t('info.legalTitle')}</h2>
                    </div>

                    <div className="dl-group dl-list">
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

                        <a
                          className="dl-btn dl-btn-secondary dl-btn-sm"
                          href={`${REPO_URL}/blob/main/LICENSE`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>{t('info.licenseBtn')}</span>
                          <ArrowSquareOut size={16} weight="bold" />
                        </a>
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
                          onClick={() => navigate('/privacy')}
                        >
                          <span>{t('info.openBtn')}</span>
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
                          onClick={() => navigate('/terms')}
                        >
                          <span>{t('info.openBtn')}</span>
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
                          onClick={() => navigate('/cookies')}
                        >
                          <span>{t('info.openBtn')}</span>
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
              </div>

              {/* Right: Contributors Canvas */}
              <div className="dl-info-right" aria-labelledby="info-contrib-heading">
                <div className="dl-info-canvas-head">
                  <h2 id="info-contrib-heading" className="dl-info-canvas-title">
                    {t('info.contributorsTitle')}
                  </h2>
                  <p className="dl-info-canvas-notice">{t('info.contributorsNotice')}</p>
                </div>
                <div className="dl-info-canvas">
                  <CreditsSandbox templates={templatesList} />
                </div>
              </div>
            </div>
          </div>
          <SiteFooter variant="rich" />
          </motion.div>
        </div>
      </div>
    </AppShell>
  );
}
