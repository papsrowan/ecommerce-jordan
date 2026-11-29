import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import { adminAdjustStock } from "@/modules/admin/admin.service";
import { adjustStockSchema } from "@/modules/admin/admin.schemas";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requirePermission("inventory:manage");
    const body = await request.json();
    const input = adjustStockSchema.parse(body);

    const updated = await adminAdjustStock(authUser.id, input);
    return NextResponse.json({ inventory: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
