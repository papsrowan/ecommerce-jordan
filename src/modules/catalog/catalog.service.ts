import { Prisma, ReviewStatus } from "@prisma/client";
import { DEFAULT_LOCALE, type AppLocale } from "@/i18n/routing";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { localizeCategory, localizeProduct } from "@/lib/i18n/localize";
import type { CatalogQueryInput } from "@/modules/catalog/catalog.schemas";

const productCardInclude = {
  category: { select: { id: true, name: true, slug: true, translations: true } },
  brand: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: "asc" as const } },
  variants: {
    where: { isActive: true },
    include: { inventory: true },
    orderBy: { price: "asc" as const },
  },
} satisfies Prisma.ProductInclude;

export type ProductCardEntity = Prisma.ProductGetPayload<{
  include: typeof productCardInclude;
}>;

export function serializeProductCard(
  product: ProductCardEntity,
  locale: AppLocale = DEFAULT_LOCALE,
) {
  const totalAvailableStock = product.variants.reduce((sum, v) => {
    const qty = v.inventory?.quantity ?? 0;
    const res = v.inventory?.reserved ?? 0;
    return sum + Math.max(0, qty - res);
  }, 0);

  const colors = Array.from(
    new Map(
      product.variants
        .filter((v) => v.color)
        .map((v) => [
          v.color!,
          { color: v.color!, colorHex: v.colorHex ?? "#111827" },
        ]),
    ).values(),
  );

  const locProd = localizeProduct(product, locale);
  const locCat = localizeCategory(product.category, locale);

  return {
    id: product.id,
    name: locProd.name,
    slug: product.slug,
    subtitle: locProd.subtitle,
    basePrice: product.basePrice,
    compareAtPrice: product.compareAtPrice,
    currency: product.currency,
    isFeatured: product.isFeatured,
    ratingAvg: product.ratingAvg,
    reviewCount: product.reviewCount,
    salesCount: product.salesCount,
    category: {
      id: product.category.id,
      name: locCat.name,
      slug: product.category.slug,
    },
    brand: product.brand,
    primaryImage:
      product.images.find((i) => i.isPrimary)?.url ??
      product.images[0]?.url ??
      null,
    inStock: totalAvailableStock > 0,
    totalAvailableStock,
    colors,
  };
}

export async function getStoreHomeData(locale: AppLocale = DEFAULT_LOCALE) {
  try {
    const [settings, categories, featuredProducts, bestSellers, newArrivals] =
      await Promise.all([
        prisma.storeSetting.findUnique({ where: { id: "default" } }),
        prisma.category.findMany({
          where: { isActive: true, parentId: null },
          include: {
            children: {
              where: { isActive: true },
              orderBy: { sortOrder: "asc" },
            },
          },
          orderBy: { sortOrder: "asc" },
        }),
        prisma.product.findMany({
          where: { isActive: true, isFeatured: true },
          include: productCardInclude,
          orderBy: { createdAt: "desc" },
          take: 4,
        }),
        prisma.product.findMany({
          where: { isActive: true },
          include: productCardInclude,
          orderBy: { salesCount: "desc" },
          take: 4,
        }),
        prisma.product.findMany({
          where: { isActive: true },
          include: productCardInclude,
          orderBy: { createdAt: "desc" },
          take: 4,
        }),
      ]);

    return {
      settings,
      categories: categories.map((cat) => {
        const locCat = localizeCategory(cat, locale);
        return {
          ...cat,
          name: locCat.name,
          description: locCat.description,
          children: cat.children.map((child) => {
            const locChild = localizeCategory(child, locale);
            return {
              ...child,
              name: locChild.name,
              description: locChild.description,
            };
          }),
        };
      }),
      featuredProducts: featuredProducts.map((p) =>
        serializeProductCard(p, locale),
      ),
      bestSellers: bestSellers.map((p) => serializeProductCard(p, locale)),
      newArrivals: newArrivals.map((p) => serializeProductCard(p, locale)),
    };
  } catch (error) {
    console.warn(
      "[getStoreHomeData] Database unavailable (e.g. build step), fallback to empty state.",
      error,
    );
    return {
      settings: null,
      categories: [],
      featuredProducts: [],
      bestSellers: [],
      newArrivals: [],
    };
  }
}

export async function listCategoriesTree(locale: AppLocale = DEFAULT_LOCALE) {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true, parentId: null },
      include: {
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        },
        _count: { select: { products: true } },
      },
      orderBy: { sortOrder: "asc" },
    });
    return categories.map((cat) => {
      const locCat = localizeCategory(cat, locale);
      return {
        ...cat,
        name: locCat.name,
        description: locCat.description,
        children: cat.children.map((child) => {
          const locChild = localizeCategory(child, locale);
          return {
            ...child,
            name: locChild.name,
            description: locChild.description,
          };
        }),
      };
    });
  } catch {
    return [];
  }
}

export async function getCategoryBySlug(
  slug: string,
  locale: AppLocale = DEFAULT_LOCALE,
) {
  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      parent: {
        select: { id: true, name: true, slug: true, translations: true },
      },
      children: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  if (!category || !category.isActive) {
    throw AppError.notFound("Catégorie introuvable.");
  }

  const locCat = localizeCategory(category, locale);
  const locParent = category.parent
    ? localizeCategory(category.parent, locale)
    : null;

  return {
    ...category,
    name: locCat.name,
    description: locCat.description,
    parent: category.parent
      ? {
          id: category.parent.id,
          name: locParent!.name,
          slug: category.parent.slug,
        }
      : null,
    children: category.children.map((child) => {
      const locChild = localizeCategory(child, locale);
      return {
        ...child,
        name: locChild.name,
        description: locChild.description,
      };
    }),
  };
}

export async function listActiveBrands() {
  try {
    return await prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
  } catch {
    return [];
  }
}

export async function listCatalogProducts(
  query: CatalogQueryInput,
  locale: AppLocale = DEFAULT_LOCALE,
) {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
  };

  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: "insensitive" } },
      { subtitle: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
      { brand: { name: { contains: query.q, mode: "insensitive" } } },
      { category: { name: { contains: query.q, mode: "insensitive" } } },
      {
        variants: {
          some: { sku: { contains: query.q, mode: "insensitive" } },
        },
      },
    ];
  }

  if (query.category) {
    const cat = await prisma.category.findUnique({
      where: { slug: query.category },
      include: { children: { select: { id: true } } },
    });
    if (cat) {
      const categoryIds = [cat.id, ...cat.children.map((c) => c.id)];
      where.categoryId = { in: categoryIds };
    } else {
      where.categoryId = "__nonexistent__";
    }
  }

  if (query.brand) {
    where.brand = { slug: query.brand };
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.basePrice = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  if (query.inStock) {
    where.variants = {
      some: {
        isActive: true,
        inventory: {
          quantity: { gt: 0 },
        },
      },
    };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput = (() => {
    switch (query.sort) {
      case "price_asc":
        return { basePrice: "asc" };
      case "price_desc":
        return { basePrice: "desc" };
      case "popular":
        return { salesCount: "desc" };
      case "rating":
        return { ratingAvg: "desc" };
      case "newest":
      default:
        return { createdAt: "desc" };
    }
  })();

  const skip = (query.page - 1) * query.limit;

  const [total, rawItems] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: productCardInclude,
      orderBy,
      skip,
      take: query.limit,
    }),
  ]);

  let items = rawItems.map((p) => serializeProductCard(p, locale));
  if (query.inStock) {
    items = items.filter((item) => item.inStock);
  }

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function quickSearchProducts(
  q: string,
  locale: AppLocale = DEFAULT_LOCALE,
) {
  const term = q.trim();
  if (!term) return [];

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { subtitle: { contains: term, mode: "insensitive" } },
        { brand: { name: { contains: term, mode: "insensitive" } } },
        { category: { name: { contains: term, mode: "insensitive" } } },
      ],
    },
    include: productCardInclude,
    orderBy: { salesCount: "desc" },
    take: 6,
  });

  return products.map((p) => serializeProductCard(p, locale));
}

export async function getProductBySlug(
  slug: string,
  locale: AppLocale = DEFAULT_LOCALE,
) {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      category: {
        include: {
          parent: {
            select: { id: true, name: true, slug: true, translations: true },
          },
        },
      },
      brand: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        where: { isActive: true },
        include: { inventory: true },
        orderBy: [{ size: "asc" }, { price: "asc" }],
      },
      reviews: {
        where: { status: ReviewStatus.APPROVED },
        include: {
          user: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
    },
  });

  if (!product || !product.isActive) {
    throw AppError.notFound("Produit introuvable.");
  }

  const relatedRaw = await prisma.product.findMany({
    where: {
      isActive: true,
      categoryId: product.categoryId,
      id: { not: product.id },
    },
    include: productCardInclude,
    orderBy: { salesCount: "desc" },
    take: 4,
  });

  const locProd = localizeProduct(product, locale);
  const locCat = localizeCategory(product.category, locale);
  const locParent = product.category.parent
    ? localizeCategory(product.category.parent, locale)
    : null;

  return {
    ...product,
    name: locProd.name,
    subtitle: locProd.subtitle,
    description: locProd.description,
    category: {
      ...product.category,
      name: locCat.name,
      description: locCat.description,
      parent: product.category.parent
        ? {
            id: product.category.parent.id,
            name: locParent!.name,
            slug: product.category.parent.slug,
          }
        : null,
    },
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      model: v.model,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      availableStock: Math.max(
        0,
        (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0),
      ),
      lowStockThreshold: v.inventory?.lowStockThreshold ?? 5,
    })),
    relatedProducts: relatedRaw.map((p) => serializeProductCard(p, locale)),
  };
}
