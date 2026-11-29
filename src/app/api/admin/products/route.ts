import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import {
  adminCreateProduct,
  adminListProducts,
} from "@/modules/admin/admin.service";
import { createProductSchema } from "@/modules/admin/admin.schemas";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
});

export async function GET(request: Request) {
  try {
    await requirePermission("products:manage");
    const url = new URL(request.url);
    const { page, limit, q } = querySchema.parse({
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });

    const result = await adminListProducts(page, limit, q);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requirePermission("products:manage");
    const body = await request.json();
    const input = createProductSchema.parse(body);

    const product = await adminCreateProduct(input);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
