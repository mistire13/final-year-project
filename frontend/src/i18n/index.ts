import { en } from "./dictionaries/en";
import { am } from "./dictionaries/am";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale, type TranslationDictionary } from "./types";
import { translateWithDict } from "./helpers";

export const DICTIONARIES: Record<Locale, TranslationDictionary> = {
  en,
  am,
};

let currentLocale: Locale = DEFAULT_LOCALE;

export function normalizeLocale(raw?: string | null): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (base === "am" || base === "en") return base;
  return DEFAULT_LOCALE;
}

export function getActiveLocale(): Locale {
  return currentLocale;
}

export function setActiveLocale(next: Locale): void {
  currentLocale = normalizeLocale(next);
}

export function getDictionary(locale: Locale = currentLocale): TranslationDictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function tStatic(
  key: string,
  params?: Record<string, string | number | null | undefined>,
  locale: Locale = currentLocale,
): string {
  return translateWithDict(getDictionary(locale), DICTIONARIES.en, key, params);
}

export * from "./types";
export * from "./helpers";
export { SUPPORTED_LOCALES };

