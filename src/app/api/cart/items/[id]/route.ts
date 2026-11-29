import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  removeCartItem,
  updateCartItemQuantity,
} from "@/modules/cart/cart.service";
import { updateCartItemSchema } from "@/modules/cart/cart.schemas";
import {
  getCurrentCartContext,
  serializeCart,
} from "@/modules/cart/cart-session";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = updateCartItemSchema.parse(body);

    const { cart } = await getCurrentCartContext();
    const updated = await updateCartItemQuantity(cart, id, input);

    return NextResponse.json({ cart: serializeCart(updated) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;

    const { cart } = await getCurrentCartContext();
    const updated = await removeCartItem(cart, id);

    return NextResponse.json({ cart: serializeCart(updated) });
  } catch (error) {
    return handleApiError(error);
  }
}
