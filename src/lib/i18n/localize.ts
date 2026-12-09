import {
  DEFAULT_LOCALE,
  NON_DEFAULT_LOCALES,
  type AppLocale,
  type NonDefaultLocale,
} from "@/i18n/routing";

export interface ProductTranslationFields {
  name?: string;
  subtitle?: string;
  description?: string;
}

export interface CategoryTranslationFields {
  name?: string;
  description?: string;
}

export type ProductTranslationsMap = Partial<
  Record<NonDefaultLocale, ProductTranslationFields>
>;

export type CategoryTranslationsMap = Partial<
  Record<NonDefaultLocale, CategoryTranslationFields>
>;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseProductTranslations(raw: unknown): ProductTranslationsMap {
  if (!isPlainRecord(raw)) return {};
  const result: ProductTranslationsMap = {};
  for (const loc of NON_DEFAULT_LOCALES) {
    const entry = raw[loc];
    if (!isPlainRecord(entry)) continue;
    const fields: ProductTranslationFields = {};
    if (typeof entry.name === "string" && entry.name.trim()) {
      fields.name = entry.name.trim();
    }
    if (typeof entry.subtitle === "string" && entry.subtitle.trim()) {
      fields.subtitle = entry.subtitle.trim();
    }
    if (typeof entry.description === "string" && entry.description.trim()) {
      fields.description = entry.description.trim();
    }
    if (Object.keys(fields).length > 0) {
      result[loc] = fields;
    }
  }
  return result;
}

export function parseCategoryTranslations(
  raw: unknown,
): CategoryTranslationsMap {
  if (!isPlainRecord(raw)) return {};
  const result: CategoryTranslationsMap = {};
  for (const loc of NON_DEFAULT_LOCALES) {
    const entry = raw[loc];
    if (!isPlainRecord(entry)) continue;
    const fields: CategoryTranslationFields = {};
    if (typeof entry.name === "string" && entry.name.trim()) {
      fields.name = entry.name.trim();
    }
    if (typeof entry.description === "string" && entry.description.trim()) {
      fields.description = entry.description.trim();
    }
    if (Object.keys(fields).length > 0) {
      result[loc] = fields;
    }
  }
  return result;
}

export function localizeProduct<
  T extends {
    name: string;
    subtitle?: string | null;
    description?: string;
    translations?: unknown;
  },
>(product: T, locale: AppLocale): {
  name: string;
  subtitle: string | null;
  description: string;
} {
  if (locale === DEFAULT_LOCALE) {
    return {
      name: product.name,
      subtitle: product.subtitle ?? null,
      description: product.description ?? "",
    };
  }

  const map = parseProductTranslations(product.translations);
  const entry = map[locale as NonDefaultLocale];

  return {
    name: entry?.name || product.name,
    subtitle: entry?.subtitle || product.subtitle || null,
    description: entry?.description || product.description || "",
  };
}

export function localizeCategory<
  T extends {
    name: string;
    description?: string | null;
    translations?: unknown;
  },
>(category: T, locale: AppLocale): {
  name: string;
  description: string | null;
} {
  if (locale === DEFAULT_LOCALE) {
    return {
      name: category.name,
      description: category.description ?? null,
    };
  }

  const map = parseCategoryTranslations(category.translations);
  const entry = map[locale as NonDefaultLocale];

  return {
    name: entry?.name || category.name,
    description: entry?.description || category.description || null,
  };
}

export function countTranslatedLocales(raw: unknown): number {
  if (!isPlainRecord(raw)) return 0;
  let count = 0;
  for (const loc of NON_DEFAULT_LOCALES) {
    const entry = raw[loc];
    if (!isPlainRecord(entry)) continue;
    const hasValue = Object.values(entry).some(
      (v) => typeof v === "string" && v.trim().length > 0,
    );
    if (hasValue) count++;
  }
  return count;
}
