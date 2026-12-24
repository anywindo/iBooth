import React, { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Cube, DownloadSimple, House, Info, SquaresFour } from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { BLOG_POSTS, findBlogPost } from '../data/blogPosts.js';
import { usePageSeo } from '../hooks/usePageSeo.js';
import { buildUrl } from '../utils/seo.js';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import './DownloadScreen.css';
import './SeoPages.css';

export default function BlogScreen() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const isId = location.pathname.startsWith('/id/');
  const lang = isId ? 'id' : 'en';
  const basePath = isId ? '/id/blog' : '/blog';

  const post = useMemo(() => (slug ? findBlogPost(slug, lang) || findBlogPost(slug) : null), [slug, lang]);
  const langPosts = useMemo(() => BLOG_POSTS.filter((p) => p.lang === lang), [lang]);

  const seoConfig = useMemo(() => {
    if (post) {
      const postPath = `${post.lang === 'id' ? '/id/blog' : '/blog'}/${post.slug}`;
      return {
        lang: post.lang,
        title: post.title,
        description: post.description,
        keywords: post.keywords,
        ogType: 'article',
        canonical: buildUrl(postPath),
        jsonLd: [
          {
            '@type': 'BlogPosting',
            headline: post.heading,
            description: post.description,
            datePublished: post.publishedAt,
            dateModified: post.updatedAt,
            inLanguage: post.lang,
            author: { '@type': 'Organization', name: 'iBooth' }
          },
          ...(post.faqs?.length
            ? [
                {
                  '@type': 'FAQPage',
                  mainEntity: post.faqs.map((faq) => ({
                    '@type': 'Question',
                    name: faq.q,
                    acceptedAnswer: { '@type': 'Answer', text: faq.a }
                  }))
                }
              ]
            : [])
        ]
      };
    }

    return {
      lang,
      title: isId ? 'Blog & Panduan Photobooth – iBooth' : 'Photo Booth Guides & Blog – iBooth',
      description: isId
        ? 'Panduan ukuran template, setup printer Windows/macOS/Linux, dan tips bisnis photobooth dari iBooth.'
        : 'Practical guides on photo booth strip dimensions, open-source desktop setup, and event workflows.',
      canonical: buildUrl(basePath),
      alternates: [
        { hrefLang: 'en', href: buildUrl('/blog') },
        { hrefLang: 'id', href: buildUrl('/id/blog') },
        { hrefLang: 'x-default', href: buildUrl('/blog') }
      ]
    };
  }, [post, lang, isId, basePath]);

  usePageSeo(seoConfig);

  const menu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: 'Home', icon: House, active: false, onClick: () => navigate('/') },
        { label: 'Products', icon: Cube, active: false, onClick: () => navigate('/products') },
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
            <Icon size={item.featured ? 20 : 19} weight={item.featured ? 'fill' : 'regular'} aria-hidden="true" />
            <span className="dl-top-nav-label">{item.label}</span>
            {item.featured && <ArrowUpRight size={13} weight="bold" className="dl-top-nav-launch" aria-hidden="true" />}
          </button>
        );
      })}
    </nav>
  );

  return (
    <AppShell title="Blog" hideAuthButton menu={menu}>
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
                <button type="button" onClick={() => navigate(isId ? '/id' : '/')}>iBooth</button>
                <span>/</span>
                <button type="button" onClick={() => navigate(basePath)}>Blog</button>
                {post && (
                  <>
                    <span>/</span>
                    <span>{post.heading}</span>
                  </>
                )}
              </div>

              {post ? (
                <article className="dl-section">
                  <header className="dl-hero" style={{ textAlign: 'left', marginBottom: '1.5rem' }}>
                    <h1>{post.heading}</h1>
                    <p className="seo-tpl-meta">
                      {post.updatedAt} · {post.readingMinutes} min read
                    </p>
                    <div className="seo-tldr" style={{ margin: '1rem 0 0', maxWidth: 'none' }}>
                      <strong>TL;DR</strong>
                      <span>{post.tldr}</span>
                    </div>
                  </header>

                  {post.sections.map((section) => (
                    <section key={section.heading} className="seo-article-section">
                      <h2>{section.heading}</h2>
                      {section.paragraphs?.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                      {section.bullets && (
                        <ul>
                          {section.bullets.map((b) => (
                            <li key={b}>{b}</li>
                          ))}
                        </ul>
                      )}
                      {section.table && (
                        <div className="seo-table-wrap">
                          <table className="seo-table">
                            <thead>
                              <tr>
                                {section.table.headers.map((h) => (
                                  <th key={h}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {section.table.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {row.map((cell, cIdx) => (
                                    <td key={cIdx}>{cell}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  ))}

                  {post.faqs?.length > 0 && (
                    <section className="dl-section">
                      <h2>FAQ</h2>
                      <div className="dl-group dl-faq-list">
                        {post.faqs.map((faq) => (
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

                  <div className="seo-eeat-box">
                    <strong>iBooth Open-Source Project</strong>
                    <p style={{ margin: '0.35rem 0 0' }}>
                      Built and maintained openly on{' '}
                      <a href="https://github.com/anywindo/iBooth" target="_blank" rel="noopener noreferrer">
                        github.com/anywindo/iBooth
                      </a>{' '}
                      (AGPL-3.0). Available on Web, Windows, macOS, and Linux.
                    </p>
                  </div>

                  {post.relatedLinks?.length > 0 && (
                    <div className="seo-cta-row" style={{ justifyContent: 'flex-start', marginTop: '1.5rem' }}>
                      {post.relatedLinks.map((link) => (
                        <button
                          key={link.path}
                          type="button"
                          className="dl-btn dl-btn-secondary"
                          onClick={() => navigate(link.path)}
                        >
                          <span>{link.label}</span>
                          <ArrowRight size={14} weight="bold" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ) : (
                <>
                  <section className="dl-hero">
                    <h1>{isId ? 'Panduan & Artikel Photobooth' : 'Photo Booth Guides & Articles'}</h1>
                    <p className="dl-subtitle">
                      {isId
                        ? 'Panduan praktis ukuran template, setup printer Windows/macOS/Linux, dan bisnis photobooth.'
                        : 'Practical guides on 300 DPI strip dimensions, open-source desktop setup, and event workflows.'}
                    </p>
                    <div className="seo-cta-row">
                      <button
                        type="button"
                        className="dl-btn dl-btn-secondary"
                        onClick={() => navigate(isId ? '/blog' : '/id/blog')}
                      >
                        {isId ? 'Switch to English Guides' : 'Lihat Panduan Bahasa Indonesia'}
                      </button>
                    </div>
                  </section>

                  <section className="dl-section">
                    <div className="seo-card-grid">
                      {langPosts.map((item) => (
                        <article key={item.slug} className="seo-blog-card">
                          <span className="seo-tpl-meta">{item.updatedAt} · {item.readingMinutes} min</span>
                          <h3>{item.heading}</h3>
                          <p className="seo-tpl-meta">{item.description}</p>
                          <button
                            type="button"
                            className="dl-btn dl-btn-primary dl-btn-sm"
                            style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                            onClick={() => navigate(`${basePath}/${item.slug}`)}
                          >
                            <span>{isId ? 'Baca' : 'Read'}</span>
                            <ArrowRight size={14} weight="bold" aria-hidden="true" />
                          </button>
                        </article>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </div>
            <SiteFooter variant="rich" />
          </motion.div>
        </div>
      </div>
    </AppShell>
  );
}
