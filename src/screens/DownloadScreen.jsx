import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';

const kioskHeroModules = import.meta.glob('../assets/hero_kiosk/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default'
});
const KIOSK_HERO_IMAGES = Object.keys(kioskHeroModules)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .map((key) => kioskHeroModules[key]);
import {
  DownloadSimple,
  Desktop,
  Laptop,
  LinuxLogo,
  Sparkle,
  Printer,
  Palette,
  SquaresFour,
  Storefront,
  ArrowUpRight,
  Cube,
  House,
  Info
} from '@phosphor-icons/react';
import './DownloadScreen.css';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import { legalPath } from '../utils/legalPaths.js';

const RELEASE_TAG = 'v0.1.0';
const RELEASE_URL = `https://github.com/anywindo/iBooth/releases/tag/${RELEASE_TAG}`;
const RELEASES_URL = 'https://github.com/anywindo/iBooth/releases';

const DOWNLOAD_ASSETS = {
  mac: {
    arm64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-mac-arm64.dmg',
      labelKey: 'download.verMacSilicon',
      noteKey: 'download.verMacSiliconNote',
      size: '171 MB'
    },
    x64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-mac-x64.dmg',
      labelKey: 'download.verMacIntel',
      noteKey: 'download.verMacIntelNote',
      size: '177 MB'
    }
  },
  windows: {
    x64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-win-x64.exe',
      labelKey: 'download.verWin64',
      noteKey: 'download.verWin64Note',
      size: '~155 MB'
    },
    arm64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-win-arm64.exe',
      labelKey: 'download.verWinArm',
      noteKey: 'download.verWinArmNote',
      size: '150 MB'
    }
  },
  linux: {
    x64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-linux-x86_64.AppImage',
      labelKey: 'download.verLinuxAppImageX64',
      noteKey: 'download.verLinuxAppImageX64Note',
      size: '223 MB'
    },
    x64Deb: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-linux-amd64.deb',
      labelKey: 'download.verLinuxDebX64',
      noteKey: 'download.verLinuxDebX64Note',
      size: '175 MB'
    },
    arm64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-linux-arm64.AppImage',
      labelKey: 'download.verLinuxAppImageArm64',
      noteKey: 'download.verLinuxAppImageArm64Note',
      size: '224 MB'
    },
    arm64Deb: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.1.0/iBooth-0.1.0-linux-arm64.deb',
      labelKey: 'download.verLinuxDebArm64',
      noteKey: 'download.verLinuxDebArm64Note',
      size: '175 MB'
    }
  }
};

export default function DownloadScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [osInfo, setOsInfo] = useState({ os: 'unknown', arch: 'unknown' });
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    if (KIOSK_HERO_IMAGES.length <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % KIOSK_HERO_IMAGES.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const checkOS = async () => {
      let os = 'unknown';
      let arch = 'unknown';
      const ua = navigator.userAgent;

      if (ua.indexOf('Win') !== -1) os = 'windows';
      if (ua.indexOf('Mac') !== -1) os = 'mac';
      if (ua.indexOf('Linux') !== -1) os = 'linux';

      if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
        try {
          const data = await navigator.userAgentData.getHighEntropyValues(['architecture', 'bitness']);
          if (data.architecture === 'arm') arch = 'arm64';
          else if (data.architecture === 'x86') arch = 'x64';
        } catch (e) {
          console.error('Error getting high entropy values', e);
        }
      }

      if (arch === 'unknown') {
        if (os === 'mac') {
          try {
            const gl = document.createElement('canvas').getContext('webgl');
            const ext = gl?.getExtension('WEBGL_debug_renderer_info');
            const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
            arch = renderer && /Apple/i.test(String(renderer)) ? 'arm64' : 'x64';
          } catch {
            arch = 'arm64';
          }
        } else if (os === 'windows') {
          arch = ua.indexOf('ARM') !== -1 ? 'arm64' : 'x64';
        } else if (os === 'linux') {
          arch = /aarch64|arm64/i.test(ua) ? 'arm64' : 'x64';
        }
      }

      setOsInfo({ os, arch });
    };

    checkOS();
  }, []);

  const recommendedAsset = DOWNLOAD_ASSETS[osInfo.os]?.[osInfo.arch];

  const osDisplay =
    osInfo.os === 'mac'
      ? 'macOS'
      : osInfo.os === 'windows'
        ? 'Windows'
        : osInfo.os === 'linux'
          ? 'Linux'
          : '';

  const versions = [
    { key: 'mac-arm64', os: 'mac', arch: 'arm64', ...DOWNLOAD_ASSETS.mac.arm64 },
    { key: 'mac-x64', os: 'mac', arch: 'x64', ...DOWNLOAD_ASSETS.mac.x64 },
    { key: 'win-x64', os: 'windows', arch: 'x64', ...DOWNLOAD_ASSETS.windows.x64 },
    { key: 'win-arm64', os: 'windows', arch: 'arm64', ...DOWNLOAD_ASSETS.windows.arm64 },
    { key: 'linux-x64-appimage', os: 'linux', arch: 'x64', ...DOWNLOAD_ASSETS.linux.x64 },
    { key: 'linux-x64-deb', os: 'linux', arch: 'x64', ...DOWNLOAD_ASSETS.linux.x64Deb },
    { key: 'linux-arm64-appimage', os: 'linux', arch: 'arm64', ...DOWNLOAD_ASSETS.linux.arm64 },
    { key: 'linux-arm64-deb', os: 'linux', arch: 'arm64', ...DOWNLOAD_ASSETS.linux.arm64Deb }
  ];

  const benefits = [
    { icon: Printer, title: t('download.feat1Title'), desc: t('download.feat1Desc') },
    { icon: Sparkle, title: t('download.feat2Title'), desc: t('download.feat2Desc') },
    { icon: Palette, title: t('download.feat3Title'), desc: t('download.feat3Desc') },
    { icon: SquaresFour, title: t('download.feat4Title'), desc: t('download.feat4Desc') }
  ];

  const downloadMenu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: t('landingNav.home'), icon: House, active: false, onClick: () => navigate('/') },
        { label: t('landingNav.products'), icon: Cube, active: false, onClick: () => navigate('/products') },
        { label: t('landingNav.catalog'), icon: SquaresFour, active: false, featured: true, onClick: (e) => sweepToCatalog(e, navigate) },
        { label: t('landingNav.downloads'), icon: DownloadSimple, active: true, onClick: () => navigate('/download') },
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

  const consentLink = (path, label) => (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        navigate(path);
      }}
    >
      {label}
    </a>
  );

  const consentNote = (
    <p className="dl-hero-note dl-consent-note">
      <span>
        {t('download.consentPrefix')}{' '}
        {consentLink(legalPath('terms', i18n.language), t('download.consentTerms'))},{' '}
        {consentLink(legalPath('privacy', i18n.language), t('download.consentPrivacy'))},{' '}
        {t('download.consentAnd')}{' '}
        {consentLink(legalPath('cookies', i18n.language), t('download.consentCookies'))}.
      </span>
    </p>
  );

  return (
    <AppShell title={t('download.title')} hideAuthButton menu={downloadMenu}>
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
          {/* Direct Download */}
          <section className="dl-hero" aria-labelledby="dl-hero-title">
            <h1 id="dl-hero-title">{t('download.heading')}</h1>
            <p className="dl-subtitle">{t('download.subtitle')}</p>

            {recommendedAsset ? (
              <div className="dl-hero-cta">
                <a className="dl-btn dl-btn-primary dl-btn-lg" href={recommendedAsset.url}>
                  <DownloadSimple size={20} weight="bold" />
                  <span>{t('download.downloadFor', { os: osDisplay })}</span>
                </a>
                <p className="dl-hero-note">
                  <span>{t('download.freeNote', { version: RELEASE_TAG })}</span>
                  <span aria-hidden="true">·</span>
                  <a href="#versions">{t('download.otherVersions')}</a>
                </p>
                {consentNote}
              </div>
            ) : (
              <div className="dl-hero-cta">
                <div className="dl-hero-btn-row">
                  <button
                    type="button"
                    className="dl-btn dl-btn-primary dl-btn-lg"
                    onClick={() => navigate('/')}
                  >
                    {t('download.openWeb')}
                  </button>
                  <a className="dl-btn dl-btn-secondary dl-btn-lg" href="#versions">
                    {t('download.otherVersions')}
                  </a>
                </div>
                <p className="dl-hero-note">{t('download.noBuild')}</p>
                {consentNote}
              </div>
            )}
          </section>

          {/* Why Businesses Choose iBooth (2x2 calm grid) */}
          <section className="dl-section" aria-labelledby="dl-features-heading">
            <div className="dl-section-header">
              <h2 id="dl-features-heading">{t('download.featuresTitle')}</h2>
            </div>

            <div className="dl-group dl-benefits-grid">
              {benefits.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="dl-benefit-cell">
                    <span className="dl-feature-icon" aria-hidden="true">
                      <Icon size={22} weight="duotone" />
                    </span>
                    <div className="dl-benefit-text">
                      <h3>{item.title}</h3>
                      <p>{item.desc}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Desktop Version (Apple HIG Inset-Grouped List) */}
          <section id="versions" className="dl-section dl-versions-section" aria-labelledby="dl-versions-heading">
            <div className="dl-section-header">
              <h2 id="dl-versions-heading">{t('download.allDownloads')}</h2>
              <a
                className="dl-text-link"
                href={RELEASE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('download.releaseLink')}
              </a>
            </div>

            <div className="dl-group dl-list">
              {versions.map((ver) => {
                const isDetected = osInfo.os === ver.os && osInfo.arch === ver.arch;
                return (
                  <div
                    key={ver.key}
                    className={`dl-list-row${isDetected ? ' is-detected' : ''}`}
                  >
                    <div className="dl-version-info">
                      <span className="dl-platform-icon" aria-hidden="true">
                        {ver.os === 'mac'
                          ? <Laptop size={20} weight="duotone" />
                          : ver.os === 'linux'
                            ? <LinuxLogo size={20} weight="duotone" />
                            : <Desktop size={20} weight="duotone" />}
                      </span>
                      <div>
                        <h3>{t(ver.labelKey)}</h3>
                        <p>{t(ver.noteKey)} · {ver.size}</p>
                      </div>
                    </div>

                    <a
                      className={`dl-btn ${isDetected ? 'dl-btn-primary' : 'dl-btn-secondary'} dl-btn-sm`}
                      href={ver.url}
                    >
                      <DownloadSimple size={16} weight="bold" />
                      <span>{t('download.downloadBtn')}</span>
                    </a>
                  </div>
                );
              })}
            </div>

            {consentNote}
          </section>

          {/* Web vs Desktop Comparison */}
          <section className="dl-section" aria-labelledby="dl-compare-heading">
            <div className="dl-section-header">
              <h2 id="dl-compare-heading">{t('download.compareTitle')}</h2>
            </div>

            <div className="dl-group dl-compare-grid">
              <div className="dl-compare-col">
                <h3>{t('download.compareWebTitle')}</h3>
                <ul>
                  <li>{t('download.compareWeb1')}</li>
                  <li>{t('download.compareWeb2')}</li>
                  <li>{t('download.compareWeb3')}</li>
                  <li>{t('download.compareWeb4')}</li>
                  <li>{t('download.compareWeb5')}</li>
                  <li>{t('download.compareWeb6')}</li>
                </ul>
              </div>

              <div className="dl-compare-col is-highlight">
                <h3>{t('download.compareDesktopTitle')}</h3>
                <ul>
                  <li>{t('download.compareDesktop1')}</li>
                  <li>{t('download.compareDesktop2')}</li>
                  <li>{t('download.compareDesktop3')}</li>
                  <li>{t('download.compareDesktop4')}</li>
                  <li>{t('download.compareDesktop5')}</li>
                  <li>{t('download.compareDesktop6')}</li>
                </ul>
              </div>
            </div>
          </section>

          </div>

          {/* Full-bleed Hero: Upcoming Kiosk for Business */}
          <section id="kiosk-mode" className="dl-kiosk-promo" aria-labelledby="dl-kiosk-heading">
            <div className="dl-kiosk-top">
              <div className="dl-kiosk-copy">
                <h2 id="dl-kiosk-heading">
                  <span className="dl-kiosk-title-lead">{t('download.kioskTitleLead')}</span>{' '}
                  {t('download.kioskTitle')}
                </h2>
                <p className="dl-kiosk-desc">{t('download.kioskDesc')}</p>

                <div className="dl-kiosk-actions">
                  <a
                    className="dl-btn dl-btn-light"
                    href="https://github.com/anywindo/iBooth-Kiosk"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('download.kioskCtaGithub')}
                  </a>
                </div>
              </div>

              <div className="dl-promo-media">
                <div className="dl-hero-slides">
                  {KIOSK_HERO_IMAGES.map((src, idx) => (
                    <img
                      key={src}
                      src={src}
                      alt={`${t('download.kioskPreviewAlt')} (${idx + 1}/${KIOSK_HERO_IMAGES.length})`}
                      className={`dl-promo-img${idx === heroIndex ? ' is-active' : ''}`}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                    />
                  ))}
                </div>
                {KIOSK_HERO_IMAGES.length > 1 && (
                  <div className="dl-hero-dots" role="tablist" aria-label={t('download.kioskPreviewAlt')}>
                    {KIOSK_HERO_IMAGES.map((_, idx) => (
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
          </section>

          <div className="dl-container">
          {/* Kiosk Version (Unavailable at the moment) */}
          <section className="dl-section" aria-labelledby="dl-kiosk-ver-heading">
            <div className="dl-section-header">
              <h2 id="dl-kiosk-ver-heading">{t('download.kioskVersionTitle')}</h2>
            </div>

            <div className="dl-group dl-list">
              <div className="dl-list-row is-unavailable">
                <div className="dl-version-info">
                  <span className="dl-platform-icon" aria-hidden="true">
                    <Storefront size={20} weight="duotone" />
                  </span>
                  <div>
                    <h3>{t('download.kioskVersionName')}</h3>
                    <p>{t('download.kioskVersionNote')}</p>
                  </div>
                </div>

                <button
                  type="button"
                  className="dl-btn dl-btn-secondary dl-btn-sm"
                  disabled
                >
                  {t('download.kioskUnavailable')}
                </button>
              </div>
            </div>
          </section>

          {/* Desktop vs Kiosk Comparison */}
          <section className="dl-section" aria-labelledby="dl-compare-kiosk-heading">
            <div className="dl-section-header">
              <h2 id="dl-compare-kiosk-heading">{t('download.compareKioskTitle')}</h2>
            </div>

            <div className="dl-group dl-compare-grid">
              <div className="dl-compare-col">
                <h3>{t('download.compareKioskDesktopTitle')}</h3>
                <ul>
                  <li>{t('download.compareKioskDesktop1')}</li>
                  <li>{t('download.compareKioskDesktop2')}</li>
                  <li>{t('download.compareKioskDesktop3')}</li>
                  <li>{t('download.compareKioskDesktop4')}</li>
                  <li>{t('download.compareKioskDesktop5')}</li>
                  <li>{t('download.compareKioskDesktop6')}</li>
                </ul>
              </div>

              <div className="dl-compare-col is-highlight">
                <h3>{t('download.compareKioskKioskTitle')}</h3>
                <ul>
                  <li>{t('download.compareKioskKiosk1')}</li>
                  <li>{t('download.compareKioskKiosk2')}</li>
                  <li>{t('download.compareKioskKiosk3')}</li>
                  <li>{t('download.compareKioskKiosk4')}</li>
                  <li>{t('download.compareKioskKiosk5')}</li>
                  <li>{t('download.compareKioskKiosk6')}</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Simple FAQ (Apple HIG Inset-Grouped Disclosure List) */}
          <section id="help" className="dl-section" aria-labelledby="dl-faq-heading">
            <div className="dl-section-header">
              <h2 id="dl-faq-heading">{t('download.faqTitle')}</h2>
            </div>

            <div className="dl-group dl-accordion">
              <details>
                <summary>{t('download.faqMacSummary')}</summary>
                <div className="dl-details-body">
                  <p>{t('download.faqMacIntro')}</p>
                  <p>{t('download.faqMacSteps')}</p>
                </div>
              </details>

              <details>
                <summary>{t('download.faqReqSummary')}</summary>
                <div className="dl-details-body">
                  <ul>
                    <li>{t('download.faqReq1')}</li>
                    <li>{t('download.faqReq2')}</li>
                    <li>{t('download.faqReq3')}</li>
                    <li>{t('download.faqReq4')}</li>
                  </ul>
                </div>
              </details>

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

              <details>
                <summary>{t('download.faqRelSummary')}</summary>
                <div className="dl-details-body">
                  <p>{t('download.faqRelDesc')}</p>
                  <p>
                    <a
                      className="dl-text-link"
                      href={RELEASES_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t('download.faqRelAll')}
                    </a>
                  </p>
                </div>
              </details>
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
