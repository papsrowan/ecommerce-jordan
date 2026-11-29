import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/errors/app-error";
import { requireAuth } from "@/modules/auth/guards";
import { getUserOrders } from "@/modules/orders/orders.service";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export async function GET(request: Request) {
  try {
    const authUser = await requireAuth();
    const url = new URL(request.url);
    const { page, limit } = querySchema.parse({
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const result = await getUserOrders(authUser.id, page, limit);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
