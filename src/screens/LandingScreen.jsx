import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  ArrowSquareOut,
  Camera,
  Code,
  Desktop,
  DownloadSimple,
  FrameCorners,
  Globe,
  Laptop,
  Printer,
  Sliders,
  SquaresFour,
  WifiSlash,
  WindowsLogo
} from '@phosphor-icons/react';
import { AppShell } from '../components/AppShell.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { InteractiveDots } from '../components/InteractiveDots.jsx';
import { AboutModal } from '../components/AboutModal.jsx';
import { TemplateThumbnail, getInitials, getRandomColor } from '../components/CatalogCard.jsx';
import { useStore } from '../core/useStore.js';
import packageJson from '../../package.json';
import changelogText from '../../CHANGELOG.md?raw';
import './DownloadScreen.css';

const REPO_URL = 'https://github.com/anywindo/iBooth';
const RELEASES_URL = 'https://github.com/anywindo/iBooth/releases';

const kioskHeroModules = import.meta.glob('../assets/hero_kiosk/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default'
});
const KIOSK_HERO_IMAGES = Object.keys(kioskHeroModules)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .map((key) => kioskHeroModules[key]);

function parseReleases(markdown, limit = 3) {
  if (!markdown) return [];
  const sections = markdown
    .split(/(?=^##\s)/m)
    .map((block) => block.trim())
    .filter((block) => block.startsWith('##'));

  return sections.slice(0, limit).map((block) => {
    const lines = block.split('\n');
    const rawHeader = lines[0].replace(/^##\s+/, '').trim();
    const match = rawHeader.match(/^\[([^\]]+)\]\s*-\s*([^\s]+)(?:\s*-\s*(.+))?$/);
    const version = match ? match[1].trim() : rawHeader;
    const date = match ? match[2].trim() : '';
    const title = match && match[3] ? match[3].trim() : rawHeader;

    const bullets = lines
      .slice(1)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('- '))
      .map((line) => line.replace(/^-\s+/, '').replace(/\*\*/g, '').replace(/`/g, ''))
      .slice(0, 2);

    const excerpt = bullets.join(' ');
    return { version, date, title, excerpt };
  });
}

export default function LandingScreen({ activeTab = 'home' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [showAboutModal, setShowAboutModal] = useState(false);
  const [templatesList, setTemplatesList] = useState([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [creatorSort, setCreatorSort] = useState('used');
  const [heroIndex, setHeroIndex] = useState(0);

  const fetchTemplates = useStore((store) => store.fetchTemplates);
  const fetchCloudTemplates = useStore((store) => store.fetchCloudTemplates);

  const locale = i18n.language?.startsWith('id') ? 'id-ID' : 'en-US';
  const numberFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);

  useEffect(() => {
    if (KIOSK_HERO_IMAGES.length <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % KIOSK_HERO_IMAGES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadRealTemplates() {
      setIsLoadingTemplates(true);
      try {
        const res = isOnline ? await fetchCloudTemplates() : await fetchTemplates();
        if (!active) return;
        if (res?.success && Array.isArray(res.data)) {
          setTemplatesList(res.data);
        } else {
          const localTemplates = JSON.parse(localStorage.getItem('templates') || '[]');
          setTemplatesList(Array.isArray(localTemplates) ? localTemplates : []);
        }
      } catch (err) {
        console.error('Failed to load landing data:', err);
        if (!active) return;
        const localTemplates = JSON.parse(localStorage.getItem('templates') || '[]');
        setTemplatesList(Array.isArray(localTemplates) ? localTemplates : []);
      } finally {
        if (active) setIsLoadingTemplates(false);
      }
    }
    loadRealTemplates();
    return () => {
      active = false;
    };
  }, [isOnline, fetchCloudTemplates, fetchTemplates]);

  const stats = useMemo(() => {
    const ownerIds = new Set();
    let totalUses = 0;

    templatesList.forEach((tpl) => {
      const ownerId = tpl.owner_id || tpl.ownerId;
      if (ownerId && ownerId !== 'local') {
        ownerIds.add(ownerId);
      }
      totalUses += Number(tpl.usage_count || 0);
    });

    return {
      creators: ownerIds.size,
      templates: templatesList.length,
      uses: totalUses
    };
  }, [templatesList]);

  const topCreators = useMemo(() => {
    const map = new Map();

    templatesList.forEach((tpl) => {
      const ownerId = tpl.owner_id || tpl.ownerId;
      if (!ownerId || ownerId === 'local') return;

      const rawName = tpl.creator_name || tpl.profiles?.display_name || '';
      const name = rawName && rawName !== 'Unknown User' ? rawName : 'Creator';
      const existing = map.get(ownerId) || {
        id: ownerId,
        name,
        templateCount: 0,
        usageCount: 0,
        likeCount: 0
      };

      existing.templateCount += 1;
      existing.usageCount += Number(tpl.usage_count || 0);
      existing.likeCount += Number(tpl.like_count || 0);
      if (existing.name === 'Creator' && name !== 'Creator') {
        existing.name = name;
      }

      map.set(ownerId, existing);
    });

    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (creatorSort === 'liked') {
        return b.likeCount - a.likeCount || b.usageCount - a.usageCount || b.templateCount - a.templateCount;
      }
      if (creatorSort === 'count') {
        return b.templateCount - a.templateCount || b.usageCount - a.usageCount || b.likeCount - a.likeCount;
      }
      return b.usageCount - a.usageCount || b.likeCount - a.likeCount || b.templateCount - a.templateCount;
    });

    return list.slice(0, 10);
  }, [templatesList, creatorSort]);

  const trendingTemplates = useMemo(() => {
    return [...templatesList]
      .sort((a, b) => {
        const usageDiff = Number(b.usage_count || 0) - Number(a.usage_count || 0);
        if (usageDiff !== 0) return usageDiff;
        const likeDiff = Number(b.like_count || 0) - Number(a.like_count || 0);
        if (likeDiff !== 0) return likeDiff;
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      })
      .slice(0, 8);
  }, [templatesList]);

  const latestUpdates = useMemo(() => parseReleases(changelogText, 3), []);

  const leftCreators = topCreators.slice(0, 5);
  const rightCreators = topCreators.slice(5, 10);

  const workflowSteps = [
    { num: '01', icon: FrameCorners, title: t('home.wf1Title'), desc: t('home.wf1Desc') },
    { num: '02', icon: Sliders, title: t('home.wf2Title'), desc: t('home.wf2Desc') },
    { num: '03', icon: Camera, title: t('home.wf3Title'), desc: t('home.wf3Desc') },
    { num: '04', icon: Printer, title: t('home.wf4Title'), desc: t('home.wf4Desc') }
  ];

  const platformHighlights = [
    { icon: Globe, label: t('home.stripWeb') },
    { icon: Laptop, label: t('home.stripMac') },
    { icon: WindowsLogo, label: t('home.stripWin') },
    { icon: WifiSlash, label: t('home.stripOffline') },
    { icon: Code, label: t('home.stripOpenSource') }
  ];

  const landingMenu = (
    <nav aria-label="Primary" className="dl-top-nav">
      {[
        { label: t('landingNav.home'), active: activeTab === 'home', onClick: () => navigate('/') },
        { label: t('landingNav.products'), active: activeTab === 'products', onClick: () => navigate('/products') },
        { label: t('landingNav.catalog'), active: false, onClick: () => navigate('/catalog') },
        { label: t('landingNav.downloads'), active: false, onClick: () => navigate('/download') },
        { label: t('landingNav.info'), active: activeTab === 'info', onClick: () => navigate('/info') }
      ].map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={item.onClick}
          aria-current={item.active ? 'page' : undefined}
          className={`dl-top-nav-btn${item.active ? ' is-active' : ''}`}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );

  const renderCreatorRow = (creator, rank) => {
    const primaryMetric =
      creatorSort === 'liked'
        ? t('home.creatorsLikes', { count: numberFmt.format(creator.likeCount) })
        : t('home.creatorsUses', { count: numberFmt.format(creator.usageCount) });

    return (
      <div key={creator.id} className="dl-home-creator-row">
        <span className={`dl-home-rank${rank <= 3 ? ' is-top' : ''}`}>#{rank}</span>
        <span
          className="dl-home-creator-avatar"
          style={{ background: getRandomColor(creator.name) }}
          aria-hidden="true"
        >
          {getInitials(creator.name)}
        </span>
        <div className="dl-home-creator-info">
          <span className="dl-home-creator-name">{creator.name}</span>
          <span className="dl-home-creator-meta">
            {t('home.creatorsTemplates', { count: numberFmt.format(creator.templateCount) })}
            {' · '}
            {primaryMetric}
          </span>
        </div>
      </div>
    );
  };

  return (
    <AppShell
      title="iBooth"
      menu={landingMenu}
      hideAuthButton
      hideTutorial
      hideBrandDivider
      statusLabel="Clear"
      statusBar={
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <button
            onClick={() => setShowAboutModal(true)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              padding: 0,
              cursor: 'pointer',
              boxShadow: 'none',
              minHeight: 'auto',
              minWidth: 'auto',
              fontFamily: 'inherit',
              fontSize: 'inherit'
            }}
          >
            iBooth v{packageJson.version}
          </button>
          <button
            onClick={() => navigate('/privacy')}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              padding: 0,
              textDecoration: 'underline',
              cursor: 'pointer',
              boxShadow: 'none',
              minHeight: 'auto',
              minWidth: 'auto'
            }}
          >
            {t('home.footerPrivacy')}
          </button>
          <button
            onClick={() => navigate('/terms')}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              padding: 0,
              textDecoration: 'underline',
              cursor: 'pointer',
              boxShadow: 'none',
              minHeight: 'auto',
              minWidth: 'auto'
            }}
          >
            {t('home.footerTerms')}
          </button>
        </div>
      }
      statusBarRight={
        <div>
          {t('home.footerPartOf')}{' '}
          <a
            href="https://arwndoprtma.space"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'inherit', textDecoration: 'none' }}
          >
            arwndoprtma.space
          </a>
        </div>
      }
    >
      <div className="dl-page">
        <InteractiveDots />

        <div className="dl-scroll">
          <div className="dl-container dl-home-container">
            {/* 1. Centered Editorial Hero + Stats + Wide App Showcase */}
            <section className="dl-home-hero-centered" aria-labelledby="home-hero-title">
              <div className="dl-home-hero-copy">
                <h1 id="home-hero-title">{t('home.heading')}</h1>
                <p className="dl-home-subtitle">{t('home.subtitle')}</p>

                <div className="dl-home-actions dl-home-actions-center">
                  <button
                    type="button"
                    className="dl-btn dl-btn-primary dl-btn-lg"
                    onClick={() => navigate('/catalog')}
                  >
                    <SquaresFour size={20} weight="bold" aria-hidden="true" />
                    <span>{t('home.ctaPrimary')}</span>
                  </button>
                  <button
                    type="button"
                    className="dl-btn dl-btn-secondary dl-btn-lg"
                    onClick={() => navigate('/download')}
                  >
                    <DownloadSimple size={20} weight="bold" aria-hidden="true" />
                    <span>{t('home.ctaSecondary')}</span>
                  </button>
                </div>

                <dl className="dl-home-stats dl-home-stats-centered">
                  <div className="dl-home-stat">
                    <dt>{t('home.statCreators')}</dt>
                    <dd>{isLoadingTemplates ? '...' : numberFmt.format(stats.creators)}</dd>
                  </div>
                  <div className="dl-home-stat">
                    <dt>{t('home.statTemplates')}</dt>
                    <dd>{isLoadingTemplates ? '...' : numberFmt.format(stats.templates)}</dd>
                  </div>
                  <div className="dl-home-stat">
                    <dt>{t('home.statUses')}</dt>
                    <dd>{isLoadingTemplates ? '...' : numberFmt.format(stats.uses)}</dd>
                  </div>
                </dl>
              </div>

              <div className="dl-home-showcase-wide">
                <div className="dl-home-showcase-card">
                  <div className="dl-home-showcase-head">
                    <span className="dl-home-showcase-badge">
                      <Desktop size={15} weight="duotone" aria-hidden="true" />
                      {t('home.showcaseLabel')}
                    </span>
                  </div>

                  {KIOSK_HERO_IMAGES.length > 0 && (
                    <div className="dl-home-showcase-media">
                      {KIOSK_HERO_IMAGES.map((src, idx) => (
                        <img
                          key={src}
                          src={src}
                          alt={t('home.previewAlt')}
                          className={`dl-home-showcase-img${idx === heroIndex ? ' is-active' : ''}`}
                          loading={idx === 0 ? 'eager' : 'lazy'}
                        />
                      ))}
                      {KIOSK_HERO_IMAGES.length > 1 && (
                        <div className="dl-hero-dots dl-home-dots-start" role="tablist" aria-label={t('home.previewAlt')}>
                          {KIOSK_HERO_IMAGES.map((_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              role="tab"
                              aria-selected={idx === heroIndex}
                              aria-label={`${idx + 1} / ${KIOSK_HERO_IMAGES.length}`}
                              className={`dl-hero-dot${idx === heroIndex ? ' is-active' : ''}`}
                              onClick={() => setHeroIndex(idx)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* 2. Most-Used Templates (Lead with real product proof) */}
            <section className="dl-section" aria-labelledby="home-trending-title">
              <div className="dl-home-split-header">
                <h2 id="home-trending-title">{t('home.trendingTitle')}</h2>
                <button
                  type="button"
                  className="dl-btn dl-btn-secondary dl-btn-sm"
                  onClick={() => navigate('/catalog')}
                >
                  <span>{t('home.trendingMore')}</span>
                  <ArrowRight size={15} weight="bold" aria-hidden="true" />
                </button>
              </div>

              {isLoadingTemplates ? (
                <div className="dl-group dl-home-state-box">
                  <p className="dl-home-state-text">{t('home.loading')}</p>
                </div>
              ) : trendingTemplates.length === 0 ? (
                <div className="dl-group dl-home-state-box">
                  <p className="dl-home-state-text">
                    {isOnline ? t('home.trendingEmpty') : t('home.trendingOffline')}
                  </p>
                </div>
              ) : (
                <div className="dl-home-trending-grid">
                  {trendingTemplates.map((tpl) => {
                    const creatorName =
                      tpl.creator_name && tpl.creator_name !== 'Unknown User'
                        ? tpl.creator_name
                        : tpl.profiles?.display_name || '';

                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        className="dl-home-tpl-card"
                        onClick={() => navigate('/catalog', { state: { selectedTemplateId: tpl.id } })}
                      >
                        <div className="dl-home-tpl-thumb">
                          <TemplateThumbnail template={tpl} />
                        </div>
                        <div className="dl-home-tpl-body">
                          <h3>{tpl.name}</h3>
                          <p>
                            {creatorName ? `${creatorName} · ` : ''}
                            {t('home.trendingUses', { count: numberFmt.format(Number(tpl.usage_count || 0)) })}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3. B2B / Kiosk Callout + Platform Strip */}
            <div className="dl-home-kiosk-band">
              <section className="dl-home-b2b" aria-labelledby="home-b2b-title">
                <div className="dl-home-b2b-copy">
                  <span className="dl-home-b2b-eyebrow">{t('home.b2bEyebrow')}</span>
                  <h2 id="home-b2b-title">{t('home.b2bTitle')}</h2>
                  <p>{t('home.b2bDesc')}</p>
                </div>
                <div className="dl-home-b2b-actions">
                  <button
                    type="button"
                    className="dl-btn dl-btn-primary dl-btn-sm"
                    onClick={() => navigate('/download#kiosk-mode')}
                  >
                    {t('home.b2bPrimary')}
                  </button>
                  <a
                    href={REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dl-btn dl-btn-secondary dl-btn-sm"
                  >
                    <span>{t('home.b2bSecondary')}</span>
                    <ArrowSquareOut size={15} weight="bold" aria-hidden="true" />
                  </a>
                </div>
              </section>

              <section className="dl-home-strip dl-group" aria-label={t('home.stripAria')}>
                {platformHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="dl-home-strip-item">
                      <Icon size={19} weight="duotone" aria-hidden="true" />
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </section>
            </div>

            {/* 4. How It Works (4 Steps) */}
            <section className="dl-section" aria-labelledby="home-how-title">
              <div className="dl-home-center-header">
                <h2 id="home-how-title">{t('home.howTitle')}</h2>
                <p className="dl-home-center-sub">{t('home.howSubtitle')}</p>
              </div>

              <div className="dl-home-steps-grid">
                {workflowSteps.map((step) => {
                  const Icon = step.icon;
                  return (
                    <article key={step.num} className="dl-home-step-card">
                      <span className="dl-home-step-num">{step.num}</span>
                      <span className="dl-home-step-icon" aria-hidden="true">
                        <Icon size={24} weight="duotone" />
                      </span>
                      <h3>{step.title}</h3>
                      <p>{step.desc}</p>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* 5. Latest Releases (Real CHANGELOG.md) */}
            <section className="dl-section" aria-labelledby="home-updates-title">
              <div className="dl-home-split-header">
                <div>
                  <h2 id="home-updates-title">{t('home.updatesTitle')}</h2>
                  <p>{t('home.updatesSubtitle')}</p>
                </div>
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dl-btn dl-btn-secondary dl-btn-sm"
                >
                  <span>{t('home.updatesMore')}</span>
                  <ArrowSquareOut size={15} weight="bold" aria-hidden="true" />
                </a>
              </div>

              {latestUpdates.length === 0 ? (
                <div className="dl-group dl-home-state-box">
                  <p className="dl-home-state-text">{t('home.updatesEmpty')}</p>
                </div>
              ) : (
                <div className="dl-home-updates-grid">
                  {latestUpdates.map((item) => (
                    <a
                      key={item.version}
                      href={RELEASES_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dl-home-update-card"
                    >
                      <p className="dl-home-update-meta">
                        <span className="dl-home-update-version">v{item.version}</span>
                        {item.date && <span className="dl-home-update-date"> · {item.date}</span>}
                      </p>
                      <h3>{item.title}</h3>
                      {item.excerpt && <p>{item.excerpt}</p>}
                    </a>
                  ))}
                </div>
              )}
            </section>

            {/* 6. Community Creators Leaderboard (Top 10) */}
            <section className="dl-section" aria-labelledby="home-creators-title">
              <div className="dl-home-split-header">
                <h2 id="home-creators-title">{t('home.creatorsTitle')}</h2>

                <div className="dl-home-tabs" role="tablist" aria-label={t('home.creatorsTitle')}>
                  {[
                    { id: 'used', label: t('home.creatorsTabUsed') },
                    { id: 'liked', label: t('home.creatorsTabLiked') },
                    { id: 'count', label: t('home.creatorsTabCount') }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={creatorSort === tab.id}
                      className={`dl-home-tab${creatorSort === tab.id ? ' is-active' : ''}`}
                      onClick={() => setCreatorSort(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="dl-group dl-home-creators-card">
                {isLoadingTemplates ? (
                  <p className="dl-home-state-text">{t('home.loading')}</p>
                ) : topCreators.length === 0 ? (
                  <p className="dl-home-state-text">
                    {isOnline ? t('home.creatorsEmpty') : t('home.creatorsOffline')}
                  </p>
                ) : (
                  <div className="dl-home-creators-grid">
                    <div className="dl-home-creators-col">
                      {leftCreators.map((creator, idx) => renderCreatorRow(creator, idx + 1))}
                    </div>
                    {rightCreators.length > 0 && (
                      <div className="dl-home-creators-col">
                        {rightCreators.map((creator, idx) => renderCreatorRow(creator, idx + 6))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 7. Final CTA Banner */}
            <section className="dl-home-closing" aria-labelledby="home-closing-title">
              <h2 id="home-closing-title">{t('home.closingTitle')}</h2>
              <p className="dl-home-closing-sub">{t('home.closingSubtitle')}</p>
              <div className="dl-home-actions dl-home-actions-center">
                <button
                  type="button"
                  className="dl-btn dl-btn-primary dl-btn-lg"
                  onClick={() => navigate('/catalog')}
                >
                  <SquaresFour size={20} weight="bold" aria-hidden="true" />
                  <span>{t('home.closingCta')}</span>
                </button>
                <button
                  type="button"
                  className="dl-btn dl-btn-secondary dl-btn-lg"
                  onClick={() => navigate('/download')}
                >
                  <DownloadSimple size={20} weight="bold" aria-hidden="true" />
                  <span>{t('home.closingSecondary')}</span>
                </button>
              </div>
            </section>
          </div>

          <SiteFooter variant="rich" />
        </div>
      </div>

      {showAboutModal && (
        <AboutModal onClose={() => setShowAboutModal(false)} />
      )}
    </AppShell>
  );
}
