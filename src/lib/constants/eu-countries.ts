import type { AppLocale } from "@/i18n/routing";

export interface EuCountry {
  code: string;
  name: string;
}

export const EU_COUNTRIES: readonly EuCountry[] = [
  { code: "DE", name: "Allemagne" },
  { code: "AT", name: "Autriche" },
  { code: "BE", name: "Belgique" },
  { code: "BG", name: "Bulgarie" },
  { code: "CY", name: "Chypre" },
  { code: "HR", name: "Croatie" },
  { code: "DK", name: "Danemark" },
  { code: "ES", name: "Espagne" },
  { code: "EE", name: "Estonie" },
  { code: "FI", name: "Finlande" },
  { code: "FR", name: "France" },
  { code: "GR", name: "Grèce" },
  { code: "HU", name: "Hongrie" },
  { code: "IE", name: "Irlande" },
  { code: "IT", name: "Italie" },
  { code: "LV", name: "Lettonie" },
  { code: "LT", name: "Lituanie" },
  { code: "LU", name: "Luxembourg" },
  { code: "MT", name: "Malte" },
  { code: "NL", name: "Pays-Bas" },
  { code: "PL", name: "Pologne" },
  { code: "PT", name: "Portugal" },
  { code: "CZ", name: "République tchèque" },
  { code: "RO", name: "Roumanie" },
  { code: "SK", name: "Slovaquie" },
  { code: "SI", name: "Slovénie" },
  { code: "SE", name: "Suède" },
] as const;

export const EU_PHONE_PREFERRED_COUNTRIES: string[] = [
  "fr",
  "be",
  "de",
  "es",
  "it",
  "nl",
  "pt",
  "lu",
  "at",
  "ie",
  "pl",
  "se",
  "dk",
  "fi",
  "gr",
  "cz",
  "ro",
  "hu",
  "sk",
  "si",
  "hr",
  "bg",
  "ee",
  "lv",
  "lt",
  "cy",
  "mt",
];

export function getEuCountryName(code: string, locale: AppLocale = "fr"): string {
  const upper = code.trim().toUpperCase();
  if (!upper) return "";
  try {
    const displayNames = new Intl.DisplayNames([locale], { type: "region" });
    const localized = displayNames.of(upper);
    if (localized && localized !== upper) return localized;
  } catch {
    // fallback below
  }
  return EU_COUNTRIES.find((c) => c.code === upper)?.name ?? upper;
}

export function getEuCountriesForLocale(locale: AppLocale = "fr"): EuCountry[] {
  return EU_COUNTRIES.map((c) => ({
    code: c.code,
    name: getEuCountryName(c.code, locale),
  })).sort((a, b) => a.name.localeCompare(b.name, locale));
}
