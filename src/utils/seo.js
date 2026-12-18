export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://ibooth.arwndoprtma.space').replace(/\/+$/, '');
export const DEFAULT_OG_IMAGE = `${SITE_URL}/web-app-manifest-512x512.png`;

export const ORGANIZATION_SCHEMA = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'iBooth',
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/logo.png`,
  sameAs: ['https://github.com/anywindo/iBooth'],
};

export const WEBSITE_SCHEMA = {
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: 'iBooth',
  url: `${SITE_URL}/`,
  publisher: { '@id': `${SITE_URL}/#organization` },
  inLanguage: ['en', 'id'],
};

export function buildUrl(path = '/') {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export function getRouteSeoConfig(pathname) {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/';

  if (normalized === '/' || normalized === '/catalog') {
    return {
      lang: 'en',
      title: 'iBooth – Free Online Photo Booth & Photobooth Software (No Watermark)',
      description:
        'Free online photo booth and open-source desktop photobooth software for macOS & Windows. Pick or design custom photo strip templates, capture via webcam, print natively, or share GIFs, MP4s & QR codes instantly.',
      keywords:
        'online photo booth, free online photo booth, photobooth online, photo strip maker, webcam photo booth, photo booth template, free photo booth software, korean 4 cut photo booth, iBooth',
      canonical: buildUrl('/'),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'en', href: buildUrl('/') },
        { hrefLang: 'id', href: buildUrl('/id') },
        { hrefLang: 'x-default', href: buildUrl('/') },
      ],
      jsonLd: [
        ORGANIZATION_SCHEMA,
        WEBSITE_SCHEMA,
        {
          '@type': 'WebApplication',
          name: 'iBooth Online Photo Booth',
          url: buildUrl('/'),
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Web, macOS, Windows',
          isAccessibleForFree: true,
          description:
            'Free online photo booth with custom photo strip templates, live webcam capture, GIF & MP4 export, and QR sharing.',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        },
      ],
    };
  }

  if (normalized === '/id') {
    return {
      lang: 'id',
      title: 'iBooth – Photobooth Online Gratis & Software Photobooth PC Tanpa Watermark',
      description:
        'Photobooth online gratis dan software photobooth open-source untuk Windows & Mac. Pilih atau buat template photobox ala Korea, foto lewat webcam, cetak langsung, serta ekspor GIF, video MP4 & QR code instan.',
      keywords:
        'photobooth online, photobooth online gratis, photobox online, software photobooth gratis, template photobooth, frame photobox korea, aplikasi photobooth pc, iBooth',
      canonical: buildUrl('/id'),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'en', href: buildUrl('/') },
        { hrefLang: 'id', href: buildUrl('/id') },
        { hrefLang: 'x-default', href: buildUrl('/') },
      ],
      jsonLd: [
        ORGANIZATION_SCHEMA,
        WEBSITE_SCHEMA,
        {
          '@type': 'WebApplication',
          name: 'iBooth Photobooth Online Indonesia',
          url: buildUrl('/id'),
          inLanguage: 'id',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Web, macOS, Windows',
          isAccessibleForFree: true,
          description:
            'Platform photobooth online gratis tanpa watermark dan software photobooth PC/Mac dengan editor template drag-and-drop.',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
        },
      ],
    };
  }

  if (normalized === '/booth' || normalized.startsWith('/booth/')) {
    return {
      lang: 'en',
      title: 'Live Webcam Photo Booth – Snap Free Photo Strips Online | iBooth',
      description:
        'Use your laptop or phone camera to take instant photo strips, Korean 4-cut frames, animated GIFs, and MP4 videos directly in your browser. Free and no watermark.',
      keywords:
        'webcam photo booth, online photobooth camera, photo strip booth, live photo booth online, photobox kamera laptop',
      canonical: buildUrl('/booth'),
      robots: 'index, follow',
      jsonLd: [
        {
          '@type': 'WebApplication',
          name: 'iBooth Live Capture Booth',
          url: buildUrl('/booth'),
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Web',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        },
      ],
    };
  }

  if (normalized === '/download') {
    return {
      lang: 'en',
      title: 'Download iBooth – Free Open-Source Photo Booth Software for Windows & macOS',
      description:
        'Download the free iBooth desktop app for macOS (Apple Silicon & Intel) and Windows. Built for events and photobooth businesses with native hardware printing, offline mode, and custom templates.',
      keywords:
        'free photo booth software, photo booth software for mac, photo booth software for windows, open source photo booth software, desktop photo booth app, download iBooth',
      canonical: buildUrl('/download'),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'en', href: buildUrl('/download') },
        { hrefLang: 'id', href: buildUrl('/id/download') },
        { hrefLang: 'x-default', href: buildUrl('/download') },
      ],
      jsonLd: [
        {
          '@type': 'SoftwareApplication',
          name: 'iBooth Desktop Photobooth Software',
          url: buildUrl('/download'),
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'macOS, Windows',
          softwareVersion: '0.0.1',
          isAccessibleForFree: true,
          downloadUrl: 'https://github.com/anywindo/iBooth/releases',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          description:
            'Open-source desktop photobooth software for macOS and Windows with instant OS printing, visual template editor, and offline reliability.',
        },
      ],
    };
  }

  if (normalized === '/id/download') {
    return {
      lang: 'id',
      title: 'Download iBooth – Software Photobooth Gratis untuk PC Windows & Mac',
      description:
        'Download software photobooth PC Windows & macOS gratis tanpa watermark. Mendukung cetak printer otomatis (native printing), mode offline untuk event, dan editor template photostrip.',
      keywords:
        'download software photobooth gratis, aplikasi photobooth pc windows mac, software photobooth offline, software photobooth cetak otomatis, iBooth',
      canonical: buildUrl('/id/download'),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'en', href: buildUrl('/download') },
        { hrefLang: 'id', href: buildUrl('/id/download') },
        { hrefLang: 'x-default', href: buildUrl('/download') },
      ],
      jsonLd: [
        {
          '@type': 'SoftwareApplication',
          name: 'iBooth Software Photobooth Desktop',
          url: buildUrl('/id/download'),
          inLanguage: 'id',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'macOS, Windows',
          softwareVersion: '0.0.1',
          isAccessibleForFree: true,
          downloadUrl: 'https://github.com/anywindo/iBooth/releases',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
          description:
            'Software photobooth open-source gratis untuk Windows dan macOS dengan fitur cetak otomatis, editor frame, dan dukungan acara offline.',
        },
      ],
    };
  }

  if (normalized === '/privacy') {
    return {
      lang: 'en',
      title: 'Privacy Policy – iBooth',
      description: 'Read how iBooth handles camera permissions, photo strips, and cloud templates.',
      canonical: buildUrl('/privacy'),
      robots: 'index, follow',
    };
  }

  if (normalized === '/terms') {
    return {
      lang: 'en',
      title: 'Terms of Service – iBooth',
      description: 'Terms of service for using iBooth online photo booth and desktop software.',
      canonical: buildUrl('/terms'),
      robots: 'index, follow',
    };
  }

  // Private, auth, session share, or app-only routes -> noindex
  return {
    lang: 'en',
    title: 'iBooth – Online Photo Booth',
    description: 'iBooth online photo booth workspace.',
    canonical: buildUrl(normalized),
    robots: 'noindex, nofollow',
  };
}
