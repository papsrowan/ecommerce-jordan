import { OrderStatus, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import type { CreateReviewInput } from "@/modules/catalog/catalog.schemas";

export async function createOrUpdateProductReview(
  userId: string,
  productSlugOrId: string,
  input: CreateReviewInput,
) {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: productSlugOrId }, { slug: productSlugOrId }],
      isActive: true,
    },
    select: { id: true },
  });

  if (!product) {
    throw AppError.notFound("Produit introuvable.");
  }

  const verifiedOrder = await prisma.order.findFirst({
    where: {
      userId,
      status: {
        in: [
          OrderStatus.CONFIRMED,
          OrderStatus.PROCESSING,
          OrderStatus.SHIPPED,
          OrderStatus.DELIVERED,
        ],
      },
      items: {
        some: {
          variant: { productId: product.id },
        },
      },
    },
    select: { id: true },
  });

  return prisma.$transaction(async (tx) => {
    const review = await tx.review.upsert({
      where: {
        userId_productId: {
          userId,
          productId: product.id,
        },
      },
      update: {
        rating: input.rating,
        title: input.title ?? null,
        comment: input.comment,
        isVerifiedPurchase: Boolean(verifiedOrder),
        status: ReviewStatus.APPROVED,
      },
      create: {
        productId: product.id,
        userId,
        rating: input.rating,
        title: input.title ?? null,
        comment: input.comment,
        isVerifiedPurchase: Boolean(verifiedOrder),
        status: ReviewStatus.APPROVED,
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    const stats = await tx.review.aggregate({
      where: { productId: product.id, status: ReviewStatus.APPROVED },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await tx.product.update({
      where: { id: product.id },
      data: {
        ratingAvg: Number((stats._avg.rating ?? 0).toFixed(2)),
        reviewCount: stats._count.rating,
      },
    });

    return review;
  });
}
