import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import {
  adminGetStoreSettings,
  adminUpdateStoreSettings,
} from "@/modules/admin/admin.service";
import { updateStoreSettingsSchema } from "@/modules/admin/admin.schemas";

export async function GET() {
  try {
    await requirePermission("settings:manage");
    const settings = await adminGetStoreSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    await requirePermission("settings:manage");
    const body = await request.json();
    const input = updateStoreSettingsSchema.parse(body);

    const updated = await adminUpdateStoreSettings(input);
    return NextResponse.json({ settings: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
