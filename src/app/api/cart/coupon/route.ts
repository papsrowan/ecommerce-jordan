import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { applyCoupon, removeCoupon } from "@/modules/cart/cart.service";
import { applyCouponSchema } from "@/modules/cart/cart.schemas";
import {
  getCurrentCartContext,
  serializeCart,
} from "@/modules/cart/cart-session";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await request.json();
    const input = applyCouponSchema.parse(body);

    const { cart, user } = await getCurrentCartContext();
    const updated = await applyCoupon(cart, input, user?.id ?? null);

    return NextResponse.json({
      cart: serializeCart(updated),
      message: "Code promo appliqué avec succès.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const { cart } = await getCurrentCartContext();
    const updated = await removeCoupon(cart);

    return NextResponse.json({
      cart: serializeCart(updated),
      message: "Code promo retiré.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
