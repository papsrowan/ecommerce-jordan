import { NextResponse } from "next/server";
import {
  ALLOWED_SHIPPING_METHOD_CODES,
  EXPRESS_PRO_SHIPPING_METHOD,
} from "@/lib/constants/shipping";
import { prisma } from "@/lib/db/prisma";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    let methods = await prisma.shippingMethod.findMany({
      where: {
        isActive: true,
        code: { in: [...ALLOWED_SHIPPING_METHOD_CODES] },
      },
      orderBy: { price: "asc" },
    });

    // Garantie que Livraison Express Pro (48-72h) gratuite existe même avant ré-exécution du seed
    if (methods.length === 0) {
      const expressPro = await prisma.shippingMethod.upsert({
        where: { code: EXPRESS_PRO_SHIPPING_METHOD.code },
        update: EXPRESS_PRO_SHIPPING_METHOD,
        create: EXPRESS_PRO_SHIPPING_METHOD,
      });
      methods = [expressPro];
    }

    return NextResponse.json({ methods });
  } catch (error) {
    return handleApiError(error);
  }
}
