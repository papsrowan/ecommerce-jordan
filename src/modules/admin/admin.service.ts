import {
  DiscountType,
  InventoryMovementType,
  OrderStatus,
  Prisma,
  ReviewStatus,
  RoleCode,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { parseProductTranslations } from "@/lib/i18n/localize";
import { slugify } from "@/lib/utils";
import type {
  AdjustStockInput,
  AssignUserRoleInput,
  CreateBrandInput,
  CreateCategoryInput,
  CreateCouponInput,
  CreateProductInput,
  UpdateCategoryInput,
  UpdateProductInput,
  UpdateStoreSettingsInput,
} from "./admin.schemas";

// ─── Dashboard KPIs & Analytics ──────────────────────────────────────────────

export async function getAdminDashboardKPIs() {
  const [
    totalOrders,
    completedOrdersAgg,
    totalCustomers,
    pendingOrdersCount,
    lowStockVariants,
    topProducts,
    recentOrders,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.aggregate({
      where: {
        status: { in: [OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED] },
      },
      _sum: { totalAmount: true },
    }),
    prisma.user.count({
      where: { role: { code: RoleCode.CUSTOMER } },
    }),
    prisma.order.count({
      where: { status: OrderStatus.PENDING_PAYMENT },
    }),
    prisma.inventory.findMany({
      where: {
        quantity: { lte: 5 },
      },
      include: {
        variant: {
          include: {
            product: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      take: 10,
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { salesCount: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        slug: true,
        salesCount: true,
        basePrice: true,
        currency: true,
      },
    }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        items: {
          select: {
            id: true,
            productName: true,
            variantName: true,
            quantity: true,
            imageUrl: true,
          },
        },
      },
    }),
  ]);

  const totalRevenue = completedOrdersAgg._sum.totalAmount ?? 0;

  // Calcul synthétique des ventes des 7 derniers jours pour les graphiques
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const recentOrdersForChart = await prisma.order.findMany({
    where: {
      createdAt: { gte: sevenDaysAgo },
      status: { not: OrderStatus.CANCELLED },
    },
    select: { createdAt: true, totalAmount: true },
  });

  const chartDataMap = new Map<string, number>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(d.getDate() + i);
    const key = d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
    chartDataMap.set(key, 0);
  }

  for (const o of recentOrdersForChart) {
    const key = new Date(o.createdAt).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
    });
    chartDataMap.set(key, (chartDataMap.get(key) ?? 0) + o.totalAmount);
  }

  const salesTimeline = Array.from(chartDataMap.entries()).map(([date, revenue]) => ({
    date,
    revenue,
  }));

  return {
    totalRevenue,
    totalOrders,
    totalCustomers,
    pendingOrdersCount,
    lowStockCount: lowStockVariants.length,
    lowStockVariants: lowStockVariants.map((inv) => ({
      variantId: inv.variantId,
      productName: inv.variant.product.name,
      variantName: inv.variant.name,
      sku: inv.variant.sku,
      quantity: inv.quantity,
      reserved: inv.reserved,
      lowStockThreshold: inv.lowStockThreshold,
    })),
    topProducts,
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: `${o.user.firstName} ${o.user.lastName}`,
      customerEmail: o.user.email,
      totalAmount: o.totalAmount,
      currency: o.currency,
      status: o.status,
      paymentStatus: o.paymentStatus,
      createdAt: o.createdAt,
      items: o.items,
    })),
    salesTimeline,
  };
}

// ─── Gestion des Produits ───────────────────────────────────────────────────

export async function adminListProducts(page = 1, limit = 20, q?: string) {
  const where: Prisma.ProductWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { subtitle: { contains: q, mode: "insensitive" } },
          { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
        ],
      }
    : {};

  const skip = (page - 1) * limit;
  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        variants: {
          include: { inventory: true },
        },
        images: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return {
    products: products.map((p) => {
      const activeVariants = p.variants.filter((v) => v.isActive);
      const totalStock = activeVariants.reduce(
        (sum, v) => sum + (v.inventory?.quantity ?? 0),
        0,
      );
      return {
        id: p.id,
        name: p.name,
        subtitle: p.subtitle,
        description: p.description,
        slug: p.slug,
        basePrice: p.basePrice,
        compareAtPrice: p.compareAtPrice,
        currency: p.currency,
        paymentUrl: p.paymentUrl,
        translations: parseProductTranslations(p.translations),
        isActive: p.isActive,
        isFeatured: p.isFeatured,
        salesCount: p.salesCount,
        category: p.category,
        brand: p.brand,
        variantCount: activeVariants.length,
        totalStock,
        primaryImage: p.images.find((i) => i.isPrimary)?.url ?? p.images[0]?.url ?? null,
        images: p.images.map((i) => ({
          id: i.id,
          url: i.url,
          altText: i.altText,
          isPrimary: i.isPrimary,
          sortOrder: i.sortOrder,
        })),
        sizes: activeVariants
          .filter((v) => Boolean(v.size))
          .map((v) => v.size as string),
        variants: activeVariants.map((v) => ({
          id: v.id,
          name: v.name,
          size: v.size,
          sku: v.sku,
          quantity: v.inventory?.quantity ?? 0,
          reserved: v.inventory?.reserved ?? 0,
        })),
      };
    }),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function adminCreateProduct(input: CreateProductInput) {
  const baseSlug = slugify(input.name);
  let slug = baseSlug;
  let counter = 1;

  while (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${counter++}`;
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: input.name,
        slug,
        subtitle: input.subtitle ?? null,
        description: input.description,
        basePrice: input.basePrice,
        compareAtPrice: input.compareAtPrice ?? null,
        currency: input.currency,
        categoryId: input.categoryId,
        brandId: input.brandId ?? null,
        paymentUrl: input.paymentUrl ?? null,
        translations: input.translations
          ? (input.translations as Prisma.InputJsonValue)
          : undefined,
        isFeatured: input.isFeatured,
        isActive: input.isActive,
        images: {
          create: input.images.map((img) => ({
            url: img.url,
            altText: img.altText ?? null,
            isPrimary: img.isPrimary,
            sortOrder: img.sortOrder,
          })),
        },
      },
    });

    for (const v of input.variants) {
      const variant = await tx.productVariant.create({
        data: {
          productId: product.id,
          name: v.name,
          sku: v.sku,
          size: v.size ?? null,
          color: v.color ?? null,
          colorHex: v.colorHex ?? null,
          price: v.price,
          compareAtPrice: v.compareAtPrice ?? null,
          isActive: true,
        },
      });

      const inventory = await tx.inventory.create({
        data: {
          variantId: variant.id,
          quantity: v.initialStock,
          reserved: 0,
          lowStockThreshold: v.lowStockThreshold,
        },
      });

      if (v.initialStock > 0) {
        await tx.inventoryMovement.create({
          data: {
            inventoryId: inventory.id,
            type: InventoryMovementType.INITIAL,
            quantityDelta: v.initialStock,
            reason: "Stock initial à la création du produit",
          },
        });
      }
    }

    return tx.product.findUnique({
      where: { id: product.id },
      include: {
        images: true,
        variants: { include: { inventory: true } },
      },
    });
  });
}

export async function adminUpdateProduct(id: string, input: UpdateProductInput) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: {
        include: {
          inventory: true,
          _count: { select: { orderItems: true } },
        },
      },
    },
  });
  if (!product) throw AppError.notFound("Produit introuvable.");

  return prisma.$transaction(async (tx) => {
    if (input.images && input.images.length > 0) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({
        data: input.images.map((img, idx) => ({
          productId: id,
          url: img.url,
          altText: img.altText ?? null,
          isPrimary: img.isPrimary,
          sortOrder: img.sortOrder ?? idx,
        })),
      });
    }

    if (input.sizes !== undefined) {
      const normalizedSizes = Array.from(
        new Set(input.sizes.map((s) => s.trim()).filter(Boolean)),
      );
      const effectivePrice = input.basePrice ?? product.basePrice;
      const effectiveCompare =
        input.compareAtPrice !== undefined
          ? input.compareAtPrice
          : product.compareAtPrice;
      const defaultStock =
        product.variants.find((v) => v.isActive)?.inventory?.quantity ?? 10;

      if (normalizedSizes.length === 0) {
        // Aucune taille sélectionnée : garder/créer une variante standard sans taille
        let standardVariant = product.variants.find((v) => !v.size);
        if (standardVariant) {
          await tx.productVariant.update({
            where: { id: standardVariant.id },
            data: { isActive: true, name: "Standard" },
          });
        } else {
          standardVariant = await tx.productVariant.create({
            data: {
              productId: id,
              name: "Standard",
              sku: `SKU-${Date.now().toString().slice(-6)}-STD`,
              size: null,
              price: effectivePrice,
              compareAtPrice: effectiveCompare ?? null,
              isActive: true,
            },
            include: {
              inventory: true,
              _count: { select: { orderItems: true } },
            },
          });
          await tx.inventory.create({
            data: {
              variantId: standardVariant.id,
              quantity: Math.max(1, defaultStock),
              reserved: 0,
              lowStockThreshold: 5,
            },
          });
        }

        for (const v of product.variants) {
          if (v.id === standardVariant.id) continue;
          if (v._count.orderItems === 0) {
            await tx.productVariant.delete({ where: { id: v.id } });
          } else {
            await tx.productVariant.update({
              where: { id: v.id },
              data: { isActive: false },
            });
          }
        }
      } else {
        const wantedSet = new Set(
          normalizedSizes.map((s) => s.toLowerCase()),
        );

        for (const sizeValue of normalizedSizes) {
          const existing = product.variants.find(
            (v) => v.size?.toLowerCase() === sizeValue.toLowerCase(),
          );
          if (existing) {
            await tx.productVariant.update({
              where: { id: existing.id },
              data: {
                isActive: true,
                size: sizeValue,
                name: `Taille ${sizeValue}`,
              },
            });
          } else {
            const skuSuffix = sizeValue
              .replace(/[^a-zA-Z0-9]/g, "")
              .toUpperCase()
              .slice(0, 8);
            const createdVariant = await tx.productVariant.create({
              data: {
                productId: id,
                name: `Taille ${sizeValue}`,
                sku: `SKU-${Date.now().toString().slice(-5)}-${skuSuffix || "SZ"}-${Math.floor(Math.random() * 90 + 10)}`,
                size: sizeValue,
                price: effectivePrice,
                compareAtPrice: effectiveCompare ?? null,
                isActive: true,
              },
            });
            await tx.inventory.create({
              data: {
                variantId: createdVariant.id,
                quantity: Math.max(1, defaultStock),
                reserved: 0,
                lowStockThreshold: 5,
              },
            });
          }
        }

        for (const v of product.variants) {
          const isWanted = v.size && wantedSet.has(v.size.toLowerCase());
          if (!isWanted) {
            if (v._count.orderItems === 0) {
              await tx.productVariant.delete({ where: { id: v.id } });
            } else {
              await tx.productVariant.update({
                where: { id: v.id },
                data: { isActive: false },
              });
            }
          }
        }
      }
    }

    if (input.variantStocks && input.variantStocks.length > 0) {
      for (const stockEntry of input.variantStocks) {
        const variant = product.variants.find(
          (v) => v.id === stockEntry.variantId,
        );
        if (!variant) continue;

        const reserved = variant.inventory?.reserved ?? 0;
        if (stockEntry.quantity < reserved) {
          throw AppError.conflict(
            `Le stock de "${variant.size ?? variant.name}" ne peut pas être inférieur aux ${reserved} unité(s) déjà réservée(s) pour des commandes.`,
          );
        }

        if (variant.inventory) {
          const delta = stockEntry.quantity - variant.inventory.quantity;
          await tx.inventory.update({
            where: { id: variant.inventory.id },
            data: { quantity: stockEntry.quantity },
          });
          if (delta !== 0) {
            await tx.inventoryMovement.create({
              data: {
                inventoryId: variant.inventory.id,
                type:
                  delta > 0
                    ? InventoryMovementType.RESTOCK
                    : InventoryMovementType.ADJUSTMENT,
                quantityDelta: delta,
                reason: "Modification manuelle du stock depuis la fiche produit",
              },
            });
          }
        } else {
          const createdInv = await tx.inventory.create({
            data: {
              variantId: variant.id,
              quantity: stockEntry.quantity,
              reserved: 0,
              lowStockThreshold: 5,
            },
          });
          if (stockEntry.quantity > 0) {
            await tx.inventoryMovement.create({
              data: {
                inventoryId: createdInv.id,
                type: InventoryMovementType.INITIAL,
                quantityDelta: stockEntry.quantity,
                reason: "Initialisation manuelle du stock produit",
              },
            });
          }
        }
      }
    }

    if (input.basePrice !== undefined || input.compareAtPrice !== undefined) {
      await tx.productVariant.updateMany({
        where: { productId: id, isActive: true },
        data: {
          ...(input.basePrice !== undefined ? { price: input.basePrice } : {}),
          ...(input.compareAtPrice !== undefined
            ? { compareAtPrice: input.compareAtPrice }
            : {}),
        },
      });
    }

    return tx.product.update({
      where: { id },
      data: {
        name: input.name,
        subtitle: input.subtitle,
        description: input.description,
        basePrice: input.basePrice,
        compareAtPrice: input.compareAtPrice,
        categoryId: input.categoryId,
        brandId: input.brandId,
        paymentUrl: input.paymentUrl,
        ...(input.translations !== undefined
          ? { translations: input.translations as Prisma.InputJsonValue }
          : {}),
        isFeatured: input.isFeatured,
        isActive: input.isActive,
      },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { where: { isActive: true } },
      },
    });
  });
}

export async function adminDeleteProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw AppError.notFound("Produit introuvable.");

  const orderItemsCount = await prisma.orderItem.count({
    where: { variant: { productId: id } },
  });

  if (orderItemsCount === 0) {
    await prisma.product.delete({ where: { id } });
    return { ...product, isActive: false, deleted: true, archived: false };
  }

  // Produit présent dans l'historique des commandes : archivage sécurisé
  const archived = await prisma.product.update({
    where: { id },
    data: { isActive: false },
  });
  return { ...archived, deleted: false, archived: true };
}

export async function adminUpdateCategory(
  id: string,
  input: UpdateCategoryInput,
) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound("Catégorie introuvable.");

  return prisma.category.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.translations !== undefined
        ? { translations: input.translations as Prisma.InputJsonValue }
        : {}),
    },
    include: {
      parent: { select: { id: true, name: true } },
      _count: { select: { products: true } },
    },
  });
}

// ─── Gestion de l'Inventaire & Mouvements ────────────────────────────────────

export async function adminAdjustStock(actorId: string, input: AdjustStockInput) {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId: input.variantId },
    include: { variant: { select: { name: true, sku: true } } },
  });

  if (!inventory) throw AppError.notFound("Inventaire introuvable pour cette variante.");

  const newQuantity = inventory.quantity + input.quantityDelta;
  if (newQuantity < inventory.reserved) {
    throw AppError.conflict(
      `Impossible d'abaisser le stock à ${newQuantity} car ${inventory.reserved} unités sont déjà réservées pour des commandes.`,
    );
  }

  const movementType =
    input.quantityDelta >= 0
      ? InventoryMovementType.RESTOCK
      : InventoryMovementType.ADJUSTMENT;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.inventory.update({
      where: { variantId: input.variantId },
      data: {
        quantity: newQuantity,
        lowStockThreshold: input.lowStockThreshold ?? inventory.lowStockThreshold,
      },
    });

    await tx.inventoryMovement.create({
      data: {
        inventoryId: inventory.id,
        type: movementType,
        quantityDelta: input.quantityDelta,
        reason: input.reason,
        actorId,
      },
    });

    return updated;
  });
}

// ─── Gestion des Catégories ──────────────────────────────────────────────────

export async function adminCreateCategory(input: CreateCategoryInput) {
  const slug = input.slug ? slugify(input.slug) : slugify(input.name);

  return prisma.category.create({
    data: {
      name: input.name,
      slug,
      description: input.description ?? null,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    },
  });
}

export async function adminDeleteCategory(id: string) {
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) throw AppError.notFound("Catégorie introuvable.");

  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) {
    throw AppError.conflict(
      `Impossible de supprimer cette catégorie car elle contient encore ${count} produit(s). Supprimez ou déplacez ces produits au préalable.`,
    );
  }

  await prisma.category.updateMany({
    where: { parentId: id },
    data: { parentId: null },
  });

  return prisma.category.delete({ where: { id } });
}

// ─── Gestion des Marques ────────────────────────────────────────────────────

export async function adminCreateBrand(input: CreateBrandInput) {
  const slug = input.slug ? slugify(input.slug) : slugify(input.name);

  return prisma.brand.create({
    data: {
      name: input.name,
      slug,
      description: input.description ?? null,
      logoUrl: input.logoUrl ?? null,
      isActive: input.isActive,
    },
  });
}

// ─── Gestion des Clients ────────────────────────────────────────────────────

export async function adminListCustomers(page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const [total, users] = await Promise.all([
    prisma.user.count(),
    prisma.user.findMany({
      include: {
        role: { select: { code: true, name: true } },
        orders: {
          select: { totalAmount: true, status: true },
        },
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return {
    customers: users.map((u) => {
      const totalSpent = u.orders
        .filter((o) => o.status !== OrderStatus.CANCELLED)
        .reduce((sum, o) => sum + o.totalAmount, 0);

      return {
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        phone: u.phone,
        role: u.role,
        orderCount: u._count.orders,
        totalSpent,
        createdAt: u.createdAt,
      };
    }),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function adminAssignUserRole(
  actorUserId: string,
  targetUserId: string,
  input: AssignUserRoleInput,
) {
  if (actorUserId === targetUserId) {
    throw AppError.badRequest("Vous ne pouvez pas modifier votre propre rôle.");
  }

  const role = await prisma.role.findUnique({
    where: { code: input.roleCode as RoleCode },
  });
  if (!role) throw AppError.notFound("Rôle introuvable.");

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { roleId: role.id },
    include: { role: true },
  });

  return updated;
}

// ─── Gestion des Coupons ────────────────────────────────────────────────────

export async function adminListCoupons() {
  return prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { redemptions: true } },
    },
  });
}

export async function adminCreateCoupon(input: CreateCouponInput) {
  return prisma.coupon.create({
    data: {
      code: input.code,
      description: input.description ?? null,
      discountType: input.discountType as DiscountType,
      discountValue: input.discountValue,
      minOrderAmount: input.minOrderAmount ?? null,
      maxDiscountAmount: input.maxDiscountAmount ?? null,
      maxUses: input.maxUses ?? null,
      perUserLimit: input.perUserLimit,
      startsAt: input.startsAt ?? null,
      expiresAt: input.expiresAt ?? null,
      isActive: input.isActive,
    },
  });
}

export async function adminDeleteCoupon(id: string) {
  return prisma.coupon.delete({ where: { id } });
}

// ─── Modération des Avis ────────────────────────────────────────────────────

export async function adminModerateReview(
  reviewId: string,
  status: ReviewStatus,
) {
  const review = await prisma.review.update({
    where: { id: reviewId },
    data: { status },
  });

  // Recalculer la note moyenne du produit
  const stats = await prisma.review.aggregate({
    where: { productId: review.productId, status: ReviewStatus.APPROVED },
    _avg: { rating: true },
    _count: { rating: true },
  });

  await prisma.product.update({
    where: { id: review.productId },
    data: {
      ratingAvg: Number((stats._avg.rating ?? 0).toFixed(2)),
      reviewCount: stats._count.rating,
    },
  });

  return review;
}

// ─── Paramètres Boutique ────────────────────────────────────────────────────

export async function adminGetStoreSettings() {
  return prisma.storeSetting.findUnique({ where: { id: "default" } });
}

export async function adminUpdateStoreSettings(input: UpdateStoreSettingsInput) {
  return prisma.storeSetting.upsert({
    where: { id: "default" },
    update: { ...input },
    create: { id: "default", ...input },
  });
}

// ─── Export CSV des Commandes ───────────────────────────────────────────────

export async function adminExportOrdersCSV() {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { email: true, firstName: true, lastName: true } },
      items: true,
    },
  });

  const headers = [
    "Numero_Commande",
    "Date",
    "Client_Nom",
    "Client_Email",
    "Statut_Commande",
    "Statut_Paiement",
    "Nombre_Articles",
    "Sous_Total",
    "Reduction",
    "Livraison",
    "Total",
    "Devise",
  ];

  const rows = orders.map((o) => {
    return [
      o.orderNumber,
      o.createdAt.toISOString().slice(0, 10),
      `"${o.user.firstName} ${o.user.lastName}"`,
      o.user.email,
      o.status,
      o.paymentStatus,
      o.items.reduce((sum, i) => sum + i.quantity, 0),
      o.subtotalAmount,
      o.discountAmount,
      o.shippingAmount,
      o.totalAmount,
      o.currency,
    ].join(";");
  });

  return [headers.join(";"), ...rows].join("\n");
}
