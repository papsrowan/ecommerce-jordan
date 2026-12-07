import {
  NotificationType,
  OrderStatus,
  PaymentProvider,
  PaymentStatus,
  ShipmentStatus,
  Prisma,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { isAllowedShippingMethodCode } from "@/lib/constants/shipping";
import { AppError } from "@/lib/errors/app-error";
import { clearCart, computeCartTotals, getOrCreateCart } from "@/modules/cart/cart.service";
import { formatMoney } from "@/lib/utils";
import type { CheckoutInput, UpdateOrderStatusInput } from "@/modules/cart/cart.schemas";

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const rand = randomUUID().replace(/-/g, "").substring(0, 6).toUpperCase();
  return `JD-${year}-${rand}`;
}

// ─── Create Order (Atomic) ───────────────────────────────────────────────────

export async function createOrder(userId: string, input: CheckoutInput) {
  // 1. Load cart
  const cart = await getOrCreateCart(userId, null);
  if (cart.items.length === 0) {
    throw AppError.badRequest("Votre panier est vide.");
  }

  // 2. Load shipping method
  const shippingMethod = await prisma.shippingMethod.findUnique({
    where: { id: input.shippingMethodId, isActive: true },
  });
  if (!shippingMethod || !isAllowedShippingMethodCode(shippingMethod.code)) {
    throw AppError.badRequest("Méthode de livraison invalide.");
  }

  // 3. Resolve coupon (from cart or input)
  let coupon: Awaited<ReturnType<typeof prisma.coupon.findUnique>> | null = null;
  if (cart.couponId) {
    coupon = await prisma.coupon.findUnique({ where: { id: cart.couponId } });
  }

  // 4. Compute server-side totals (never trust client)
  const totals = computeCartTotals(cart, coupon, shippingMethod.price);

  // 5. Resolve shipping address
  let shippingAddressId = input.shippingAddressId;
  if (!shippingAddressId && input.inlineAddress) {
    const addr = await prisma.address.create({
      data: {
        userId,
        label: input.inlineAddress.label,
        fullName: input.inlineAddress.fullName,
        phone: input.inlineAddress.phone,
        country: input.inlineAddress.country,
        city: input.inlineAddress.city,
        district: input.inlineAddress.district ?? null,
        street: input.inlineAddress.street,
        postalCode: input.inlineAddress.postalCode ?? null,
        notes: input.inlineAddress.notes ?? null,
        isDefault: false,
      },
    });
    shippingAddressId = addr.id;
  }

  if (!shippingAddressId) {
    throw AppError.badRequest("Adresse de livraison manquante.");
  }

  const shippingAddress = await prisma.address.findUnique({
    where: { id: shippingAddressId, userId },
  });
  if (!shippingAddress) {
    throw AppError.badRequest("Adresse de livraison invalide.");
  }

  // ─── Atomic Transaction ──────────────────────────────────────────────────
  const order = await prisma.$transaction(
    async (tx) => {
      // 6. Reserve stock atomically (raw SQL for race-condition safety)
      for (const item of cart.items) {
        const result = await tx.$executeRaw`
          UPDATE "Inventory"
          SET "reserved" = "reserved" + ${item.quantity}
          WHERE "variantId" = ${item.variantId}
            AND ("quantity" - "reserved") >= ${item.quantity}
        `;
        if (result === 0) {
          const variant = await tx.productVariant.findUnique({
            where: { id: item.variantId },
            select: { name: true },
          });
          throw AppError.conflict(
            `Stock insuffisant pour : ${variant?.name ?? item.variantId}.`,
          );
        }
      }

      // 7. Apply coupon: increment usedCount
      if (coupon) {
        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      // 8. Build shipping address snapshot
      const shippingAddressSnapshot: Prisma.JsonObject = {
        label: shippingAddress.label,
        fullName: shippingAddress.fullName,
        phone: shippingAddress.phone,
        country: shippingAddress.country,
        city: shippingAddress.city,
        district: shippingAddress.district ?? null,
        street: shippingAddress.street,
        postalCode: shippingAddress.postalCode ?? null,
        notes: shippingAddress.notes ?? null,
      };

      // 9. Create Order
      const orderNumber = generateOrderNumber();
      const isConfirmedImmediately =
        input.paymentProvider === "CASH_ON_DELIVERY";

      const newOrder = await tx.order.create({
        data: {
          userId,
          orderNumber,
          status: isConfirmedImmediately
            ? OrderStatus.CONFIRMED
            : OrderStatus.PENDING_PAYMENT,
          paymentStatus: PaymentStatus.PENDING,
          currency: totals.currency,
          subtotalAmount: totals.subtotal,
          discountAmount: totals.discountAmount,
          shippingAmount: 0,
          totalAmount: Math.max(0, totals.subtotal - totals.discountAmount),
          couponId: coupon?.id ?? null,
          couponCode: coupon?.code ?? null,
          shippingAddressSnapshot,
          notes: input.notes ?? null,
          items: {
            create: cart.items.map((item) => {
              const imageUrl =
                item.variant.product.images[0]?.url ?? null;
              return {
                variantId: item.variantId,
                productName: item.variant.product.name,
                variantName: item.variant.name,
                sku: item.variant.sku,
                imageUrl,
                unitPrice: item.variant.price,
                quantity: item.quantity,
                lineTotal: item.variant.price * item.quantity,
              };
            }),
          },
        },
      });

      // 10. Create OrderStatusHistory
      await tx.orderStatusHistory.create({
        data: {
          orderId: newOrder.id,
          toStatus: newOrder.status,
          note: "Commande créée",
          actorId: userId,
        },
      });

      // 11. Create Payment record
      await tx.payment.create({
        data: {
          orderId: newOrder.id,
          provider: input.paymentProvider as PaymentProvider,
          status: PaymentStatus.PENDING,
          amount: Math.max(0, totals.subtotal - totals.discountAmount),
          currency: totals.currency,
          idempotencyKey: randomUUID(),
        },
      });

      // 12. Create Shipment record
      await tx.shipment.create({
        data: {
          orderId: newOrder.id,
          shippingMethodId: shippingMethod.id,
          carrier: shippingMethod.name,
          status: ShipmentStatus.PENDING,
        },
      });

      // 13. Create CouponRedemption after order exists
      if (coupon) {
        await tx.couponRedemption.create({
          data: {
            couponId: coupon.id,
            userId,
            orderId: newOrder.id,
            discountApplied: totals.discountAmount,
          },
        });
      }

      // 14. Clear cart
      await clearCart(cart.id);

      // 15. Create notification
      await tx.notification.create({
        data: {
          userId,
          type: NotificationType.ORDER,
          title: "Commande confirmée",
          message: `Votre commande ${orderNumber} (${formatMoney(totals.total, totals.currency)}) a bien été enregistrée.`,
          linkUrl: `/account/orders/${newOrder.id}`,
        },
      });

      return newOrder;
    },
    { timeout: 15000 },
  );

  return order;
}

// ─── Get User Orders ──────────────────────────────────────────────────────────

export async function getUserOrders(userId: string, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  const [total, orders] = await Promise.all([
    prisma.order.count({ where: { userId } }),
    prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: {
            variant: {
              select: {
                product: {
                  select: {
                    slug: true,
                    images: {
                      where: { isPrimary: true },
                      take: 1,
                      select: { url: true },
                    },
                  },
                },
              },
            },
          },
        },
        payments: {
          select: {
            id: true,
            status: true,
            provider: true,
            receiptUrl: true,
            receiptUploadedAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        shipment: { select: { status: true, trackingNumber: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return {
    orders,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

// ─── Get Order Detail ─────────────────────────────────────────────────────────

export async function getOrderDetail(userId: string, orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          variant: {
            include: {
              product: {
                include: { images: { where: { isPrimary: true }, take: 1 } },
              },
            },
          },
        },
      },
      payments: true,
      shipment: { include: { shippingMethod: true } },
      statusHistory: { orderBy: { createdAt: "asc" } },
      coupon: { select: { code: true, discountType: true, discountValue: true } },
    },
  });

  if (!order) throw AppError.notFound("Commande introuvable.");
  if (order.userId !== userId) throw AppError.forbidden("Accès refusé.");

  return order;
}

// ─── Cancel Order ─────────────────────────────────────────────────────────────

export async function cancelOrder(
  userId: string,
  orderId: string,
  reason?: string,
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, payments: true },
  });

  if (!order) throw AppError.notFound("Commande introuvable.");
  if (order.userId !== userId) throw AppError.forbidden("Accès refusé.");

  if (
    order.status !== OrderStatus.PENDING_PAYMENT &&
    order.status !== OrderStatus.CONFIRMED
  ) {
    throw AppError.conflict(
      "Cette commande ne peut pas être annulée (déjà en traitement ou expédiée).",
    );
  }

  await prisma.$transaction(async (tx) => {
    // Release reserved stock
    for (const item of order.items) {
      await tx.$executeRaw`
        UPDATE "Inventory"
        SET "reserved" = GREATEST(0, "reserved" - ${item.quantity})
        WHERE "variantId" = ${item.variantId}
      `;
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelReason: reason ?? "Annulée par le client",
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        toStatus: OrderStatus.CANCELLED,
        note: reason ?? "Annulée par le client",
        actorId: userId,
      },
    });

    // Cancel pending payments
    if (order.payments.length > 0) {
      await tx.payment.updateMany({
        where: { orderId, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.CANCELLED },
      });
    }

    await tx.notification.create({
      data: {
        userId,
        type: NotificationType.ORDER,
        title: "Commande annulée",
        message: `Votre commande ${order.orderNumber} a été annulée.`,
        linkUrl: `/account/orders/${orderId}`,
      },
    });
  });
}

// ─── Update Order Status (Staff) ─────────────────────────────────────────────

export async function updateOrderStatus(
  actorId: string,
  orderId: string,
  input: UpdateOrderStatusInput,
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { shipment: true, items: true },
  });
  if (!order) throw AppError.notFound("Commande introuvable.");

  const newStatus = input.status as OrderStatus;

  await prisma.$transaction(async (tx) => {
    const isPaymentConfirmation =
      newStatus === OrderStatus.CONFIRMED &&
      order.paymentStatus !== PaymentStatus.SUCCEEDED;

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: newStatus,
        ...(isPaymentConfirmation
          ? { paymentStatus: PaymentStatus.SUCCEEDED }
          : {}),
      },
    });

    if (isPaymentConfirmation) {
      await tx.payment.updateMany({
        where: { orderId },
        data: {
          status: PaymentStatus.SUCCEEDED,
          verifiedAt: new Date(),
        },
      });

      await tx.notification.create({
        data: {
          userId: order.userId,
          type: NotificationType.PAYMENT,
          title: "Paiement vérifié et commande confirmée",
          message: `Votre virement pour la commande ${order.orderNumber} a été validé. Préparation en cours pour une Livraison Express Pro 48-72h.`,
          linkUrl: `/account/orders/${orderId}`,
        },
      });
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        toStatus: newStatus,
        note: input.note ?? null,
        actorId,
      },
    });

    if (newStatus === OrderStatus.SHIPPED && order.shipment) {
      await tx.shipment.update({
        where: { id: order.shipment.id },
        data: {
          status: ShipmentStatus.IN_TRANSIT,
          shippedAt: new Date(),
          trackingNumber: input.trackingNumber ?? order.shipment.trackingNumber,
        },
      });
    }

    if (newStatus === OrderStatus.DELIVERED) {
      // Deduct stock (was reserved) + increment salesCount
      for (const item of order.items) {
        await tx.$executeRaw`
          UPDATE "Inventory"
          SET
            "quantity"  = GREATEST(0, "quantity" - ${item.quantity}),
            "reserved"  = GREATEST(0, "reserved" - ${item.quantity})
          WHERE "variantId" = ${item.variantId}
        `;
        // Update salesCount on the product via variant
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { product: { update: { salesCount: { increment: item.quantity } } } },
        });
      }

      if (order.shipment) {
        await tx.shipment.update({
          where: { id: order.shipment.id },
          data: { status: ShipmentStatus.DELIVERED, deliveredAt: new Date() },
        });
      }

      await tx.notification.create({
        data: {
          userId: order.userId,
          type: NotificationType.SHIPMENT,
          title: "Commande livrée !",
          message: `Votre commande ${order.orderNumber} a été livrée. Merci pour votre achat !`,
          linkUrl: `/account/orders/${orderId}`,
        },
      });
    }
  });

  return prisma.order.findUnique({ where: { id: orderId } });
}

// ─── Admin List Orders ────────────────────────────────────────────────────────

export async function adminListOrders(
  page = 1,
  limit = 20,
  status?: OrderStatus,
) {
  const where: Prisma.OrderWhereInput = status ? { status } : {};
  const skip = (page - 1) * limit;

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        items: {
          select: {
            id: true,
            productName: true,
            variantName: true,
            sku: true,
            imageUrl: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
            variant: {
              select: {
                product: {
                  select: {
                    slug: true,
                    images: {
                      where: { isPrimary: true },
                      take: 1,
                      select: { url: true },
                    },
                  },
                },
              },
            },
          },
        },
        payments: {
          select: {
            id: true,
            status: true,
            provider: true,
            receiptUrl: true,
            receiptUploadedAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        shipment: {
          select: {
            status: true,
            trackingNumber: true,
            shippingMethod: { select: { name: true } },
          },
        },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return {
    orders,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}
