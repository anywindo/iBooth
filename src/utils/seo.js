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
  inLanguage: ['id', 'en'],
};

export function buildUrl(path = '/') {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export function getRouteSeoConfig(pathname) {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/';

  if (normalized === '/' || normalized === '/catalog') {
    return {
      lang: 'id',
      title: 'iBooth – Photobooth',
      description:
        'Photobooth online gratis dan software photobooth open-source untuk Windows & Mac. Pilih atau buat template photobox ala Korea, foto lewat webcam, cetak langsung, serta ekspor GIF, video MP4 & QR code instan.',
      keywords:
        'photobooth online, photobooth online gratis, photobox online, software photobooth gratis, template photobooth, frame photobox korea, aplikasi photobooth pc, iBooth',
      canonical: buildUrl('/'),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'id', href: buildUrl('/') },
        { hrefLang: 'x-default', href: buildUrl('/') },
      ],
      jsonLd: [
        ORGANIZATION_SCHEMA,
        WEBSITE_SCHEMA,
        {
          '@type': 'WebApplication',
          name: 'iBooth Photobooth Online Indonesia',
          url: buildUrl('/'),
          inLanguage: 'id',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Web, macOS, Windows, Linux',
          isAccessibleForFree: true,
          description:
            'Platform photobooth online gratis tanpa watermark dan software photobooth PC/Mac dengan editor template drag-and-drop.',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
        },
      ],
    };
  }

  if (normalized === '/id') {
    return {
      lang: 'id',
      title: 'iBooth – Photobooth',
      description:
        'Photobooth online gratis dan software photobooth open-source untuk Windows & Mac. Pilih atau buat template photobox ala Korea, foto lewat webcam, cetak langsung, serta ekspor GIF, video MP4 & QR code instan.',
      keywords:
        'photobooth online, photobooth online gratis, photobox online, software photobooth gratis, template photobooth, frame photobox korea, aplikasi photobooth pc, iBooth',
      canonical: buildUrl('/id'),
      robots: 'index, follow',
      alternates: [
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
          operatingSystem: 'Web, macOS, Windows, Linux',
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
      lang: 'id',
      title: 'Photobooth Webcam Online – Ambil Photostrip Gratis | iBooth',
      description:
        'Gunakan kamera laptop atau ponsel untuk mengambil photostrip instan, frame 4 potong ala Korea, GIF animasi, dan video MP4 langsung di browser. Gratis dan tanpa watermark.',
      keywords:
        'photobooth webcam, photobooth online kamera, photostrip online, photobooth live, photobox kamera laptop',
      canonical: buildUrl('/booth'),
      robots: 'index, follow',
      jsonLd: [
        {
          '@type': 'WebApplication',
          name: 'iBooth Live Capture Booth',
          url: buildUrl('/booth'),
          inLanguage: 'id',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Web',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
        },
      ],
    };
  }

  if (normalized === '/download') {
    return {
      lang: 'id',
      title: 'Download iBooth – Software Photobooth Gratis untuk PC Windows & Mac',
      description:
        'Download software photobooth PC Windows & macOS gratis tanpa watermark. Mendukung cetak printer otomatis (native printing), mode offline untuk event, dan editor template photostrip.',
      keywords:
        'download software photobooth gratis, aplikasi photobooth pc windows mac, software photobooth offline, software photobooth cetak otomatis, iBooth',
      canonical: buildUrl('/download'),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'id', href: buildUrl('/download') },
        { hrefLang: 'x-default', href: buildUrl('/download') },
      ],
      jsonLd: [
        {
          '@type': 'SoftwareApplication',
          name: 'iBooth Software Photobooth Desktop',
          url: buildUrl('/download'),
          inLanguage: 'id',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'macOS, Windows, Linux',
          softwareVersion: '0.0.7',
          isAccessibleForFree: true,
          downloadUrl: 'https://github.com/anywindo/iBooth/releases',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
          description:
            'Software photobooth open-source gratis untuk Windows dan macOS dengan fitur cetak otomatis, editor frame, dan dukungan acara offline.',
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
          operatingSystem: 'macOS, Windows, Linux',
          softwareVersion: '0.0.7',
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
      lang: 'id',
      title: 'Kebijakan Privasi – iBooth',
      description: 'Baca cara iBooth menangani izin kamera, hasil photostrip, dan template cloud.',
      canonical: buildUrl('/privacy'),
      robots: 'index, follow',
    };
  }

  if (normalized === '/terms') {
    return {
      lang: 'id',
      title: 'Syarat dan Ketentuan – iBooth',
      description: 'Syarat dan ketentuan penggunaan photobooth online dan software desktop iBooth.',
      canonical: buildUrl('/terms'),
      robots: 'index, follow',
    };
  }

  if (normalized === '/cookies' || normalized === '/id/cookies') {
    return {
      lang: 'id',
      title: 'Kebijakan Cookie – iBooth',
      description: 'Pelajari cookie dan penyimpanan lokal yang dipakai iBooth dan cara mengelola pilihan Anda.',
      canonical: buildUrl(normalized),
      robots: 'index, follow',
    };
  }

  // Private, auth, session share, or app-only routes -> noindex
  return {
    lang: 'id',
    title: 'iBooth – Photobooth Online',
    description: 'Ruang kerja photobooth online iBooth.',
    canonical: buildUrl(normalized),
    robots: 'noindex, nofollow',
  };
}
