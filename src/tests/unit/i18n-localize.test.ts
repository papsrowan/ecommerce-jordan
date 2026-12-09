import { describe, expect, it } from "vitest";
import fr from "../../../messages/fr.json";
import en from "../../../messages/en.json";
import de from "../../../messages/de.json";
import es from "../../../messages/es.json";
import itMsg from "../../../messages/it.json";
import nl from "../../../messages/nl.json";
import { LOCALES } from "@/i18n/routing";
import { getEuCountriesForLocale, getEuCountryName } from "@/lib/constants/eu-countries";
import {
  countTranslatedLocales,
  localizeCategory,
  localizeProduct,
} from "@/lib/i18n/localize";
import { buildAlternates } from "@/lib/i18n/seo";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

describe("i18n message dictionaries", () => {
  const allMessages = {
    fr,
    en,
    de,
    es,
    it: itMsg,
    nl,
  };

  it("has identical keys across all 6 locales without empty values", () => {
    const baseKeys = collectLeafKeys(fr);
    expect(baseKeys.length).toBeGreaterThan(150);

    for (const locale of LOCALES) {
      const dict = allMessages[locale];
      const keys = collectLeafKeys(dict);
      expect(keys).toEqual(baseKeys);

      for (const ns of Object.values(dict)) {
        for (const val of Object.values(ns)) {
          expect(typeof val).toBe("string");
          expect((val as string).trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("localizeProduct & localizeCategory", () => {
  const baseProduct = {
    name: "Vélo Électrique Urbain",
    subtitle: "Autonomie 100 km",
    description: "Description française complète",
    translations: {
      en: {
        name: "Urban Electric Bike",
        subtitle: "100 km range",
        description: "Full English description",
      },
      de: {
        name: "Urban E-Bike",
      },
    },
  };

  it("returns base French fields for fr locale", () => {
    const res = localizeProduct(baseProduct, "fr");
    expect(res.name).toBe("Vélo Électrique Urbain");
    expect(res.subtitle).toBe("Autonomie 100 km");
    expect(res.description).toBe("Description française complète");
  });

  it("returns translated fields when present and falls back to French when missing", () => {
    const enRes = localizeProduct(baseProduct, "en");
    expect(enRes.name).toBe("Urban Electric Bike");
    expect(enRes.subtitle).toBe("100 km range");
    expect(enRes.description).toBe("Full English description");

    const deRes = localizeProduct(baseProduct, "de");
    expect(deRes.name).toBe("Urban E-Bike");
    expect(deRes.subtitle).toBe("Autonomie 100 km");
    expect(deRes.description).toBe("Description française complète");

    const nlRes = localizeProduct(baseProduct, "nl");
    expect(nlRes.name).toBe("Vélo Électrique Urbain");
  });

  it("localizes categories with fallback", () => {
    const cat = {
      name: "Mobilité & Vélos",
      description: "Vélos et trottinettes",
      translations: {
        es: { name: "Movilidad y Bicicletas" },
      },
    };

    expect(localizeCategory(cat, "es")).toEqual({
      name: "Movilidad y Bicicletas",
      description: "Vélos et trottinettes",
    });
    expect(localizeCategory(cat, "it")).toEqual({
      name: "Mobilité & Vélos",
      description: "Vélos et trottinettes",
    });
  });

  it("counts translated non-default locales accurately", () => {
    expect(countTranslatedLocales(baseProduct.translations)).toBe(2);
    expect(countTranslatedLocales(null)).toBe(0);
    expect(countTranslatedLocales({ en: { name: "   " } })).toBe(0);
  });
});

describe("EU countries localization & SEO alternates", () => {
  it("returns 27 EU countries for every locale", () => {
    for (const locale of LOCALES) {
      const list = getEuCountriesForLocale(locale);
      expect(list).toHaveLength(27);
      expect(list.some((c) => c.code === "FR")).toBe(true);
      expect(list.some((c) => c.code === "DE")).toBe(true);
    }
    expect(getEuCountryName("DE", "en").toLowerCase()).toContain("germany");
    expect(getEuCountryName("DE", "fr").toLowerCase()).toContain("allemagne");
  });

  it("builds canonical and hreflang alternates for all 6 locales", () => {
    const alt = buildAlternates("de", "/products/velo-x");
    expect(alt.canonical).toMatch(/\/de\/products\/velo-x$/);
    const langs = alt.languages as Record<string, string>;
    expect(Object.keys(langs)).toEqual(
      expect.arrayContaining(["fr", "en", "de", "es", "it", "nl", "x-default"]),
    );
    expect(langs["x-default"]).toMatch(/\/fr\/products\/velo-x$/);
  });
});
