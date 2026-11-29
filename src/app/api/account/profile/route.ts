import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { updateProfileSchema } from "@/modules/auth/auth.schemas";
import { requireAuth } from "@/modules/auth/guards";
import {
  getUserProfile,
  updateUserProfile,
} from "@/modules/users/users.service";

export async function GET() {
  try {
    const authUser = await requireAuth();
    const profile = await getUserProfile(authUser.id);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const body = await request.json();
    const input = updateProfileSchema.parse(body);
    const profile = await updateUserProfile(authUser.id, input, request);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}
