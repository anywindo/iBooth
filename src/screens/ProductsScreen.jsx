import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, Desktop, Storefront, ChartLineUp } from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import './DownloadScreen.css';

export default function ProductsScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const productsMenu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: t('landingNav.home'), active: false, onClick: () => navigate('/') },
        { label: t('landingNav.products'), active: true, onClick: () => navigate('/products') },
        { label: t('landingNav.catalog'), active: false, onClick: () => navigate('/catalog') },
        { label: t('landingNav.downloads'), active: false, onClick: () => navigate('/download') },
        { label: t('landingNav.info'), active: false, onClick: () => navigate('/info') }
      ].map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={item.onClick}
          className={`dl-top-nav-btn${item.active ? ' is-active' : ''}`}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );

  const products = [
    {
      id: 'web',
      icon: Globe,
      title: t('products.webTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      tagline: t('products.webTagline'),
      usage: t('products.webUsage'),
      features: [t('products.webF1'), t('products.webF2'), t('products.webF3'), t('products.webF4')],
      ctaLabel: t('products.webCta'),
      onCta: () => navigate('/catalog')
    },
    {
      id: 'desktop',
      icon: Desktop,
      title: t('products.desktopTitle'),
      status: t('products.statusAvailable'),
      isUpcoming: false,
      tagline: t('products.desktopTagline'),
      usage: t('products.desktopUsage'),
      features: [t('products.desktopF1'), t('products.desktopF2'), t('products.desktopF3'), t('products.desktopF4')],
      ctaLabel: t('products.desktopCta'),
      onCta: () => navigate('/download')
    },
    {
      id: 'kiosk',
      icon: Storefront,
      title: t('products.kioskTitle'),
      status: t('products.statusUpcoming'),
      isUpcoming: true,
      tagline: t('products.kioskTagline'),
      usage: t('products.kioskUsage'),
      features: [t('products.kioskF1'), t('products.kioskF2'), t('products.kioskF3'), t('products.kioskF4')],
      ctaLabel: t('products.kioskCta'),
      onCta: () => navigate('/download#kiosk-mode')
    },
    {
      id: 'dashboard',
      icon: ChartLineUp,
      title: t('products.dashTitle'),
      status: t('products.statusUpcoming'),
      isUpcoming: true,
      tagline: t('products.dashTagline'),
      usage: t('products.dashUsage'),
      features: [t('products.dashF1'), t('products.dashF2'), t('products.dashF3'), t('products.dashF4')],
      ctaLabel: null,
      onCta: null
    }
  ];

  return (
    <AppShell title={t('products.title')} hideAuthButton menu={productsMenu}>
      <div className="dl-page">
        <InteractiveDots />

        <div className="dl-scroll">
          <div className="dl-container">
            <section className="dl-hero" aria-labelledby="products-hero-title">
              <h1 id="products-hero-title">{t('products.heading')}</h1>
              <p className="dl-subtitle">{t('products.subtitle')}</p>
            </section>

            {/* Detailed Product Breakdown */}
            <section className="dl-section" aria-label={t('products.heading')}>
              <div className="dl-group dl-list">
                {products.map((prod) => {
                  const Icon = prod.icon;
                  return (
                    <article key={prod.id} className="dl-prod-row">
                      <div className="dl-prod-head">
                        <div className="dl-version-info">
                          <span className="dl-platform-icon" aria-hidden="true">
                            <Icon size={22} weight="duotone" />
                          </span>
                          <div>
                            <div className="dl-prod-title-line">
                              <h2>{prod.title}</h2>
                              <span className={`dl-prod-status${prod.isUpcoming ? ' is-upcoming' : ''}`}>
                                {prod.status}
                              </span>
                            </div>
                            <p className="dl-prod-tagline">{prod.tagline}</p>
                          </div>
                        </div>

                        {prod.ctaLabel && (
                          <button
                            type="button"
                            className={`dl-btn ${prod.isUpcoming ? 'dl-btn-secondary' : 'dl-btn-primary'} dl-btn-sm`}
                            onClick={prod.onCta}
                          >
                            {prod.ctaLabel}
                          </button>
                        )}
                      </div>

                      <p className="dl-prod-usage">{prod.usage}</p>

                      <ul className="dl-prod-features">
                        {prod.features.map((feat) => (
                          <li key={feat}>{feat}</li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
          <SiteFooter className="dl-info-footer" />
        </div>
      </div>
    </AppShell>
  );
}
