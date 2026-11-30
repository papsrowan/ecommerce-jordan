import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GUEST_CART_COOKIE_NAME } from "@/modules/auth/constants";
import { isCookieSecure } from "@/modules/auth/session";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  addCartItem,
  clearCart,
} from "@/modules/cart/cart.service";
import { addCartItemSchema } from "@/modules/cart/cart.schemas";
import {
  getCurrentCartContext,
  serializeCart,
} from "@/modules/cart/cart-session";

export async function GET() {
  try {
    const { cart, shouldSetGuestCookie, guestToken } =
      await getCurrentCartContext();
    const data = serializeCart(cart);

    const response = NextResponse.json({
      cart: data,
      itemCount: data.itemCount,
    });

    if (shouldSetGuestCookie && guestToken) {
      const cookieStore = await cookies();
      cookieStore.set(GUEST_CART_COOKIE_NAME, guestToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: isCookieSecure(),
        path: "/",
        maxAge: 30 * 24 * 60 * 60, // 30 jours
      });
    }

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await request.json();
    const input = addCartItemSchema.parse(body);

    const { cart, shouldSetGuestCookie, guestToken } =
      await getCurrentCartContext();
    const updatedCart = await addCartItem(cart, input);
    const data = serializeCart(updatedCart);

    const response = NextResponse.json({
      cart: data,
      itemCount: data.itemCount,
    });

    if (shouldSetGuestCookie && guestToken) {
      const cookieStore = await cookies();
      cookieStore.set(GUEST_CART_COOKIE_NAME, guestToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: isCookieSecure(),
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const { cart } = await getCurrentCartContext();
    await clearCart(cart.id);

    const { cart: clearedCart } = await getCurrentCartContext();
    return NextResponse.json({ cart: serializeCart(clearedCart) });
  } catch (error) {
    return handleApiError(error);
  }
}
