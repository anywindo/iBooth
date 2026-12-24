import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Cube, DownloadSimple, House, Info, SquaresFour } from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { SEO_LANDING_PAGES } from '../data/seoPages.js';
import { usePageSeo } from '../hooks/usePageSeo.js';
import { buildUrl } from '../utils/seo.js';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import './DownloadScreen.css';
import './SeoPages.css';

export default function SeoLandingScreen() {
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const normalizedPath = location.pathname !== '/' ? location.pathname.replace(/\/+$/, '') : '/';
  const page = SEO_LANDING_PAGES[normalizedPath] || SEO_LANDING_PAGES['/features/online-photobooth'];

  const seoConfig = useMemo(() => {
    const jsonLd = [
      {
        '@type': 'BreadcrumbList',
        itemListElement: page.breadcrumbs.map((crumb, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: crumb.label,
          item: buildUrl(crumb.path)
        }))
      }
    ];

    if (page.faqs?.length) {
      jsonLd.push({
        '@type': 'FAQPage',
        mainEntity: page.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a }
        }))
      });
    }

    return {
      lang: page.lang,
      title: page.title,
      description: page.description,
      keywords: page.keywords,
      canonical: buildUrl(normalizedPath),
      alternates: page.alternates?.map((alt) => ({ hrefLang: alt.hrefLang, href: buildUrl(alt.href) })) || [],
      jsonLd
    };
  }, [page, normalizedPath]);

  usePageSeo(seoConfig);

  const menu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: 'Home', icon: House, active: false, onClick: () => navigate('/') },
        { label: 'Products', icon: Cube, active: true, onClick: () => navigate('/products') },
        { label: 'Catalog', icon: SquaresFour, active: false, featured: true, onClick: (e) => sweepToCatalog(e, navigate) },
        { label: 'Downloads', icon: DownloadSimple, active: false, onClick: () => navigate('/download') },
        { label: 'Info', icon: Info, active: false, onClick: () => navigate('/info') }
      ].map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className={`dl-top-nav-btn${item.active ? ' is-active' : ''}${item.featured ? ' is-featured' : ''}`}
          >
            <Icon size={item.featured ? 20 : 19} weight={item.featured || item.active ? 'fill' : 'regular'} aria-hidden="true" />
            <span className="dl-top-nav-label">{item.label}</span>
            {item.featured && <ArrowUpRight size={13} weight="bold" className="dl-top-nav-launch" aria-hidden="true" />}
          </button>
        );
      })}
    </nav>
  );

  return (
    <AppShell title={page.title} hideAuthButton menu={menu}>
      <div className="dl-page">
        <InteractiveDots />
        <div className="dl-scroll">
          <motion.div
            className="dl-page-transition"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reduceMotion ? 0.12 : 0.22 } }}
          >
            <div className="dl-container">
              <div className="seo-breadcrumbs">
                {page.breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.path}>
                    {idx > 0 && <span>/</span>}
                    {idx < page.breadcrumbs.length - 1 ? (
                      <button type="button" onClick={() => navigate(crumb.path)}>{crumb.label}</button>
                    ) : (
                      <span>{crumb.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </div>

              <section className="dl-hero">
                <h1>{page.heading}</h1>
                <p className="dl-subtitle">{page.subtitle}</p>
                <div className="seo-tldr">
                  <strong>TL;DR</strong>
                  <span>{page.tldr}</span>
                </div>
                <div className="seo-cta-row">
                  {page.ctas.map((cta) => (
                    <button
                      key={cta.path}
                      type="button"
                      className={`dl-btn ${cta.primary ? 'dl-btn-primary' : 'dl-btn-secondary'}`}
                      onClick={() => navigate(cta.path)}
                    >
                      <span>{cta.label}</span>
                      {cta.primary && <ArrowRight size={15} weight="bold" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              </section>

              <section className="dl-section">
                <div className="seo-card-grid">
                  {page.highlights.map((item) => (
                    <article key={item.title} className="seo-cat-card">
                      <h3>{item.title}</h3>
                      <p className="seo-tpl-meta">{item.desc}</p>
                    </article>
                  ))}
                </div>
              </section>

              {page.specsTable && (
                <section className="dl-section">
                  <div className="seo-table-wrap">
                    <table className="seo-table">
                      <thead>
                        <tr>
                          {page.specsTable.headers.map((header) => (
                            <th key={header}>{header}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {page.specsTable.rows.map((row, idx) => (
                          <tr key={idx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {page.faqs?.length > 0 && (
                <section className="dl-section">
                  <div className="dl-section-header">
                    <h2>FAQ</h2>
                  </div>
                  <div className="dl-group dl-faq-list">
                    {page.faqs.map((faq) => (
                      <details key={faq.q} className="dl-faq-item">
                        <summary>{faq.q}</summary>
                        <div className="dl-faq-body">
                          <p>{faq.a}</p>
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <SiteFooter variant="rich" />
          </motion.div>
        </div>
      </div>
    </AppShell>
  );
}
