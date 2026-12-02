import {
  NotificationType,
  OrderStatus,
  PaymentProvider,
  PaymentStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { formatMoney } from "@/lib/utils";
import { getPaymentAdapter } from "./payment.factory";

export async function initiateOrderPayment(
  userId: string,
  orderId: string,
  customerPhone?: string,
  options?: { baseUrl?: string },
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, email: true, firstName: true, lastName: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!order) throw AppError.notFound("Commande introuvable.");
  if (order.userId !== userId) throw AppError.forbidden("Accès refusé.");

  if (order.paymentStatus === PaymentStatus.SUCCEEDED) {
    throw AppError.conflict("Cette commande a déjà été payée.");
  }

  const latestPayment = order.payments[0];
  if (!latestPayment) {
    throw AppError.badRequest("Aucun enregistrement de paiement pour cette commande.");
  }

  const adapter = getPaymentAdapter(latestPayment.provider);

  const phone =
    customerPhone ??
    (order.shippingAddressSnapshot as Record<string, string>)?.phone ??
    undefined;

  const cleanBaseUrl = options?.baseUrl?.replace(/\/$/, "");

  const result = await adapter.initiate({
    orderId: order.id,
    orderNumber: order.orderNumber,
    amount: latestPayment.amount,
    currency: latestPayment.currency,
    customerEmail: order.user.email,
    customerPhone: phone,
    customerName: `${order.user.firstName} ${order.user.lastName}`,
    returnUrl: cleanBaseUrl
      ? `${cleanBaseUrl}/checkout/status/${order.orderNumber}?session_id={CHECKOUT_SESSION_ID}`
      : undefined,
    cancelUrl: cleanBaseUrl
      ? `${cleanBaseUrl}/checkout/status/${order.orderNumber}?canceled=true`
      : undefined,
  });

  // Mettre à jour l'enregistrement de paiement
  await prisma.payment.update({
    where: { id: latestPayment.id },
    data: {
      status: PaymentStatus.INITIATED,
      providerRef: result.providerRef,
      checkoutUrl: result.checkoutUrl ?? null,
      customerPhone: phone ?? null,
      rawInitResponse: (result.rawResponse as Prisma.InputJsonObject) ?? undefined,
    },
  });

  return {
    paymentId: latestPayment.id,
    provider: latestPayment.provider,
    providerRef: result.providerRef,
    checkoutUrl: result.checkoutUrl ?? null,
    clientSecret: result.clientSecret ?? null,
    instructions: result.instructions ?? null,
  };
}

export async function verifyOrderPayment(orderId: string, userId?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!order) throw AppError.notFound("Commande introuvable.");
  if (userId && order.userId !== userId) throw AppError.forbidden("Accès refusé.");

  const payment = order.payments[0];
  if (!payment || !payment.providerRef) {
    throw AppError.badRequest("Aucun paiement vérifiable pour cette commande.");
  }

  const adapter = getPaymentAdapter(payment.provider);
  const verifyResult = await adapter.verify(payment.providerRef, order.id);

  if (verifyResult.status === PaymentStatus.SUCCEEDED && payment.status !== PaymentStatus.SUCCEEDED) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          verifiedAt: new Date(),
          rawWebhookPayload:
            (verifyResult.rawResponse as Prisma.InputJsonObject) ?? undefined,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.SUCCEEDED,
          status: OrderStatus.CONFIRMED,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          toStatus: OrderStatus.CONFIRMED,
          note: `Paiement vérifié avec succès via ${payment.provider} (${verifyResult.providerRef})`,
        },
      });

      await tx.notification.create({
        data: {
          userId: order.userId,
          type: NotificationType.PAYMENT,
          title: "Paiement confirmé",
          message: `Le paiement de votre commande ${order.orderNumber} (${formatMoney(payment.amount, payment.currency)}) a été validé.`,
          linkUrl: `/account/orders/${order.id}`,
        },
      });
    });
  } else if (verifyResult.status === PaymentStatus.FAILED && payment.status !== PaymentStatus.FAILED) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.FAILED,
        failureReason: verifyResult.failureReason ?? "Échec du paiement",
      },
    });
  }

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    paymentStatus: verifyResult.status,
    amount: payment.amount,
    currency: payment.currency,
  };
}

export async function processPaymentWebhook(
  provider: PaymentProvider,
  rawBody: string,
  headers: Headers,
) {
  const adapter = getPaymentAdapter(provider);
  const webhookResult = await adapter.handleWebhook(rawBody, headers);

  if (!webhookResult.handled) {
    return { handled: false };
  }

  // Résoudre le paiement par orderId ou par providerRef
  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        webhookResult.orderId ? { orderId: webhookResult.orderId } : {},
        webhookResult.providerRef ? { providerRef: webhookResult.providerRef } : {},
      ],
    },
    include: { order: true },
  });

  if (!payment) {
    return { handled: true, warning: "Payment record not found for webhook" };
  }

  if (
    webhookResult.status === PaymentStatus.SUCCEEDED &&
    payment.status !== PaymentStatus.SUCCEEDED
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          verifiedAt: new Date(),
          rawWebhookPayload:
            (webhookResult.rawPayload as Prisma.InputJsonObject) ?? undefined,
        },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: PaymentStatus.SUCCEEDED,
          status: OrderStatus.CONFIRMED,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          toStatus: OrderStatus.CONFIRMED,
          note: `Paiement validé par Webhook (${provider})`,
        },
      });

      await tx.notification.create({
        data: {
          userId: payment.order.userId,
          type: NotificationType.PAYMENT,
          title: "Paiement confirmé",
          message: `Le paiement de votre commande ${payment.order.orderNumber} a été validé par notification bancaire.`,
          linkUrl: `/account/orders/${payment.orderId}`,
        },
      });
    });
  } else if (
    webhookResult.status === PaymentStatus.FAILED &&
    payment.status !== PaymentStatus.FAILED
  ) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.FAILED,
        rawWebhookPayload:
          (webhookResult.rawPayload as Prisma.InputJsonObject) ?? undefined,
      },
    });
  }

  return { handled: true, orderId: payment.orderId, status: webhookResult.status };
}
