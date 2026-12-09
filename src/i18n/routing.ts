import { defineRouting } from "next-intl/routing";

export const LOCALES = ["fr", "en", "de", "es", "it", "nl"] as const;
export type AppLocale = (typeof LOCALES)[number];
export const NON_DEFAULT_LOCALES = ["en", "de", "es", "it", "nl"] as const;
export type NonDefaultLocale = (typeof NON_DEFAULT_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = "fr";

export interface LocaleMeta {
  code: AppLocale;
  label: string;
  shortLabel: string;
  flag: string;
  intlTag: string;
}

export const LOCALE_META: Record<AppLocale, LocaleMeta> = {
  fr: {
    code: "fr",
    label: "Français",
    shortLabel: "FR",
    flag: "🇫🇷",
    intlTag: "fr-FR",
  },
  en: {
    code: "en",
    label: "English",
    shortLabel: "EN",
    flag: "🇬🇧",
    intlTag: "en-GB",
  },
  de: {
    code: "de",
    label: "Deutsch",
    shortLabel: "DE",
    flag: "🇩🇪",
    intlTag: "de-DE",
  },
  es: {
    code: "es",
    label: "Español",
    shortLabel: "ES",
    flag: "🇪🇸",
    intlTag: "es-ES",
  },
  it: {
    code: "it",
    label: "Italiano",
    shortLabel: "IT",
    flag: "🇮🇹",
    intlTag: "it-IT",
  },
  nl: {
    code: "nl",
    label: "Nederlands",
    shortLabel: "NL",
    flag: "🇳🇱",
    intlTag: "nl-NL",
  },
};

export function normalizeLocale(value?: string | null): AppLocale {
  if (!value) return DEFAULT_LOCALE;
  const lower = value.trim().toLowerCase().slice(0, 2);
  return (LOCALES as readonly string[]).includes(lower)
    ? (lower as AppLocale)
    : DEFAULT_LOCALE;
}

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
});
