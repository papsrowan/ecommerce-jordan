import { NextResponse } from "next/server";
import { RoleCode } from "@prisma/client";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireRole } from "@/modules/auth/guards";
import { adminAssignUserRole } from "@/modules/admin/admin.service";
import { assignUserRoleSchema } from "@/modules/admin/admin.schemas";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const authUser = await requireRole([RoleCode.SUPER_ADMIN]);
    const { id } = await context.params;
    const body = await request.json();
    const input = assignUserRoleSchema.parse(body);

    const updated = await adminAssignUserRole(authUser.id, id, input);
    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
