export const LEGAL_DOCS = [
  { id: 'privacy', labelKey: 'info.privacyName', descKey: 'info.privacyDesc' },
  { id: 'terms', labelKey: 'info.termsName', descKey: 'info.termsDesc' },
  { id: 'cookies', labelKey: 'info.cookieName', descKey: 'info.cookieDesc' },
  { id: 'security', labelKey: 'info.securityName', descKey: 'info.securityDesc' },
  { id: 'license', labelKey: 'info.licenseName', descKey: 'info.licenseDesc' },
];

export const LEGAL_PAGES = LEGAL_DOCS.map((doc) => doc.id);

export function isIndonesianLanguage(language = '') {
  return String(language).toLowerCase().startsWith('id');
}

export function legalPath(page, language = '') {
  const slug = LEGAL_PAGES.includes(page) ? page : 'privacy';
  return isIndonesianLanguage(language) ? `/id/${slug}` : `/${slug}`;
}

export function isLegalPath(pathname = '') {
  const path = String(pathname || '').replace(/\/+$/, '') || '/';
  return /^\/(?:id\/)?(?:privacy|terms|cookies|license|security)$/.test(path);
}
