import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import {
  DEFAULT_LOCALE,
  DICTIONARIES,
  getActiveLocale,
  normalizeLocale,
  setActiveLocale,
  translateWithDict,
  type Locale,
  type TranslationDictionary,
} from "../i18n";
import { apiClient, tokenStorage } from "../api/client";
import { portalClient, portalTokenStorage } from "../portal/api";

// Strictly isolated UI locale key (never overlaps with ankelba_auth_token, ankelba_portal_token, or ankelba_operator_token).
export const LOCALE_STORAGE_KEY = "ankelba_locale";

interface LanguageContextValue {
  locale: Locale;
  dict: TranslationDictionary;
  ready: boolean;
  setLocale: (next: Locale) => Promise<void>;
  t: (key: string, params?: Record<string, string | number | null | undefined>) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

let profileLocaleSubscriber: ((preferred?: string | null) => void) | null = null;

async function hasExplicitStoredLocale(): Promise<boolean> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      return !!window.localStorage.getItem(LOCALE_STORAGE_KEY);
    }
    const stored = await SecureStore.getItemAsync(LOCALE_STORAGE_KEY);
    return !!stored;
  } catch {
    return false;
  }
}

export async function hydrateLocaleIfUnset(preferred?: string | null): Promise<void> {
  if (!preferred) return;
  const alreadySet = await hasExplicitStoredLocale();
  if (alreadySet) return;
  profileLocaleSubscriber?.(preferred);
}

async function readStoredLocale(): Promise<Locale> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      return normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
    }
    const stored = await SecureStore.getItemAsync(LOCALE_STORAGE_KEY);
    return normalizeLocale(stored);
  } catch {
    return DEFAULT_LOCALE;
  }
}

async function writeStoredLocale(locale: Locale): Promise<void> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } else {
      await SecureStore.setItemAsync(LOCALE_STORAGE_KEY, locale);
    }
  } catch { }
}

function applyLocaleSideEffects(locale: Locale): void {
  setActiveLocale(locale);
  apiClient.defaults.headers.common["Accept-Language"] = locale;
  portalClient.defaults.headers.common["Accept-Language"] = locale;

  if (Platform.OS === "web" && typeof document !== "undefined") {
    const html = document.documentElement;
    html.lang = locale;
    html.classList.remove("lang-en", "lang-am");
    html.classList.add(`lang-${locale}`);
  }
}

async function syncLocaleToBackend(locale: Locale): Promise<void> {
  try {
    const parentToken = await tokenStorage.getToken();
    if (parentToken) {
      await apiClient.patch("/auth/language", { preferred_language: locale }, { skipSessionExpiry: true } as any);
      return;
    }
  } catch { }

  try {
    const staffToken = portalTokenStorage.getToken();
    if (staffToken) {
      await portalClient.patch("/auth/language", { preferred_language: locale }, { skipSessionExpiry: true } as any);
    }
  } catch { }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      const initial = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
      applyLocaleSideEffects(initial);
      return initial;
    }
    return getActiveLocale();
  });
  const [ready, setReady] = useState<boolean>(Platform.OS === "web");

  useEffect(() => {
    let mounted = true;
    profileLocaleSubscriber = (preferred) => {
      if (!mounted || !preferred) return;
      const clean = normalizeLocale(preferred);
      applyLocaleSideEffects(clean);
      setLocaleState(clean);
      void writeStoredLocale(clean);
    };
    readStoredLocale().then((stored) => {
      if (!mounted) return;
      applyLocaleSideEffects(stored);
      setLocaleState(stored);
      setReady(true);
    });
    return () => {
      mounted = false;
      profileLocaleSubscriber = null;
    };
  }, []);

  const setLocale = useCallback(async (next: Locale) => {
    const clean = normalizeLocale(next);
    applyLocaleSideEffects(clean);
    setLocaleState(clean);
    await writeStoredLocale(clean);
    void syncLocaleToBackend(clean);
  }, []);

  const dict = DICTIONARIES[locale] ?? DICTIONARIES.en;

  const t = useCallback(
    (key: string, params?: Record<string, string | number | null | undefined>) =>
      translateWithDict(dict, DICTIONARIES.en, key, params),
    [dict],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({ locale, dict, ready, setLocale, t }),
    [locale, dict, ready, setLocale, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    const fallbackLocale = getActiveLocale();
    const fallbackDict = DICTIONARIES[fallbackLocale] ?? DICTIONARIES.en;
    return {
      locale: fallbackLocale,
      dict: fallbackDict,
      ready: true,
      setLocale: async (next: Locale) => {
        applyLocaleSideEffects(normalizeLocale(next));
      },
      t: (key: string, params?: Record<string, string | number | null | undefined>) =>
        translateWithDict(fallbackDict, DICTIONARIES.en, key, params),
    };
  }
  return ctx;
}
