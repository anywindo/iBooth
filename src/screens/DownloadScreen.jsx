import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import kioskPreview from '../assets/example.jpg';
import {
  DownloadSimple,
  Desktop,
  Laptop,
  Sparkle,
  Printer,
  Palette,
  SquaresFour,
  Storefront
} from '@phosphor-icons/react';
import './DownloadScreen.css';

const RELEASE_TAG = 'v0.0.4';
const RELEASE_URL = `https://github.com/anywindo/iBooth/releases/tag/${RELEASE_TAG}`;
const RELEASES_URL = 'https://github.com/anywindo/iBooth/releases';

const DOWNLOAD_ASSETS = {
  mac: {
    arm64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.0.4/iBooth-0.0.4-mac-arm64.dmg',
      labelKey: 'download.verMacSilicon',
      noteKey: 'download.verMacSiliconNote',
      size: '171 MB'
    },
    x64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.0.4/iBooth-0.0.4-mac-x64.dmg',
      labelKey: 'download.verMacIntel',
      noteKey: 'download.verMacIntelNote',
      size: '177 MB'
    }
  },
  windows: {
    x64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.0.4/iBooth-0.0.4-win-x64.exe',
      labelKey: 'download.verWin64',
      noteKey: 'download.verWin64Note',
      size: '~155 MB'
    },
    arm64: {
      url: 'https://github.com/anywindo/iBooth/releases/download/v0.0.4/iBooth-0.0.4-win-arm64.exe',
      labelKey: 'download.verWinArm',
      noteKey: 'download.verWinArmNote',
      size: '150 MB'
    }
  }
};

export default function DownloadScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [osInfo, setOsInfo] = useState({ os: 'unknown', arch: 'unknown' });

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
        : '';

  const versions = [
    { key: 'mac-arm64', os: 'mac', arch: 'arm64', ...DOWNLOAD_ASSETS.mac.arm64 },
    { key: 'mac-x64', os: 'mac', arch: 'x64', ...DOWNLOAD_ASSETS.mac.x64 },
    { key: 'win-x64', os: 'windows', arch: 'x64', ...DOWNLOAD_ASSETS.windows.x64 },
    { key: 'win-arm64', os: 'windows', arch: 'arm64', ...DOWNLOAD_ASSETS.windows.arm64 }
  ];

  const benefits = [
    { icon: Printer, title: t('download.feat1Title'), desc: t('download.feat1Desc') },
    { icon: Sparkle, title: t('download.feat2Title'), desc: t('download.feat2Desc') },
    { icon: Palette, title: t('download.feat3Title'), desc: t('download.feat3Desc') },
    { icon: SquaresFour, title: t('download.feat4Title'), desc: t('download.feat4Desc') }
  ];

  return (
    <AppShell title={t('download.title')} menu={<div style={{ display: 'flex', gap: '8px' }} />}>
      <div className="dl-page">
        <InteractiveDots />

        <div className="dl-scroll">
          <div className="dl-container">
          {/* Hero + Direct Download */}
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
              </div>
            )}
          </section>

          {/* Centerpiece Promo: Upcoming Kiosk for Business */}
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
                    href="https://github.com/anywindo/iBooth"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('download.kioskCtaGithub')}
                  </a>
                </div>
              </div>

              <div className="dl-promo-media">
                <img
                  src={kioskPreview}
                  alt={t('download.kioskPreviewAlt')}
                  className="dl-promo-img"
                />
              </div>
            </div>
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
                        {ver.os === 'mac' ? <Laptop size={20} weight="duotone" /> : <Desktop size={20} weight="duotone" />}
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
          </section>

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

          <footer className="dl-footer">
            <p>{t('download.footerCopy')}</p>
            <div className="dl-footer-links">
              <a href="https://ibooth.arwndoprtma.space/" target="_blank" rel="noopener noreferrer">
                {t('download.footerWeb')}
              </a>
              <a href="https://github.com/anywindo/iBooth" target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
                {t('download.footerReleases')}
              </a>
            </div>
          </footer>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
