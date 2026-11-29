import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { addressSchema } from "@/modules/auth/auth.schemas";
import { requireAuth } from "@/modules/auth/guards";
import {
  createUserAddress,
  listUserAddresses,
} from "@/modules/users/users.service";

export async function GET() {
  try {
    const authUser = await requireAuth();
    const addresses = await listUserAddresses(authUser.id);
    return NextResponse.json({ addresses });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const body = await request.json();
    const input = addressSchema.parse(body);
    const address = await createUserAddress(authUser.id, input);
    return NextResponse.json({ address }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
