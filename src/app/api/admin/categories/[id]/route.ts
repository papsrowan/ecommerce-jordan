import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import { updateCategorySchema } from "@/modules/admin/admin.schemas";
import {
  adminDeleteCategory,
  adminUpdateCategory,
} from "@/modules/admin/admin.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    await requirePermission("categories:manage");
    const { id } = await context.params;

    const body = await request.json();
    const input = updateCategorySchema.parse(body);
    const category = await adminUpdateCategory(id, input);

    return NextResponse.json({ category });
  } catch (error) {
    return handleApiError(error);
  }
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
