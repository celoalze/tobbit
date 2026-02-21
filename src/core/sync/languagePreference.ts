import { APP_ID } from '@/core/config';
import { StorageService } from '@/core/services/StorageService';

export const SUPPORTED_LANGUAGES = ['en', 'pt', 'es'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const LANGUAGE_PREFERENCE_KEY = `${APP_ID}_language_preference`;

export function normalizeLanguageCode(value: string | null | undefined): SupportedLanguage | null {
  if (!value) return null;
  const base = value.trim().toLowerCase().split('-')[0];
  return SUPPORTED_LANGUAGES.includes(base as SupportedLanguage) ? (base as SupportedLanguage) : null;
}

export async function getStoredLanguagePreference(): Promise<SupportedLanguage | null> {
  try {
    const stored = await StorageService.general.getItem(LANGUAGE_PREFERENCE_KEY);
    return normalizeLanguageCode(stored);
  } catch (error) {
    console.warn('[i18n] Failed to read language preference', error);
    return null;
  }
}

export async function saveLanguagePreference(language: string): Promise<void> {
  const normalized = normalizeLanguageCode(language);
  if (!normalized) return;

  try {
    await StorageService.general.setItem(LANGUAGE_PREFERENCE_KEY, normalized);
  } catch (error) {
    console.warn('[i18n] Failed to save language preference', error);
  }
}
