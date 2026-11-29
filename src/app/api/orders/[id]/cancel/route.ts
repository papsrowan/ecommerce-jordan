import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireAuth } from "@/modules/auth/guards";
import { cancelOrderSchema } from "@/modules/cart/cart.schemas";
import { cancelOrder } from "@/modules/orders/orders.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const { id } = await context.params;

    const body = await request.json().catch(() => ({}));
    const { reason } = cancelOrderSchema.parse(body);

    await cancelOrder(authUser.id, id, reason);
    return NextResponse.json({ message: "Commande annulée avec succès." });
  } catch (error) {
    return handleApiError(error);
  }
}
