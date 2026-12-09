import { z } from "zod";

const productImageUrlSchema = z
  .string()
  .trim()
  .min(1, "Image requise")
  .refine(
    (val) =>
      val.startsWith("/api/uploads/") ||
      val.startsWith("/uploads/") ||
      val.startsWith("/images/") ||
      /^https?:\/\/.+/.test(val),
    "Format d'image invalide",
  );

const paymentUrlSchema = z
  .union([
    z.string().trim().url("Lien de paiement invalide (ex: https://wise.com/...)"),
    z.literal(""),
    z.null(),
  ])
  .transform((val) => (val === "" ? null : val))
  .optional();

const productTranslationEntrySchema = z.object({
  name: z.string().trim().max(200).optional(),
  subtitle: z.string().trim().max(200).optional(),
  description: z.string().trim().max(5000).optional(),
});

export const productTranslationsSchema = z
  .object({
    en: productTranslationEntrySchema.optional(),
    de: productTranslationEntrySchema.optional(),
    es: productTranslationEntrySchema.optional(),
    it: productTranslationEntrySchema.optional(),
    nl: productTranslationEntrySchema.optional(),
  })
  .optional();

const categoryTranslationEntrySchema = z.object({
  name: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional(),
});

export const categoryTranslationsSchema = z
  .object({
    en: categoryTranslationEntrySchema.optional(),
    de: categoryTranslationEntrySchema.optional(),
    es: categoryTranslationEntrySchema.optional(),
    it: categoryTranslationEntrySchema.optional(),
    nl: categoryTranslationEntrySchema.optional(),
  })
  .optional();

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Nom requis").max(200),
  subtitle: z.string().trim().max(200).optional(),
  description: z.string().trim().min(10, "Description requise"),
  basePrice: z.coerce.number().int().min(0),
  compareAtPrice: z.coerce.number().int().min(0).optional().nullable(),
  currency: z.string().default("EUR"),
  categoryId: z.string().min(1, "Catégorie requise"),
  brandId: z.string().optional().nullable(),
  paymentUrl: paymentUrlSchema,
  translations: productTranslationsSchema,
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  images: z
    .array(
      z.object({
        url: productImageUrlSchema,
        altText: z.string().optional().nullable(),
        isPrimary: z.boolean().default(false),
        sortOrder: z.number().int().default(0),
      }),
    )
    .min(1, "Au moins une image requise"),
  variants: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Nom de la variante requis"),
        sku: z.string().trim().min(2, "SKU requis"),
        size: z.string().trim().optional().nullable(),
        color: z.string().trim().optional().nullable(),
        colorHex: z.string().trim().optional().nullable(),
        price: z.coerce.number().int().min(0),
        compareAtPrice: z.coerce.number().int().min(0).optional().nullable(),
        initialStock: z.coerce.number().int().min(0).default(0),
        lowStockThreshold: z.coerce.number().int().min(0).default(5),
      }),
    )
    .min(1, "Au moins une variante requise"),
});

export const updateProductSchema = createProductSchema.partial().extend({
  sizes: z.array(z.string().trim().min(1).max(40)).optional(),
  variantStocks: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.coerce.number().int().min(0),
      }),
    )
    .optional(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Nom de catégorie requis").max(100),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  parentId: z.string().optional().nullable(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
  translations: categoryTranslationsSchema,
});

export const updateCategorySchema = createCategorySchema.partial();

export const createBrandSchema = z.object({
  name: z.string().trim().min(2, "Nom de marque requis").max(100),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const adjustStockSchema = z.object({
  variantId: z.string().min(1),
  quantityDelta: z.coerce.number().int(),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  reason: z.string().trim().min(2).max(200),
});

export const createCouponSchema = z.object({
  code: z.string().trim().min(2).max(50).toUpperCase(),
  description: z.string().trim().max(300).optional().nullable(),
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: z.coerce.number().int().min(1),
  minOrderAmount: z.coerce.number().int().min(0).optional().nullable(),
  maxDiscountAmount: z.coerce.number().int().min(0).optional().nullable(),
  maxUses: z.coerce.number().int().min(1).optional().nullable(),
  perUserLimit: z.coerce.number().int().min(1).default(1),
  startsAt: z.coerce.date().optional().nullable(),
  expiresAt: z.coerce.date().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateStoreSettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(100),
  storeTagline: z.string().trim().max(200).optional().nullable(),
  contactEmail: z.string().email(),
  contactPhone: z.string().max(30).optional().nullable(),
  currency: z.string().min(3).max(5),
  freeShippingThreshold: z.coerce.number().int().min(0).optional().nullable(),
  heroTitle: z.string().trim().min(2).max(200),
  heroSubtitle: z.string().trim().min(2).max(500),
  heroBannerUrl: z.string().url().optional().nullable(),
  promoBannerText: z.string().trim().max(300).optional().nullable(),
  promoBannerActive: z.boolean(),
});

export const assignUserRoleSchema = z.object({
  roleCode: z.enum(["SUPER_ADMIN", "ADMIN", "MANAGER", "CUSTOMER"]),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateStoreSettingsInput = z.infer<typeof updateStoreSettingsSchema>;
export type AssignUserRoleInput = z.infer<typeof assignUserRoleSchema>;
