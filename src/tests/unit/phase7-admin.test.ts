import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  adminAdjustStock,
  adminCreateProduct,
  adminDeleteProduct,
  adminExportOrdersCSV,
  adminGetStoreSettings,
  adminUpdateProduct,
  getAdminDashboardKPIs,
} from "@/modules/admin/admin.service";
import { hasPermission } from "@/modules/auth/permissions";
import { AppError } from "@/lib/errors/app-error";

let superAdminUserId: string;
let managerUserId: string;
let customerUserId: string;
let testCategoryId: string;
let testVariantId: string;
let createdProductId: string;

const timestamp = Date.now();

beforeAll(async () => {
  // Récupérer les rôles
  const [superAdminRole, managerRole, customerRole] = await Promise.all([
    prisma.role.findUnique({ where: { code: RoleCode.SUPER_ADMIN } }),
    prisma.role.findUnique({ where: { code: RoleCode.MANAGER } }),
    prisma.role.findUnique({ where: { code: RoleCode.CUSTOMER } }),
  ]);

  // Créer des utilisateurs isolés pour la phase 7
  const [sa, mgr, cust] = await Promise.all([
    prisma.user.create({
      data: {
        email: `phase7_sa_${timestamp}@test.local`,
        passwordHash: "hash",
        firstName: "Super",
        lastName: "Admin",
        roleId: superAdminRole!.id,
      },
    }),
    prisma.user.create({
      data: {
        email: `phase7_mgr_${timestamp}@test.local`,
        passwordHash: "hash",
        firstName: "Store",
        lastName: "Manager",
        roleId: managerRole!.id,
      },
    }),
    prisma.user.create({
      data: {
        email: `phase7_cust_${timestamp}@test.local`,
        passwordHash: "hash",
        firstName: "Regular",
        lastName: "Client",
        roleId: customerRole!.id,
      },
    }),
  ]);

  superAdminUserId = sa.id;
  managerUserId = mgr.id;
  customerUserId = cust.id;

  const category = await prisma.category.findFirst({ where: { isActive: true } });
  if (!category) throw new Error("No active category found");
  testCategoryId = category.id;

  const variant = await prisma.productVariant.findFirst({
    where: { isActive: true, inventory: { isNot: null } },
  });
  if (!variant) throw new Error("No active variant found");
  testVariantId = variant.id;
});

afterAll(async () => {
  if (createdProductId) {
    await prisma.inventoryMovement.deleteMany({
      where: { inventory: { variant: { productId: createdProductId } } },
    });
    await prisma.inventory.deleteMany({
      where: { variant: { productId: createdProductId } },
    });
    await prisma.productVariant.deleteMany({
      where: { productId: createdProductId },
    });
    await prisma.productImage.deleteMany({
      where: { productId: createdProductId },
    });
    await prisma.product.deleteMany({ where: { id: createdProductId } });
  }

  await prisma.user.deleteMany({
    where: {
      id: { in: [superAdminUserId, managerUserId, customerUserId] },
    },
  });

  await prisma.$disconnect();
});

// ─── Tests Permissions RBAC ──────────────────────────────────────────────────

describe("Phase 7: Admin RBAC & Access Control", () => {
  it("denies administrative access to CUSTOMER role", () => {
    expect(hasPermission(RoleCode.CUSTOMER, [], "analytics:read")).toBe(false);
    expect(hasPermission(RoleCode.CUSTOMER, [], "products:manage")).toBe(false);
    expect(hasPermission(RoleCode.CUSTOMER, [], "orders:manage")).toBe(false);
    expect(hasPermission(RoleCode.CUSTOMER, [], "settings:manage")).toBe(false);
  });

  it("grants product, order, and stock management to MANAGER role", () => {
    expect(hasPermission(RoleCode.MANAGER, [], "products:manage")).toBe(true);
    expect(hasPermission(RoleCode.MANAGER, [], "orders:manage")).toBe(true);
    expect(hasPermission(RoleCode.MANAGER, [], "inventory:manage")).toBe(true);
    // Manager n'a pas accès aux paramètres généraux de la boutique
    expect(hasPermission(RoleCode.MANAGER, [], "settings:manage")).toBe(false);
  });

  it("grants full store management to ADMIN role", () => {
    expect(hasPermission(RoleCode.ADMIN, [], "analytics:read")).toBe(true);
    expect(hasPermission(RoleCode.ADMIN, [], "products:manage")).toBe(true);
    expect(hasPermission(RoleCode.ADMIN, [], "settings:manage")).toBe(true);
    expect(hasPermission(RoleCode.ADMIN, [], "reports:export")).toBe(true);
  });

  it("grants total wildcard permissions to SUPER_ADMIN role", () => {
    expect(hasPermission(RoleCode.SUPER_ADMIN, ["*"], "analytics:read")).toBe(true);
    expect(hasPermission(RoleCode.SUPER_ADMIN, ["*"], "products:manage")).toBe(true);
  });
});

// ─── Tests CRUD Produits & Inventaire ─────────────────────────────────────────

describe("Phase 7: Product Management & Stock Control", () => {
  it("creates a product with variants, initial inventory and movement log", async () => {
    const product = await adminCreateProduct({
      name: `Test Jordan Admin ${timestamp}`,
      description: "Description de test pour la phase 7 du projet e-commerce.",
      basePrice: 85000,
      currency: "XAF",
      categoryId: testCategoryId,
      isFeatured: true,
      isActive: true,
      images: [
        {
          url: "https://images.unsplash.com/photo-1552346154-21d32810aba3",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          name: "Pointure 42.5",
          sku: `SKU-P7-${timestamp}`,
          price: 85000,
          initialStock: 15,
          lowStockThreshold: 3,
        },
      ],
    });

    expect(product).toBeDefined();
    expect(product?.name).toContain("Test Jordan Admin");
    expect(product?.variants.length).toBe(1);
    expect(product?.variants[0]?.inventory?.quantity).toBe(15);

    createdProductId = product!.id;

    // Vérifier la création du mouvement d'inventaire initial
    const movement = await prisma.inventoryMovement.findFirst({
      where: { inventory: { variantId: product!.variants[0]!.id } },
    });
    expect(movement).toBeDefined();
    expect(movement?.quantityDelta).toBe(15);
  });

  it("updates product attributes cleanly", async () => {
    const updated = await adminUpdateProduct(createdProductId, {
      basePrice: 90000,
      isFeatured: false,
    });

    expect(updated.basePrice).toBe(90000);
    expect(updated.isFeatured).toBe(false);
  });

  it("adjusts stock quantity and rejects if below reserved inventory", async () => {
    // Ajuster le stock (+5)
    const inv = await adminAdjustStock(superAdminUserId, {
      variantId: testVariantId,
      quantityDelta: 5,
      reason: "Livraison réapprovisionnement test",
    });

    expect(inv.quantity).toBeGreaterThanOrEqual(5);

    // Tenter d'abaisser le stock en dessous du réservé (-999999)
    await expect(
      adminAdjustStock(superAdminUserId, {
        variantId: testVariantId,
        quantityDelta: -999999,
        reason: "Ajustement impossible",
      }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.statusCode === 409,
    );
  });

  it("soft-deletes a product by deactivating it", async () => {
    const deleted = await adminDeleteProduct(createdProductId);
    expect(deleted.isActive).toBe(false);
  });
});

// ─── Tests Dashboard KPIs & Exports CSV ──────────────────────────────────────

describe("Phase 7: Dashboard KPIs & Reports", () => {
  it("computes administration KPIs and sales timeline", async () => {
    const kpis = await getAdminDashboardKPIs();

    expect(typeof kpis.totalRevenue).toBe("number");
    expect(typeof kpis.totalOrders).toBe("number");
    expect(typeof kpis.totalCustomers).toBe("number");
    expect(Array.isArray(kpis.topProducts)).toBe(true);
    expect(Array.isArray(kpis.salesTimeline)).toBe(true);
    expect(kpis.salesTimeline.length).toBe(7);
  });

  it("exports orders in structured CSV format with semicolon delimiters", async () => {
    const csv = await adminExportOrdersCSV();

    expect(typeof csv).toBe("string");
    expect(csv).toContain("Numero_Commande;Date;Client_Nom;Client_Email");
  });

  it("reads store settings with defaults", async () => {
    const settings = await adminGetStoreSettings();
    expect(settings).toBeDefined();
    expect(settings?.storeName).toBeDefined();
    expect(settings?.currency).toBeDefined();
  });
});
