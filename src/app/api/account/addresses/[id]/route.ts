import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { addressSchema } from "@/modules/auth/auth.schemas";
import { requireAuth } from "@/modules/auth/guards";
import {
  deleteUserAddress,
  updateUserAddress,
} from "@/modules/users/users.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const { id } = await context.params;
    const body = await request.json();
    const input = addressSchema.parse(body);
    const address = await updateUserAddress(authUser.id, id, input);
    return NextResponse.json({ address });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const { id } = await context.params;
    await deleteUserAddress(authUser.id, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
