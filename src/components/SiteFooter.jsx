import React from 'react';
import { useNavigate } from 'react-router-dom';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import { useTranslation } from 'react-i18next';
import { GithubLogo } from '@phosphor-icons/react';
import { legalPath } from '../utils/legalPaths.js';

const REPO_URL = 'https://github.com/anywindo/iBooth';
const RELEASES_URL = 'https://github.com/anywindo/iBooth/releases';

export function SiteFooter({ className = '', variant = 'compact' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const goLegal = (page) => navigate(legalPath(page, i18n.language));

  if (variant === 'rich') {
    return (
      <footer className={`dl-footer-rich${className ? ` ${className}` : ''}`}>
        <div className="dl-footer-rich-inner">
          <div className="dl-footer-brand">
            <span className="dl-footer-brand-name">iBooth</span>
            <p>{t('home.footerDesc')}</p>
            <p className="dl-footer-meta">
              {t('home.footerBadgeOpen')} · {t('home.footerBadgeLicense')}
            </p>
            <div className="dl-footer-socials">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                className="dl-footer-social-btn"
              >
                <GithubLogo size={18} weight="duotone" />
              </a>
            </div>
          </div>

          <div className="dl-footer-col">
            <h3>{t('home.footerColProduct')}</h3>
            <ul>
              <li><button type="button" onClick={(e) => sweepToCatalog(e, navigate)}>{t('home.footerCatalog')}</button></li>
              <li><button type="button" onClick={() => navigate('/templates')}>Templates</button></li>
              <li><button type="button" onClick={() => navigate('/products')}>{t('home.footerProducts')}</button></li>
              <li><button type="button" onClick={() => navigate('/download')}>{t('home.footerDownloads')}</button></li>
              <li><button type="button" onClick={() => navigate('/download#kiosk-mode')}>{t('home.footerKiosk')}</button></li>
              <li><a href="https://dash.ibooth.arwndoprtma.space" target="_blank" rel="noopener noreferrer">{t('home.footerDash')}</a></li>
            </ul>
          </div>

          <div className="dl-footer-col">
            <h3>{t('home.footerColCreator')}</h3>
            <ul>
              <li><button type="button" onClick={() => navigate('/catalog')}>{t('home.footerCreateTemplate')}</button></li>
              <li><button type="button" onClick={() => navigate('/creators')}>Creators</button></li>
              <li><button type="button" onClick={() => navigate('/id/blog')}>Blog</button></li>
              <li><button type="button" onClick={() => navigate('/profile')}>{t('home.footerDashboard')}</button></li>
              <li><button type="button" onClick={() => navigate('/info')}>{t('home.footerInfo')}</button></li>
            </ul>
          </div>

          <div className="dl-footer-col">
            <h3>{t('home.footerColSupport')}</h3>
            <ul>
              <li><a href={REPO_URL} target="_blank" rel="noopener noreferrer">GitHub</a></li>
              <li><a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">{t('download.footerReleases')}</a></li>
              <li><button type="button" onClick={() => goLegal('privacy')}>{t('home.footerPrivacy')}</button></li>
              <li><button type="button" onClick={() => goLegal('terms')}>{t('home.footerTerms')}</button></li>
              <li><button type="button" onClick={() => goLegal('cookies')}>{t('home.footerCookies')}</button></li>
              <li><button type="button" onClick={() => goLegal('security')}>{t('home.footerSecurity')}</button></li>
              <li><button type="button" onClick={() => goLegal('license')}>{t('home.footerLicense')}</button></li>
            </ul>
          </div>
        </div>

        <div className="dl-footer-bottom">
          <span>{t('download.footerCopy')}</span>
          <span>
            {t('home.footerPartOf')}{' '}
            <a href="https://arwndoprtma.space" target="_blank" rel="noopener noreferrer">
              arwndoprtma.space
            </a>
          </span>
        </div>
      </footer>
    );
  }

  return (
    <footer className={`dl-footer${className ? ` ${className}` : ''}`}>
      <p>{t('download.footerCopy')}</p>
      <div className="dl-footer-links">
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
          {t('download.footerReleases')}
        </a>
        <button type="button" onClick={() => goLegal('privacy')}>{t('home.footerPrivacy')}</button>
        <button type="button" onClick={() => goLegal('terms')}>{t('home.footerTerms')}</button>
        <button type="button" onClick={() => goLegal('cookies')}>{t('home.footerCookies')}</button>
        <button type="button" onClick={() => goLegal('security')}>{t('home.footerSecurity')}</button>
        <button type="button" onClick={() => goLegal('license')}>{t('home.footerLicense')}</button>
      </div>
    </footer>
  );
}
