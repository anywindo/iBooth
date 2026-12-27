import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRouteSeoConfig, buildUrl, DEFAULT_OG_IMAGE } from '../src/utils/seo.js';
import { TEMPLATE_CATEGORIES } from '../src/data/templateCategories.js';
import { SEO_LANDING_PAGES } from '../src/data/seoPages.js';
import { BLOG_POSTS } from '../src/data/blogPosts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const TEMPLATE_HTML_PATH = path.join(DIST_DIR, 'index.html');

if (!fs.existsSync(TEMPLATE_HTML_PATH)) {
  console.error('dist/index.html not found. Run `vite build` first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(TEMPLATE_HTML_PATH, 'utf8');
const idLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/id/translation.json'), 'utf8'));
const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en/translation.json'), 'utf8'));

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(graph) {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

function renderNavLinks(isId) {
  const links = isId
    ? [
        { href: '/id', label: 'Beranda' },
        { href: '/booth', label: 'Photobooth Online' },
        { href: '/id/template', label: 'Template' },
        { href: '/id/download', label: 'Download' },
        { href: '/id/products', label: 'Produk' },
        { href: '/id/blog', label: 'Blog' },
        { href: '/creators', label: 'Kreator' },
        { href: '/id/info', label: 'Info' }
      ]
    : [
        { href: '/', label: 'Home' },
        { href: '/booth', label: 'Online Booth' },
        { href: '/templates', label: 'Templates' },
        { href: '/download', label: 'Download' },
        { href: '/products', label: 'Products' },
        { href: '/blog', label: 'Blog' },
        { href: '/creators', label: 'Creators' },
        { href: '/info', label: 'Info' }
      ];
  return `<nav aria-label="Primary">${links
    .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
    .join(' · ')}</nav>`;
}

function renderFaqs(faqs = []) {
  if (!faqs.length) return '';
  return `<section><h2>FAQ</h2>${faqs
    .map(
      (f) =>
        `<details><summary>${escapeHtml(f.q)}</summary><p>${escapeHtml(f.a)}</p></details>`
    )
    .join('')}</section>`;
}

function renderTable(table) {
  if (!table) return '';
  const head = `<thead><tr>${table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>`;
  const body = `<tbody>${table.rows
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;
  return `<table>${head}${body}</table>`;
}

function buildRoutes() {
  const routes = [];

  const addRoute = (routePath, seo, bodyHtml) => {
    routes.push({ path: routePath, seo, bodyHtml });
  };

  // 1. Homepages (/ and /id)
  for (const homePath of ['/', '/id']) {
    const seo = getRouteSeoConfig(homePath);
    const t = homePath === '/id' ? idLocale : enLocale;
    const bodyHtml = `
      <main data-prerendered="true">
        ${renderNavLinks(homePath === '/id')}
        <header>
          <h1>${escapeHtml(t.home.heroTitle)}</h1>
          <p>${escapeHtml(t.home.heroSubtitle)}</p>
          <p><a href="/booth">${escapeHtml(t.home.ctaPrimary)}</a> | <a href="${homePath === '/id' ? '/id/download' : '/download'}">${escapeHtml(t.home.ctaSecondary)}</a></p>
        </header>
        <section>
          <h2>${escapeHtml(t.home.dirTitle)}</h2>
          <ul>
            <li><a href="${homePath === '/id' ? '/id/products' : '/products'}">${escapeHtml(t.home.dirProductsTitle)}</a> — ${escapeHtml(t.home.dirProductsDesc)}</li>
            <li><a href="${homePath === '/id' ? '/id/download' : '/download'}">${escapeHtml(t.home.dirDownloadTitle)}</a> — ${escapeHtml(t.home.dirDownloadDesc)}</li>
            <li><a href="${homePath === '/id' ? '/id/template' : '/templates'}">Templates</a></li>
            <li><a href="${homePath === '/id' ? '/id/blog' : '/blog'}">Blog</a></li>
          </ul>
        </section>
      </main>`;
    addRoute(homePath, seo, bodyHtml);
  }

  // 2. Booth
  {
    const seo = getRouteSeoConfig('/booth');
    addRoute(
      '/booth',
      seo,
      `<main data-prerendered="true">
        ${renderNavLinks(true)}
        <h1>iBooth Online Photo Booth</h1>
        <p>${escapeHtml(seo.description)}</p>
        <p><a href="/templates">Templates</a> | <a href="/download">Download Desktop App</a></p>
      </main>`
    );
  }

  // 3. Download (/download & /id/download)
  for (const dlPath of ['/download', '/id/download']) {
    const isId = dlPath === '/id/download';
    const seo = getRouteSeoConfig(dlPath);
    const t = isId ? idLocale : enLocale;
    const faqSchema = seo.jsonLd?.find((item) => item['@type'] === 'FAQPage');
    const faqs = (faqSchema?.mainEntity || []).map((q) => ({ q: q.name, a: q.acceptedAnswer.text }));
    addRoute(
      dlPath,
      seo,
      `<main data-prerendered="true">
        ${renderNavLinks(isId)}
        <h1>${escapeHtml(t.download.heading)}</h1>
        <p>${escapeHtml(t.download.subtitle)}</p>
        <section>
          <h2>${escapeHtml(t.download.allDownloads)}</h2>
          <ul>
            <li>macOS (Apple Silicon &amp; Intel .dmg)</li>
            <li>Windows (64-bit x64 &amp; ARM64 .exe)</li>
            <li>Linux (x64 &amp; ARM64 AppImage and .deb)</li>
          </ul>
          <p><a href="https://github.com/anywindo/iBooth/releases">GitHub Releases</a></p>
        </section>
        ${renderFaqs(faqs)}
      </main>`
    );
  }

  // 4. Products, Info, Legal, Creators
  for (const pPath of ['/products', '/id/products']) {
    const isId = pPath === '/id/products';
    const seo = getRouteSeoConfig(pPath);
    const t = isId ? idLocale : enLocale;
    addRoute(
      pPath,
      seo,
      `<main data-prerendered="true">
        ${renderNavLinks(isId)}
        <h1>${escapeHtml(t.products.heading)}</h1>
        <p>${escapeHtml(t.products.subtitle)}</p>
        <ul>
          <li><a href="/features/online-photobooth">${escapeHtml(t.products.webTitle)}</a></li>
          <li><a href="/features/template-editor">${escapeHtml(t.products.cap1Title)}</a></li>
          <li><a href="/features/desktop-printing">${escapeHtml(t.products.desktopTitle)}</a></li>
        </ul>
      </main>`
    );
  }

  for (const iPath of ['/info', '/id/info']) {
    const isId = iPath === '/id/info';
    const seo = getRouteSeoConfig(iPath);
    const t = isId ? idLocale : enLocale;
    addRoute(
      iPath,
      seo,
      `<main data-prerendered="true">
        ${renderNavLinks(isId)}
        <h1>${escapeHtml(t.info.heading)}</h1>
        <p>${escapeHtml(t.info.subtitle)}</p>
        <p><a href="https://github.com/anywindo/iBooth">github.com/anywindo/iBooth</a></p>
      </main>`
    );
  }

  for (const legalPath of [
    '/privacy',
    '/id/privacy',
    '/terms',
    '/id/terms',
    '/cookies',
    '/id/cookies',
    '/security',
    '/id/security',
    '/license',
    '/id/license',
  ]) {
    const seo = getRouteSeoConfig(legalPath);
    addRoute(
      legalPath,
      seo,
      `<main data-prerendered="true">
        ${renderNavLinks(legalPath.startsWith('/id/'))}
        <h1>${escapeHtml(seo.title)}</h1>
        <p>${escapeHtml(seo.description)}</p>
      </main>`
    );
  }

  addRoute(
    '/creators',
    {
      lang: 'en',
      title: 'Creators – iBooth',
      description: 'Discover community designers and their free 2x6 and 4R photo booth templates on iBooth.',
      canonical: buildUrl('/creators'),
      robots: 'index, follow'
    },
    `<main data-prerendered="true">
      ${renderNavLinks(false)}
      <h1>iBooth Template Creators</h1>
      <p>Community designers publishing free, watermark-free 2x6 and 4R photo booth frames.</p>
      <p><a href="/templates">Browse Templates</a></p>
    </main>`
  );

  // 5. Templates Hub & Category Hubs (EN + ID)
  for (const isId of [false, true]) {
    const basePath = isId ? '/id/template' : '/templates';
    addRoute(
      basePath,
      {
        lang: isId ? 'id' : 'en',
        title: isId ? 'Template Photobooth – iBooth' : 'Photo Booth Templates – iBooth',
        description: isId
          ? 'Jelajahi koleksi template photobooth 2x6 dan 4R gratis tanpa watermark untuk wedding, ulang tahun, wisuda, dan acara.'
          : 'Browse free watermark-free 2x6 strip and 4R photo booth templates for weddings, birthdays, graduations, and events.',
        canonical: buildUrl(basePath),
        robots: 'index, follow',
        alternates: [
          { hrefLang: 'en', href: buildUrl('/templates') },
          { hrefLang: 'id', href: buildUrl('/id/template') },
          { hrefLang: 'x-default', href: buildUrl('/templates') }
        ]
      },
      `<main data-prerendered="true">
        ${renderNavLinks(isId)}
        <h1>${isId ? 'Template &amp; Frame Photobooth Gratis' : 'Free Photo Booth Strip Templates'}</h1>
        <ul>${TEMPLATE_CATEGORIES.map((cat) => {
          const c = isId ? cat.id : cat.en;
          const href = `${basePath}/${isId ? cat.idSlug : cat.slug}`;
          return `<li><a href="${escapeHtml(href)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.description)}</li>`;
        }).join('')}</ul>
      </main>`
    );

    for (const cat of TEMPLATE_CATEGORIES) {
      const c = isId ? cat.id : cat.en;
      const catPath = `${basePath}/${isId ? cat.idSlug : cat.slug}`;
      addRoute(
        catPath,
        {
          lang: isId ? 'id' : 'en',
          title: c.title,
          description: c.description,
          canonical: buildUrl(catPath),
          robots: 'index, follow',
          alternates: [
            { hrefLang: 'en', href: buildUrl(`/templates/${cat.slug}`) },
            { hrefLang: 'id', href: buildUrl(`/id/template/${cat.idSlug}`) },
            { hrefLang: 'x-default', href: buildUrl(`/templates/${cat.slug}`) }
          ],
          jsonLd: [
            { '@type': 'CollectionPage', name: c.name, description: c.description, url: buildUrl(catPath) },
            ...(c.faqs?.length
              ? [
                  {
                    '@type': 'FAQPage',
                    mainEntity: c.faqs.map((f) => ({
                      '@type': 'Question',
                      name: f.q,
                      acceptedAnswer: { '@type': 'Answer', text: f.a }
                    }))
                  }
                ]
              : [])
          ]
        },
        `<main data-prerendered="true">
          ${renderNavLinks(isId)}
          <h1>${escapeHtml(c.name)}</h1>
          <p>${escapeHtml(c.intro)}</p>
          <p><a href="/booth">${isId ? 'Buka Photobooth Online' : 'Launch Online Booth'}</a></p>
          ${renderFaqs(c.faqs)}
        </main>`
      );
    }
  }

  // 6. Feature & Solution Landing Pages
  for (const [pagePath, page] of Object.entries(SEO_LANDING_PAGES)) {
    const jsonLd = [
      {
        '@type': 'BreadcrumbList',
        itemListElement: page.breadcrumbs.map((crumb, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: crumb.label,
          item: buildUrl(crumb.path)
        }))
      },
      ...(page.faqs?.length
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: page.faqs.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a }
              }))
            }
          ]
        : [])
    ];

    addRoute(
      pagePath,
      {
        lang: page.lang,
        title: page.title,
        description: page.description,
        keywords: page.keywords,
        canonical: buildUrl(pagePath),
        robots: 'index, follow',
        alternates: page.alternates?.map((a) => ({ hrefLang: a.hrefLang, href: buildUrl(a.href) })) || [],
        jsonLd
      },
      `<main data-prerendered="true">
        ${renderNavLinks(page.lang === 'id')}
        <h1>${escapeHtml(page.heading)}</h1>
        <p>${escapeHtml(page.subtitle)}</p>
        <p><strong>TL;DR:</strong> ${escapeHtml(page.tldr)}</p>
        <ul>${page.highlights.map((h) => `<li><strong>${escapeHtml(h.title)}:</strong> ${escapeHtml(h.desc)}</li>`).join('')}</ul>
        ${renderTable(page.specsTable)}
        ${renderFaqs(page.faqs)}
      </main>`
    );
  }

  // 7. Blog Index & Articles
  for (const isId of [false, true]) {
    const lang = isId ? 'id' : 'en';
    const basePath = isId ? '/id/blog' : '/blog';
    const posts = BLOG_POSTS.filter((p) => p.lang === lang);
    addRoute(
      basePath,
      {
        lang,
        title: isId ? 'Blog & Panduan Photobooth – iBooth' : 'Photo Booth Guides & Blog – iBooth',
        description: isId
          ? 'Panduan ukuran template, setup printer Windows/macOS/Linux, dan tips bisnis photobooth dari iBooth.'
          : 'Practical guides on photo booth strip dimensions, open-source desktop setup, and event workflows.',
        canonical: buildUrl(basePath),
        robots: 'index, follow',
        alternates: [
          { hrefLang: 'en', href: buildUrl('/blog') },
          { hrefLang: 'id', href: buildUrl('/id/blog') },
          { hrefLang: 'x-default', href: buildUrl('/blog') }
        ]
      },
      `<main data-prerendered="true">
        ${renderNavLinks(isId)}
        <h1>${isId ? 'Panduan &amp; Artikel Photobooth' : 'Photo Booth Guides &amp; Articles'}</h1>
        <ul>${posts.map((p) => `<li><a href="${escapeHtml(`${basePath}/${p.slug}`)}">${escapeHtml(p.heading)}</a> — ${escapeHtml(p.description)}</li>`).join('')}</ul>
      </main>`
    );
  }

  for (const post of BLOG_POSTS) {
    const postPath = `${post.lang === 'id' ? '/id/blog' : '/blog'}/${post.slug}`;
    addRoute(
      postPath,
      {
        lang: post.lang,
        title: post.title,
        description: post.description,
        keywords: post.keywords,
        ogType: 'article',
        canonical: buildUrl(postPath),
        robots: 'index, follow',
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
                  mainEntity: post.faqs.map((f) => ({
                    '@type': 'Question',
                    name: f.q,
                    acceptedAnswer: { '@type': 'Answer', text: f.a }
                  }))
                }
              ]
            : [])
        ]
      },
      `<main data-prerendered="true">
        ${renderNavLinks(post.lang === 'id')}
        <article>
          <h1>${escapeHtml(post.heading)}</h1>
          <p><strong>TL;DR:</strong> ${escapeHtml(post.tldr)}</p>
          ${post.sections
            .map(
              (s) =>
                `<section><h2>${escapeHtml(s.heading)}</h2>${(s.paragraphs || [])
                  .map((p) => `<p>${escapeHtml(p)}</p>`)
                  .join('')}${
                  s.bullets ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''
                }${renderTable(s.table)}</section>`
            )
            .join('')}
          ${renderFaqs(post.faqs)}
        </article>
      </main>`
    );
  }

  return routes;
}

function renderHtmlForRoute(route) {
  const { seo, bodyHtml } = route;
  const lang = seo.lang || 'id';
  const title = seo.title || 'iBooth Photobooth';
  const description = seo.description || '';
  const keywords = seo.keywords || '';
  const robots = seo.robots || 'index, follow';
  const canonical = seo.canonical || buildUrl(route.path);
  const ogImage = seo.ogImage || DEFAULT_OG_IMAGE;
  const ogType = seo.ogType || 'website';
  const alternates = seo.alternates || [];
  const jsonLd = seo.jsonLd || [];

  let html = baseHtml;

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${escapeHtml(lang)}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  if (keywords) {
    html = html.replace(
      /<meta name="keywords"[\s\S]*?\/>/,
      `<meta name="keywords" content="${escapeHtml(keywords)}" />`
    );
  }
  html = html.replace(/<meta name="robots"[\s\S]*?\/>/, `<meta name="robots" content="${escapeHtml(robots)}" />`);
  html = html.replace(/<link rel="canonical"[\s\S]*?\/>/, `<link rel="canonical" href="${escapeHtml(canonical)}" />`);

  // Replace static hreflang alternates
  html = html.replace(/\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*"[^>]*\/>/g, '');
  if (alternates.length > 0) {
    const altTags = alternates
      .map(
        ({ hrefLang, href }) =>
          `\n  <link rel="alternate" hreflang="${escapeHtml(hrefLang)}" href="${escapeHtml(href)}" data-seo-alternate="true" />`
      )
      .join('');
    html = html.replace(/(<link rel="canonical"[^>]*\/>)/, `$1${altTags}`);
  }

  html = html.replace(
    /<meta property="og:type"[\s\S]*?\/>/,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`
  );
  html = html.replace(
    /<meta property="og:locale"[\s\S]*?\/>/,
    `<meta property="og:locale" content="${lang === 'id' ? 'id_ID' : 'en_US'}" />`
  );
  html = html.replace(
    /<meta property="og:title"[\s\S]*?\/>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta property="og:description"[\s\S]*?\/>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta property="og:url"[\s\S]*?\/>/,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`
  );
  html = html.replace(
    /<meta property="og:image"[\s\S]*?\/>/,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`
  );
  html = html.replace(
    /<meta name="twitter:title"[\s\S]*?\/>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta name="twitter:description"[\s\S]*?\/>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta name="twitter:image"[\s\S]*?\/>/,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`
  );

  // Replace static JSON-LD
  html = html.replace(/\s*<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, '');
  if (jsonLd.length > 0) {
    const ldScript = `\n  <script type="application/ld+json" data-seo-jsonld="true">${safeJsonLd(jsonLd)}</script>`;
    html = html.replace(/(<meta name="twitter:image"[^>]*\/>)/, `$1${ldScript}`);
  }

  // Replace <div id="app">...</div> body content with semantic pre-rendered HTML
  html = html.replace(/<div id="app">[\s\S]*?<\/div>/, `<div id="app">${bodyHtml}\n  </div>`);

  return html;
}

const routes = buildRoutes();
for (const route of routes) {
  const rendered = renderHtmlForRoute(route);
  const rel = route.path === '/' ? 'index.html' : path.join(route.path.replace(/^\/+/, ''), 'index.html');
  const outPath = path.join(DIST_DIR, rel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, rendered, 'utf8');
}

console.log(`Pre-rendered ${routes.length} static SEO routes into dist/`);
