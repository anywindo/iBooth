import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Cube, DownloadSimple, House, Info, SquaresFour } from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { supabase } from '../utils/supabase.js';
import { getCanvasPreset } from '../core/constants.js';
import { TEMPLATE_CATEGORIES, findCategoryBySlug, matchesTemplateCategory } from '../data/templateCategories.js';
import { usePageSeo } from '../hooks/usePageSeo.js';
import { buildUrl } from '../utils/seo.js';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import './DownloadScreen.css';
import './SeoPages.css';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_FIELDS =
  'id, name, description, preset_id, width, height, dpi, slots, frame_image_url, theme, color_style, tags, usage_count, owner_id, created_at, profiles(display_name)';

export default function TemplatesHubScreen() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const isId = location.pathname.startsWith('/id/');

  const matchedCategory = useMemo(() => findCategoryBySlug(slug), [slug]);
  const isDetailMode = Boolean(slug && !matchedCategory);

  const [templates, setTemplates] = useState([]);
  const [detailTemplate, setDetailTemplate] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        if (isDetailMode && slug) {
          let found = null;
          if (UUID_RE.test(slug)) {
            const { data } = await supabase.from('templates').select(SAFE_FIELDS).eq('id', slug).maybeSingle();
            found = data || null;
          } else {
            const shortId = slug.split('-').pop();
            const { data } = await supabase.from('templates').select(SAFE_FIELDS).limit(100);
            if (data) {
              found =
                data.find((item) => item.slug === slug) ||
                data.find((item) => shortId && item.id.replace(/-/g, '').startsWith(shortId)) ||
                null;
            }
          }
          if (active) setDetailTemplate(found);
        }

        const { data: list } = await supabase
          .from('templates')
          .select(SAFE_FIELDS)
          .order('usage_count', { ascending: false })
          .limit(60);

        if (active) {
          setTemplates((list || []).filter((item) => item.name && item.frame_image_url));
        }
      } catch (err) {
        console.warn('Failed to load templates for SEO hub:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug, isDetailMode]);

  const filteredTemplates = useMemo(() => {
    if (!matchedCategory) return templates;
    return templates.filter((item) => matchesTemplateCategory(item, matchedCategory));
  }, [templates, matchedCategory]);

  const relatedTemplates = useMemo(() => {
    if (!detailTemplate) return [];
    return templates
      .filter((item) => item.id !== detailTemplate.id && (item.theme === detailTemplate.theme || item.preset_id === detailTemplate.preset_id))
      .slice(0, 4);
  }, [templates, detailTemplate]);

  const seoConfig = useMemo(() => {
    const basePath = isId ? '/id/template' : '/templates';
    if (matchedCategory) {
      const copy = isId ? matchedCategory.id : matchedCategory.en;
      const catPath = `${basePath}/${isId ? matchedCategory.idSlug : matchedCategory.slug}`;
      return {
        lang: isId ? 'id' : 'en',
        title: copy.title,
        description: copy.description,
        canonical: buildUrl(catPath),
        alternates: [
          { hrefLang: 'en', href: buildUrl(`/templates/${matchedCategory.slug}`) },
          { hrefLang: 'id', href: buildUrl(`/id/template/${matchedCategory.idSlug}`) },
          { hrefLang: 'x-default', href: buildUrl(`/templates/${matchedCategory.slug}`) }
        ],
        jsonLd: [
          {
            '@type': 'CollectionPage',
            name: copy.name,
            description: copy.description,
            url: buildUrl(catPath)
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'iBooth', item: buildUrl('/') },
              { '@type': 'ListItem', position: 2, name: isId ? 'Template' : 'Templates', item: buildUrl(basePath) },
              { '@type': 'ListItem', position: 3, name: copy.name, item: buildUrl(catPath) }
            ]
          },
          ...(copy.faqs?.length
            ? [
                {
                  '@type': 'FAQPage',
                  mainEntity: copy.faqs.map((f) => ({
                    '@type': 'Question',
                    name: f.q,
                    acceptedAnswer: { '@type': 'Answer', text: f.a }
                  }))
                }
              ]
            : [])
        ]
      };
    }

    if (isDetailMode) {
      const name = detailTemplate?.name || 'Photobooth Template';
      const detailPath = `${basePath}/${slug}`;
      return {
        lang: isId ? 'id' : 'en',
        title: `${name} – iBooth`,
        description:
          detailTemplate?.description ||
          (isId
            ? `Gunakan template ${name} gratis di iBooth Photobooth Online atau Desktop.`
            : `Use the ${name} photo booth template for free in iBooth Online or Desktop.`),
        canonical: buildUrl(detailPath),
        ogImage: detailTemplate?.frame_image_url,
        robots: detailTemplate || loading ? 'index, follow' : 'noindex, nofollow',
        jsonLd: detailTemplate
          ? [
              {
                '@type': 'CreativeWork',
                name: detailTemplate.name,
                description: detailTemplate.description || `${detailTemplate.name} photo booth template`,
                image: detailTemplate.frame_image_url,
                isAccessibleForFree: true,
                creator: detailTemplate.profiles?.display_name
                  ? { '@type': 'Person', name: detailTemplate.profiles.display_name }
                  : undefined
              }
            ]
          : undefined
      };
    }

    return {
      lang: isId ? 'id' : 'en',
      title: isId ? 'Template Photobooth – iBooth' : 'Photo Booth Templates – iBooth',
      description: isId
        ? 'Jelajahi koleksi template photobooth 2x6 dan 4R gratis tanpa watermark untuk wedding, ulang tahun, wisuda, dan acara.'
        : 'Browse free watermark-free 2x6 strip and 4R photo booth templates for weddings, birthdays, graduations, and events.',
      canonical: buildUrl(basePath),
      alternates: [
        { hrefLang: 'en', href: buildUrl('/templates') },
        { hrefLang: 'id', href: buildUrl('/id/template') },
        { hrefLang: 'x-default', href: buildUrl('/templates') }
      ]
    };
  }, [isId, matchedCategory, isDetailMode, detailTemplate, slug, loading]);

  usePageSeo(seoConfig);

  const menu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: 'Home', icon: House, active: false, onClick: () => navigate('/') },
        { label: 'Products', icon: Cube, active: false, onClick: () => navigate('/products') },
        { label: 'Catalog', icon: SquaresFour, active: true, featured: true, onClick: (e) => sweepToCatalog(e, navigate) },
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

  const basePath = isId ? '/id/template' : '/templates';
  const catCopy = matchedCategory ? (isId ? matchedCategory.id : matchedCategory.en) : null;
  const preset = detailTemplate ? getCanvasPreset(detailTemplate.preset_id) : null;

  return (
    <AppShell title="Templates" hideAuthButton menu={menu}>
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
                <button type="button" onClick={() => navigate(basePath)}>{isId ? 'Template' : 'Templates'}</button>
                {matchedCategory && (
                  <>
                    <span>/</span>
                    <span>{catCopy.name}</span>
                  </>
                )}
                {isDetailMode && detailTemplate && (
                  <>
                    <span>/</span>
                    <span>{detailTemplate.name}</span>
                  </>
                )}
              </div>

              {isDetailMode ? (
                loading ? (
                  <section className="dl-hero">
                    <h1>{isId ? 'Memuat template...' : 'Loading template...'}</h1>
                  </section>
                ) : detailTemplate ? (
                  <>
                    <section className="dl-section">
                      <div className="seo-tpl-detail">
                        <div className="seo-tpl-thumb">
                          <img src={detailTemplate.frame_image_url} alt={detailTemplate.name} />
                        </div>
                        <div>
                          <h1>{detailTemplate.name}</h1>
                          <p className="dl-subtitle">
                            {detailTemplate.description ||
                              (isId
                                ? 'Template photobooth gratis tanpa watermark siap pakai di browser maupun desktop.'
                                : 'Free watermark-free photo booth template ready for browser and desktop capture.')}
                          </p>
                          <div className="seo-spec-list">
                            <div className="seo-spec-item">
                              <span className="seo-spec-label">{isId ? 'Format' : 'Format'}</span>
                              <strong>{preset?.name || detailTemplate.preset_id}</strong>
                            </div>
                            <div className="seo-spec-item">
                              <span className="seo-spec-label">{isId ? 'Resolusi' : 'Resolution'}</span>
                              <strong>{detailTemplate.width} × {detailTemplate.height} px ({detailTemplate.dpi || 300} DPI)</strong>
                            </div>
                            <div className="seo-spec-item">
                              <span className="seo-spec-label">{isId ? 'Jumlah Foto' : 'Photo Slots'}</span>
                              <strong>{Array.isArray(detailTemplate.slots) ? detailTemplate.slots.length : 0}</strong>
                            </div>
                            <div className="seo-spec-item">
                              <span className="seo-spec-label">{isId ? 'Kreator' : 'Creator'}</span>
                              {detailTemplate.owner_id ? (
                                <button
                                  type="button"
                                  className="dl-link-inline"
                                  onClick={() => navigate(`/creators/${detailTemplate.owner_id}`)}
                                >
                                  {detailTemplate.profiles?.display_name || 'iBooth Creator'}
                                </button>
                              ) : (
                                <strong>iBooth</strong>
                              )}
                            </div>
                          </div>
                          <div className="seo-cta-row" style={{ justifyContent: 'flex-start' }}>
                            <button
                              type="button"
                              className="dl-btn dl-btn-primary"
                              onClick={() => navigate(`/booth/${detailTemplate.id}`)}
                            >
                              <span>{isId ? 'Pakai Template di Booth' : 'Use This Template in Booth'}</span>
                              <ArrowRight size={15} weight="bold" aria-hidden="true" />
                            </button>
                            <button type="button" className="dl-btn dl-btn-secondary" onClick={() => navigate(basePath)}>
                              {isId ? 'Lihat Semua Template' : 'Browse All Templates'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </section>

                    {relatedTemplates.length > 0 && (
                      <section className="dl-section">
                        <div className="dl-section-header">
                          <h2>{isId ? 'Template Terkait' : 'Related Templates'}</h2>
                        </div>
                        <div className="seo-card-grid">
                          {relatedTemplates.map((tpl) => (
                            <article key={tpl.id} className="seo-tpl-card">
                              <div className="seo-tpl-thumb">
                                <img src={tpl.frame_image_url} alt={tpl.name} loading="lazy" />
                              </div>
                              <strong>{tpl.name}</strong>
                              <span className="seo-tpl-meta">
                                {tpl.theme || 'General'} · {Array.isArray(tpl.slots) ? tpl.slots.length : 0} slots
                              </span>
                              <button
                                type="button"
                                className="dl-btn dl-btn-secondary dl-btn-sm"
                                onClick={() => navigate(`${basePath}/${tpl.slug || tpl.id}`)}
                              >
                                {isId ? 'Detail' : 'View'}
                              </button>
                            </article>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                ) : (
                  <section className="dl-hero">
                    <h1>{isId ? 'Template tidak ditemukan' : 'Template not found'}</h1>
                    <div className="seo-cta-row">
                      <button type="button" className="dl-btn dl-btn-primary" onClick={() => navigate(basePath)}>
                        {isId ? 'Kembali ke Katalog' : 'Back to Templates'}
                      </button>
                    </div>
                  </section>
                )
              ) : (
                <>
                  <section className="dl-hero">
                    <h1>
                      {matchedCategory
                        ? catCopy.name
                        : isId
                          ? 'Template & Frame Photobooth Gratis'
                          : 'Free Photo Booth Strip Templates'}
                    </h1>
                    <p className="dl-subtitle">
                      {matchedCategory
                        ? catCopy.intro
                        : isId
                          ? 'Pilih kategori template 2x6 atau 4R siap pakai tanpa watermark. Langsung foto di browser atau cetak otomatis di iBooth Desktop.'
                          : 'Browse free 300 DPI 2x6 strip and 4R templates. Launch instantly in your webcam booth or print natively with iBooth Desktop.'}
                    </p>
                    <div className="seo-cta-row">
                      <button type="button" className="dl-btn dl-btn-primary" onClick={() => navigate('/booth')}>
                        <span>{isId ? 'Buka Photobooth Online' : 'Launch Online Booth'}</span>
                        <ArrowRight size={15} weight="bold" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="dl-btn dl-btn-secondary"
                        onClick={() => navigate(isId ? '/id/download' : '/download')}
                      >
                        {isId ? 'Download Desktop App' : 'Download Desktop App'}
                      </button>
                    </div>
                  </section>

                  <section className="dl-section">
                    <div className="dl-section-header">
                      <h2>{isId ? 'Kategori Template' : 'Template Categories'}</h2>
                    </div>
                    <div className="seo-card-grid">
                      {TEMPLATE_CATEGORIES.map((cat) => {
                        const c = isId ? cat.id : cat.en;
                        const target = `${basePath}/${isId ? cat.idSlug : cat.slug}`;
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            className="seo-cat-card"
                            onClick={() => navigate(target)}
                          >
                            <strong>{c.name}</strong>
                            <span className="seo-tpl-meta">{c.description}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="dl-section">
                    <div className="dl-section-header">
                      <h2>
                        {matchedCategory
                          ? `${catCopy.name} (${filteredTemplates.length})`
                          : isId
                            ? 'Template Populer'
                            : 'Popular Templates'}
                      </h2>
                    </div>
                    {loading ? (
                      <p className="seo-tpl-meta">{isId ? 'Memuat template...' : 'Loading templates...'}</p>
                    ) : filteredTemplates.length === 0 ? (
                      <p className="seo-tpl-meta">
                        {isId
                          ? 'Belum ada template di kategori ini. Buka katalog interaktif atau buat desain Anda di Editor.'
                          : 'No templates matched this filter yet. Open the interactive catalog or create one in the Editor.'}
                      </p>
                    ) : (
                      <div className="seo-card-grid">
                        {filteredTemplates.slice(0, 24).map((tpl) => (
                          <article key={tpl.id} className="seo-tpl-card">
                            <div className="seo-tpl-thumb">
                              <img src={tpl.frame_image_url} alt={tpl.name} loading="lazy" />
                            </div>
                            <strong>{tpl.name}</strong>
                            <span className="seo-tpl-meta">
                              {tpl.theme || 'General'} · {Array.isArray(tpl.slots) ? tpl.slots.length : 0} slots
                            </span>
                            <div className="seo-cta-row" style={{ justifyContent: 'flex-start', marginTop: 'auto' }}>
                              <button
                                type="button"
                                className="dl-btn dl-btn-primary dl-btn-sm"
                                onClick={() => navigate(`/booth/${tpl.id}`)}
                              >
                                {isId ? 'Pakai' : 'Use'}
                              </button>
                              <button
                                type="button"
                                className="dl-btn dl-btn-secondary dl-btn-sm"
                                onClick={() => navigate(`${basePath}/${tpl.slug || tpl.id}`)}
                              >
                                {isId ? 'Detail' : 'Details'}
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  {catCopy?.faqs?.length > 0 && (
                    <section className="dl-section">
                      <div className="dl-section-header">
                        <h2>FAQ</h2>
                      </div>
                      <div className="dl-group dl-faq-list">
                        {catCopy.faqs.map((faq) => (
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
