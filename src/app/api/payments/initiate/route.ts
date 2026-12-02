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

function resolvePublicBaseUrl(request: Request): string | undefined {
  const envUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl;
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host");
  if (host) {
    const proto = request.headers.get("x-forwarded-proto") || "http";
    return `${proto}://${host}`;
  }

  return envUrl || undefined;
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const body = await request.json();
    const { orderId, phone } = initiateSchema.parse(body);

    const baseUrl = resolvePublicBaseUrl(request);
    const result = await initiateOrderPayment(authUser.id, orderId, phone, {
      baseUrl,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
