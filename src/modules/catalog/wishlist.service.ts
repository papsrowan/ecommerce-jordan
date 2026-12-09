import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { serializeProductCard } from "@/modules/catalog/catalog.service";

export async function getUserWishlist(userId: string) {
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          product: {
            include: {
              category: {
                select: { id: true, name: true, slug: true, translations: true },
              },
              brand: { select: { id: true, name: true, slug: true } },
              images: { orderBy: { sortOrder: "asc" } },
              variants: {
                where: { isActive: true },
                include: { inventory: true },
                orderBy: { price: "asc" },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!wishlist) {
    return { items: [], productIds: [] as string[] };
  }

  const activeItems = wishlist.items.filter((i) => i.product.isActive);
  return {
    items: activeItems.map((i) => serializeProductCard(i.product)),
    productIds: activeItems.map((i) => i.productId),
  };
}

export async function toggleWishlistItem(userId: string, productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, isActive: true },
  });

  if (!product || !product.isActive) {
    throw AppError.notFound("Produit introuvable.");
  }

  const wishlist = await prisma.wishlist.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });

  const existing = await prisma.wishlistItem.findUnique({
    where: {
      wishlistId_productId: {
        wishlistId: wishlist.id,
        productId,
      },
    },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    const count = await prisma.wishlistItem.count({
      where: { wishlistId: wishlist.id },
    });
    return { wishlisted: false, count };
  }

  await prisma.wishlistItem.create({
    data: { wishlistId: wishlist.id, productId },
  });
  const count = await prisma.wishlistItem.count({
    where: { wishlistId: wishlist.id },
  });
  return { wishlisted: true, count };
}
