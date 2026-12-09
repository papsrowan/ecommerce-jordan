import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALES, type AppLocale } from "@/i18n/routing";

function getSiteOrigin(): string {
  const raw =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://destockagepro.online";
  return raw.replace(/\/$/, "");
}

export function buildAlternates(
  locale: AppLocale,
  pathname: string,
): NonNullable<Metadata["alternates"]> {
  const origin = getSiteOrigin();
  const normalizedPath =
    pathname === "/" ? "" : pathname.startsWith("/") ? pathname : `/${pathname}`;

  const languages: Record<string, string> = {};
  for (const loc of LOCALES) {
    languages[loc] = `${origin}/${loc}${normalizedPath}`;
  }
  languages["x-default"] = `${origin}/${DEFAULT_LOCALE}${normalizedPath}`;

  return {
    canonical: `${origin}/${locale}${normalizedPath}`,
    languages,
  };
}
