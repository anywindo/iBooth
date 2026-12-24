import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Cube, DownloadSimple, House, Info, SquaresFour } from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { supabase } from '../utils/supabase.js';
import { usePageSeo } from '../hooks/usePageSeo.js';
import { buildUrl } from '../utils/seo.js';
import { sweepToCatalog } from '../utils/sweepToCatalog.js';
import './DownloadScreen.css';
import './SeoPages.css';

export default function CreatorsScreen() {
  const { creatorKey } = useParams();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const { data } = await supabase
          .from('templates')
          .select('id, name, preset_id, slots, frame_image_url, theme, usage_count, owner_id, profiles(id, display_name)')
          .order('usage_count', { ascending: false })
          .limit(200);

        if (active) {
          setTemplates((data || []).filter((t) => t.name && t.frame_image_url && t.owner_id));
        }
      } catch (err) {
        console.warn('Failed to load creators:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const creators = useMemo(() => {
    const map = new Map();
    templates.forEach((tpl) => {
      const existing = map.get(tpl.owner_id) || {
        id: tpl.owner_id,
        name: tpl.profiles?.display_name || 'iBooth Creator',
        templates: [],
        totalUses: 0
      };
      existing.templates.push(tpl);
      existing.totalUses += tpl.usage_count || 0;
      map.set(tpl.owner_id, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.totalUses - a.totalUses);
  }, [templates]);

  const activeCreator = useMemo(() => {
    if (!creatorKey) return null;
    return creators.find((c) => c.id === creatorKey || c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === creatorKey.toLowerCase()) || null;
  }, [creators, creatorKey]);

  const seoConfig = useMemo(() => {
    if (creatorKey) {
      const name = activeCreator?.name || 'Creator';
      return {
        lang: 'en',
        title: `${name} – iBooth`,
        description: `Browse photo booth templates published by ${name} on iBooth.`,
        canonical: buildUrl(`/creators/${creatorKey}`),
        robots: activeCreator || loading ? 'index, follow' : 'noindex, nofollow'
      };
    }
    return {
      lang: 'en',
      title: 'Creators – iBooth',
      description: 'Discover community designers and their free 2x6 and 4R photo booth templates on iBooth.',
      canonical: buildUrl('/creators')
    };
  }, [creatorKey, activeCreator, loading]);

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
    <AppShell title="Creators" hideAuthButton menu={menu}>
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
                <button type="button" onClick={() => navigate('/')}>iBooth</button>
                <span>/</span>
                <button type="button" onClick={() => navigate('/creators')}>Creators</button>
                {activeCreator && (
                  <>
                    <span>/</span>
                    <span>{activeCreator.name}</span>
                  </>
                )}
              </div>

              {creatorKey ? (
                loading ? (
                  <section className="dl-hero">
                    <h1>Loading creator...</h1>
                  </section>
                ) : activeCreator ? (
                  <>
                    <section className="dl-hero">
                      <h1>{activeCreator.name}</h1>
                      <p className="dl-subtitle">
                        {activeCreator.templates.length} published templates · {activeCreator.totalUses} total booth sessions
                      </p>
                    </section>
                    <section className="dl-section">
                      <div className="seo-card-grid">
                        {activeCreator.templates.map((tpl) => (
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
                                Use
                              </button>
                              <button
                                type="button"
                                className="dl-btn dl-btn-secondary dl-btn-sm"
                                onClick={() => navigate(`/templates/${tpl.id}`)}
                              >
                                Details
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  </>
                ) : (
                  <section className="dl-hero">
                    <h1>Creator not found</h1>
                    <div className="seo-cta-row">
                      <button type="button" className="dl-btn dl-btn-primary" onClick={() => navigate('/creators')}>
                        Back to Creators
                      </button>
                    </div>
                  </section>
                )
              ) : (
                <>
                  <section className="dl-hero">
                    <h1>iBooth Template Creators</h1>
                    <p className="dl-subtitle">
                      Community designers publishing free, watermark-free 2x6 and 4R photo booth frames.
                    </p>
                    <div className="seo-cta-row">
                      <button type="button" className="dl-btn dl-btn-primary" onClick={() => navigate('/templates')}>
                        <span>Browse Templates</span>
                        <ArrowRight size={15} weight="bold" aria-hidden="true" />
                      </button>
                    </div>
                  </section>

                  <section className="dl-section">
                    {loading ? (
                      <p className="seo-tpl-meta">Loading creators...</p>
                    ) : (
                      <div className="seo-card-grid">
                        {creators.map((creator) => (
                          <article key={creator.id} className="seo-creator-card">
                            <strong>{creator.name}</strong>
                            <span className="seo-tpl-meta">
                              {creator.templates.length} templates · {creator.totalUses} uses
                            </span>
                            <button
                              type="button"
                              className="dl-btn dl-btn-secondary dl-btn-sm"
                              style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                              onClick={() => navigate(`/creators/${creator.id}`)}
                            >
                              View Portfolio
                            </button>
                          </article>
                        ))}
                      </div>
                    )}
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
