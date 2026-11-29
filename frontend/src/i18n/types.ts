import { en } from "./dictionaries/en";

export type Locale = "en" | "am";

type DeepStringTuple<T extends readonly unknown[]> = readonly string[];

export type DeepWiden<T> = T extends string
  ? string
  : T extends readonly string[]
    ? DeepStringTuple<T>
    : T extends Record<string, unknown>
      ? { readonly [K in keyof T]: DeepWiden<T[K]> }
      : T;

export type TranslationDictionary = DeepWiden<typeof en>;

export interface LocaleOption {
  code: Locale;
  label: string;
  nativeLabel: string;
  shortLabel: string;
}

export const SUPPORTED_LOCALES: readonly LocaleOption[] = [
  { code: "en", label: "English", nativeLabel: "English", shortLabel: "EN" },
  { code: "am", label: "Amharic", nativeLabel: "አማርኛ", shortLabel: "አማ" },
] as const;

export const DEFAULT_LOCALE: Locale = "en";

