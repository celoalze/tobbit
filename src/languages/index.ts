import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import pt from './pt.json';
import es from './es.json';
import {
  SUPPORTED_LANGUAGES,
  normalizeLanguageCode,
  getStoredLanguagePreference,
  saveLanguagePreference,
} from '@/core/sync/languagePreference';

const resources = {
  en: {
    translation: en,
  },
  pt: {
    translation: pt,
  },
  es: {
    translation: es,
  },
};

const detectDeviceLanguage = () => {
  if (typeof navigator === 'undefined' || !navigator.language) return 'en';
  const normalized = normalizeLanguageCode(navigator.language);
  return normalized ?? 'en';
};

i18n.use(initReactI18next).init({
  resources,
  lng: detectDeviceLanguage(),
  fallbackLng: 'en',
  supportedLngs: SUPPORTED_LANGUAGES,
  nonExplicitSupportedLngs: true,
  compatibilityJSON: 'v4',
  interpolation: {
    escapeValue: false,
  },
});

let hasHydratedLanguagePreference = false;

void getStoredLanguagePreference()
  .then(async (storedLanguage) => {
    if (storedLanguage && i18n.resolvedLanguage !== storedLanguage) {
      await i18n.changeLanguage(storedLanguage);
    }
  })
  .finally(() => {
    hasHydratedLanguagePreference = true;
  });

i18n.on('languageChanged', (language) => {
  if (!hasHydratedLanguagePreference) return;
  void saveLanguagePreference(language);
});

export default i18n;
