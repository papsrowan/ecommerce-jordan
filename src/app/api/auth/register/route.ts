import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { assertRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { registerSchema } from "@/modules/auth/auth.schemas";
import { registerUser } from "@/modules/auth/auth.service";
import {
  GUEST_CART_COOKIE_NAME,
  setSessionCookie,
} from "@/modules/auth/session";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertRateLimit(`auth:register:${getClientIp(request)}`, 5, 60 * 60 * 1000);

    const body = await request.json();
    const input = registerSchema.parse(body);

    const cookieStore = await cookies();
    const guestCartToken = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;

    const { user, rawToken, expiresAt } = await registerUser(input, {
      request,
      guestCartToken,
    });

    await setSessionCookie(rawToken, expiresAt);
    if (guestCartToken) {
      cookieStore.delete(GUEST_CART_COOKIE_NAME);
    }

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
