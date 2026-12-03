import { NextResponse } from "next/server";
import { ALLOWED_SHIPPING_METHOD_CODES } from "@/lib/constants/shipping";
import { prisma } from "@/lib/db/prisma";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const methods = await prisma.shippingMethod.findMany({
      where: {
        isActive: true,
        code: { in: [...ALLOWED_SHIPPING_METHOD_CODES] },
      },
      orderBy: { price: "asc" },
    });
    return NextResponse.json({ methods });
  } catch (error) {
    return handleApiError(error);
  }
}
