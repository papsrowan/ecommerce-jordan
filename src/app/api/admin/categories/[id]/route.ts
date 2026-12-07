import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import { adminDeleteCategory } from "@/modules/admin/admin.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    await requirePermission("categories:manage");
    const { id } = await context.params;

    await adminDeleteCategory(id);
    return NextResponse.json({ message: "Catégorie supprimée avec succès." });
  } catch (error) {
    return handleApiError(error);
  }
}
