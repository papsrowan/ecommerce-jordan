import { NextResponse } from "next/server";
import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import {
  adminListOrders,
  updateOrderStatus,
} from "@/modules/orders/orders.service";
import { updateOrderStatusSchema } from "@/modules/cart/cart.schemas";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z
    .enum([
      "PENDING_PAYMENT",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "REFUNDED",
    ])
    .optional(),
});

const updateOrderBodySchema = updateOrderStatusSchema.extend({
  orderId: z.string().min(1),
});

export async function GET(request: Request) {
  try {
    await requirePermission("orders:manage");
    const url = new URL(request.url);
    const { page, limit, status } = querySchema.parse({
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
    });

    const result = await adminListOrders(
      page,
      limit,
      status as OrderStatus | undefined,
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requirePermission("orders:manage");
    const body = await request.json();
    const { orderId, ...input } = updateOrderBodySchema.parse(body);

    const updated = await updateOrderStatus(authUser.id, orderId, input);
    return NextResponse.json({ order: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
