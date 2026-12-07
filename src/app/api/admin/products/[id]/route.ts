import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import {
  adminDeleteProduct,
  adminUpdateProduct,
} from "@/modules/admin/admin.service";
import { updateProductSchema } from "@/modules/admin/admin.schemas";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    await requirePermission("products:manage");
    const { id } = await context.params;
    const body = await request.json();
    const input = updateProductSchema.parse(body);

    const updated = await adminUpdateProduct(id, input);
    return NextResponse.json({ product: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    await requirePermission("products:manage");
    const { id } = await context.params;

    const result = await adminDeleteProduct(id);
    return NextResponse.json({
      ...result,
      message: result.deleted
        ? "Produit supprimé définitivement."
        : "Produit archivé (présent dans des commandes existantes).",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
