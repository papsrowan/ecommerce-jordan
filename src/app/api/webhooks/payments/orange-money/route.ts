import { NextResponse } from "next/server";
import { PaymentProvider } from "@prisma/client";
import { handleApiError } from "@/lib/errors/app-error";
import { processPaymentWebhook } from "@/modules/payments/payments.service";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const result = await processPaymentWebhook(
      PaymentProvider.ORANGE_MONEY,
      rawBody,
      request.headers,
    );

    return NextResponse.json({ received: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
