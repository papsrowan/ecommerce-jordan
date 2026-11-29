import { cookies } from "next/headers";
import { GUEST_CART_COOKIE_NAME } from "@/modules/auth/constants";
import { getSessionUser } from "@/modules/auth/session";
import {
  computeCartTotals,
  getOrCreateCart,
  type CartWithItems,
} from "./cart.service";

export interface SerializedCartItem {
  id: string;
  variantId: string;
  quantity: number;
  productName: string;
  variantName: string;
  sku: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  imageUrl: string | null;
  unitPrice: number;
  totalPrice: number;
  availableStock: number;
}

export interface SerializedCart {
  id: string;
  items: SerializedCartItem[];
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  shippingEstimate: number;
  total: number;
  currency: string;
  coupon: {
    id: string;
    code: string;
    description: string | null;
    discountType: string;
    discountValue: number;
  } | null;
}

export function serializeCart(
  cart: CartWithItems,
  shippingCost: number | null = null,
): SerializedCart {
  const totals = computeCartTotals(cart, cart.coupon, shippingCost);

  const items: SerializedCartItem[] = cart.items.map((item) => {
    const availableStock = Math.max(
      0,
      (item.variant.inventory?.quantity ?? 0) -
        (item.variant.inventory?.reserved ?? 0),
    );

    return {
      id: item.id,
      variantId: item.variantId,
      quantity: item.quantity,
      productName: item.variant.product.name,
      variantName: item.variant.name,
      sku: item.variant.sku,
      size: item.variant.size,
      color: item.variant.color,
      colorHex: item.variant.colorHex,
      imageUrl: item.variant.product.images[0]?.url ?? null,
      unitPrice: item.variant.price,
      totalPrice: item.variant.price * item.quantity,
      availableStock,
    };
  });

  return {
    id: cart.id,
    items,
    itemCount: totals.itemCount,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    shippingEstimate: totals.shippingEstimate,
    total: totals.total,
    currency: totals.currency,
    coupon: cart.coupon
      ? {
          id: cart.coupon.id,
          code: cart.coupon.code,
          description: cart.coupon.description,
          discountType: cart.coupon.discountType,
          discountValue: cart.coupon.discountValue,
        }
      : null,
  };
}

export async function getCurrentCartContext() {
  const cookieStore = await cookies();
  const user = await getSessionUser();
  const guestToken = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value ?? null;

  const cart = await getOrCreateCart(user?.id ?? null, guestToken);

  const shouldSetGuestCookie = !user && !guestToken && Boolean(cart.guestToken);

  return {
    user,
    cart,
    guestToken: cart.guestToken,
    shouldSetGuestCookie,
  };
}
