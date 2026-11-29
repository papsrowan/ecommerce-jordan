import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { OrderStatus, PaymentProvider, ShipmentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  addCartItem,
  applyCoupon,
  clearCart,
  computeCartTotals,
  getOrCreateCart,
  removeCoupon,
  updateCartItemQuantity,
} from "@/modules/cart/cart.service";
import {
  cancelOrder,
  createOrder,
  getOrderDetail,
  getUserOrders,
  updateOrderStatus,
} from "@/modules/orders/orders.service";
import { AppError } from "@/lib/errors/app-error";

let testUserId: string;
let testVariantId: string;
let testShippingMethodId: string;
let testCouponCode: string;

const testUserEmail = `phase5_${Date.now()}@test.local`;

beforeAll(async () => {
  // Créer un utilisateur dédié pour isoler les tests de la phase 5
  const customerRole = await prisma.role.findUnique({
    where: { code: "CUSTOMER" },
  });

  const user = await prisma.user.create({
    data: {
      email: testUserEmail,
      passwordHash: "test_hash_phase5",
      firstName: "Phase5",
      lastName: "Tester",
      roleId: customerRole?.id ?? "",
    },
  });
  testUserId = user.id;

  // Récupérer une variante active avec du stock
  const variant = await prisma.productVariant.findFirst({
    where: {
      isActive: true,
      inventory: { quantity: { gt: 5 } },
    },
    include: { inventory: true },
  });
  if (!variant) throw new Error("No active variant with stock found");
  testVariantId = variant.id;

  // Récupérer une méthode de livraison
  const shippingMethod = await prisma.shippingMethod.findFirst({
    where: { isActive: true },
  });
  if (!shippingMethod) throw new Error("No active shipping method found");
  testShippingMethodId = shippingMethod.id;

  // Récupérer un coupon de test
  const coupon = await prisma.coupon.findFirst({
    where: { isActive: true },
  });
  if (coupon) {
    testCouponCode = coupon.code;
  }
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

// ─── Tests Panier ─────────────────────────────────────────────────────────────

describe("Phase 5: Cart Service", () => {
  it("creates or retrieves a user cart and adds an item", async () => {
    // Nettoyer d'abord le panier existant
    const initialCart = await getOrCreateCart(testUserId, null);
    await clearCart(initialCart.id);
    const freshCart = await getOrCreateCart(testUserId, null);

    // Ajouter un article
    const updatedCart = await addCartItem(freshCart, {
      variantId: testVariantId,
      quantity: 2,
    });

    expect(updatedCart.items.length).toBe(1);
    expect(updatedCart.items[0]?.variantId).toBe(testVariantId);
    expect(updatedCart.items[0]?.quantity).toBe(2);
  });

  it("updates item quantity within available inventory limits", async () => {
    const cart = await getOrCreateCart(testUserId, null);
    const item = cart.items.find((i) => i.variantId === testVariantId);
    expect(item).toBeDefined();

    const updated = await updateCartItemQuantity(cart, item!.id, {
      quantity: 3,
    });
    const updatedItem = updated.items.find((i) => i.id === item!.id);
    expect(updatedItem?.quantity).toBe(3);
  });

  it("rejects quantities exceeding available inventory", async () => {
    const cart = await getOrCreateCart(testUserId, null);
    const item = cart.items.find((i) => i.variantId === testVariantId);

    await expect(
      updateCartItemQuantity(cart, item!.id, { quantity: 999999 }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.statusCode === 409,
    );
  });

  it("applies a promotional coupon and computes discount correctly", async () => {
    if (!testCouponCode) return;

    const cart = await getOrCreateCart(testUserId, null);
    const withCoupon = await applyCoupon(
      cart,
      { code: testCouponCode },
      testUserId,
    );

    expect(withCoupon.couponId).not.toBeNull();
    const totals = computeCartTotals(withCoupon, withCoupon.coupon, 1500);
    expect(totals.discountAmount).toBeGreaterThan(0);
    expect(totals.total).toBe(totals.subtotal - totals.discountAmount + 1500);
  });

  it("removes a promotional coupon cleanly", async () => {
    const cart = await getOrCreateCart(testUserId, null);
    const withoutCoupon = await removeCoupon(cart);
    expect(withoutCoupon.couponId).toBeNull();
  });
});

// ─── Tests Commandes & Réservation Atomique ───────────────────────────────────

describe("Phase 5: Orders & Stock Reservation", () => {
  let createdOrderId: string;

  it("creates an order, reserves stock atomically and creates related records", async () => {
    // S'assurer qu'il y a un article dans le panier
    const cart = await getOrCreateCart(testUserId, null);
    await clearCart(cart.id);
    const freshCart = await getOrCreateCart(testUserId, null);
    await addCartItem(freshCart, { variantId: testVariantId, quantity: 1 });

    const invBefore = await prisma.inventory.findUnique({
      where: { variantId: testVariantId },
    });
    const reservedBefore = invBefore?.reserved ?? 0;

    // Créer la commande
    const order = await createOrder(testUserId, {
      shippingMethodId: testShippingMethodId,
      paymentProvider: "CASH_ON_DELIVERY",
      inlineAddress: {
        label: "Domicile test",
        fullName: "Test Customer",
        phone: "+237690000000",
        country: "CM",
        city: "Douala",
        district: "Akwa",
        street: "Rue de la joie 12",
        postalCode: null,
        notes: null,
      },
      notes: "Livrer l'après-midi",
    });

    expect(order.id).toBeDefined();
    expect(order.orderNumber).toMatch(/^JD-\d{4}-[A-Z0-9]+$/);
    expect(order.status).toBe(OrderStatus.CONFIRMED);
    expect(order.subtotalAmount).toBeGreaterThan(0);

    createdOrderId = order.id;

    // Vérifier que le stock a été réservé atomiquement (+1)
    const invAfter = await prisma.inventory.findUnique({
      where: { variantId: testVariantId },
    });
    expect(invAfter?.reserved).toBe(reservedBefore + 1);

    // Vérifier que le panier a été vidé
    const cartAfter = await getOrCreateCart(testUserId, null);
    expect(cartAfter.items.length).toBe(0);

    // Vérifier que le paiement a été créé
    const payment = await prisma.payment.findFirst({
      where: { orderId: order.id },
    });
    expect(payment).toBeDefined();
    expect(payment?.provider).toBe(PaymentProvider.CASH_ON_DELIVERY);

    // Vérifier que l'expédition a été créée
    const shipment = await prisma.shipment.findUnique({
      where: { orderId: order.id },
    });
    expect(shipment).toBeDefined();
    expect(shipment?.status).toBe(ShipmentStatus.PENDING);
  });

  it("retrieves order details with security check for the owner", async () => {
    const order = await getOrderDetail(testUserId, createdOrderId);
    expect(order.id).toBe(createdOrderId);
    expect(order.items.length).toBe(1);
    expect(order.shippingAddressSnapshot).toBeDefined();

    // Doit rejeter pour un autre utilisateur
    await expect(
      getOrderDetail("fake_user_id_999", createdOrderId),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.statusCode === 403,
    );
  });

  it("lists user orders with pagination", async () => {
    const result = await getUserOrders(testUserId, 1, 10);
    expect(result.orders.length).toBeGreaterThanOrEqual(1);
    expect(result.pagination.total).toBeGreaterThanOrEqual(1);
    const found = result.orders.find((o) => o.id === createdOrderId);
    expect(found).toBeDefined();
  });

  it("cancels an order and releases the reserved stock back to available", async () => {
    const invBefore = await prisma.inventory.findUnique({
      where: { variantId: testVariantId },
    });
    const reservedBefore = invBefore?.reserved ?? 0;

    await cancelOrder(testUserId, createdOrderId, "Annulation test");

    const orderAfter = await prisma.order.findUnique({
      where: { id: createdOrderId },
    });
    expect(orderAfter?.status).toBe(OrderStatus.CANCELLED);

    // Vérifier la libération du stock réservé (-1)
    const invAfter = await prisma.inventory.findUnique({
      where: { variantId: testVariantId },
    });
    expect(invAfter?.reserved).toBe(Math.max(0, reservedBefore - 1));
  });

  it("allows staff to update status to DELIVERED and deducts inventory permanently", async () => {
    // Créer une nouvelle commande pour tester la livraison
    const cart = await getOrCreateCart(testUserId, null);
    await addCartItem(cart, { variantId: testVariantId, quantity: 1 });

    const newOrder = await createOrder(testUserId, {
      shippingMethodId: testShippingMethodId,
      paymentProvider: "CASH_ON_DELIVERY",
      inlineAddress: {
        label: "Bureau",
        fullName: "Test Delivery",
        phone: "+237691111111",
        country: "CM",
        city: "Yaoundé",
        street: "Bastos",
      },
    });

    const invBefore = await prisma.inventory.findUnique({
      where: { variantId: testVariantId },
    });
    const qtyBefore = invBefore?.quantity ?? 0;

    // Passer la commande à DELIVERED
    await updateOrderStatus(testUserId, newOrder.id, {
      status: OrderStatus.DELIVERED,
      note: "Colis remis en main propre",
      trackingNumber: "TRK-2026-TEST",
    });

    // La quantité physique en stock doit être décrémentée (-1)
    const invAfter = await prisma.inventory.findUnique({
      where: { variantId: testVariantId },
    });
    expect(invAfter?.quantity).toBe(qtyBefore - 1);
  });
});
