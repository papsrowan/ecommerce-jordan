import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { requireAuth } from "@/modules/auth/guards";
import { getOrderDetail } from "@/modules/orders/orders.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const authUser = await requireAuth();
    const { id } = await context.params;

    const order = await getOrderDetail(authUser.id, id);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
