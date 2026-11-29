import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { changePasswordSchema } from "@/modules/auth/auth.schemas";
import { requireAuth } from "@/modules/auth/guards";
import { changeUserPassword } from "@/modules/users/users.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const body = await request.json();
    const input = changePasswordSchema.parse(body);

    await changeUserPassword(
      authUser.id,
      authUser.sessionId,
      input,
      request,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
