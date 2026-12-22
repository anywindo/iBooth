import React from 'react';
import { useTranslation } from 'react-i18next';

const REPO_URL = 'https://github.com/anywindo/iBooth';
const RELEASES_URL = 'https://github.com/anywindo/iBooth/releases';

export function SiteFooter({ className = '' }) {
  const { t } = useTranslation();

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
      </div>
    </footer>
  );
}
