const ENV_SITE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SITE_URL) ||
  (typeof process !== 'undefined' && process.env && process.env.VITE_SITE_URL) ||
  'https://ibooth.arwndoprtma.space';
export const SITE_URL = ENV_SITE_URL.replace(/\/+$/, '');
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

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

  if (
    normalized === '/templates' ||
    normalized.startsWith('/templates/') ||
    normalized === '/id/template' ||
    normalized.startsWith('/id/template/') ||
    normalized.startsWith('/features/') ||
    normalized.startsWith('/solutions/') ||
    normalized.startsWith('/id/solusi/') ||
    normalized === '/blog' ||
    normalized.startsWith('/blog/') ||
    normalized === '/id/blog' ||
    normalized.startsWith('/id/blog/') ||
    normalized === '/creators' ||
    normalized.startsWith('/creators/')
  ) {
    return { managedByScreen: true };
  }

  if (normalized === '/' || normalized === '/catalog') {
    return {
      lang: 'id',
      title: 'iBooth Photobooth',
      description:
        'Photobooth online gratis dan software photobooth open-source untuk Windows, macOS & Linux. Pilih atau buat template photostrip, foto lewat webcam, cetak langsung, serta ekspor GIF, video MP4 & QR code instan.',
      keywords:
        'photobooth online, photobooth online gratis, photobox online, software photobooth gratis, software photobooth linux, template photobooth, template photostrip, aplikasi photobooth pc, iBooth',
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
          name: 'iBooth Photobooth',
          url: buildUrl('/'),
          inLanguage: 'id',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Web, macOS, Windows, Linux',
          isAccessibleForFree: true,
          description:
            'Platform photobooth online gratis tanpa watermark dan software photobooth Windows, macOS & Linux dengan editor template drag-and-drop.',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
        },
      ],
    };
  }

  if (normalized === '/id') {
    return {
      lang: 'id',
      title: 'iBooth Photobooth',
      description:
        'Photobooth online gratis dan software photobooth open-source untuk Windows, macOS & Linux. Pilih atau buat template photostrip, foto lewat webcam, cetak langsung, serta ekspor GIF, video MP4 & QR code instan.',
      keywords:
        'photobooth online, photobooth online gratis, photobox online, software photobooth gratis, software photobooth linux, template photobooth, template photostrip, aplikasi photobooth pc, iBooth',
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
          name: 'iBooth Photobooth',
          url: buildUrl('/id'),
          inLanguage: 'id',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Web, macOS, Windows, Linux',
          isAccessibleForFree: true,
          description:
            'Platform photobooth online gratis tanpa watermark dan software photobooth Windows, macOS & Linux dengan editor template drag-and-drop.',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
        },
      ],
    };
  }

  if (normalized === '/booth' || normalized.startsWith('/booth/')) {
    return {
      lang: 'id',
      title: 'Booth – iBooth',
      description:
        'Gunakan kamera laptop atau ponsel untuk mengambil photostrip 2x6 & 4R, GIF animasi, dan video MP4 langsung di browser. Gratis dan tanpa watermark.',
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
      title: 'Download – iBooth',
      description:
        'Download software photobooth Windows, macOS & Linux (AppImage & .deb x64/ARM64) gratis tanpa watermark. Mendukung cetak printer otomatis (native & CUPS), mode offline untuk event, dan editor template photostrip.',
      keywords:
        'download software photobooth gratis, software photobooth linux, aplikasi photobooth windows mac linux, photobooth appimage deb, software photobooth offline, software photobooth cetak otomatis, iBooth',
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
          softwareVersion: '0.1.0',
          license: 'https://www.gnu.org/licenses/agpl-3.0.html',
          isAccessibleForFree: true,
          downloadUrl: 'https://github.com/anywindo/iBooth/releases',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
          description:
            'Software photobooth open-source gratis untuk Windows, macOS, dan Linux (AppImage & .deb) dengan fitur cetak otomatis (native & CUPS), editor frame, dan dukungan acara offline.',
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Sistem operasi dan installer apa saja yang didukung iBooth Desktop?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'iBooth Desktop tersedia gratis untuk macOS (Apple Silicon & Intel .dmg), Windows (64-bit x64 & ARM64 .exe), serta Linux (AppImage dan paket .deb untuk x64 & ARM64).',
              },
            },
            {
              '@type': 'Question',
              name: 'Apakah iBooth mendukung cetak printer otomatis di Windows, macOS, dan Linux?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Ya. iBooth Desktop mendukung pencetakan langsung ke printer foto, thermal, atau inkjet melalui integrasi OS native di Windows/macOS dan CUPS di Linux, termasuk cetak multi-salinan otomatis dan strip 2x6 pada kertas 4x6.',
              },
            },
            {
              '@type': 'Question',
              name: 'Apakah iBooth bisa dipakai offline dan benar-benar gratis?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Ya, iBooth 100% gratis tanpa watermark di bawah lisensi open-source AGPL-3.0 dan mendukung penyimpanan lokal serta pencetakan offline untuk acara atau event tanpa koneksi internet stabil.',
              },
            },
          ],
        },
      ],
    };
  }

  if (normalized === '/id/download') {
    return {
      lang: 'id',
      title: 'Download – iBooth',
      description:
        'Download software photobooth Windows, macOS & Linux (AppImage & .deb x64/ARM64) gratis tanpa watermark. Mendukung cetak printer otomatis (native & CUPS), mode offline untuk event, dan editor template photostrip.',
      keywords:
        'download software photobooth gratis, software photobooth linux, aplikasi photobooth windows mac linux, photobooth appimage deb, software photobooth offline, software photobooth cetak otomatis, iBooth',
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
          softwareVersion: '0.1.0',
          license: 'https://www.gnu.org/licenses/agpl-3.0.html',
          isAccessibleForFree: true,
          downloadUrl: 'https://github.com/anywindo/iBooth/releases',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
          description:
            'Software photobooth open-source gratis untuk Windows, macOS, dan Linux (AppImage & .deb) dengan fitur cetak otomatis (native & CUPS), editor frame, dan dukungan acara offline.',
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Sistem operasi dan installer apa saja yang didukung iBooth Desktop?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'iBooth Desktop tersedia gratis untuk macOS (Apple Silicon & Intel .dmg), Windows (64-bit x64 & ARM64 .exe), serta Linux (AppImage dan paket .deb untuk x64 & ARM64).',
              },
            },
            {
              '@type': 'Question',
              name: 'Apakah iBooth mendukung cetak printer otomatis di Windows, macOS, dan Linux?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Ya. iBooth Desktop mendukung pencetakan langsung ke printer foto, thermal, atau inkjet melalui integrasi OS native di Windows/macOS dan CUPS di Linux, termasuk cetak multi-salinan otomatis dan strip 2x6 pada kertas 4x6.',
              },
            },
            {
              '@type': 'Question',
              name: 'Apakah iBooth bisa dipakai offline dan benar-benar gratis?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Ya, iBooth 100% gratis tanpa watermark di bawah lisensi open-source AGPL-3.0 dan mendukung penyimpanan lokal serta pencetakan offline untuk acara atau event tanpa koneksi internet stabil.',
              },
            },
          ],
        },
      ],
    };
  }

  if (normalized === '/products' || normalized === '/id/products') {
    const isIdPath = normalized === '/id/products';
    return {
      lang: 'id',
      title: 'Produk – iBooth',
      description:
        'Jelajahi ekosistem iBooth: photobooth webcam online, editor template drag-and-drop, aplikasi desktop gratis untuk Windows, macOS & Linux, serta mode Kiosk untuk event.',
      keywords:
        'fitur photobooth online, editor template photobooth, photobooth desktop windows mac linux, mode kiosk photobooth, iBooth',
      canonical: buildUrl(normalized),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'id', href: buildUrl(isIdPath ? '/id/products' : '/products') },
        { hrefLang: 'x-default', href: buildUrl('/products') },
      ],
    };
  }

  if (normalized === '/info' || normalized === '/id/info') {
    const isIdPath = normalized === '/id/info';
    return {
      lang: 'id',
      title: 'Info – iBooth',
      description:
        'Pelajari proyek open-source iBooth, repositori GitHub, daftar kontributor, dokumentasi lisensi AGPL-3.0, serta kebijakan privasi dan layanan.',
      keywords:
        'tentang ibooth, photobooth open source github, kontributor ibooth, lisensi agpl-3.0',
      canonical: buildUrl(normalized),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'id', href: buildUrl(isIdPath ? '/id/info' : '/info') },
        { hrefLang: 'x-default', href: buildUrl('/info') },
      ],
    };
  }

  const legalMatch = normalized.match(/^\/(id\/)?(privacy|terms|cookies|security|license)$/);
  if (legalMatch) {
    const isIdPath = Boolean(legalMatch[1]);
    const page = legalMatch[2];
    const legalSeo = {
      privacy: {
        en: {
          title: 'Privacy Policy – iBooth',
          description: 'How iBooth handles camera permission, photo sessions, accounts, and cloud templates on web and desktop.',
        },
        id: {
          title: 'Kebijakan Privasi – iBooth',
          description: 'Cara iBooth menangani izin kamera, sesi foto, akun, dan template cloud di web dan desktop.',
        },
      },
      terms: {
        en: {
          title: 'Terms of Service – iBooth',
          description: 'Terms for using the iBooth website, web photobooth, and desktop apps.',
        },
        id: {
          title: 'Syarat dan Ketentuan – iBooth',
          description: 'Ketentuan penggunaan situs, photobooth web, dan aplikasi desktop iBooth.',
        },
      },
      cookies: {
        en: {
          title: 'Cookie Policy – iBooth',
          description: 'Cookies and local storage used by iBooth on web and desktop, and how to manage your choices.',
        },
        id: {
          title: 'Kebijakan Cookie – iBooth',
          description: 'Cookie dan penyimpanan lokal yang dipakai iBooth di web dan desktop, serta cara mengelola pilihan Anda.',
        },
      },
      security: {
        en: {
          title: 'Security Policy – iBooth',
          description: 'How iBooth protects the web and desktop apps, and how to report a vulnerability.',
        },
        id: {
          title: 'Kebijakan Keamanan – iBooth',
          description: 'Cara iBooth melindungi aplikasi web dan desktop, serta cara melaporkan kerentanan.',
        },
      },
      license: {
        en: {
          title: 'License – iBooth',
          description: 'Plain-language license notice and the full GNU AGPL-3.0 text for iBooth.',
        },
        id: {
          title: 'Lisensi – iBooth',
          description: 'Ringkasan lisensi dan teks lengkap GNU AGPL-3.0 untuk iBooth.',
        },
      },
    };
    const copy = legalSeo[page][isIdPath ? 'id' : 'en'];
    return {
      lang: isIdPath ? 'id' : 'en',
      title: copy.title,
      description: copy.description,
      canonical: buildUrl(normalized),
      robots: 'index, follow',
      alternates: [
        { hrefLang: 'en', href: buildUrl(`/${page}`) },
        { hrefLang: 'id', href: buildUrl(`/id/${page}`) },
        { hrefLang: 'x-default', href: buildUrl(`/${page}`) },
      ],
    };
  }

  // Private, auth, session share, or app-only routes -> noindex
  return {
    lang: 'id',
    title: 'iBooth Photobooth',
    description: 'Ruang kerja photobooth online iBooth.',
    canonical: buildUrl(normalized),
    robots: 'noindex, nofollow',
  };
}
