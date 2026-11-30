import { DiscountType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import type { AddCartItemInput, ApplyCouponInput, UpdateCartItemInput } from "./cart.schemas";

export const GUEST_CART_COOKIE = "jordan_guest_cart";

// ─── Types ───────────────────────────────────────────────────────────────────

const cartInclude = {
  items: {
    include: {
      variant: {
        include: {
          product: {
            include: {
              images: { where: { isPrimary: true }, take: 1 },
            },
          },
          inventory: { select: { quantity: true, reserved: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" as const },
  },
  coupon: true,
} satisfies Prisma.CartInclude;

export type CartWithItems = Prisma.CartGetPayload<{
  include: typeof cartInclude;
}>;

// ─── Get or Create Cart ───────────────────────────────────────────────────────

export async function getOrCreateCart(
  userId?: string | null,
  guestToken?: string | null,
): Promise<CartWithItems> {
  if (userId) {
    const existing = await prisma.cart.findUnique({
      where: { userId },
      include: cartInclude,
    });
    if (existing) return existing;
    return prisma.cart.create({
      data: { userId },
      include: cartInclude,
    });
  }

  if (guestToken) {
    const existing = await prisma.cart.findUnique({
      where: { guestToken },
      include: cartInclude,
    });
    if (existing) return existing;
  }

  const { randomUUID } = await import("node:crypto");
  const token = guestToken ?? randomUUID();
  return prisma.cart.create({
    data: { guestToken: token },
    include: cartInclude,
  });
}

// ─── Merge Guest Cart into User Cart ─────────────────────────────────────────

export async function mergeGuestCartIntoUserCart(
  guestToken: string,
  userId: string,
): Promise<void> {
  const guestCart = await prisma.cart.findUnique({
    where: { guestToken },
    include: { items: true },
  });
  if (!guestCart || guestCart.items.length === 0) return;

  const userCart = await getOrCreateCart(userId);

  for (const item of guestCart.items) {
    const existing = userCart.items.find((i) => i.variantId === item.variantId);
    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + item.quantity },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: userCart.id,
          variantId: item.variantId,
          quantity: item.quantity,
        },
      });
    }
  }

  await prisma.cart.delete({ where: { id: guestCart.id } });
}

// ─── Add Item ─────────────────────────────────────────────────────────────────

export async function addCartItem(
  cart: CartWithItems,
  input: AddCartItemInput,
): Promise<CartWithItems> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId, isActive: true },
    include: {
      product: { select: { isActive: true } },
      inventory: { select: { quantity: true, reserved: true } },
    },
  });

  if (!variant || !variant.product.isActive) {
    throw AppError.notFound("Variante introuvable.");
  }

  const available = Math.max(
    0,
    (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0),
  );

  const existing = await prisma.cartItem.findUnique({
    where: {
      cartId_variantId: {
        cartId: cart.id,
        variantId: input.variantId,
      },
    },
  });
  const currentQty = existing?.quantity ?? 0;
  const totalQty = currentQty + input.quantity;

  if (totalQty > available) {
    throw AppError.conflict(
      `Stock insuffisant. Disponible : ${available}, demandé : ${totalQty}.`,
    );
  }

  await prisma.cartItem.upsert({
    where: {
      cartId_variantId: {
        cartId: cart.id,
        variantId: input.variantId,
      },
    },
    update: {
      quantity: totalQty,
    },
    create: {
      cartId: cart.id,
      variantId: input.variantId,
      quantity: input.quantity,
    },
  });

  return getOrCreateCart(cart.userId, cart.guestToken);
}

// ─── Update Item Quantity ─────────────────────────────────────────────────────

export async function updateCartItemQuantity(
  cart: CartWithItems,
  itemId: string,
  input: UpdateCartItemInput,
): Promise<CartWithItems> {
  const item = cart.items.find((i) => i.id === itemId);
  if (!item) throw AppError.notFound("Article introuvable dans le panier.");

  const variant = await prisma.productVariant.findUnique({
    where: { id: item.variantId },
    include: { inventory: true },
  });

  const available = Math.max(
    0,
    (variant?.inventory?.quantity ?? 0) - (variant?.inventory?.reserved ?? 0),
  );

  if (input.quantity > available) {
    throw AppError.conflict(`Stock insuffisant. Disponible : ${available}.`);
  }

  await prisma.cartItem.update({
    where: { id: itemId },
    data: { quantity: input.quantity },
  });

  return getOrCreateCart(cart.userId, cart.guestToken);
}

// ─── Remove Item ─────────────────────────────────────────────────────────────

export async function removeCartItem(
  cart: CartWithItems,
  itemId: string,
): Promise<CartWithItems> {
  const item = cart.items.find((i) => i.id === itemId);
  if (!item) throw AppError.notFound("Article introuvable dans le panier.");

  await prisma.cartItem.delete({ where: { id: itemId } });

  return getOrCreateCart(cart.userId, cart.guestToken);
}

// ─── Apply Coupon ─────────────────────────────────────────────────────────────

export async function applyCoupon(
  cart: CartWithItems,
  input: ApplyCouponInput,
  userId?: string | null,
): Promise<CartWithItems> {
  const now = new Date();
  const coupon = await prisma.coupon.findUnique({ where: { code: input.code } });

  if (!coupon || !coupon.isActive) {
    throw AppError.badRequest("Code promo invalide ou expiré.");
  }

  if (coupon.expiresAt && coupon.expiresAt < now) {
    throw AppError.badRequest("Ce code promo a expiré.");
  }

  if (coupon.startsAt && coupon.startsAt > now) {
    throw AppError.badRequest("Ce code promo n'est pas encore actif.");
  }

  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    throw AppError.badRequest("Ce code promo a atteint sa limite d'utilisation.");
  }

  if (userId && coupon.perUserLimit !== null) {
    const userUsage = await prisma.couponRedemption.count({
      where: { couponId: coupon.id, userId },
    });
    if (userUsage >= coupon.perUserLimit) {
      throw AppError.badRequest(
        "Vous avez déjà utilisé ce code promo le maximum de fois autorisé.",
      );
    }
  }

  // Min order check
  const totals = computeCartTotals(cart, coupon, null);
  if (coupon.minOrderAmount !== null && totals.subtotal < coupon.minOrderAmount) {
    throw AppError.badRequest(
      `Commande minimum de ${coupon.minOrderAmount} € requise pour ce code.`,
    );
  }

  await prisma.cart.update({
    where: { id: cart.id },
    data: { couponId: coupon.id },
  });

  return getOrCreateCart(cart.userId, cart.guestToken);
}

// ─── Remove Coupon ────────────────────────────────────────────────────────────

export async function removeCoupon(cart: CartWithItems): Promise<CartWithItems> {
  await prisma.cart.update({
    where: { id: cart.id },
    data: { couponId: null },
  });
  return getOrCreateCart(cart.userId, cart.guestToken);
}

// ─── Compute Totals ───────────────────────────────────────────────────────────

export interface CartTotals {
  subtotal: number;
  discountAmount: number;
  shippingEstimate: number;
  total: number;
  currency: string;
  itemCount: number;
}

export function computeCartTotals(
  cart: CartWithItems,
  coupon: {
    discountType: DiscountType;
    discountValue: number;
    minOrderAmount: number | null;
  } | null,
  shippingCost: number | null,
): CartTotals {
  const subtotal = cart.items.reduce((sum, item) => {
    return sum + item.variant.price * item.quantity;
  }, 0);

  let discountAmount = 0;
  if (coupon) {
    if (coupon.discountType === DiscountType.PERCENTAGE) {
      discountAmount = Math.round((subtotal * coupon.discountValue) / 100);
    } else if (coupon.discountType === DiscountType.FIXED) {
      discountAmount = Math.min(subtotal, coupon.discountValue);
    }
  }

  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const shippingEstimate = shippingCost ?? 0;
  const total = afterDiscount + shippingEstimate;
  const itemCount = cart.items.reduce((sum, i) => sum + i.quantity, 0);

  const currency = cart.items[0]?.variant.product.currency ?? "EUR";

  return {
    subtotal,
    discountAmount,
    shippingEstimate,
    total,
    currency,
    itemCount,
  };
}

// ─── Clear Cart ───────────────────────────────────────────────────────────────

export async function clearCart(cartId: string): Promise<void> {
  await prisma.cartItem.deleteMany({ where: { cartId } });
  await prisma.cart.update({ where: { id: cartId }, data: { couponId: null } });
}
