import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createHmac } from "node:crypto";
import { PaymentProvider, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getPaymentAdapter } from "@/modules/payments/payment.factory";
import { StripeAdapter } from "@/modules/payments/adapters/stripe";
import { CashOnDeliveryAdapter } from "@/modules/payments/adapters/cash-on-delivery";
import {
  initiateOrderPayment,
} from "@/modules/payments/payments.service";
import { createOrder } from "@/modules/orders/orders.service";
import { addCartItem, clearCart, getOrCreateCart } from "@/modules/cart/cart.service";
import { AppError } from "@/lib/errors/app-error";

let testUserId: string;
let testVariantId: string;
let testShippingMethodId: string;

const testUserEmail = `phase6_${Date.now()}@test.local`;

beforeAll(async () => {
  const customerRole = await prisma.role.findUnique({
    where: { code: "CUSTOMER" },
  });

  const user = await prisma.user.create({
    data: {
      email: testUserEmail,
      passwordHash: "test_hash_phase6",
      firstName: "Phase6",
      lastName: "Tester",
      roleId: customerRole?.id ?? "",
    },
  });
  testUserId = user.id;

  const variant = await prisma.productVariant.findFirst({
    where: { isActive: true, inventory: { quantity: { gt: 5 } } },
  });
  if (!variant) throw new Error("No active variant with stock found");
  testVariantId = variant.id;

  const shipping = await prisma.shippingMethod.findFirst({
    where: { isActive: true },
  });
  if (!shipping) throw new Error("No active shipping method found");
  testShippingMethodId = shipping.id;
});

afterAll(async () => {
  if (testUserId) {
    await prisma.order.deleteMany({ where: { userId: testUserId } });
    await prisma.cart.deleteMany({ where: { userId: testUserId } });
    await prisma.address.deleteMany({ where: { userId: testUserId } });
    await prisma.notification.deleteMany({ where: { userId: testUserId } });
    await prisma.user.deleteMany({ where: { id: testUserId } });
  }
  await prisma.$disconnect();
});

// ─── Tests Factory & Adaptateurs ─────────────────────────────────────────────

describe("Phase 6: Payment Adapters & Factory", () => {
  it("resolves the correct adapter for each PaymentProvider", () => {
    expect(getPaymentAdapter(PaymentProvider.CASH_ON_DELIVERY)).toBeInstanceOf(
      CashOnDeliveryAdapter,
    );
    expect(getPaymentAdapter(PaymentProvider.CARD)).toBeInstanceOf(
      StripeAdapter,
    );
  });

  it("handles cash on delivery initiation and verification", async () => {
    const adapter = new CashOnDeliveryAdapter();
    const result = await adapter.initiate({
      orderId: "ord_test_123",
      orderNumber: "JD-2026-COD1",
      amount: 45000,
      currency: "XAF",
      customerEmail: "test@jordan-store.local",
      customerName: "Client Test",
    });

    expect(result.providerRef).toBe("COD-JD-2026-COD1");
    expect(result.instructions).toBeDefined();

    const verified = await adapter.verify(result.providerRef);
    expect(verified.status).toBe(PaymentStatus.PENDING);
  });
});

// ─── Sécurité Webhook Stripe ─────────────────────────────────────────────────

describe("Phase 6: Stripe Webhook Security & HMAC Verification", () => {
  const stripeSecret = "whsec_test_secret_key_1234567890";

  beforeAll(() => {
    process.env.STRIPE_WEBHOOK_SECRET = stripeSecret;
  });

  it("rejects webhook requests with missing stripe-signature", async () => {
    const adapter = new StripeAdapter();
    const headers = new Headers();

    await expect(
      adapter.handleWebhook("{}", headers),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.statusCode === 400,
    );
  });

  it("rejects webhook requests with forged or invalid signature", async () => {
    const adapter = new StripeAdapter();
    const headers = new Headers({
      "stripe-signature": "t=123456789,v1=fake_forged_signature_hex",
    });

    await expect(
      adapter.handleWebhook("{}", headers),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.statusCode === 403,
    );
  });

  it("accepts authentic webhook payloads signed with HMAC SHA-256", async () => {
    // Configurer temporairement la clé secrète de webhook
    process.env.STRIPE_WEBHOOK_SECRET = stripeSecret;

    const payload = JSON.stringify({
      id: "evt_test_123",
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: "pi_test_valid_123",
          metadata: { orderId: "ord_test_valid_123" },
        },
      },
    });

    const timestamp = Math.floor(Date.now() / 1000);
    const signedPayload = `${timestamp}.${payload}`;
    const signature = createHmac("sha256", stripeSecret)
      .update(signedPayload)
      .digest("hex");

    const headers = new Headers({
      "stripe-signature": `t=${timestamp},v1=${signature}`,
    });

    const adapter = new StripeAdapter();
    const result = await adapter.handleWebhook(payload, headers);

    expect(result.handled).toBe(true);
    expect(result.providerRef).toBe("pi_test_valid_123");
    expect(result.status).toBe(PaymentStatus.SUCCEEDED);
  });
});

// ─── Flux complet d'initiation et de vérification ─────────────────────────────

describe("Phase 6: Payment Flow & Database Transitions", () => {
  it("initiates payment and updates payment status in database", async () => {
    // Créer une commande de test en COD
    const cart = await getOrCreateCart(testUserId, null);
    await clearCart(cart.id);
    const freshCart = await getOrCreateCart(testUserId, null);
    await addCartItem(freshCart, { variantId: testVariantId, quantity: 1 });

    const order = await createOrder(testUserId, {
      shippingMethodId: testShippingMethodId,
      paymentProvider: "CASH_ON_DELIVERY",
      inlineAddress: {
        label: "Paiement Test",
        fullName: "Test Payment",
        phone: "+237699999999",
        country: "CM",
        city: "Douala",
        street: "Rue Test",
      },
    });

    const initiated = await initiateOrderPayment(testUserId, order.id);
    expect(initiated.paymentId).toBeDefined();
    expect(initiated.provider).toBe(PaymentProvider.CASH_ON_DELIVERY);

    const paymentAfter = await prisma.payment.findUnique({
      where: { id: initiated.paymentId },
    });
    expect(paymentAfter?.status).toBe(PaymentStatus.INITIATED);
  });
});
