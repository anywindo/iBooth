import { useEffect } from 'react';
import { DEFAULT_OG_IMAGE } from '../utils/seo.js';

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      el.setAttribute(key, value);
    }
  });
}

function upsertLink(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('link');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      el.setAttribute(key, value);
    }
  });
}

export function usePageSeo(config) {
  useEffect(() => {
    if (!config) return;

    const {
      lang = 'id',
      title,
      description,
      keywords,
      canonical,
      robots = 'index, follow',
      ogImage = DEFAULT_OG_IMAGE,
      ogType = 'website',
      alternates = [],
      jsonLd,
    } = config;

    document.documentElement.lang = lang;

    if (title) {
      document.title = title;
      upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title });
      upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title });
    }

    if (description) {
      upsertMeta('meta[name="description"]', { name: 'description', content: description });
      upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
      upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description });
    }

    if (keywords) {
      upsertMeta('meta[name="keywords"]', { name: 'keywords', content: keywords });
    }

    upsertMeta('meta[name="robots"]', { name: 'robots', content: robots });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: ogType });
    upsertMeta('meta[property="og:locale"]', { property: 'og:locale', content: lang === 'id' ? 'id_ID' : 'en_US' });
    upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImage });
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: ogImage });

    if (canonical) {
      upsertLink('link[rel="canonical"]', { rel: 'canonical', href: canonical });
      upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonical });
    }

    // Refresh hreflang alternate links
    document.head.querySelectorAll('link[data-seo-alternate="true"]').forEach((n) => n.remove());
    alternates.forEach(({ hrefLang, href }) => {
      const link = document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', hrefLang);
      link.setAttribute('href', href);
      link.setAttribute('data-seo-alternate', 'true');
      document.head.appendChild(link);
    });

    // Refresh route-scoped JSON-LD
    document.head.querySelectorAll('script[data-seo-jsonld="true"]').forEach((n) => n.remove());
    if (jsonLd && jsonLd.length > 0) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo-jsonld', 'true');
      script.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': jsonLd,
      });
      document.head.appendChild(script);
    }
  }, [config]);
}
