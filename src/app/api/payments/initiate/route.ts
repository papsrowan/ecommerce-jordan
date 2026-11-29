import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireAuth } from "@/modules/auth/guards";
import { initiateOrderPayment } from "@/modules/payments/payments.service";

const initiateSchema = z.object({
  orderId: z.string().min(1, "Identifiant de commande requis"),
  phone: z.string().trim().optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const body = await request.json();
    const { orderId, phone } = initiateSchema.parse(body);

    const result = await initiateOrderPayment(authUser.id, orderId, phone);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
