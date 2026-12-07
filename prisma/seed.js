"use strict";

// prisma/seed.ts
var import_client = require("@prisma/client");

// src/modules/auth/password.ts
var import_node_crypto = require("node:crypto");
var import_node_util = require("node:util");
var scryptAsync = (0, import_node_util.promisify)(import_node_crypto.scrypt);
var KEY_LENGTH = 64;
var SALT_BYTES = 16;
async function hashPassword(password) {
  const salt = (0, import_node_crypto.randomBytes)(SALT_BYTES).toString("hex");
  const derivedKey = await scryptAsync(password, salt, KEY_LENGTH);
  return `${salt}:${derivedKey.toString("hex")}`;
}

// prisma/seed.ts
var prisma = new import_client.PrismaClient();
async function main() {
  console.log("[seed] Starting Velo Prestige database seed...");
  const rolesData = [
    {
      code: import_client.RoleCode.SUPER_ADMIN,
      name: "Super Administrateur",
      description: "Acc\xE8s complet \xE0 l'ensemble du syst\xE8me et gestion des r\xF4les.",
      permissions: ["*"]
    },
    {
      code: import_client.RoleCode.ADMIN,
      name: "Administrateur",
      description: "Gestion compl\xE8te de la boutique, clients, promos et rapports.",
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
        "settings:manage"
      ]
    },
    {
      code: import_client.RoleCode.MANAGER,
      name: "Manager Boutique",
      description: "Gestion des produits, commandes et stocks.",
      permissions: [
        "analytics:read",
        "products:manage",
        "categories:manage",
        "brands:manage",
        "inventory:manage",
        "orders:manage",
        "shipments:manage"
      ]
    },
    {
      code: import_client.RoleCode.CUSTOMER,
      name: "Client",
      description: "Achats, panier, favoris, avis et gestion du compte personnel.",
      permissions: ["account:manage", "orders:own", "reviews:create"]
    }
  ];
  const roleMap = /* @__PURE__ */ new Map();
  for (const r of rolesData) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: {
        name: r.name,
        description: r.description,
        permissions: r.permissions
      },
      create: r
    });
    roleMap.set(role.code, role.id);
  }
  await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {
      storeName: "Destockage Pro",
      storeTagline: "Le Grand D\xE9stockage Multimarques \u2014 Grandes Marques \xE0 Prix Cass\xE9s",
      contactEmail: "contact@destockagepro.online",
      contactPhone: "+33 1 89 71 30 00",
      currency: "EUR",
      freeShippingThreshold: 0,
      heroTitle: "Grand D\xE9stockage Multimarques. Des Prix Cass\xE9s Toute l'Ann\xE9e.",
      heroSubtitle: "High-Tech, \xC9lectrom\xE9nager, Mobilit\xE9 & V\xE9los, Maison et Outillage. Arrivages massifs avec Livraison Express Pro 48-72h gratuite et paiement par virement s\xE9curis\xE9 Wise.",
      promoBannerText: "Livraison Express Pro 48-72h gratuite sur tous les articles \u2014 Paiement par virement s\xE9curis\xE9 Wise",
      promoBannerActive: true
    },
    create: {
      id: "default",
      storeName: "Destockage Pro",
      storeTagline: "Le Grand D\xE9stockage Multimarques \u2014 Grandes Marques \xE0 Prix Cass\xE9s",
      contactEmail: "contact@destockagepro.online",
      contactPhone: "+33 1 89 71 30 00",
      currency: "EUR",
      taxRateBps: 2e3,
      freeShippingThreshold: 0,
      heroTitle: "Grand D\xE9stockage Multimarques. Des Prix Cass\xE9s Toute l'Ann\xE9e.",
      heroSubtitle: "High-Tech, \xC9lectrom\xE9nager, Mobilit\xE9 & V\xE9los, Maison et Outillage. Arrivages massifs avec Livraison Express Pro 48-72h gratuite et paiement par virement s\xE9curis\xE9 Wise.",
      promoBannerText: "Livraison Express Pro 48-72h gratuite sur tous les articles \u2014 Paiement par virement s\xE9curis\xE9 Wise",
      promoBannerActive: true
    }
  });
  const shippingMethods = [
    {
      code: "LIVRAISON_EXPRESS_PRO",
      name: "Livraison Express Pro (48-72h)",
      description: "Livraison Express Pro offerte sur tous les articles partout en Union europ\xE9enne sous 48 \xE0 72h avec suivi en temps r\xE9el.",
      price: 0,
      freeThreshold: 0,
      estimatedDaysMin: 2,
      estimatedDaysMax: 3,
      isActive: true
    }
  ];
  for (const method of shippingMethods) {
    await prisma.shippingMethod.upsert({
      where: { code: method.code },
      update: method,
      create: method
    });
  }
  await prisma.shippingMethod.updateMany({
    where: {
      code: { notIn: shippingMethods.map((m) => m.code) }
    },
    data: { isActive: false }
  });
  const adminPasswordHash = await hashPassword("Admin@2026!Secure");
  const demoAdminPassHash = await hashPassword("AdminJordan2026!");
  const demoManagerPassHash = await hashPassword("ManagerJordan2026!");
  const demoCustomerPassHash = await hashPassword("ClientJordan2026!");
  await prisma.user.upsert({
    where: { email: "admin@jordandemo.cm" },
    update: { passwordHash: demoAdminPassHash, isActive: true },
    create: {
      email: "admin@jordandemo.cm",
      passwordHash: demoAdminPassHash,
      firstName: "Admin",
      lastName: "VeloPrestige",
      phone: "+33600000001",
      roleId: roleMap.get(import_client.RoleCode.SUPER_ADMIN),
      emailVerifiedAt: /* @__PURE__ */ new Date()
    }
  });
  await prisma.user.upsert({
    where: { email: "manager@jordandemo.cm" },
    update: { passwordHash: demoManagerPassHash, isActive: true },
    create: {
      email: "manager@jordandemo.cm",
      passwordHash: demoManagerPassHash,
      firstName: "Chef",
      lastName: "Atelier",
      phone: "+33600000002",
      roleId: roleMap.get(import_client.RoleCode.MANAGER),
      emailVerifiedAt: /* @__PURE__ */ new Date()
    }
  });
  const demoCustomer = await prisma.user.upsert({
    where: { email: "client@jordandemo.cm" },
    update: { passwordHash: demoCustomerPassHash, isActive: true },
    create: {
      email: "client@jordandemo.cm",
      passwordHash: demoCustomerPassHash,
      firstName: "Julien",
      lastName: "Cycliste",
      phone: "+33600000003",
      roleId: roleMap.get(import_client.RoleCode.CUSTOMER),
      emailVerifiedAt: /* @__PURE__ */ new Date()
    }
  });
  await prisma.user.upsert({
    where: { email: "superadmin@jordan-store.local" },
    update: { passwordHash: adminPasswordHash, isActive: true },
    create: {
      email: "superadmin@jordan-store.local",
      passwordHash: adminPasswordHash,
      firstName: "Yann",
      lastName: "SuperAdmin",
      phone: "+33600000000",
      roleId: roleMap.get(import_client.RoleCode.SUPER_ADMIN),
      emailVerifiedAt: /* @__PURE__ */ new Date()
    }
  });
  const existingAddr = await prisma.address.findFirst({
    where: { userId: demoCustomer.id }
  });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        userId: demoCustomer.id,
        label: "Domicile",
        fullName: "Julien Cycliste",
        phone: "+33600000003",
        country: "FR",
        city: "Paris",
        district: "8e Arrondissement",
        street: "12 Avenue de la Grande Arm\xE9e",
        postalCode: "75008",
        isDefault: true
      }
    });
  }
  const existingProductsCount = await prisma.product.count();
  const existingOrdersCount = await prisma.order.count();
  if ((existingProductsCount > 0 || existingOrdersCount > 0) && process.env.FORCE_RESET_SEED !== "true") {
    console.log(
      `[seed] Donn\xE9es existantes d\xE9tect\xE9es (${existingProductsCount} produits, ${existingOrdersCount} commandes). R\xE9initialisation d\xE9mo ignor\xE9e pour pr\xE9server vos donn\xE9es.`
    );
    return;
  }
  console.log("[seed] Base vide (ou FORCE_RESET_SEED=true) : initialisation du catalogue de d\xE9monstration...");
  await prisma.shipment.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.review.deleteMany();
  await prisma.inventoryMovement.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.brand.deleteMany();
  const categoriesData = [
    {
      name: "High-Tech & Multim\xE9dia",
      slug: "high-tech-multimedia",
      description: "Smartphones, ordinateurs portables, audio haute fid\xE9lit\xE9 et t\xE9l\xE9viseurs 4K de grandes marques \xE0 prix d\xE9stock\xE9s.",
      sortOrder: 1
    },
    {
      name: "\xC9lectrom\xE9nager",
      slug: "electromenager",
      description: "Robots culinaires, aspirateurs sans fil, machines \xE0 caf\xE9 et petit \xE9lectrom\xE9nager haut de gamme.",
      sortOrder: 2
    },
    {
      name: "Mobilit\xE9 & V\xE9los",
      slug: "mobilite-velos",
      description: "V\xE9los \xE9lectriques, route, VTT et trottinettes \xE9lectriques issus des plus grands constructeurs mondiaux.",
      sortOrder: 3
    },
    {
      name: "Maison & Jardin",
      slug: "maison-jardin",
      description: "Mobilier design, literie premium, robots tondeuses et \xE9quipements d'ext\xE9rieur \xE0 prix cass\xE9s.",
      sortOrder: 4
    },
    {
      name: "Outillage & Bricolage",
      slug: "outillage-bricolage",
      description: "Perceuses professionnelles, nettoyeurs haute pression et outillage \xE9lectroportatif robuste.",
      sortOrder: 5
    },
    {
      name: "Mode & Bagagerie",
      slug: "mode-bagagerie",
      description: "Valises de voyage haut de gamme, sacs techniques et montres connect\xE9es \xE0 tarif pr\xE9f\xE9rentiel.",
      sortOrder: 6
    },
    {
      name: "V\xE9los \xC9lectriques (VAE)",
      slug: "velos-electriques",
      description: "Assistance \xE9lectrique derni\xE8re g\xE9n\xE9ration, moteurs Bosch et Shimano, autonomie jusqu'\xE0 150 km.",
      sortOrder: 7
    },
    {
      name: "VTT (Tout-Terrain)",
      slug: "vtt",
      description: "Cross-Country, All-Mountain, Enduro et Descente. Suspensions de pointe et cadres ultra-r\xE9sistants.",
      sortOrder: 8
    },
    {
      name: "V\xE9los de Route & Course",
      slug: "velos-de-route",
      description: "Machines a\xE9rodynamiques et cadres carbone ultral\xE9gers pour la vitesse et la performance pure.",
      sortOrder: 9
    },
    {
      name: "Gravel & Aventure",
      slug: "gravel",
      description: "Polyvalence totale sur asphalte et sentiers. Confort longue distance et \u0153illets bikepacking.",
      sortOrder: 10
    },
    {
      name: "V\xE9los Urbains & Ville",
      slug: "velos-urbains",
      description: "Design \xE9pur\xE9, courroie silencieuse ou d\xE9railleur pr\xE9cis pour vos trajets quotidiens et v\xE9lotaf.",
      sortOrder: 11
    },
    {
      name: "V\xE9los Cargo & Famille",
      slug: "velos-cargo",
      description: "Capacit\xE9s de charge jusqu'\xE0 200 kg, banquettes enfants et motorisations ultra-coupleuses.",
      sortOrder: 12
    }
  ];
  const categoryMap = /* @__PURE__ */ new Map();
  for (const cat of categoriesData) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: { ...cat, isActive: true }
    });
    categoryMap.set(cat.slug, record.id);
  }
  const brandsData = [
    { name: "Apple", slug: "apple", description: "L'excellence technologique : iPhones, MacBooks, iPads et accessoires certifi\xE9s." },
    { name: "Samsung", slug: "samsung", description: "Leader mondial des smartphones Galaxy, \xE9crans AMOLED et TV 4K OLED." },
    { name: "Sony", slug: "sony", description: "Audio haute r\xE9solution, casques \xE0 r\xE9duction de bruit et imagerie professionnelle." },
    { name: "LG Electronics", slug: "lg", description: "Technologie d'affichage OLED prim\xE9e et \xE9lectrom\xE9nager connect\xE9 haut de gamme." },
    { name: "Dyson", slug: "dyson", description: "Ing\xE9nierie britannique pionni\xE8re des aspirateurs sans fil cycloniques et purificateurs d'air." },
    { name: "DeLonghi", slug: "delonghi", description: "L'art du caf\xE9 italien : machines expresso automatiques avec broyeur \xE0 grains." },
    { name: "Philips", slug: "philips", description: "Innovation petit \xE9lectrom\xE9nager : friteuses sans huile Airfryer et soin personnel." },
    { name: "Makita", slug: "makita", description: "Outillage \xE9lectroportatif professionnel robuste avec batteries interchangeables 18V LXT." },
    { name: "Karcher", slug: "karcher", description: "Nettoyeurs haute pression et solutions de nettoyage haute performance pour la maison." },
    { name: "Samsonite", slug: "samsonite", description: "Bagagerie de voyage ultral\xE9g\xE8re et r\xE9sistante aux chocs pour globe-trotters." },
    { name: "Specialized", slug: "specialized", description: "Innover ou mourir : leader californien des technologies cyclistes de pointe." },
    { name: "Trek", slug: "trek", description: "Concepteur l\xE9gendaire am\xE9ricain de cadres carbone OCLV et de v\xE9los tout-terrain." },
    { name: "Cannondale", slug: "cannondale", description: "Pionnier de l'ing\xE9nierie aluminium et carbone, fourches Lefty et g\xE9om\xE9tries exclusives." },
    { name: "Canyon", slug: "canyon", description: "Pr\xE9cision et ing\xE9nierie allemande au sommet du World Tour et des championnats du monde." },
    { name: "Giant", slug: "giant", description: "Premier constructeur mondial de cadres de pr\xE9cision et pionnier du compact road design." },
    { name: "Scott", slug: "scott", description: "L'excellence suisse des v\xE9los l\xE9gers et vainqueurs olympiques en VTT et sur route." },
    { name: "Bianchi", slug: "bianchi", description: "La plus ancienne marque de cycles en activit\xE9, le mythique coloris Celeste et l'\xE9l\xE9gance italienne." },
    { name: "Cube", slug: "cube", description: "Rapport \xE9quipement/prix exceptionnel et leader europ\xE9en des v\xE9los \xE9lectriques Bosch." },
    { name: "Orbea", slug: "orbea", description: "Coop\xE9rative basque fabriquant des v\xE9los personnalisables d'exception et VTT prim\xE9s." },
    { name: "Santa Cruz", slug: "santa-cruz", description: "L'ic\xF4ne californienne du VTT d'enduro et de descente haute performance." },
    { name: "BMC", slug: "bmc", description: "Horlogerie suisse appliqu\xE9e au cyclisme : int\xE9gration totale et rigueur a\xE9rodynamique." },
    { name: "Lapierre", slug: "lapierre", description: "Le savoir-faire fran\xE7ais \xE0 Dijon : performance sur route et innovation VTT Overvolt." }
  ];
  const brandMap = /* @__PURE__ */ new Map();
  for (const b of brandsData) {
    const record = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: b,
      create: { ...b, isActive: true }
    });
    brandMap.set(b.slug, record.id);
  }
  const bikeImages = {
    electrique: [
      "https://images.unsplash.com/photo-1571068316344-75bc76f77890?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80"
    ],
    vtt: [
      "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1511994298241-608e28f14fde?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1502744688674-c619d1586c9e?auto=format&fit=crop&w=1200&q=80"
    ],
    route: [
      "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1508780709619-79562169bc64?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?auto=format&fit=crop&w=1200&q=80"
    ],
    gravel: [
      "https://images.unsplash.com/photo-1502744688674-c619d1586c9e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1511994298241-608e28f14fde?auto=format&fit=crop&w=1200&q=80"
    ],
    urbain: [
      "https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1571068316344-75bc76f77890?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?auto=format&fit=crop&w=1200&q=80"
    ]
  };
  console.log("[seed] Generating 100 authentic bikes in EUR...");
  const bikesList = [
    // --- VÉLOS DE ROUTE (1 à 25) ---
    {
      name: "Specialized S-Works Tarmac SL8 Dura-Ace Di2",
      subtitle: "Le v\xE9lo de course ultime du peloton mondial",
      description: "Cadre carbone Fact 12r de 685 grammes, groupe Shimano Dura-Ace Di2 12 vitesses, roues Roval Rapide CLX II. L'arme absolue contre le chronom\xE8tre.",
      brandSlug: "specialized",
      categorySlug: "velos-de-route",
      basePrice: 8499,
      imageKey: "route",
      isFeatured: true
    },
    {
      name: "Trek Madone SLR 9 AXS Gen 7",
      subtitle: "A\xE9rodynamisme IsoFlow et technologie carbone OCLV 800",
      description: "V\xE9lo a\xE9ro haute performance con\xE7u avec transmission sans fil SRAM RED AXS et roues Bontrager Aeolus RSL 51.",
      brandSlug: "trek",
      categorySlug: "velos-de-route",
      basePrice: 7999,
      imageKey: "route",
      isFeatured: true
    },
    {
      name: "Cannondale SuperSix EVO Hi-MOD 2",
      subtitle: "Vitesse pure, l\xE9g\xE8ret\xE9 et int\xE9gration totale",
      description: "Cadre carbone Hi-MOD ultra-r\xE9actif, transmission Shimano Ultegra Di2 et cockpit monobloc carbone SystemBar R-One.",
      brandSlug: "cannondale",
      categorySlug: "velos-de-route",
      basePrice: 6299,
      imageKey: "route"
    },
    {
      name: "Canyon Aeroad CFR Di2",
      subtitle: "Vainqueur du Tour de France et champion du monde",
      description: "Carbone Toray M40X, groupe Shimano Dura-Ace Di2 avec capteur de puissance int\xE9gr\xE9, roues DT Swiss ARC 1100 Dicut 62mm.",
      brandSlug: "canyon",
      categorySlug: "velos-de-route",
      basePrice: 7499,
      imageKey: "route",
      isFeatured: true
    },
    {
      name: "Bianchi Oltre RC Dura-Ace Di2",
      subtitle: "Hyperbike avec d\xE9flecteurs a\xE9rodynamiques Air Deflector",
      description: "Le chef d'\u0153uvre a\xE9ro de Bianchi dans son coloris Celeste mythique, cockpit exclusif et roues Reparto Corse carbone 50/65mm.",
      brandSlug: "bianchi",
      categorySlug: "velos-de-route",
      basePrice: 8299,
      imageKey: "route"
    },
    {
      name: "Giant TCR Advanced Pro 0 Disc",
      subtitle: "Le grimpeur de r\xE9f\xE9rence par excellence",
      description: "Rapport rigidit\xE9/poids exceptionnel, groupe Shimano Ultegra Di2, capteur de puissance Giant Power Pro et roues SLR 1 36 Carbon.",
      brandSlug: "giant",
      categorySlug: "velos-de-route",
      basePrice: 4599,
      imageKey: "route"
    },
    {
      name: "Scott Foil RC Ultimate",
      subtitle: "Con\xE7u pour fendre l'air \xE0 tr\xE8s haute vitesse",
      description: "Cadre carbone HMX-SL, transmission SRAM RED eTap AXS, cockpit Syncros Creston iC SL et roues Zipp 454 NSW.",
      brandSlug: "scott",
      categorySlug: "velos-de-route",
      basePrice: 8990,
      imageKey: "route"
    },
    {
      name: "BMC Teammachine SLR01 ONE",
      subtitle: "L'art de l'ing\xE9nierie suisse en montagne",
      description: "Technologie ACE+ pour un \xE9quilibre parfait entre confort et r\xE9activit\xE9, groupe SRAM RED AXS et roues DT Swiss PRC 1100 Mon Chasseral.",
      brandSlug: "bmc",
      categorySlug: "velos-de-route",
      basePrice: 8199,
      imageKey: "route"
    },
    {
      name: "Lapierre Xelius SL 9.0 AXS",
      subtitle: "Le choix de l'\xE9quipe professionnelle Groupama-FDJ",
      description: "Haubans incurv\xE9s 3D Tubular offrant motricit\xE9 et tol\xE9rance, groupe SRAM Force AXS et roues Lapierre Carbon 42mm.",
      brandSlug: "lapierre",
      categorySlug: "velos-de-route",
      basePrice: 5499,
      imageKey: "route"
    },
    {
      name: "Orbea Orca M20iLTD",
      subtitle: "La qu\xEAte de la l\xE9g\xE8ret\xE9 ultime en mont\xE9e",
      description: "Carbone OMX 750g, groupe Shimano Ultegra Di2, cockpit OC Road Performance et roues Oquo Road Performance RP45LTD.",
      brandSlug: "orbea",
      categorySlug: "velos-de-route",
      basePrice: 5999,
      imageKey: "route"
    },
    {
      name: "Canyon Ultimate CF SLX 8 Di2",
      subtitle: "Polyvalence absolue pour les cols mythiques",
      description: "Confort longue distance, rigidit\xE9 lat\xE9rale impressionnante et freinage \xE0 disque hydraulique Shimano Ultegra.",
      brandSlug: "canyon",
      categorySlug: "velos-de-route",
      basePrice: 4299,
      imageKey: "route"
    },
    {
      name: "Trek \xC9monda SL 6 Pro Di2",
      subtitle: "V\xE9lo a\xE9ro et grimpeur ultra-\xE9quilibr\xE9",
      description: "Carbone OCLV s\xE9rie 500, Shimano 105 Di2 12 vitesses, roues en carbone Bontrager Aeolus Elite 35.",
      brandSlug: "trek",
      categorySlug: "velos-de-route",
      basePrice: 3899,
      imageKey: "route"
    },
    {
      name: "Specialized Roubaix SL8 Expert",
      subtitle: "Suspension Future Shock 3.0 pour asphalte d\xE9grad\xE9",
      description: "Le v\xE9lo septuple vainqueur de Paris-Roubaix. Plus fluide, plus rapide, plus tol\xE9rant sur les longues sorties.",
      brandSlug: "specialized",
      categorySlug: "velos-de-route",
      basePrice: 4999,
      imageKey: "route"
    },
    {
      name: "Cube Litening C:68X Race",
      subtitle: "A\xE9ro pur avec validation en soufflerie",
      description: "Carbone C:68X ultra-dense, groupe Shimano Ultegra Di2 et roues Newmen Advanced SL R.50 Streem.",
      brandSlug: "cube",
      categorySlug: "velos-de-route",
      basePrice: 4699,
      imageKey: "route"
    },
    {
      name: "Giant Propel Advanced Pro 1",
      subtitle: "A\xE9rodynamisme chirurgical pour les sprinteurs",
      description: "Technologie AeroSystem Shaping, groupe SRAM Rival eTap AXS avec capteur de puissance et roues Giant SLR 1 50 Carbon.",
      brandSlug: "giant",
      categorySlug: "velos-de-route",
      basePrice: 4199,
      imageKey: "route"
    },
    {
      name: "Cannondale CAAD13 Disc 105",
      subtitle: "Le roi incontest\xE9 de l'aluminium haute vol\xE9e",
      description: "Alliage SmartForm C1 Premium surpassant bien des carbones, groupe Shimano 105 12V fiable et freins hydrauliques.",
      brandSlug: "cannondale",
      categorySlug: "velos-de-route",
      basePrice: 1999,
      imageKey: "route"
    },
    {
      name: "Trek Domane SL 5 Gen 4",
      subtitle: "Confort endurance et d\xE9coupleur IsoSpeed",
      description: "D\xE9gagement de pneus jusqu'\xE0 38mm, espace de rangement int\xE9gr\xE9 dans le tube diagonal et groupe Shimano 105.",
      brandSlug: "trek",
      categorySlug: "velos-de-route",
      basePrice: 2899,
      imageKey: "route"
    },
    {
      name: "Bianchi Sprint Disc 105 Di2",
      subtitle: "La performance italienne accessible",
      description: "Cadre carbone monocoque rac\xE9, groupe \xE9lectronique Shimano 105 Di2 et roues Velomann alloy 30mm.",
      brandSlug: "bianchi",
      categorySlug: "velos-de-route",
      basePrice: 2990,
      imageKey: "route"
    },
    {
      name: "Scott Addict 30 Carbon",
      subtitle: "G\xE9om\xE9trie endurance pour rouler toute la journ\xE9e",
      description: "Cadre carbone HMF l\xE9ger, transmission Shimano Tiagra/105 et composants Syncros int\xE9gr\xE9s.",
      brandSlug: "scott",
      categorySlug: "velos-de-route",
      basePrice: 2299,
      imageKey: "route"
    },
    {
      name: "Cube Attain C:62 SLX",
      subtitle: "V\xE9lo endurance carbone dynamique et abordable",
      description: "Fibres C:62, transmission Shimano 105 Di2 et freins \xE0 disques hydrauliques pour un plaisir imm\xE9diat.",
      brandSlug: "cube",
      categorySlug: "velos-de-route",
      basePrice: 2499,
      imageKey: "route"
    },
    {
      name: "Lapierre Sensium 3.0 Disc",
      subtitle: "Le v\xE9lo id\xE9al pour d\xE9buter le cyclisme sur route",
      description: "Cadre aluminium supr\xEAme 5, fourche carbone et groupe Shimano Sora fiable et facile d'entretien.",
      brandSlug: "lapierre",
      categorySlug: "velos-de-route",
      basePrice: 1199,
      imageKey: "route"
    },
    {
      name: "Giant Contend AR 1",
      subtitle: "V\xE9lo tout-asphalte avec pneus de 32mm",
      description: "Cadre alu ALUXX, tige de selle D-Fuse absorbant les vibrations et transmission Shimano 105.",
      brandSlug: "giant",
      categorySlug: "velos-de-route",
      basePrice: 1649,
      imageKey: "route"
    },
    {
      name: "Specialized Allez Sport E5",
      subtitle: "L\xE9g\xE8ret\xE9, g\xE9om\xE9trie moderne et polyvalence",
      description: "Aluminium E5 haut de gamme, transmission Shimano Tiagra 10V et g\xE9om\xE9trie inspir\xE9e du Roubaix.",
      brandSlug: "specialized",
      categorySlug: "velos-de-route",
      basePrice: 1499,
      imageKey: "route"
    },
    {
      name: "BMC Roadmachine Seven",
      subtitle: "Le v\xE9lo suisse \xE0 tout faire sur bitume",
      description: "Carbone premium Tuned Compliance Concept, groupe Shimano 105 m\xE9canique et int\xE9gration discr\xE8te des c\xE2bles.",
      brandSlug: "bmc",
      categorySlug: "velos-de-route",
      basePrice: 2799,
      imageKey: "route"
    },
    {
      name: "Orbea Avant H40 Disc",
      subtitle: "Endurance et plaisir sans compromis de budget",
      description: "Aluminium hydroform\xE9 triple \xE9paisseur, soudures polies fa\xE7on carbone et transmission Shimano Tiagra.",
      brandSlug: "orbea",
      categorySlug: "velos-de-route",
      basePrice: 1399,
      imageKey: "route"
    },
    // --- VÉLOS ÉLECTRIQUES / VAE (26 à 50) ---
    {
      name: "Specialized Turbo Vado 5.0 IGH",
      subtitle: "Le VAE urbain ultime : moteur 90Nm et courroie Gates",
      description: "Moteur Specialized 2.2 fluide et puissant, batterie 710Wh pour 140km d'autonomie, moyeu Enviolo automatique et radar Garmin int\xE9gr\xE9.",
      brandSlug: "specialized",
      categorySlug: "velos-electriques",
      basePrice: 4999,
      imageKey: "electrique",
      isFeatured: true
    },
    {
      name: "Trek Allant+ 9.9S Stagger",
      subtitle: "Speed Pedelec 45 km/h en carbone OCLV",
      description: "Moteur Bosch Performance Speed (85 Nm), batterie PowerTube 625Wh extensible, transmission par courroie Gates CDX.",
      brandSlug: "trek",
      categorySlug: "velos-electriques",
      basePrice: 6299,
      imageKey: "electrique"
    },
    {
      name: "Cannondale Moterra Neo Carbon 1",
      subtitle: "VTTAE d'enduro surpuissant et batterie 750Wh",
      description: "Moteur Bosch CX Smart System, d\xE9battement 160mm avec suspensions RockShox Zeb Ultimate et transmission SRAM X01 AXS.",
      brandSlug: "cannondale",
      categorySlug: "velos-electriques",
      basePrice: 7499,
      imageKey: "electrique",
      isFeatured: true
    },
    {
      name: "Cube Stereo Hybrid 140 HPC Actionteam",
      subtitle: "La r\xE9f\xE9rence europ\xE9enne du VTTAE tout-suspendu",
      description: "Cadre avant carbone, suspensions Fox 36 Factory Kashima, moteur Bosch CX et freins Shimano XT 4 pistons.",
      brandSlug: "cube",
      categorySlug: "velos-electriques",
      basePrice: 5899,
      imageKey: "electrique",
      isFeatured: true
    },
    {
      name: "Orbea Rise M-Team Carbon",
      subtitle: "VTTAE l\xE9ger de 16,5 kg avec assistance naturelle Shimano EP8 RS",
      description: "Sensation de pilotage d'un VTT musculaire avec l'assistance discr\xE8te et progressive d'un VAE d'exception.",
      brandSlug: "orbea",
      categorySlug: "velos-electriques",
      basePrice: 7999,
      imageKey: "electrique"
    },
    {
      name: "Canyon Spectral:ON CF 8",
      subtitle: "VTTAE fun, agile et batterie g\xE9ante 900Wh",
      description: "Jusqu'\xE0 100km de singletracks engag\xE9s en montagne sans recharger. Moteur Shimano EP801 et suspensions Fox 36 Rhythm.",
      brandSlug: "canyon",
      categorySlug: "velos-electriques",
      basePrice: 5499,
      imageKey: "electrique"
    },
    {
      name: "Giant Explore E+ 1 Pro",
      subtitle: "Trekking \xE9lectrique tout confort et tout chemin",
      description: "Moteur SyncDrive Pro 85Nm propuls\xE9 par Yamaha, batterie EnergyPak 800Wh et \xE9clairage LED puissant.",
      brandSlug: "giant",
      categorySlug: "velos-electriques",
      basePrice: 3899,
      imageKey: "electrique"
    },
    {
      name: "Scott Patron eRIDE 900",
      subtitle: "Int\xE9gration totale de l'amortisseur et moteur Bosch CX",
      description: "Amortisseur cach\xE9 \xE0 l'int\xE9rieur du cadre carbone, cockpit monobloc Syncros et autonomie marathon avec batterie 750Wh.",
      brandSlug: "scott",
      categorySlug: "velos-electriques",
      basePrice: 7299,
      imageKey: "electrique"
    },
    {
      name: "Lapierre Overvolt AM 8.7",
      subtitle: "Le baroudeur \xE9lectrique fran\xE7ais tout-terrain",
      description: "Cin\xE9matique anti-cabrage, moteur Bosch Performance Line CX Smart System et transmission Shimano XT 12V.",
      brandSlug: "lapierre",
      categorySlug: "velos-electriques",
      basePrice: 5199,
      imageKey: "electrique"
    },
    {
      name: "BMC Fourstroke AMP LT ONE",
      subtitle: "Le VTTAE ultral\xE9ger de cross-country",
      description: "Moteur miniature TQ-HPR50 ultra-silencieux (300W/50Nm), cadre carbone premium et poids record sous les 16 kg.",
      brandSlug: "bmc",
      categorySlug: "velos-electriques",
      basePrice: 8499,
      imageKey: "electrique"
    },
    {
      name: "Specialized Turbo Creo SL Comp Carbon",
      subtitle: "V\xE9lo de route \xE9lectrique de 12,2 kg",
      description: "Moteur Specialized SL 1.2 ultral\xE9ger doublant votre puissance, batterie 320Wh extensible avec Range Extender.",
      brandSlug: "specialized",
      categorySlug: "velos-electriques",
      basePrice: 6200,
      imageKey: "electrique"
    },
    {
      name: "Trek Verve+ 3 Lowstep",
      subtitle: "Enjambement bas pour un confort urbain sans \xE9gal",
      description: "Moteur Bosch Active Line Plus silencieux, batterie 500Wh int\xE9gr\xE9e et tige de selle suspendue.",
      brandSlug: "trek",
      categorySlug: "velos-electriques",
      basePrice: 2799,
      imageKey: "electrique"
    },
    {
      name: "Cube Kathmandu Hybrid Pro 750",
      subtitle: "Le roi du voyage au long cours et du v\xE9lotaf",
      description: "Porte-bagages soud\xE9 au cadre, garde-boues int\xE9graux, b\xE9quille renforc\xE9e et moteur Bosch CX 85Nm.",
      brandSlug: "cube",
      categorySlug: "velos-electriques",
      basePrice: 3499,
      imageKey: "electrique"
    },
    {
      name: "Cannondale Compact Neo",
      subtitle: "Le mini VAE urbain pliant et ultra-compact",
      description: "Guidon et p\xE9dales rabattables en 3 secondes, roues 20 pouces vives et moteur Hyena 250W pour citadins exigeants.",
      brandSlug: "cannondale",
      categorySlug: "velos-electriques",
      basePrice: 2199,
      imageKey: "electrique"
    },
    {
      name: "Giant DailyTour E+ 2 D",
      subtitle: "Le citadin tout \xE9quip\xE9 avec antivol de cadre",
      description: "Moteur SyncDrive Life 60Nm, \xE9cran couleur RideDash EVO avec navigation GPS et batterie 500Wh.",
      brandSlug: "giant",
      categorySlug: "velos-electriques",
      basePrice: 2699,
      imageKey: "electrique"
    },
    {
      name: "Bianchi e-Omnia T-Type Deore",
      subtitle: "Ligne futuriste et \xE9clairages int\xE9gr\xE9s 360\xB0",
      description: "Ch\xE2ssis en aluminium sculptural, moteur Bosch Performance CX et feux LED int\xE9gr\xE9s visibles \xE0 500 m\xE8tres.",
      brandSlug: "bianchi",
      categorySlug: "velos-electriques",
      basePrice: 3990,
      imageKey: "electrique"
    },
    {
      name: "Orbea Kemen SUV 30",
      subtitle: "Le SUV \xE0 deux roues par\xE9 pour la ville et les pistes",
      description: "Moteur Shimano EP8 (85Nm), pneus tout-chemin 2.25 renforc\xE9s et capacit\xE9 de remorquage exceptionnelle.",
      brandSlug: "orbea",
      categorySlug: "velos-electriques",
      basePrice: 3599,
      imageKey: "electrique"
    },
    {
      name: "Scott Sub Cross eRIDE 20",
      subtitle: "Polyvalent sport et balades le week-end",
      description: "Position droite d\xE9contract\xE9e, fourche t\xE9lescopique Suntour et batterie Bosch PowerTube 500Wh.",
      brandSlug: "scott",
      categorySlug: "velos-electriques",
      basePrice: 2899,
      imageKey: "electrique"
    },
    {
      name: "Specialized Turbo Tero 4.0",
      subtitle: "Le VTT \xE9lectrique fait pour le quotidien et la for\xEAt",
      description: "Moteur 2.0 (70Nm), contr\xF4le MasterMind connect\xE9 et possibilit\xE9 de monter porte-bagages et sacoches.",
      brandSlug: "specialized",
      categorySlug: "velos-electriques",
      basePrice: 3999,
      imageKey: "electrique"
    },
    {
      name: "Cube Reaction Hybrid Performance 500",
      subtitle: "Le VTT semi-rigide \xE9lectrique au tarif imbattable",
      description: "Moteur Bosch Performance 75Nm, transmission Shimano 9 vitesses et freins \xE0 disque hydrauliques.",
      brandSlug: "cube",
      categorySlug: "velos-electriques",
      basePrice: 2299,
      imageKey: "electrique"
    },
    {
      name: "Lapierre e-Explorer 6.5",
      subtitle: "Tout \xE9quip\xE9 pour explorer ville et campagne",
      description: "Moteur Bosch Performance Line, transmission Shimano Deore 10V et pneus Continental r\xE9sistants aux crevaisons.",
      brandSlug: "lapierre",
      categorySlug: "velos-electriques",
      basePrice: 2999,
      imageKey: "electrique"
    },
    {
      name: "Canyon Pathlite:ON 7",
      subtitle: "V\xE9lo trekking \xE9lectrique pr\xEAt pour l'aventure",
      description: "Batterie 750Wh longue distance, freins Magura puissants et connectivit\xE9 smartphone compl\xE8te.",
      brandSlug: "canyon",
      categorySlug: "velos-electriques",
      basePrice: 3399,
      imageKey: "electrique"
    },
    {
      name: "Trek District+ 1 Lowstep",
      subtitle: "L'\xE9l\xE9gance urbaine \xE0 petit prix",
      description: "Moteur Bosch Active Line, batterie 400Wh id\xE9ale pour les trajets domicile-travail et panier avant optionnel.",
      brandSlug: "trek",
      categorySlug: "velos-electriques",
      basePrice: 2199,
      imageKey: "electrique"
    },
    {
      name: "Cannondale Adventure Neo 4",
      subtitle: "Assise royale et suspensions ultra-moelleuses",
      description: "Moteur Bosch, potence r\xE9glable sans outil et cadre bas facile \xE0 enjamber avec n'importe quelle tenue.",
      brandSlug: "cannondale",
      categorySlug: "velos-electriques",
      basePrice: 2499,
      imageKey: "electrique"
    },
    {
      name: "Giant Talon E+ 29 Sport",
      subtitle: "Le premier VTTAE 29 pouces id\xE9al",
      description: "Moteur SyncDrive Core, batterie 400Wh et g\xE9om\xE9trie \xE9quilibr\xE9e pour les sentiers forestiers.",
      brandSlug: "giant",
      categorySlug: "velos-electriques",
      basePrice: 1999,
      imageKey: "electrique"
    },
    // --- VTT MUSCULAIRES (51 à 75) ---
    {
      name: "Santa Cruz Nomad CC X0 AXS",
      subtitle: "La machine d'enduro reine des bike parks",
      description: "Suspension VPP l\xE9gendaire de 170mm de d\xE9battement, montage mullet (29 devant / 27.5 arri\xE8re) et transmission sans fil SRAM X0 T-Type.",
      brandSlug: "santa-cruz",
      categorySlug: "vtt",
      basePrice: 8799,
      imageKey: "vtt",
      isFeatured: true
    },
    {
      name: "Specialized Epic World Cup Pro",
      subtitle: "Le VTT de cross-country le plus rapide au monde",
      description: "Amortisseur SIDLuxe WC d\xE9velopp\xE9 avec RockShox sans point de pivot arri\xE8re. Rendement ahurissant et poids plume de 9,8 kg.",
      brandSlug: "specialized",
      categorySlug: "vtt",
      basePrice: 8990,
      imageKey: "vtt",
      isFeatured: true
    },
    {
      name: "Trek Slash 9.9 X0 AXS Gen 6",
      subtitle: "Enduro high-pivot avec galet de renvoi",
      description: "Trajectoire de roue arri\xE8re id\xE9ale sur les gros chocs, carbone OCLV Mountain et bo\xEEte \xE0 gants interne.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 8499,
      imageKey: "vtt"
    },
    {
      name: "Scott Spark RC World Cup EVO",
      subtitle: "L'arme de Nino Schurter avec amortisseur int\xE9gr\xE9",
      description: "Technologie Integrated Suspension, commande au guidon TwinLoc \xE0 3 positions et roues carbone Syncros Silverton 1.0.",
      brandSlug: "scott",
      categorySlug: "vtt",
      basePrice: 7999,
      imageKey: "vtt"
    },
    {
      name: "Orbea Oiz M-Team AXS",
      subtitle: "120mm de pur bonheur en cross-country moderne",
      description: "Carbone OMX ultra-l\xE9ger (1740g cadre + amortisseur), suspensions Fox Factory Kashima et blocage 3 positions Squidlock.",
      brandSlug: "orbea",
      categorySlug: "vtt",
      basePrice: 6299,
      imageKey: "vtt"
    },
    {
      name: "Canyon Torque CF 8",
      subtitle: "Le freeride sans limites pour les sauts g\xE9ants",
      description: "D\xE9battement monstrueux de 180mm avec fourche Fox 38 Performance Elite et amortisseur \xE0 ressort Fox Float X2.",
      brandSlug: "canyon",
      categorySlug: "vtt",
      basePrice: 4399,
      imageKey: "vtt"
    },
    {
      name: "Cannondale Scalpel Hi-MOD 1",
      subtitle: "Suspension FlexPivot et fourche monobras Lefty Ocho",
      description: "La fourche monobras invers\xE9e la plus pr\xE9cise et rigide de l'histoire du VTT, groupe SRAM X0 AXS et capteur de roue int\xE9gr\xE9.",
      brandSlug: "cannondale",
      categorySlug: "vtt",
      basePrice: 7499,
      imageKey: "vtt"
    },
    {
      name: "Giant Anthem Advanced Pro 29 1",
      subtitle: "Vitesse et adh\xE9rence chirurgicale en XC marathon",
      description: "Syst\xE8me FlexPoint Pro, g\xE9om\xE9trie agressive avec angle de direction ouvert de 67.5\xB0 et roues carbone Giant XCR 1.",
      brandSlug: "giant",
      categorySlug: "vtt",
      basePrice: 4999,
      imageKey: "vtt"
    },
    {
      name: "Cube Stereo ONE55 C:68X TM",
      subtitle: "All-mountain carbone ultral\xE9ger de 13,6 kg",
      description: "Fourche RockShox Lyrik Ultimate 160mm, amortisseur Super Deluxe Ultimate et freins Magura MT7.",
      brandSlug: "cube",
      categorySlug: "vtt",
      basePrice: 4499,
      imageKey: "vtt"
    },
    {
      name: "Lapierre Zesty CF 7.9",
      subtitle: "Le VTT All-Mountain fran\xE7ais l\xE9gendaire",
      description: "D\xE9battement 150mm, cin\xE9matique OST+ dynamique au p\xE9dalage et composants Shimano XT complets.",
      brandSlug: "lapierre",
      categorySlug: "vtt",
      basePrice: 4299,
      imageKey: "vtt"
    },
    {
      name: "Santa Cruz Hightower C GX AXS",
      subtitle: "Le v\xE9lo \xE0 tout faire des sentiers techniques",
      description: "145mm de d\xE9battement VPP, bo\xEEte Glovebox \xE9tanche et garantie cadre \xE0 vie Santa Cruz.",
      brandSlug: "santa-cruz",
      categorySlug: "vtt",
      basePrice: 5999,
      imageKey: "vtt"
    },
    {
      name: "Trek Fuel EX 8 Gen 6",
      subtitle: "La r\xE9f\xE9rence du VTT de trail moderne",
      description: "G\xE9om\xE9trie enti\xE8rement ajustable par coupelles de direction et mino-link, suspensions Fox Rhythm 150/140mm.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 3899,
      imageKey: "vtt"
    },
    {
      name: "Specialized Stumpjumper EVO Comp",
      subtitle: "Le trail bike le plus prim\xE9 de l'industrie",
      description: "Six r\xE9glages de g\xE9om\xE9trie diff\xE9rents, compartiment SWAT dans le cadre et suspension Fox Float 36.",
      brandSlug: "specialized",
      categorySlug: "vtt",
      basePrice: 4300,
      imageKey: "vtt"
    },
    {
      name: "Canyon Neuron CF 9",
      subtitle: "Confort, motricit\xE9 et plaisir imm\xE9diat en for\xEAt",
      description: "140mm de d\xE9battement, cadre carbone moderne et transmission SRAM GX Eagle AXS sans fil.",
      brandSlug: "canyon",
      categorySlug: "vtt",
      basePrice: 3599,
      imageKey: "vtt"
    },
    {
      name: "Giant Trance X Advanced Pro 29 2",
      subtitle: "Le v\xE9lo polyvalent par excellence",
      description: "Cadre carbone Advanced, Flip Chip pour varier l'angle de selle et suspensions Fox 150/135mm.",
      brandSlug: "giant",
      categorySlug: "vtt",
      basePrice: 3999,
      imageKey: "vtt"
    },
    {
      name: "Cube Reaction C:62 Race",
      subtitle: "Semi-rigide carbone taill\xE9 pour les podiums",
      description: "Poids de 10,3 kg, fourche Fox 32 Float SC et transmission Shimano XT 12 vitesses.",
      brandSlug: "cube",
      categorySlug: "vtt",
      basePrice: 2099,
      imageKey: "vtt"
    },
    {
      name: "Orbea Alma M30 Carbon",
      subtitle: "Le plaisir pur du semi-rigide vif et dynamique",
      description: "Carbone OMR, fourche RockShox Judy Silver 100mm avec blocage au guidon et groupe Shimano Deore/XT.",
      brandSlug: "orbea",
      categorySlug: "vtt",
      basePrice: 1999,
      imageKey: "vtt"
    },
    {
      name: "Trek Procaliber 9.5",
      subtitle: "D\xE9coupleur IsoSpeed absorbant les secousses de la piste",
      description: "Le confort d'un tout-suspendu avec le rendement et la simplicit\xE9 d'un semi-rigide carbone.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 1899,
      imageKey: "vtt"
    },
    {
      name: "Cannondale Trail SE 2",
      subtitle: "Semi-rigide engag\xE9 avec fourche de 120mm",
      description: "Tige de selle t\xE9lescopique de s\xE9rie, pneus larges 2.3 et freins hydrauliques puissants.",
      brandSlug: "cannondale",
      categorySlug: "vtt",
      basePrice: 1499,
      imageKey: "vtt"
    },
    {
      name: "Scott Aspect 910",
      subtitle: "Le VTT sport et loisir id\xE9al pour d\xE9buter",
      description: "Cadre en alliage 6061, fourche RockShox Judy Silver et transmission SRAM SX Eagle 12V.",
      brandSlug: "scott",
      categorySlug: "vtt",
      basePrice: 1099,
      imageKey: "vtt"
    },
    {
      name: "Giant Talon 0",
      subtitle: "Le semi-rigide accessible le plus fiable",
      description: "Fourche \xE0 air SXC32 avec rebond r\xE9glable et groupe Shimano Deore 1x12 vitesses.",
      brandSlug: "giant",
      categorySlug: "vtt",
      basePrice: 949,
      imageKey: "vtt"
    },
    {
      name: "Lapierre Edge 7.9",
      subtitle: "G\xE9om\xE9trie moderne pour apprendre le VTT en confiance",
      description: "Roues 29 pouces franchissant tous les obstacles et freins Shimano MT200 progressifs.",
      brandSlug: "lapierre",
      categorySlug: "vtt",
      basePrice: 899,
      imageKey: "vtt"
    },
    {
      name: "Cube Aim SLX",
      subtitle: "Design soign\xE9 avec passages de c\xE2bles int\xE9gr\xE9s",
      description: "Transmission Shimano 2x9 vitesses et fourche t\xE9lescopique avec blocage au guidon.",
      brandSlug: "cube",
      categorySlug: "vtt",
      basePrice: 699,
      imageKey: "vtt"
    },
    {
      name: "Trek Marlin 5 Gen 3",
      subtitle: "Le best-seller mondial du VTT polyvalent",
      description: "Pattes de fixation pour b\xE9quille et porte-bagages, freins \xE0 disque hydrauliques Tektro.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 599,
      imageKey: "vtt"
    },
    {
      name: "Specialized Rockhopper Comp 29",
      subtitle: "La l\xE9gende du VTT r\xE9invent\xE9e pour tous",
      description: "Cadre aluminium A1 Premium l\xE9ger et r\xE9sistant, transmission MicroSHIFT 1x9 vitesses avec embrayage.",
      brandSlug: "specialized",
      categorySlug: "vtt",
      basePrice: 650,
      imageKey: "vtt"
    },
    // --- VÉLOS GRAVEL & AVENTURE (76 à 90) ---
    {
      name: "Canyon Grizl CF SLX 8 Di2",
      subtitle: "Le gravel taill\xE9 pour l'exp\xE9dition bikepacking extr\xEAme",
      description: "D\xE9gagement pneumatique ph\xE9nom\xE9nal jusqu'\xE0 50mm, groupe Shimano GRX Di2 et multiples points de fixation.",
      brandSlug: "canyon",
      categorySlug: "gravel",
      basePrice: 4799,
      imageKey: "gravel",
      isFeatured: true
    },
    {
      name: "Specialized Diverge STR Pro",
      subtitle: "Suspension Future Shock avant et arri\xE8re",
      description: "La r\xE9volution du gravel : d\xE9battement sans flexion de cadre pour voler au-dessus des cailloux sans fatigue.",
      brandSlug: "specialized",
      categorySlug: "gravel",
      basePrice: 7999,
      imageKey: "gravel",
      isFeatured: true
    },
    {
      name: "Trek Checkpoint SLR 7 AXS",
      subtitle: "Le gravel taill\xE9 pour la comp\xE9tition Unbound",
      description: "Carbone OCLV s\xE9rie 700, bo\xEEte de rangement interne et transmission \xE9lectronique SRAM Force AXS.",
      brandSlug: "trek",
      categorySlug: "gravel",
      basePrice: 6499,
      imageKey: "gravel"
    },
    {
      name: "Cannondale Topstone Carbon 2 Lefty",
      subtitle: "Fourche t\xE9lescopique Lefty Oliver et suspension Kingpin",
      description: "L'amortissement le plus doux du march\xE9 gravel. 30mm de d\xE9battement sans amortisseur lourd.",
      brandSlug: "cannondale",
      categorySlug: "gravel",
      basePrice: 4899,
      imageKey: "gravel"
    },
    {
      name: "Giant Revolt Advanced Pro 1",
      subtitle: "L\xE9g\xE8ret\xE9 et adaptabilit\xE9 d'empattement Flip Chip",
      description: "Tige de selle et cintre D-Fuse att\xE9nuant les chocs, groupe SRAM Rival eTap AXS et roues carbone CXR 1.",
      brandSlug: "giant",
      categorySlug: "gravel",
      basePrice: 4299,
      imageKey: "gravel"
    },
    {
      name: "Bianchi Impulso Pro GRX 820",
      subtitle: "Vitesse et a\xE9rodynamisme gravel \xE0 l'italienne",
      description: "Design inspir\xE9 des v\xE9los de route de comp\xE9tition pour rouler vite sur pistes blanches et asphalte.",
      brandSlug: "bianchi",
      categorySlug: "gravel",
      basePrice: 3790,
      imageKey: "gravel"
    },
    {
      name: "Scott Addict Gravel 20",
      subtitle: "Int\xE9gration absolue des c\xE2bles et g\xE9om\xE9trie moderne",
      description: "Transmission sans fil SRAM Rival eTap AXS et pneus Schwalbe G-One Bite 45mm ultra-adh\xE9rents.",
      brandSlug: "scott",
      categorySlug: "gravel",
      basePrice: 3499,
      imageKey: "gravel"
    },
    {
      name: "BMC Kaius 01 Three",
      subtitle: "Gravel a\xE9ro ultra-rapide taill\xE9 pour la course",
      description: "Cockpit monobloc fin, stratification carbone sp\xE9cifique et transmission SRAM Rival AXS.",
      brandSlug: "bmc",
      categorySlug: "gravel",
      basePrice: 5299,
      imageKey: "gravel"
    },
    {
      name: "Orbea Terra M30TEAM",
      subtitle: "Personnalisable et espace de rangement Lockr dans le cadre",
      description: "Carbone OMR, bo\xEEte \xE0 outils int\xE9gr\xE9e dans le tube diagonal et groupe Shimano GRX 2x12 vitesses.",
      brandSlug: "orbea",
      categorySlug: "gravel",
      basePrice: 3199,
      imageKey: "gravel"
    },
    {
      name: "Cube Nuroad C:62 Race",
      subtitle: "Le champion du rapport prix/prestations gravel",
      description: "Cadre carbone C:62 l\xE9ger de 1150g, groupe Shimano GRX 810 et roues Newmen Evolution SL X.R.25.",
      brandSlug: "cube",
      categorySlug: "gravel",
      basePrice: 2699,
      imageKey: "gravel"
    },
    {
      name: "Lapierre Crosshill 5.0",
      subtitle: "Le voyageur intr\xE9pide en aluminium",
      description: "Fourche carbone avec \u0153illets pour sacoches de fourche et groupe complet Shimano GRX.",
      brandSlug: "lapierre",
      categorySlug: "gravel",
      basePrice: 1999,
      imageKey: "gravel"
    },
    {
      name: "Canyon Grail CF SL 7",
      subtitle: "Le gravel a\xE9ro avec cintre Double Decker innovant",
      description: "Filtration des vibrations exceptionnelle et r\xE9activit\xE9 fulgurante lors des relances.",
      brandSlug: "canyon",
      categorySlug: "gravel",
      basePrice: 2499,
      imageKey: "gravel"
    },
    {
      name: "Trek Checkpoint ALR 5",
      subtitle: "Aluminium robuste garanti \xE0 vie pour toutes vos aventures",
      description: "Carbone au niveau de la fourche, transmission Shimano GRX 11V et passages pour garde-boues int\xE9graux.",
      brandSlug: "trek",
      categorySlug: "gravel",
      basePrice: 2299,
      imageKey: "gravel"
    },
    {
      name: "Cannondale Topstone 1 Alloy",
      subtitle: "G\xE9om\xE9trie OutFront pour une stabilit\xE9 sans faille",
      description: "Freins Shimano GRX hydrauliques, axes traversants et compatibilit\xE9 tige de selle t\xE9lescopique.",
      brandSlug: "cannondale",
      categorySlug: "gravel",
      basePrice: 1899,
      imageKey: "gravel"
    },
    {
      name: "Cube Nuroad Pro",
      subtitle: "Le gravel d'acc\xE8s id\xE9al pour s'\xE9vader du bitume",
      description: "Transmission Shimano Tiagra/GRX, freins m\xE9caniques fiables et pneus Schwalbe 40mm.",
      brandSlug: "cube",
      categorySlug: "gravel",
      basePrice: 1099,
      imageKey: "gravel"
    },
    // --- VÉLOS URBAINS, FIXIE & CARGO (91 à 100) ---
    {
      name: "Canyon Commuter 7",
      subtitle: "Le v\xE9lotaf high-tech \xE0 courroie et vitesses dans le moyeu",
      description: "Courroie carbone Gates CDX propre et sans graisse, moyeu Shimano Alfine 11 vitesses et feux Supernova surpuissants.",
      brandSlug: "canyon",
      categorySlug: "velos-urbains",
      basePrice: 1799,
      imageKey: "urbain",
      isFeatured: true
    },
    {
      name: "Cannondale Bad Boy 1",
      subtitle: "L'ic\xF4ne urbaine noire mate avec fourche Lefty LightPipe",
      description: "Bandeau LED blanc int\xE9gr\xE9 dans la fourche avant monobras, LED rouge dans la tige de selle et courroie Gates.",
      brandSlug: "cannondale",
      categorySlug: "velos-urbains",
      basePrice: 2099,
      imageKey: "urbain",
      isFeatured: true
    },
    {
      name: "BMC 257 AL ONE",
      subtitle: "Design minimaliste suisse pour citadins styl\xE9s",
      description: "Cadre aluminium premium bross\xE9, \xE9clairages int\xE9gr\xE9s StVZO et moyeu Shimano Alfine 8.",
      brandSlug: "bmc",
      categorySlug: "velos-urbains",
      basePrice: 1899,
      imageKey: "urbain"
    },
    {
      name: "Specialized Sirrus X 4.0",
      subtitle: "Le v\xE9lo fitness rapide sur route et sentiers du parc",
      description: "Suspension Future Shock 1.5 sous la potence, transmission 1x11 vitesses SRAM et pneus Pathfinder polyvalents.",
      brandSlug: "specialized",
      categorySlug: "velos-urbains",
      basePrice: 1499,
      imageKey: "urbain"
    },
    {
      name: "Trek FX 3 Disc",
      subtitle: "L\xE9g\xE8ret\xE9, rapidit\xE9 et efficacit\xE9 pour vos trajets quotidiens",
      description: "Fourche carbone absorbant les irr\xE9gularit\xE9s de la chauss\xE9e, cintre ergonomique IsoZone et transmission 1x10V.",
      brandSlug: "trek",
      categorySlug: "velos-urbains",
      basePrice: 999,
      imageKey: "urbain"
    },
    {
      name: "Giant Escape Disc 1",
      subtitle: "Fiable, \xE9quilibr\xE9 et facile \xE0 vivre en ville",
      description: "Cadre aluminium ALUXX l\xE9ger, freins \xE0 disque hydrauliques puissants par temps de pluie.",
      brandSlug: "giant",
      categorySlug: "velos-urbains",
      basePrice: 849,
      imageKey: "urbain"
    },
    {
      name: "Cube Hyde Pro",
      subtitle: "Transmission par courroie sans entretien et sans cambouis",
      description: "Moyeu Nexus 8 vitesses, pneus ballon Schwalbe Big Apple pour amortir les pav\xE9s et freins Shimano.",
      brandSlug: "cube",
      categorySlug: "velos-urbains",
      basePrice: 1099,
      imageKey: "urbain"
    },
    {
      name: "Orbea Carpe 20",
      subtitle: "Ligne \xE9pur\xE9e, \xE9l\xE9gance urbaine et g\xE9om\xE9trie agile",
      description: "Cadre alu garanti \xE0 vie, 9 vitesses Shimano et \xE9clairages avant/arri\xE8re de s\xE9curit\xE9.",
      brandSlug: "orbea",
      categorySlug: "velos-urbains",
      basePrice: 799,
      imageKey: "urbain"
    },
    {
      name: "Trek Dual Sport 2 Gen 5",
      subtitle: "Le v\xE9lo hybride \xE0 l'aise partout",
      description: "Pneus tout-chemin 650b confortables, c\xE2blage interne et fixations int\xE9gr\xE9es pour garde-boues et sacoches.",
      brandSlug: "trek",
      categorySlug: "velos-urbains",
      basePrice: 749,
      imageKey: "urbain"
    },
    {
      name: "Lapierre Shaper 1.0",
      subtitle: "Le v\xE9lo de ville sportif accessible \xE0 tous",
      description: "Cadre aluminium avec position de conduite relev\xE9e et rassurante, parfait pour garder la forme en ville.",
      brandSlug: "lapierre",
      categorySlug: "velos-urbains",
      basePrice: 549,
      imageKey: "urbain"
    }
  ];
  const frameSizes = [
    { name: "Taille S (1m60 - 1m70)", skuSuffix: "S", stock: 4 },
    { name: "Taille M (1m70 - 1m80)", skuSuffix: "M", stock: 7 },
    { name: "Taille L (1m80 - 1m90)", skuSuffix: "L", stock: 6 },
    { name: "Taille XL (1m88 - 2m00)", skuSuffix: "XL", stock: 3 }
  ];
  const defaultBrandId = Array.from(brandMap.values())[0];
  const defaultCategoryId = Array.from(categoryMap.values())[0];
  for (let index = 0; index < bikesList.length; index++) {
    const b = bikesList[index];
    if (!b) continue;
    const slug = b.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    const brandId = brandMap.get(b.brandSlug) ?? defaultBrandId;
    const categoryId = categoryMap.get(b.categorySlug) ?? defaultCategoryId;
    const compareAtPrice = Math.round(b.basePrice * 1.25);
    const product = await prisma.product.upsert({
      where: { slug },
      update: {
        name: b.name,
        subtitle: b.subtitle,
        description: b.description,
        basePrice: b.basePrice,
        compareAtPrice,
        currency: "EUR",
        isFeatured: b.isFeatured ?? index < 8,
        brandId,
        categoryId
      },
      create: {
        name: b.name,
        slug,
        subtitle: b.subtitle,
        description: b.description,
        basePrice: b.basePrice,
        compareAtPrice,
        currency: "EUR",
        isFeatured: b.isFeatured ?? index < 8,
        isActive: true,
        brandId,
        categoryId
      }
    });
    const imgList = bikeImages[b.imageKey];
    const imgUrl = imgList[index % imgList.length] ?? imgList[0];
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.create({
      data: {
        productId: product.id,
        url: imgUrl,
        altText: `${b.name} - Vue studio profil`,
        sortOrder: 0,
        isPrimary: true
      }
    });
    for (const size of frameSizes) {
      const sku = `VELO-${String(index + 1).padStart(3, "0")}-${size.skuSuffix}`;
      const variant = await prisma.productVariant.upsert({
        where: { sku },
        update: {
          name: size.name,
          size: size.skuSuffix,
          price: b.basePrice,
          model: b.subtitle
        },
        create: {
          productId: product.id,
          sku,
          name: size.name,
          size: size.skuSuffix,
          price: b.basePrice,
          model: b.subtitle,
          isActive: true
        }
      });
      const inv = await prisma.inventory.upsert({
        where: { variantId: variant.id },
        update: { quantity: size.stock, reserved: 0 },
        create: {
          variantId: variant.id,
          quantity: size.stock,
          reserved: 0
        }
      });
      const existingMovement = await prisma.inventoryMovement.findFirst({
        where: { inventoryId: inv.id, type: import_client.InventoryMovementType.INITIAL }
      });
      if (!existingMovement) {
        await prisma.inventoryMovement.create({
          data: {
            inventoryId: inv.id,
            quantityDelta: size.stock,
            type: import_client.InventoryMovementType.INITIAL,
            reason: "Stock initial arrivage v\xE9los 2026"
          }
        });
      }
    }
    if ((index + 1) % 20 === 0 || index === bikesList.length - 1) {
      console.log(`[seed] Processed ${index + 1}/${bikesList.length} bikes.`);
    }
  }
  console.log("[seed] Seeding general commerce & destocking products...");
  const generalProductsList = [
    {
      name: "iPhone 15 Pro Max 256Go Titane Naturel",
      subtitle: "Puce A17 Pro, triple capteur 48 Mpx et port USB-C 10 Gb/s",
      description: "Smartphone haut de gamme Apple neuf sous blister constructeur. Finition titane a\xE9rospatiale, \xE9cran Super Retina XDR 6,7 pouces avec ProMotion 120 Hz, autonomie exceptionnelle. Garanti 2 ans.",
      brandSlug: "apple",
      categorySlug: "high-tech-multimedia",
      basePrice: 1099,
      compareAtPrice: 1479,
      imageUrl: "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "256 Go - Titane Naturel", size: "256 Go", stock: 15 },
        { name: "512 Go - Titane Bleu", size: "512 Go", stock: 8 }
      ]
    },
    {
      name: "Samsung Galaxy S24 Ultra 512Go Noir Onyx",
      subtitle: "Galaxy AI int\xE9gr\xE9, cadre titane et capteur photo r\xE9volutionnaire 200 Mpx",
      description: "Le fleuron technologique Samsung. \xC9cran Dynamic AMOLED 2X 6,8 pouces 2600 nits, stylet S Pen int\xE9gr\xE9 et puissance gaming avec le Snapdragon 8 Gen 3.",
      brandSlug: "samsung",
      categorySlug: "high-tech-multimedia",
      basePrice: 989,
      compareAtPrice: 1349,
      imageUrl: "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "256 Go - Noir Titane", size: "256 Go", stock: 12 },
        { name: "512 Go - Gris Titane", size: "512 Go", stock: 10 }
      ]
    },
    {
      name: "Casque Sans Fil Sony WH-1000XM5 Noir",
      subtitle: "R\xE9duction de bruit active de r\xE9f\xE9rence et son Haute R\xE9solution LDAC",
      description: "Le meilleur casque nomade du march\xE9. Deux processeurs d\xE9di\xE9s \xE0 la r\xE9duction de bruit, 8 microphones, 30 heures d'autonomie et charge ultra-rapide.",
      brandSlug: "sony",
      categorySlug: "high-tech-multimedia",
      basePrice: 269,
      compareAtPrice: 419,
      imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Coloris Noir Mat", size: "Standard", stock: 25 },
        { name: "Coloris Blanc Argent\xE9", size: "Standard", stock: 18 }
      ]
    },
    {
      name: "T\xE9l\xE9viseur LG OLED 55 pouces 4K Smart TV S\xE9rie C3",
      subtitle: "Pixels auto-\xE9missifs, processeur Alpha 9 Gen 6 AI, Dolby Vision & Atmos",
      description: "Exp\xE9rience cin\xE9ma et gaming sans compromis. 4 ports HDMI 2.1 120Hz, compatibilit\xE9 G-Sync et FreeSync, noirs parfaits et contrastes infinis.",
      brandSlug: "lg",
      categorySlug: "high-tech-multimedia",
      basePrice: 949,
      compareAtPrice: 1499,
      imageUrl: "https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "55 pouces (139 cm)", size: "55 pouces", stock: 7 },
        { name: "65 pouces (165 cm)", size: "65 pouces", stock: 5 }
      ]
    },
    {
      name: "Aspirateur Balai Sans Fil Dyson V15 Detect Absolute",
      subtitle: "Laser r\xE9v\xE9lateur de poussi\xE8re, capteur piezo et puissance 240 AW",
      description: "Nettoyage en profondeur scientifiquement prouv\xE9. Brosse Digital Motorbar anti-emm\xEAlement, \xE9cran LCD affichant les particules en temps r\xE9el et jusqu'\xE0 60 minutes d'autonomie.",
      brandSlug: "dyson",
      categorySlug: "electromenager",
      basePrice: 499,
      compareAtPrice: 799,
      imageUrl: "https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Pack Absolute Complet", size: "Standard", stock: 14 }
      ]
    },
    {
      name: "Machine Expresso avec Broyeur DeLonghi Magnifica S",
      subtitle: "Caf\xE9 en grains fra\xEEchement moulu, buse vapeur cappuccino et commande tactile",
      description: "Le plaisir du vrai caf\xE9 italien chez vous. Broyeur conique en acier avec 13 r\xE9glages de mouture, personnalisation de l'ar\xF4me et entretien facile.",
      brandSlug: "delonghi",
      categorySlug: "electromenager",
      basePrice: 279,
      compareAtPrice: 449,
      imageUrl: "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Finition Noir Silver", size: "Standard", stock: 20 }
      ]
    },
    {
      name: "Friteuse Sans Huile Philips Airfryer XXL Combi 7000",
      subtitle: "Capacit\xE9 2 kg / 8.3L, technologie Rapid Air et connectivit\xE9 NutriU",
      description: "Cuisinez croustillant avec jusqu'\xE0 99% d'huile en moins. Sonde de cuisson int\xE9gr\xE9e, 22 fonctions automatiques pour r\xF4tir, griller et cuire facilement.",
      brandSlug: "philips",
      categorySlug: "electromenager",
      basePrice: 149,
      compareAtPrice: 249,
      imageUrl: "https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1200&q=80",
      isFeatured: false,
      variants: [
        { name: "Grand Format XXL 8.3L", size: "XXL", stock: 16 }
      ]
    },
    {
      name: "Pack Perceuse Visseuse \xE0 Percussion Makita 18V LXT",
      subtitle: "Moteur Brushless sans charbon, 2 batteries 5.0Ah et coffret Makpac",
      description: "L'outil indispensable des bricoleurs et professionnels. Couple maximal de 62 Nm, mandrin acier 13mm auto-serrant et \xE9clairage LED double.",
      brandSlug: "makita",
      categorySlug: "outillage-bricolage",
      basePrice: 189,
      compareAtPrice: 329,
      imageUrl: "https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Coffret Makpac + 2x Batteries 5Ah", size: "18V", stock: 22 }
      ]
    },
    {
      name: "Nettoyeur Haute Pression K\xE4rcher K5 Power Control Home",
      subtitle: "Pression 145 bars, moteur refroidi par eau et kit terrasse T 5 inclus",
      description: "Nettoyage ext\xE9rieur puissant et sans effort pour terrasses, fa\xE7ades et v\xE9hicules. Pistolet G 160 Q Power Control et application smartphone guide.",
      brandSlug: "karcher",
      categorySlug: "outillage-bricolage",
      basePrice: 229,
      compareAtPrice: 379,
      imageUrl: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=80",
      isFeatured: false,
      variants: [
        { name: "Pack Home avec Nettoyeur T5", size: "145 Bars", stock: 15 }
      ]
    },
    {
      name: "Valise Cabine Rigide Samsonite Neopulse 55cm",
      subtitle: "100% Polycarbonate Makrolon ultral\xE9ger (2.2 kg) fabriqu\xE9 en Europe",
      description: "Le summum de la bagagerie moderne. 4 roulettes doubles silencieuses \xE0 360\xB0, serrure \xE0 combinaison TSA int\xE9gr\xE9e et compartiments int\xE9rieurs doubl\xE9s.",
      brandSlug: "samsonite",
      categorySlug: "mode-bagagerie",
      basePrice: 159,
      compareAtPrice: 269,
      imageUrl: "https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Bleu M\xE9tallis\xE9 - 38 Litres", size: "55 cm (Cabine)", stock: 18 },
        { name: "Gris Titane - 38 Litres", size: "55 cm (Cabine)", stock: 14 }
      ]
    }
  ];
  for (let gIdx = 0; gIdx < generalProductsList.length; gIdx++) {
    const gp = generalProductsList[gIdx];
    const gSlug = gp.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
    const gBrandId = brandMap.get(gp.brandSlug) ?? defaultBrandId;
    const gCategoryId = categoryMap.get(gp.categorySlug) ?? defaultCategoryId;
    const gProduct = await prisma.product.upsert({
      where: { slug: gSlug },
      update: {
        name: gp.name,
        subtitle: gp.subtitle,
        description: gp.description,
        basePrice: gp.basePrice,
        compareAtPrice: gp.compareAtPrice,
        currency: "EUR",
        isFeatured: gp.isFeatured,
        brandId: gBrandId,
        categoryId: gCategoryId
      },
      create: {
        name: gp.name,
        slug: gSlug,
        subtitle: gp.subtitle,
        description: gp.description,
        basePrice: gp.basePrice,
        compareAtPrice: gp.compareAtPrice,
        currency: "EUR",
        isFeatured: gp.isFeatured,
        isActive: true,
        brandId: gBrandId,
        categoryId: gCategoryId
      }
    });
    await prisma.productImage.deleteMany({ where: { productId: gProduct.id } });
    await prisma.productImage.create({
      data: {
        productId: gProduct.id,
        url: gp.imageUrl,
        altText: `${gp.name} - Vue principale`,
        sortOrder: 0,
        isPrimary: true
      }
    });
    for (let vIdx = 0; vIdx < gp.variants.length; vIdx++) {
      const gv = gp.variants[vIdx];
      const sku = `DESTOCK-${String(gIdx + 1).padStart(3, "0")}-${String(vIdx + 1)}`;
      const variant = await prisma.productVariant.upsert({
        where: { sku },
        update: {
          name: gv.name,
          size: gv.size,
          price: gp.basePrice,
          model: gp.subtitle
        },
        create: {
          productId: gProduct.id,
          sku,
          name: gv.name,
          size: gv.size,
          price: gp.basePrice,
          model: gp.subtitle,
          isActive: true
        }
      });
      const inv = await prisma.inventory.upsert({
        where: { variantId: variant.id },
        update: { quantity: gv.stock, reserved: 0 },
        create: {
          variantId: variant.id,
          quantity: gv.stock,
          reserved: 0
        }
      });
      const existingMovement = await prisma.inventoryMovement.findFirst({
        where: { inventoryId: inv.id, type: import_client.InventoryMovementType.INITIAL }
      });
      if (!existingMovement) {
        await prisma.inventoryMovement.create({
          data: {
            inventoryId: inv.id,
            quantityDelta: gv.stock,
            type: import_client.InventoryMovementType.INITIAL,
            reason: "Stock arrivage d\xE9stockage g\xE9n\xE9ral"
          }
        });
      }
    }
  }
  await prisma.coupon.upsert({
    where: { code: "DESTOCK10" },
    update: {
      discountType: import_client.DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 100,
      isActive: true
    },
    create: {
      code: "DESTOCK10",
      description: "10% de r\xE9duction imm\xE9diate d\xE8s 100 \u20AC d'achat sur tout le magasin",
      discountType: import_client.DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 100,
      isActive: true
    }
  });
  await prisma.coupon.upsert({
    where: { code: "BIKE10" },
    update: {
      discountType: import_client.DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 300,
      isActive: true
    },
    create: {
      code: "BIKE10",
      description: "10% de r\xE9duction imm\xE9diate d\xE8s 300 \u20AC d'achat sur les v\xE9los",
      discountType: import_client.DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 300,
      isActive: true
    }
  });
  console.log("[seed] Database seed completed successfully: Multi-category Destockage Pro catalog ready in EUR!");
}
main().catch((e) => {
  console.error("[seed] Error:", e);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});
