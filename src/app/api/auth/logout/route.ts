import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { logoutUser } from "@/modules/auth/auth.service";
import {
  clearSessionCookie,
  getSessionUser,
  SESSION_COOKIE_NAME,
} from "@/modules/auth/session";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const currentUser = await getSessionUser();

    await logoutUser(rawToken, currentUser?.id, request);
    await clearSessionCookie();

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
