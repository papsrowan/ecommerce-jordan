import { NextResponse } from "next/server";
import { NotificationType, OrderStatus, PaymentProvider, PaymentStatus } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { AppError, handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { saveUploadedImage } from "@/lib/uploads/storage";
import { requireAuth } from "@/modules/auth/guards";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const { id: orderId } = await context.params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });

    if (!order) {
      throw AppError.notFound("Commande introuvable.");
    }

    const isStaff =
      authUser.roleCode === "SUPER_ADMIN" ||
      authUser.roleCode === "ADMIN" ||
      authUser.roleCode === "MANAGER";

    if (order.userId !== authUser.id && !isStaff) {
      throw AppError.forbidden("Accès refusé à cette commande.");
    }

    if (
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.REFUNDED
    ) {
      throw AppError.conflict(
        "Impossible de joindre un justificatif à une commande annulée.",
      );
    }

    if (order.paymentStatus === PaymentStatus.SUCCEEDED) {
      throw AppError.conflict("Le paiement de cette commande est déjà confirmé.");
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      throw AppError.badRequest(
        "Veuillez sélectionner la photo de votre bordereau de paiement.",
      );
    }

    const saved = await saveUploadedImage(fileEntry);
    const now = new Date();
    const existingPayment = order.payments[0];

    await prisma.$transaction(async (tx) => {
      if (existingPayment) {
        await tx.payment.update({
          where: { id: existingPayment.id },
          data: {
            provider: PaymentProvider.BANK_TRANSFER,
            status: PaymentStatus.INITIATED,
            providerRef:
              existingPayment.providerRef ?? `WISE-${order.orderNumber}`,
            receiptUrl: saved.url,
            receiptUploadedAt: now,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            orderId: order.id,
            provider: PaymentProvider.BANK_TRANSFER,
            status: PaymentStatus.INITIATED,
            amount: order.totalAmount,
            currency: order.currency,
            idempotencyKey: randomUUID(),
            providerRef: `WISE-${order.orderNumber}`,
            receiptUrl: saved.url,
            receiptUploadedAt: now,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.INITIATED,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          toStatus: order.status,
          note: "Bordereau de paiement transmis par le client (en cours de vérification).",
          actorId: authUser.id,
        },
      });

      await tx.notification.create({
        data: {
          userId: order.userId,
          type: NotificationType.PAYMENT,
          title: "Bordereau de paiement reçu",
          message: `Votre justificatif de virement pour la commande ${order.orderNumber} a bien été reçu et est en cours de vérification.`,
          linkUrl: `/account/orders/${order.id}`,
        },
      });
    });

    return NextResponse.json(
      {
        receiptUrl: saved.url,
        receiptUploadedAt: now.toISOString(),
        paymentStatus: PaymentStatus.INITIATED,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
