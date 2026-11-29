import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/errors/app-error";
import { requirePermission } from "@/modules/auth/guards";
import { adminListCustomers } from "@/modules/admin/admin.service";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function GET(request: Request) {
  try {
    await requirePermission("customers:manage");
    const url = new URL(request.url);
    const { page, limit } = querySchema.parse({
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const result = await adminListCustomers(page, limit);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
