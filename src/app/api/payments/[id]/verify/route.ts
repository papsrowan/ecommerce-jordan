import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { requireAuth } from "@/modules/auth/guards";
import { verifyOrderPayment } from "@/modules/payments/payments.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const authUser = await requireAuth();
    const { id } = await context.params;

    const result = await verifyOrderPayment(id, authUser.id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
