import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en/translation.json';
import id from './locales/id/translation.json';

export const LANGUAGES = ['en', 'id'];

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      id: { translation: id },
    },
    fallbackLng: 'id',
    supportedLngs: LANGUAGES,
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    detection: {
      // Order: saved choice, then fallback "id".
      order: ['localStorage'],
      lookupLocalStorage: 'ibooth-language',
      caches: ['localStorage'],
    },
    interpolation: { escapeValue: false },
  });

export function setLanguage(lang) {
  const next = LANGUAGES.includes(lang) ? lang : 'id';
  return i18n.changeLanguage(next);
}

export function toggleLanguage() {
  return setLanguage(i18n.language === 'id' ? 'en' : 'id');
}

export default i18n;
