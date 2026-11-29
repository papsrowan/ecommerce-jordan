import {
  DiscountType,
  InventoryMovementType,
  PrismaClient,
  RoleCode,
} from "@prisma/client";
import { hashPassword } from "../src/modules/auth/password";

const prisma = new PrismaClient();

async function main() {
  console.log("[seed] Starting database seed...");

  // 1. Roles & Permissions
  const rolesData: Array<{
    code: RoleCode;
    name: string;
    description: string;
    permissions: string[];
  }> = [
    {
      code: RoleCode.SUPER_ADMIN,
      name: "Super Administrateur",
      description: "Accès complet à l'ensemble du système et gestion des rôles.",
      permissions: ["*"],
    },
    {
      code: RoleCode.ADMIN,
      name: "Administrateur",
      description: "Gestion complète de la boutique, clients, promos et rapports.",
      permissions: [
        "analytics:read",
        "products:manage",
        "categories:manage",
        "brands:manage",
        "inventory:manage",
        "orders:manage",
        "shipments:manage",
        "customers:manage",
        "coupons:manage",
        "reviews:moderate",
        "reports:export",
        "settings:manage",
      ],
    },
    {
      code: RoleCode.MANAGER,
      name: "Manager Boutique",
      description: "Gestion des produits, commandes et stocks.",
      permissions: [
        "analytics:read",
        "products:manage",
        "categories:manage",
        "brands:manage",
        "inventory:manage",
        "orders:manage",
        "shipments:manage",
      ],
    },
    {
      code: RoleCode.CUSTOMER,
      name: "Client",
      description: "Achats, panier, favoris, avis et gestion du compte personnel.",
      permissions: ["account:manage", "orders:own", "reviews:create"],
    },
  ];

  const roleMap = new Map<RoleCode, string>();
  for (const r of rolesData) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: {
        name: r.name,
        description: r.description,
        permissions: r.permissions,
      },
      create: r,
    });
    roleMap.set(role.code, role.id);
  }

  // 2. Store Settings
  await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      storeName: "JORDAN STORE",
      storeTagline: "Sneakers, Streetwear & Éditions Sélectionnées",
      contactEmail: "contact@jordan-store.local",
      contactPhone: "+237 600 000 000",
      currency: "XAF",
      taxRateBps: 0,
      freeShippingThreshold: 75000,
      heroTitle: "L'élégance urbaine, authentifiée.",
      heroSubtitle:
        "Découvrez notre sélection de sneakers iconiques, éditions limitées et pièces streetwear livrées partout avec suivi en temps réel.",
      promoBannerText:
        "Livraison offerte dès 75 000 FCFA d'achat — Code : WELCOME10 (-10%)",
      promoBannerActive: true,
    },
  });

  // 3. Shipping Methods
  const shippingMethods = [
    {
      code: "STANDARD_LOCAL",
      name: "Livraison Standard (Douala / Yaoundé)",
      description: "Livraison sous 24 à 48 heures ouvrées.",
      price: 2500,
      freeThreshold: 75000,
      estimatedDaysMin: 1,
      estimatedDaysMax: 2,
    },
    {
      code: "EXPRESS_LOCAL",
      name: "Livraison Express (Jour même)",
      description: "Livraison prioritaire le jour même avant 18h.",
      price: 5000,
      freeThreshold: null,
      estimatedDaysMin: 0,
      estimatedDaysMax: 1,
    },
    {
      code: "NATIONAL_CARRIER",
      name: "Expédition Nationale",
      description: "Expédition vers les autres villes par transporteur partenaire.",
      price: 6000,
      freeThreshold: 120000,
      estimatedDaysMin: 2,
      estimatedDaysMax: 5,
    },
  ];

  for (const method of shippingMethods) {
    await prisma.shippingMethod.upsert({
      where: { code: method.code },
      update: method,
      create: method,
    });
  }

  // 4. Demo Users (passwords hashed with scrypt)
  const adminPasswordHash = await hashPassword("Admin@2026!Secure");
  const managerPasswordHash = await hashPassword("Manager@2026!Secure");
  const customerPasswordHash = await hashPassword("Client@2026!Secure");
  const demoAdminPassHash = await hashPassword("AdminJordan2026!");
  const demoManagerPassHash = await hashPassword("ManagerJordan2026!");
  const demoCustomerPassHash = await hashPassword("ClientJordan2026!");

  // Comptes de documentation et démonstration standard
  await prisma.user.upsert({
    where: { email: "admin@jordandemo.cm" },
    update: { passwordHash: demoAdminPassHash, isActive: true },
    create: {
      email: "admin@jordandemo.cm",
      passwordHash: demoAdminPassHash,
      firstName: "Admin",
      lastName: "Jordan",
      phone: "+237690000010",
      roleId: roleMap.get(RoleCode.SUPER_ADMIN)!,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: "manager@jordandemo.cm" },
    update: { passwordHash: demoManagerPassHash, isActive: true },
    create: {
      email: "manager@jordandemo.cm",
      passwordHash: demoManagerPassHash,
      firstName: "Manager",
      lastName: "Jordan",
      phone: "+237690000011",
      roleId: roleMap.get(RoleCode.MANAGER)!,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: "client@jordandemo.cm" },
    update: { passwordHash: demoCustomerPassHash, isActive: true },
    create: {
      email: "client@jordandemo.cm",
      passwordHash: demoCustomerPassHash,
      firstName: "Client",
      lastName: "Jordan",
      phone: "+237690000012",
      roleId: roleMap.get(RoleCode.CUSTOMER)!,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: "superadmin@jordan-store.local" },
    update: { passwordHash: adminPasswordHash, isActive: true },
    create: {
      email: "superadmin@jordan-store.local",
      passwordHash: adminPasswordHash,
      firstName: "Yann",
      lastName: "SuperAdmin",
      phone: "+237690000001",
      roleId: roleMap.get(RoleCode.SUPER_ADMIN)!,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: "manager@jordan-store.local" },
    update: {},
    create: {
      email: "manager@jordan-store.local",
      passwordHash: managerPasswordHash,
      firstName: "Marc",
      lastName: "Manager",
      phone: "+237690000002",
      roleId: roleMap.get(RoleCode.MANAGER)!,
      emailVerifiedAt: new Date(),
    },
  });

  const demoCustomer = await prisma.user.upsert({
    where: { email: "client@jordan-store.local" },
    update: {},
    create: {
      email: "client@jordan-store.local",
      passwordHash: customerPasswordHash,
      firstName: "Camille",
      lastName: "Ndongo",
      phone: "+237690000003",
      roleId: roleMap.get(RoleCode.CUSTOMER)!,
      emailVerifiedAt: new Date(),
    },
  });

  const existingAddr = await prisma.address.findFirst({
    where: { userId: demoCustomer.id },
  });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        userId: demoCustomer.id,
        label: "Domicile",
        fullName: "Camille Ndongo",
        phone: "+237690000003",
        country: "CM",
        city: "Douala",
        district: "Bonapriso",
        street: "Rue de la Joie, Immeuble Horizon",
        isDefault: true,
      },
    });
  }

  // 5. Categories & Sub-categories
  const sneakersCat = await prisma.category.upsert({
    where: { slug: "sneakers" },
    update: {},
    create: {
      name: "Sneakers",
      slug: "sneakers",
      description: "Baskets iconiques et éditions collector.",
      sortOrder: 1,
    },
  });

  const highTopsCat = await prisma.category.upsert({
    where: { slug: "sneakers-high" },
    update: {},
    create: {
      name: "High-Tops",
      slug: "sneakers-high",
      description: "Silhouettes montantes emblématiques.",
      parentId: sneakersCat.id,
      sortOrder: 1,
    },
  });

  const lowTopsCat = await prisma.category.upsert({
    where: { slug: "sneakers-low" },
    update: {},
    create: {
      name: "Low-Tops",
      slug: "sneakers-low",
      description: "Baskets basses polyvalentes au quotidien.",
      parentId: sneakersCat.id,
      sortOrder: 2,
    },
  });

  const apparelCat = await prisma.category.upsert({
    where: { slug: "streetwear" },
    update: {},
    create: {
      name: "Streetwear",
      slug: "streetwear",
      description: "Hoodies, vestes et ensembles premium.",
      sortOrder: 2,
    },
  });

  const accessoriesCat = await prisma.category.upsert({
    where: { slug: "accessoires" },
    update: {},
    create: {
      name: "Accessoires",
      slug: "accessoires",
      description: "Casquettes, sacs et entretien sneakers.",
      sortOrder: 3,
    },
  });

  // 6. Brands
  const jordanBrand = await prisma.brand.upsert({
    where: { slug: "jordan-brand" },
    update: {},
    create: {
      name: "Jordan Brand",
      slug: "jordan-brand",
      description: "Héritage basketball et culture urbaine.",
    },
  });

  const nikeBrand = await prisma.brand.upsert({
    where: { slug: "nike" },
    update: {},
    create: {
      name: "Nike",
      slug: "nike",
      description: "Innovation sportive et silhouettes intemporelles.",
    },
  });

  // 7. Initial Products + Variants + Inventory
  const productsSeed = [
    {
      slug: "air-jordan-1-retro-high-og-chicago",
      name: "Air Jordan 1 Retro High OG",
      subtitle: "Édition Classique Cuir Pleine Fleur",
      description:
        "Silhouette montante légendaire confectionnée en cuir pleine fleur premium avec amorti Air-Sole encapsulé et semelle extérieure en caoutchouc adhérent.",
      basePrice: 125000,
      compareAtPrice: 145000,
      categoryId: highTopsCat.id,
      brandId: jordanBrand.id,
      isFeatured: true,
      salesCount: 42,
      images: [
        {
          url: "https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&w=1000&q=80",
          altText: "Air Jordan 1 Retro High OG vue profil",
          isPrimary: true,
          sortOrder: 0,
        },
        {
          url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=80",
          altText: "Air Jordan 1 Retro High OG vue détail",
          isPrimary: false,
          sortOrder: 1,
        },
      ],
      variants: [
        {
          sku: "AJ1-HI-41-RED",
          name: "41 EU / Rouge & Noir",
          size: "41",
          color: "Rouge / Noir",
          colorHex: "#B91C1C",
          model: "High OG",
          price: 125000,
          stock: 12,
        },
        {
          sku: "AJ1-HI-42-RED",
          name: "42 EU / Rouge & Noir",
          size: "42",
          color: "Rouge / Noir",
          colorHex: "#B91C1C",
          model: "High OG",
          price: 125000,
          stock: 15,
        },
        {
          sku: "AJ1-HI-43-RED",
          name: "43 EU / Rouge & Noir",
          size: "43",
          color: "Rouge / Noir",
          colorHex: "#B91C1C",
          model: "High OG",
          price: 125000,
          stock: 8,
        },
      ],
    },
    {
      slug: "air-jordan-4-retro-midnight",
      name: "Air Jordan 4 Retro Midnight",
      subtitle: "Nubuck Premium & Détails Mat",
      description:
        "Design emblématique des années 90 revisité en nubuck velouté, filets latéraux respirants et unité Air visible au talon.",
      basePrice: 145000,
      compareAtPrice: null,
      categoryId: highTopsCat.id,
      brandId: jordanBrand.id,
      isFeatured: true,
      salesCount: 31,
      images: [
        {
          url: "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=1000&q=80",
          altText: "Air Jordan 4 Retro Midnight",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          sku: "AJ4-MDN-42-BLK",
          name: "42 EU / Noir Minuit",
          size: "42",
          color: "Noir Minuit",
          colorHex: "#111827",
          model: "Retro",
          price: 145000,
          stock: 9,
        },
        {
          sku: "AJ4-MDN-44-BLK",
          name: "44 EU / Noir Minuit",
          size: "44",
          color: "Noir Minuit",
          colorHex: "#111827",
          model: "Retro",
          price: 145000,
          stock: 6,
        },
      ],
    },
    {
      slug: "nike-dunk-low-essential-panda",
      name: "Dunk Low Essential Monochrome",
      subtitle: "Cuir Lisse Contrasté",
      description:
        "Coupe basse épurée en cuir bicolore blanc et anthracite, col rembourré et semelle intermédiaire en mousse réactive.",
      basePrice: 85000,
      compareAtPrice: 95000,
      categoryId: lowTopsCat.id,
      brandId: nikeBrand.id,
      isFeatured: true,
      salesCount: 58,
      images: [
        {
          url: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=1000&q=80",
          altText: "Dunk Low Essential Monochrome",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          sku: "DNK-LOW-40-BW",
          name: "40 EU / Blanc & Noir",
          size: "40",
          color: "Blanc / Noir",
          colorHex: "#1F2937",
          model: "Low",
          price: 85000,
          stock: 20,
        },
        {
          sku: "DNK-LOW-42-BW",
          name: "42 EU / Blanc & Noir",
          size: "42",
          color: "Blanc / Noir",
          colorHex: "#1F2937",
          model: "Low",
          price: 85000,
          stock: 14,
        },
      ],
    },
    {
      slug: "hoodie-heavyweight-flight-studio",
      name: "Hoodie Heavyweight Flight Studio",
      subtitle: "Coton Molleton 480gsm",
      description:
        "Sweat à capuche coupe boxy confectionné en coton biologique épais 480 g/m², finitions côtelées et broderie ton sur ton.",
      basePrice: 48000,
      compareAtPrice: null,
      categoryId: apparelCat.id,
      brandId: jordanBrand.id,
      isFeatured: true,
      salesCount: 24,
      images: [
        {
          url: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1000&q=80",
          altText: "Hoodie Heavyweight Flight Studio",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          sku: "HD-FLT-M-CHR",
          name: "Taille M / Anthracite",
          size: "M",
          color: "Anthracite",
          colorHex: "#374151",
          model: "Boxy Fit",
          price: 48000,
          stock: 18,
        },
        {
          sku: "HD-FLT-L-CHR",
          name: "Taille L / Anthracite",
          size: "L",
          color: "Anthracite",
          colorHex: "#374151",
          model: "Boxy Fit",
          price: 48000,
          stock: 15,
        },
      ],
    },
    {
      slug: "sac-bandouliere-utility-crossbody",
      name: "Sac Bandoulière Utility",
      subtitle: "Nylon Balistique Déperlant",
      description:
        "Sacoche urbaine compacte avec compartiments zippés étanches, boucle magnétique et sangle ajustable.",
      basePrice: 28000,
      compareAtPrice: 32000,
      categoryId: accessoriesCat.id,
      brandId: nikeBrand.id,
      isFeatured: false,
      salesCount: 19,
      images: [
        {
          url: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1000&q=80",
          altText: "Sac Bandoulière Utility",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          sku: "BAG-UTL-OS-BLK",
          name: "Taille Unique / Noir Mat",
          size: "Unique",
          color: "Noir Mat",
          colorHex: "#09090B",
          model: "Crossbody",
          price: 28000,
          stock: 25,
        },
      ],
    },
  ];

  for (const item of productsSeed) {
    const existing = await prisma.product.findUnique({
      where: { slug: item.slug },
    });
    if (existing) continue;

    const product = await prisma.product.create({
      data: {
        slug: item.slug,
        name: item.name,
        subtitle: item.subtitle,
        description: item.description,
        basePrice: item.basePrice,
        compareAtPrice: item.compareAtPrice,
        currency: "XAF",
        categoryId: item.categoryId,
        brandId: item.brandId,
        isActive: true,
        isFeatured: item.isFeatured,
        salesCount: item.salesCount,
        images: {
          create: item.images,
        },
      },
    });

    for (const v of item.variants) {
      const variant = await prisma.productVariant.create({
        data: {
          productId: product.id,
          sku: v.sku,
          name: v.name,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex,
          model: v.model,
          price: v.price,
          compareAtPrice: item.compareAtPrice,
          isActive: true,
        },
      });

      const inventory = await prisma.inventory.create({
        data: {
          variantId: variant.id,
          quantity: v.stock,
          reserved: 0,
          lowStockThreshold: 5,
        },
      });

      await prisma.inventoryMovement.create({
        data: {
          inventoryId: inventory.id,
          type: InventoryMovementType.INITIAL,
          quantityDelta: v.stock,
          reason: "Stock initial de démarrage",
        },
      });
    }
  }

  // 8. Promo Coupon
  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    update: {},
    create: {
      code: "WELCOME10",
      description: "10% de réduction sur votre première commande dès 30 000 FCFA.",
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 30000,
      maxDiscountAmount: 25000,
      maxUses: 500,
      perUserLimit: 1,
      isActive: true,
    },
  });

  console.log("[seed] Database seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("[seed] Error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
