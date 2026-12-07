import {
  DiscountType,
  InventoryMovementType,
  PrismaClient,
  RoleCode,
} from "@prisma/client";
import { hashPassword } from "../src/modules/auth/password";

const prisma = new PrismaClient();

async function main() {
  console.log("[seed] Starting Velo Prestige database seed...");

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

  // 2. Store Settings (Destockage Pro en EUR)
  await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {
      storeName: "Destockage Pro",
      storeTagline: "Le Grand Déstockage Multimarques — Grandes Marques à Prix Cassés",
      contactEmail: "contact@destockagepro.online",
      contactPhone: "+33 1 89 71 30 00",
      currency: "EUR",
      freeShippingThreshold: 0,
      heroTitle: "Grand Déstockage Multimarques. Des Prix Cassés Toute l'Année.",
      heroSubtitle:
        "High-Tech, Électroménager, Mobilité & Vélos, Maison et Outillage. Arrivages massifs avec Livraison Express Pro 48-72h gratuite et paiement par virement sécurisé Wise.",
      promoBannerText:
        "Livraison Express Pro 48-72h gratuite sur tous les articles — Paiement par virement sécurisé Wise",
      promoBannerActive: true,
    },
    create: {
      id: "default",
      storeName: "Destockage Pro",
      storeTagline: "Le Grand Déstockage Multimarques — Grandes Marques à Prix Cassés",
      contactEmail: "contact@destockagepro.online",
      contactPhone: "+33 1 89 71 30 00",
      currency: "EUR",
      taxRateBps: 2000,
      freeShippingThreshold: 0,
      heroTitle: "Grand Déstockage Multimarques. Des Prix Cassés Toute l'Année.",
      heroSubtitle:
        "High-Tech, Électroménager, Mobilité & Vélos, Maison et Outillage. Arrivages massifs avec Livraison Express Pro 48-72h gratuite et paiement par virement sécurisé Wise.",
      promoBannerText:
        "Livraison Express Pro 48-72h gratuite sur tous les articles — Paiement par virement sécurisé Wise",
      promoBannerActive: true,
    },
  });

  // 3. Shipping Methods (uniquement Livraison Express Pro 48-72h gratuite)
  const shippingMethods = [
    {
      code: "LIVRAISON_EXPRESS_PRO",
      name: "Livraison Express Pro (48-72h)",
      description:
        "Livraison Express Pro offerte sur tous les articles partout en Union européenne sous 48 à 72h avec suivi en temps réel.",
      price: 0,
      freeThreshold: 0,
      estimatedDaysMin: 2,
      estimatedDaysMax: 3,
      isActive: true,
    },
  ];

  for (const method of shippingMethods) {
    await prisma.shippingMethod.upsert({
      where: { code: method.code },
      update: method,
      create: method,
    });
  }

  await prisma.shippingMethod.updateMany({
    where: {
      code: { notIn: shippingMethods.map((m) => m.code) },
    },
    data: { isActive: false },
  });

  // 4. Demo Users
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
      firstName: "Chef",
      lastName: "Atelier",
      phone: "+33600000002",
      roleId: roleMap.get(RoleCode.MANAGER)!,
      emailVerifiedAt: new Date(),
    },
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
      phone: "+33600000000",
      roleId: roleMap.get(RoleCode.SUPER_ADMIN)!,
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
        fullName: "Julien Cycliste",
        phone: "+33600000003",
        country: "FR",
        city: "Paris",
        district: "8e Arrondissement",
        street: "12 Avenue de la Grande Armée",
        postalCode: "75008",
        isDefault: true,
      },
    });
  }

  // 5. Protection des données existantes : ne jamais effacer produits/catégories/commandes en production
  const existingProductsCount = await prisma.product.count();
  const existingOrdersCount = await prisma.order.count();
  if (
    (existingProductsCount > 0 || existingOrdersCount > 0) &&
    process.env.FORCE_RESET_SEED !== "true"
  ) {
    console.log(
      `[seed] Données existantes détectées (${existingProductsCount} produits, ${existingOrdersCount} commandes). Réinitialisation démo ignorée pour préserver vos données.`,
    );
    return;
  }

  console.log("[seed] Base vide (ou FORCE_RESET_SEED=true) : initialisation du catalogue de démonstration...");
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

  // 6. Catégories Générales & Rayons Spécialisés
  const categoriesData = [
    {
      name: "High-Tech & Multimédia",
      slug: "high-tech-multimedia",
      description: "Smartphones, ordinateurs portables, audio haute fidélité et téléviseurs 4K de grandes marques à prix déstockés.",
      sortOrder: 1,
    },
    {
      name: "Électroménager",
      slug: "electromenager",
      description: "Robots culinaires, aspirateurs sans fil, machines à café et petit électroménager haut de gamme.",
      sortOrder: 2,
    },
    {
      name: "Mobilité & Vélos",
      slug: "mobilite-velos",
      description: "Vélos électriques, route, VTT et trottinettes électriques issus des plus grands constructeurs mondiaux.",
      sortOrder: 3,
    },
    {
      name: "Maison & Jardin",
      slug: "maison-jardin",
      description: "Mobilier design, literie premium, robots tondeuses et équipements d'extérieur à prix cassés.",
      sortOrder: 4,
    },
    {
      name: "Outillage & Bricolage",
      slug: "outillage-bricolage",
      description: "Perceuses professionnelles, nettoyeurs haute pression et outillage électroportatif robuste.",
      sortOrder: 5,
    },
    {
      name: "Mode & Bagagerie",
      slug: "mode-bagagerie",
      description: "Valises de voyage haut de gamme, sacs techniques et montres connectées à tarif préférentiel.",
      sortOrder: 6,
    },
    {
      name: "Vélos Électriques (VAE)",
      slug: "velos-electriques",
      description: "Assistance électrique dernière génération, moteurs Bosch et Shimano, autonomie jusqu'à 150 km.",
      sortOrder: 7,
    },
    {
      name: "VTT (Tout-Terrain)",
      slug: "vtt",
      description: "Cross-Country, All-Mountain, Enduro et Descente. Suspensions de pointe et cadres ultra-résistants.",
      sortOrder: 8,
    },
    {
      name: "Vélos de Route & Course",
      slug: "velos-de-route",
      description: "Machines aérodynamiques et cadres carbone ultralégers pour la vitesse et la performance pure.",
      sortOrder: 9,
    },
    {
      name: "Gravel & Aventure",
      slug: "gravel",
      description: "Polyvalence totale sur asphalte et sentiers. Confort longue distance et œillets bikepacking.",
      sortOrder: 10,
    },
    {
      name: "Vélos Urbains & Ville",
      slug: "velos-urbains",
      description: "Design épuré, courroie silencieuse ou dérailleur précis pour vos trajets quotidiens et vélotaf.",
      sortOrder: 11,
    },
    {
      name: "Vélos Cargo & Famille",
      slug: "velos-cargo",
      description: "Capacités de charge jusqu'à 200 kg, banquettes enfants et motorisations ultra-coupleuses.",
      sortOrder: 12,
    },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of categoriesData) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: { ...cat, isActive: true },
    });
    categoryMap.set(cat.slug, record.id);
  }

  // 6. Marques Partenaires (High-Tech, Électro, Outillage, Cycles)
  const brandsData = [
    { name: "Apple", slug: "apple", description: "L'excellence technologique : iPhones, MacBooks, iPads et accessoires certifiés." },
    { name: "Samsung", slug: "samsung", description: "Leader mondial des smartphones Galaxy, écrans AMOLED et TV 4K OLED." },
    { name: "Sony", slug: "sony", description: "Audio haute résolution, casques à réduction de bruit et imagerie professionnelle." },
    { name: "LG Electronics", slug: "lg", description: "Technologie d'affichage OLED primée et électroménager connecté haut de gamme." },
    { name: "Dyson", slug: "dyson", description: "Ingénierie britannique pionnière des aspirateurs sans fil cycloniques et purificateurs d'air." },
    { name: "DeLonghi", slug: "delonghi", description: "L'art du café italien : machines expresso automatiques avec broyeur à grains." },
    { name: "Philips", slug: "philips", description: "Innovation petit électroménager : friteuses sans huile Airfryer et soin personnel." },
    { name: "Makita", slug: "makita", description: "Outillage électroportatif professionnel robuste avec batteries interchangeables 18V LXT." },
    { name: "Karcher", slug: "karcher", description: "Nettoyeurs haute pression et solutions de nettoyage haute performance pour la maison." },
    { name: "Samsonite", slug: "samsonite", description: "Bagagerie de voyage ultralégère et résistante aux chocs pour globe-trotters." },
    { name: "Specialized", slug: "specialized", description: "Innover ou mourir : leader californien des technologies cyclistes de pointe." },
    { name: "Trek", slug: "trek", description: "Concepteur légendaire américain de cadres carbone OCLV et de vélos tout-terrain." },
    { name: "Cannondale", slug: "cannondale", description: "Pionnier de l'ingénierie aluminium et carbone, fourches Lefty et géométries exclusives." },
    { name: "Canyon", slug: "canyon", description: "Précision et ingénierie allemande au sommet du World Tour et des championnats du monde." },
    { name: "Giant", slug: "giant", description: "Premier constructeur mondial de cadres de précision et pionnier du compact road design." },
    { name: "Scott", slug: "scott", description: "L'excellence suisse des vélos légers et vainqueurs olympiques en VTT et sur route." },
    { name: "Bianchi", slug: "bianchi", description: "La plus ancienne marque de cycles en activité, le mythique coloris Celeste et l'élégance italienne." },
    { name: "Cube", slug: "cube", description: "Rapport équipement/prix exceptionnel et leader européen des vélos électriques Bosch." },
    { name: "Orbea", slug: "orbea", description: "Coopérative basque fabriquant des vélos personnalisables d'exception et VTT primés." },
    { name: "Santa Cruz", slug: "santa-cruz", description: "L'icône californienne du VTT d'enduro et de descente haute performance." },
    { name: "BMC", slug: "bmc", description: "Horlogerie suisse appliquée au cyclisme : intégration totale et rigueur aérodynamique." },
    { name: "Lapierre", slug: "lapierre", description: "Le savoir-faire français à Dijon : performance sur route et innovation VTT Overvolt." },
  ];

  const brandMap = new Map<string, string>();
  for (const b of brandsData) {
    const record = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: b,
      create: { ...b, isActive: true },
    });
    brandMap.set(b.slug, record.id);
  }

  // 7. Banque d'images de vélos haute résolution Unsplash
  const bikeImages = {
    electrique: [
      "https://images.unsplash.com/photo-1571068316344-75bc76f77890?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80",
    ],
    vtt: [
      "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1511994298241-608e28f14fde?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1502744688674-c619d1586c9e?auto=format&fit=crop&w=1200&q=80",
    ],
    route: [
      "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1508780709619-79562169bc64?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?auto=format&fit=crop&w=1200&q=80",
    ],
    gravel: [
      "https://images.unsplash.com/photo-1502744688674-c619d1586c9e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1511994298241-608e28f14fde?auto=format&fit=crop&w=1200&q=80",
    ],
    urbain: [
      "https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1571068316344-75bc76f77890?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?auto=format&fit=crop&w=1200&q=80",
    ],
  };

  // 8. Génération des 100 Vélos avec caractéristiques précises et prix en EUROS
  console.log("[seed] Generating 100 authentic bikes in EUR...");

  interface BikeDef {
    name: string;
    subtitle: string;
    description: string;
    brandSlug: string;
    categorySlug: string;
    basePrice: number;
    imageKey: keyof typeof bikeImages;
    isFeatured?: boolean;
  }

  const bikesList: BikeDef[] = [
    // --- VÉLOS DE ROUTE (1 à 25) ---
    {
      name: "Specialized S-Works Tarmac SL8 Dura-Ace Di2",
      subtitle: "Le vélo de course ultime du peloton mondial",
      description: "Cadre carbone Fact 12r de 685 grammes, groupe Shimano Dura-Ace Di2 12 vitesses, roues Roval Rapide CLX II. L'arme absolue contre le chronomètre.",
      brandSlug: "specialized",
      categorySlug: "velos-de-route",
      basePrice: 8499,
      imageKey: "route",
      isFeatured: true,
    },
    {
      name: "Trek Madone SLR 9 AXS Gen 7",
      subtitle: "Aérodynamisme IsoFlow et technologie carbone OCLV 800",
      description: "Vélo aéro haute performance conçu avec transmission sans fil SRAM RED AXS et roues Bontrager Aeolus RSL 51.",
      brandSlug: "trek",
      categorySlug: "velos-de-route",
      basePrice: 7999,
      imageKey: "route",
      isFeatured: true,
    },
    {
      name: "Cannondale SuperSix EVO Hi-MOD 2",
      subtitle: "Vitesse pure, légèreté et intégration totale",
      description: "Cadre carbone Hi-MOD ultra-réactif, transmission Shimano Ultegra Di2 et cockpit monobloc carbone SystemBar R-One.",
      brandSlug: "cannondale",
      categorySlug: "velos-de-route",
      basePrice: 6299,
      imageKey: "route",
    },
    {
      name: "Canyon Aeroad CFR Di2",
      subtitle: "Vainqueur du Tour de France et champion du monde",
      description: "Carbone Toray M40X, groupe Shimano Dura-Ace Di2 avec capteur de puissance intégré, roues DT Swiss ARC 1100 Dicut 62mm.",
      brandSlug: "canyon",
      categorySlug: "velos-de-route",
      basePrice: 7499,
      imageKey: "route",
      isFeatured: true,
    },
    {
      name: "Bianchi Oltre RC Dura-Ace Di2",
      subtitle: "Hyperbike avec déflecteurs aérodynamiques Air Deflector",
      description: "Le chef d'œuvre aéro de Bianchi dans son coloris Celeste mythique, cockpit exclusif et roues Reparto Corse carbone 50/65mm.",
      brandSlug: "bianchi",
      categorySlug: "velos-de-route",
      basePrice: 8299,
      imageKey: "route",
    },
    {
      name: "Giant TCR Advanced Pro 0 Disc",
      subtitle: "Le grimpeur de référence par excellence",
      description: "Rapport rigidité/poids exceptionnel, groupe Shimano Ultegra Di2, capteur de puissance Giant Power Pro et roues SLR 1 36 Carbon.",
      brandSlug: "giant",
      categorySlug: "velos-de-route",
      basePrice: 4599,
      imageKey: "route",
    },
    {
      name: "Scott Foil RC Ultimate",
      subtitle: "Conçu pour fendre l'air à très haute vitesse",
      description: "Cadre carbone HMX-SL, transmission SRAM RED eTap AXS, cockpit Syncros Creston iC SL et roues Zipp 454 NSW.",
      brandSlug: "scott",
      categorySlug: "velos-de-route",
      basePrice: 8990,
      imageKey: "route",
    },
    {
      name: "BMC Teammachine SLR01 ONE",
      subtitle: "L'art de l'ingénierie suisse en montagne",
      description: "Technologie ACE+ pour un équilibre parfait entre confort et réactivité, groupe SRAM RED AXS et roues DT Swiss PRC 1100 Mon Chasseral.",
      brandSlug: "bmc",
      categorySlug: "velos-de-route",
      basePrice: 8199,
      imageKey: "route",
    },
    {
      name: "Lapierre Xelius SL 9.0 AXS",
      subtitle: "Le choix de l'équipe professionnelle Groupama-FDJ",
      description: "Haubans incurvés 3D Tubular offrant motricité et tolérance, groupe SRAM Force AXS et roues Lapierre Carbon 42mm.",
      brandSlug: "lapierre",
      categorySlug: "velos-de-route",
      basePrice: 5499,
      imageKey: "route",
    },
    {
      name: "Orbea Orca M20iLTD",
      subtitle: "La quête de la légèreté ultime en montée",
      description: "Carbone OMX 750g, groupe Shimano Ultegra Di2, cockpit OC Road Performance et roues Oquo Road Performance RP45LTD.",
      brandSlug: "orbea",
      categorySlug: "velos-de-route",
      basePrice: 5999,
      imageKey: "route",
    },
    {
      name: "Canyon Ultimate CF SLX 8 Di2",
      subtitle: "Polyvalence absolue pour les cols mythiques",
      description: "Confort longue distance, rigidité latérale impressionnante et freinage à disque hydraulique Shimano Ultegra.",
      brandSlug: "canyon",
      categorySlug: "velos-de-route",
      basePrice: 4299,
      imageKey: "route",
    },
    {
      name: "Trek Émonda SL 6 Pro Di2",
      subtitle: "Vélo aéro et grimpeur ultra-équilibré",
      description: "Carbone OCLV série 500, Shimano 105 Di2 12 vitesses, roues en carbone Bontrager Aeolus Elite 35.",
      brandSlug: "trek",
      categorySlug: "velos-de-route",
      basePrice: 3899,
      imageKey: "route",
    },
    {
      name: "Specialized Roubaix SL8 Expert",
      subtitle: "Suspension Future Shock 3.0 pour asphalte dégradé",
      description: "Le vélo septuple vainqueur de Paris-Roubaix. Plus fluide, plus rapide, plus tolérant sur les longues sorties.",
      brandSlug: "specialized",
      categorySlug: "velos-de-route",
      basePrice: 4999,
      imageKey: "route",
    },
    {
      name: "Cube Litening C:68X Race",
      subtitle: "Aéro pur avec validation en soufflerie",
      description: "Carbone C:68X ultra-dense, groupe Shimano Ultegra Di2 et roues Newmen Advanced SL R.50 Streem.",
      brandSlug: "cube",
      categorySlug: "velos-de-route",
      basePrice: 4699,
      imageKey: "route",
    },
    {
      name: "Giant Propel Advanced Pro 1",
      subtitle: "Aérodynamisme chirurgical pour les sprinteurs",
      description: "Technologie AeroSystem Shaping, groupe SRAM Rival eTap AXS avec capteur de puissance et roues Giant SLR 1 50 Carbon.",
      brandSlug: "giant",
      categorySlug: "velos-de-route",
      basePrice: 4199,
      imageKey: "route",
    },
    {
      name: "Cannondale CAAD13 Disc 105",
      subtitle: "Le roi incontesté de l'aluminium haute volée",
      description: "Alliage SmartForm C1 Premium surpassant bien des carbones, groupe Shimano 105 12V fiable et freins hydrauliques.",
      brandSlug: "cannondale",
      categorySlug: "velos-de-route",
      basePrice: 1999,
      imageKey: "route",
    },
    {
      name: "Trek Domane SL 5 Gen 4",
      subtitle: "Confort endurance et découpleur IsoSpeed",
      description: "Dégagement de pneus jusqu'à 38mm, espace de rangement intégré dans le tube diagonal et groupe Shimano 105.",
      brandSlug: "trek",
      categorySlug: "velos-de-route",
      basePrice: 2899,
      imageKey: "route",
    },
    {
      name: "Bianchi Sprint Disc 105 Di2",
      subtitle: "La performance italienne accessible",
      description: "Cadre carbone monocoque racé, groupe électronique Shimano 105 Di2 et roues Velomann alloy 30mm.",
      brandSlug: "bianchi",
      categorySlug: "velos-de-route",
      basePrice: 2990,
      imageKey: "route",
    },
    {
      name: "Scott Addict 30 Carbon",
      subtitle: "Géométrie endurance pour rouler toute la journée",
      description: "Cadre carbone HMF léger, transmission Shimano Tiagra/105 et composants Syncros intégrés.",
      brandSlug: "scott",
      categorySlug: "velos-de-route",
      basePrice: 2299,
      imageKey: "route",
    },
    {
      name: "Cube Attain C:62 SLX",
      subtitle: "Vélo endurance carbone dynamique et abordable",
      description: "Fibres C:62, transmission Shimano 105 Di2 et freins à disques hydrauliques pour un plaisir immédiat.",
      brandSlug: "cube",
      categorySlug: "velos-de-route",
      basePrice: 2499,
      imageKey: "route",
    },
    {
      name: "Lapierre Sensium 3.0 Disc",
      subtitle: "Le vélo idéal pour débuter le cyclisme sur route",
      description: "Cadre aluminium suprême 5, fourche carbone et groupe Shimano Sora fiable et facile d'entretien.",
      brandSlug: "lapierre",
      categorySlug: "velos-de-route",
      basePrice: 1199,
      imageKey: "route",
    },
    {
      name: "Giant Contend AR 1",
      subtitle: "Vélo tout-asphalte avec pneus de 32mm",
      description: "Cadre alu ALUXX, tige de selle D-Fuse absorbant les vibrations et transmission Shimano 105.",
      brandSlug: "giant",
      categorySlug: "velos-de-route",
      basePrice: 1649,
      imageKey: "route",
    },
    {
      name: "Specialized Allez Sport E5",
      subtitle: "Légèreté, géométrie moderne et polyvalence",
      description: "Aluminium E5 haut de gamme, transmission Shimano Tiagra 10V et géométrie inspirée du Roubaix.",
      brandSlug: "specialized",
      categorySlug: "velos-de-route",
      basePrice: 1499,
      imageKey: "route",
    },
    {
      name: "BMC Roadmachine Seven",
      subtitle: "Le vélo suisse à tout faire sur bitume",
      description: "Carbone premium Tuned Compliance Concept, groupe Shimano 105 mécanique et intégration discrète des câbles.",
      brandSlug: "bmc",
      categorySlug: "velos-de-route",
      basePrice: 2799,
      imageKey: "route",
    },
    {
      name: "Orbea Avant H40 Disc",
      subtitle: "Endurance et plaisir sans compromis de budget",
      description: "Aluminium hydroformé triple épaisseur, soudures polies façon carbone et transmission Shimano Tiagra.",
      brandSlug: "orbea",
      categorySlug: "velos-de-route",
      basePrice: 1399,
      imageKey: "route",
    },

    // --- VÉLOS ÉLECTRIQUES / VAE (26 à 50) ---
    {
      name: "Specialized Turbo Vado 5.0 IGH",
      subtitle: "Le VAE urbain ultime : moteur 90Nm et courroie Gates",
      description: "Moteur Specialized 2.2 fluide et puissant, batterie 710Wh pour 140km d'autonomie, moyeu Enviolo automatique et radar Garmin intégré.",
      brandSlug: "specialized",
      categorySlug: "velos-electriques",
      basePrice: 4999,
      imageKey: "electrique",
      isFeatured: true,
    },
    {
      name: "Trek Allant+ 9.9S Stagger",
      subtitle: "Speed Pedelec 45 km/h en carbone OCLV",
      description: "Moteur Bosch Performance Speed (85 Nm), batterie PowerTube 625Wh extensible, transmission par courroie Gates CDX.",
      brandSlug: "trek",
      categorySlug: "velos-electriques",
      basePrice: 6299,
      imageKey: "electrique",
    },
    {
      name: "Cannondale Moterra Neo Carbon 1",
      subtitle: "VTTAE d'enduro surpuissant et batterie 750Wh",
      description: "Moteur Bosch CX Smart System, débattement 160mm avec suspensions RockShox Zeb Ultimate et transmission SRAM X01 AXS.",
      brandSlug: "cannondale",
      categorySlug: "velos-electriques",
      basePrice: 7499,
      imageKey: "electrique",
      isFeatured: true,
    },
    {
      name: "Cube Stereo Hybrid 140 HPC Actionteam",
      subtitle: "La référence européenne du VTTAE tout-suspendu",
      description: "Cadre avant carbone, suspensions Fox 36 Factory Kashima, moteur Bosch CX et freins Shimano XT 4 pistons.",
      brandSlug: "cube",
      categorySlug: "velos-electriques",
      basePrice: 5899,
      imageKey: "electrique",
      isFeatured: true,
    },
    {
      name: "Orbea Rise M-Team Carbon",
      subtitle: "VTTAE léger de 16,5 kg avec assistance naturelle Shimano EP8 RS",
      description: "Sensation de pilotage d'un VTT musculaire avec l'assistance discrète et progressive d'un VAE d'exception.",
      brandSlug: "orbea",
      categorySlug: "velos-electriques",
      basePrice: 7999,
      imageKey: "electrique",
    },
    {
      name: "Canyon Spectral:ON CF 8",
      subtitle: "VTTAE fun, agile et batterie géante 900Wh",
      description: "Jusqu'à 100km de singletracks engagés en montagne sans recharger. Moteur Shimano EP801 et suspensions Fox 36 Rhythm.",
      brandSlug: "canyon",
      categorySlug: "velos-electriques",
      basePrice: 5499,
      imageKey: "electrique",
    },
    {
      name: "Giant Explore E+ 1 Pro",
      subtitle: "Trekking électrique tout confort et tout chemin",
      description: "Moteur SyncDrive Pro 85Nm propulsé par Yamaha, batterie EnergyPak 800Wh et éclairage LED puissant.",
      brandSlug: "giant",
      categorySlug: "velos-electriques",
      basePrice: 3899,
      imageKey: "electrique",
    },
    {
      name: "Scott Patron eRIDE 900",
      subtitle: "Intégration totale de l'amortisseur et moteur Bosch CX",
      description: "Amortisseur caché à l'intérieur du cadre carbone, cockpit monobloc Syncros et autonomie marathon avec batterie 750Wh.",
      brandSlug: "scott",
      categorySlug: "velos-electriques",
      basePrice: 7299,
      imageKey: "electrique",
    },
    {
      name: "Lapierre Overvolt AM 8.7",
      subtitle: "Le baroudeur électrique français tout-terrain",
      description: "Cinématique anti-cabrage, moteur Bosch Performance Line CX Smart System et transmission Shimano XT 12V.",
      brandSlug: "lapierre",
      categorySlug: "velos-electriques",
      basePrice: 5199,
      imageKey: "electrique",
    },
    {
      name: "BMC Fourstroke AMP LT ONE",
      subtitle: "Le VTTAE ultraléger de cross-country",
      description: "Moteur miniature TQ-HPR50 ultra-silencieux (300W/50Nm), cadre carbone premium et poids record sous les 16 kg.",
      brandSlug: "bmc",
      categorySlug: "velos-electriques",
      basePrice: 8499,
      imageKey: "electrique",
    },
    {
      name: "Specialized Turbo Creo SL Comp Carbon",
      subtitle: "Vélo de route électrique de 12,2 kg",
      description: "Moteur Specialized SL 1.2 ultraléger doublant votre puissance, batterie 320Wh extensible avec Range Extender.",
      brandSlug: "specialized",
      categorySlug: "velos-electriques",
      basePrice: 6200,
      imageKey: "electrique",
    },
    {
      name: "Trek Verve+ 3 Lowstep",
      subtitle: "Enjambement bas pour un confort urbain sans égal",
      description: "Moteur Bosch Active Line Plus silencieux, batterie 500Wh intégrée et tige de selle suspendue.",
      brandSlug: "trek",
      categorySlug: "velos-electriques",
      basePrice: 2799,
      imageKey: "electrique",
    },
    {
      name: "Cube Kathmandu Hybrid Pro 750",
      subtitle: "Le roi du voyage au long cours et du vélotaf",
      description: "Porte-bagages soudé au cadre, garde-boues intégraux, béquille renforcée et moteur Bosch CX 85Nm.",
      brandSlug: "cube",
      categorySlug: "velos-electriques",
      basePrice: 3499,
      imageKey: "electrique",
    },
    {
      name: "Cannondale Compact Neo",
      subtitle: "Le mini VAE urbain pliant et ultra-compact",
      description: "Guidon et pédales rabattables en 3 secondes, roues 20 pouces vives et moteur Hyena 250W pour citadins exigeants.",
      brandSlug: "cannondale",
      categorySlug: "velos-electriques",
      basePrice: 2199,
      imageKey: "electrique",
    },
    {
      name: "Giant DailyTour E+ 2 D",
      subtitle: "Le citadin tout équipé avec antivol de cadre",
      description: "Moteur SyncDrive Life 60Nm, écran couleur RideDash EVO avec navigation GPS et batterie 500Wh.",
      brandSlug: "giant",
      categorySlug: "velos-electriques",
      basePrice: 2699,
      imageKey: "electrique",
    },
    {
      name: "Bianchi e-Omnia T-Type Deore",
      subtitle: "Ligne futuriste et éclairages intégrés 360°",
      description: "Châssis en aluminium sculptural, moteur Bosch Performance CX et feux LED intégrés visibles à 500 mètres.",
      brandSlug: "bianchi",
      categorySlug: "velos-electriques",
      basePrice: 3990,
      imageKey: "electrique",
    },
    {
      name: "Orbea Kemen SUV 30",
      subtitle: "Le SUV à deux roues paré pour la ville et les pistes",
      description: "Moteur Shimano EP8 (85Nm), pneus tout-chemin 2.25 renforcés et capacité de remorquage exceptionnelle.",
      brandSlug: "orbea",
      categorySlug: "velos-electriques",
      basePrice: 3599,
      imageKey: "electrique",
    },
    {
      name: "Scott Sub Cross eRIDE 20",
      subtitle: "Polyvalent sport et balades le week-end",
      description: "Position droite décontractée, fourche télescopique Suntour et batterie Bosch PowerTube 500Wh.",
      brandSlug: "scott",
      categorySlug: "velos-electriques",
      basePrice: 2899,
      imageKey: "electrique",
    },
    {
      name: "Specialized Turbo Tero 4.0",
      subtitle: "Le VTT électrique fait pour le quotidien et la forêt",
      description: "Moteur 2.0 (70Nm), contrôle MasterMind connecté et possibilité de monter porte-bagages et sacoches.",
      brandSlug: "specialized",
      categorySlug: "velos-electriques",
      basePrice: 3999,
      imageKey: "electrique",
    },
    {
      name: "Cube Reaction Hybrid Performance 500",
      subtitle: "Le VTT semi-rigide électrique au tarif imbattable",
      description: "Moteur Bosch Performance 75Nm, transmission Shimano 9 vitesses et freins à disque hydrauliques.",
      brandSlug: "cube",
      categorySlug: "velos-electriques",
      basePrice: 2299,
      imageKey: "electrique",
    },
    {
      name: "Lapierre e-Explorer 6.5",
      subtitle: "Tout équipé pour explorer ville et campagne",
      description: "Moteur Bosch Performance Line, transmission Shimano Deore 10V et pneus Continental résistants aux crevaisons.",
      brandSlug: "lapierre",
      categorySlug: "velos-electriques",
      basePrice: 2999,
      imageKey: "electrique",
    },
    {
      name: "Canyon Pathlite:ON 7",
      subtitle: "Vélo trekking électrique prêt pour l'aventure",
      description: "Batterie 750Wh longue distance, freins Magura puissants et connectivité smartphone complète.",
      brandSlug: "canyon",
      categorySlug: "velos-electriques",
      basePrice: 3399,
      imageKey: "electrique",
    },
    {
      name: "Trek District+ 1 Lowstep",
      subtitle: "L'élégance urbaine à petit prix",
      description: "Moteur Bosch Active Line, batterie 400Wh idéale pour les trajets domicile-travail et panier avant optionnel.",
      brandSlug: "trek",
      categorySlug: "velos-electriques",
      basePrice: 2199,
      imageKey: "electrique",
    },
    {
      name: "Cannondale Adventure Neo 4",
      subtitle: "Assise royale et suspensions ultra-moelleuses",
      description: "Moteur Bosch, potence réglable sans outil et cadre bas facile à enjamber avec n'importe quelle tenue.",
      brandSlug: "cannondale",
      categorySlug: "velos-electriques",
      basePrice: 2499,
      imageKey: "electrique",
    },
    {
      name: "Giant Talon E+ 29 Sport",
      subtitle: "Le premier VTTAE 29 pouces idéal",
      description: "Moteur SyncDrive Core, batterie 400Wh et géométrie équilibrée pour les sentiers forestiers.",
      brandSlug: "giant",
      categorySlug: "velos-electriques",
      basePrice: 1999,
      imageKey: "electrique",
    },

    // --- VTT MUSCULAIRES (51 à 75) ---
    {
      name: "Santa Cruz Nomad CC X0 AXS",
      subtitle: "La machine d'enduro reine des bike parks",
      description: "Suspension VPP légendaire de 170mm de débattement, montage mullet (29 devant / 27.5 arrière) et transmission sans fil SRAM X0 T-Type.",
      brandSlug: "santa-cruz",
      categorySlug: "vtt",
      basePrice: 8799,
      imageKey: "vtt",
      isFeatured: true,
    },
    {
      name: "Specialized Epic World Cup Pro",
      subtitle: "Le VTT de cross-country le plus rapide au monde",
      description: "Amortisseur SIDLuxe WC développé avec RockShox sans point de pivot arrière. Rendement ahurissant et poids plume de 9,8 kg.",
      brandSlug: "specialized",
      categorySlug: "vtt",
      basePrice: 8990,
      imageKey: "vtt",
      isFeatured: true,
    },
    {
      name: "Trek Slash 9.9 X0 AXS Gen 6",
      subtitle: "Enduro high-pivot avec galet de renvoi",
      description: "Trajectoire de roue arrière idéale sur les gros chocs, carbone OCLV Mountain et boîte à gants interne.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 8499,
      imageKey: "vtt",
    },
    {
      name: "Scott Spark RC World Cup EVO",
      subtitle: "L'arme de Nino Schurter avec amortisseur intégré",
      description: "Technologie Integrated Suspension, commande au guidon TwinLoc à 3 positions et roues carbone Syncros Silverton 1.0.",
      brandSlug: "scott",
      categorySlug: "vtt",
      basePrice: 7999,
      imageKey: "vtt",
    },
    {
      name: "Orbea Oiz M-Team AXS",
      subtitle: "120mm de pur bonheur en cross-country moderne",
      description: "Carbone OMX ultra-léger (1740g cadre + amortisseur), suspensions Fox Factory Kashima et blocage 3 positions Squidlock.",
      brandSlug: "orbea",
      categorySlug: "vtt",
      basePrice: 6299,
      imageKey: "vtt",
    },
    {
      name: "Canyon Torque CF 8",
      subtitle: "Le freeride sans limites pour les sauts géants",
      description: "Débattement monstrueux de 180mm avec fourche Fox 38 Performance Elite et amortisseur à ressort Fox Float X2.",
      brandSlug: "canyon",
      categorySlug: "vtt",
      basePrice: 4399,
      imageKey: "vtt",
    },
    {
      name: "Cannondale Scalpel Hi-MOD 1",
      subtitle: "Suspension FlexPivot et fourche monobras Lefty Ocho",
      description: "La fourche monobras inversée la plus précise et rigide de l'histoire du VTT, groupe SRAM X0 AXS et capteur de roue intégré.",
      brandSlug: "cannondale",
      categorySlug: "vtt",
      basePrice: 7499,
      imageKey: "vtt",
    },
    {
      name: "Giant Anthem Advanced Pro 29 1",
      subtitle: "Vitesse et adhérence chirurgicale en XC marathon",
      description: "Système FlexPoint Pro, géométrie agressive avec angle de direction ouvert de 67.5° et roues carbone Giant XCR 1.",
      brandSlug: "giant",
      categorySlug: "vtt",
      basePrice: 4999,
      imageKey: "vtt",
    },
    {
      name: "Cube Stereo ONE55 C:68X TM",
      subtitle: "All-mountain carbone ultraléger de 13,6 kg",
      description: "Fourche RockShox Lyrik Ultimate 160mm, amortisseur Super Deluxe Ultimate et freins Magura MT7.",
      brandSlug: "cube",
      categorySlug: "vtt",
      basePrice: 4499,
      imageKey: "vtt",
    },
    {
      name: "Lapierre Zesty CF 7.9",
      subtitle: "Le VTT All-Mountain français légendaire",
      description: "Débattement 150mm, cinématique OST+ dynamique au pédalage et composants Shimano XT complets.",
      brandSlug: "lapierre",
      categorySlug: "vtt",
      basePrice: 4299,
      imageKey: "vtt",
    },
    {
      name: "Santa Cruz Hightower C GX AXS",
      subtitle: "Le vélo à tout faire des sentiers techniques",
      description: "145mm de débattement VPP, boîte Glovebox étanche et garantie cadre à vie Santa Cruz.",
      brandSlug: "santa-cruz",
      categorySlug: "vtt",
      basePrice: 5999,
      imageKey: "vtt",
    },
    {
      name: "Trek Fuel EX 8 Gen 6",
      subtitle: "La référence du VTT de trail moderne",
      description: "Géométrie entièrement ajustable par coupelles de direction et mino-link, suspensions Fox Rhythm 150/140mm.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 3899,
      imageKey: "vtt",
    },
    {
      name: "Specialized Stumpjumper EVO Comp",
      subtitle: "Le trail bike le plus primé de l'industrie",
      description: "Six réglages de géométrie différents, compartiment SWAT dans le cadre et suspension Fox Float 36.",
      brandSlug: "specialized",
      categorySlug: "vtt",
      basePrice: 4300,
      imageKey: "vtt",
    },
    {
      name: "Canyon Neuron CF 9",
      subtitle: "Confort, motricité et plaisir immédiat en forêt",
      description: "140mm de débattement, cadre carbone moderne et transmission SRAM GX Eagle AXS sans fil.",
      brandSlug: "canyon",
      categorySlug: "vtt",
      basePrice: 3599,
      imageKey: "vtt",
    },
    {
      name: "Giant Trance X Advanced Pro 29 2",
      subtitle: "Le vélo polyvalent par excellence",
      description: "Cadre carbone Advanced, Flip Chip pour varier l'angle de selle et suspensions Fox 150/135mm.",
      brandSlug: "giant",
      categorySlug: "vtt",
      basePrice: 3999,
      imageKey: "vtt",
    },
    {
      name: "Cube Reaction C:62 Race",
      subtitle: "Semi-rigide carbone taillé pour les podiums",
      description: "Poids de 10,3 kg, fourche Fox 32 Float SC et transmission Shimano XT 12 vitesses.",
      brandSlug: "cube",
      categorySlug: "vtt",
      basePrice: 2099,
      imageKey: "vtt",
    },
    {
      name: "Orbea Alma M30 Carbon",
      subtitle: "Le plaisir pur du semi-rigide vif et dynamique",
      description: "Carbone OMR, fourche RockShox Judy Silver 100mm avec blocage au guidon et groupe Shimano Deore/XT.",
      brandSlug: "orbea",
      categorySlug: "vtt",
      basePrice: 1999,
      imageKey: "vtt",
    },
    {
      name: "Trek Procaliber 9.5",
      subtitle: "Découpleur IsoSpeed absorbant les secousses de la piste",
      description: "Le confort d'un tout-suspendu avec le rendement et la simplicité d'un semi-rigide carbone.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 1899,
      imageKey: "vtt",
    },
    {
      name: "Cannondale Trail SE 2",
      subtitle: "Semi-rigide engagé avec fourche de 120mm",
      description: "Tige de selle télescopique de série, pneus larges 2.3 et freins hydrauliques puissants.",
      brandSlug: "cannondale",
      categorySlug: "vtt",
      basePrice: 1499,
      imageKey: "vtt",
    },
    {
      name: "Scott Aspect 910",
      subtitle: "Le VTT sport et loisir idéal pour débuter",
      description: "Cadre en alliage 6061, fourche RockShox Judy Silver et transmission SRAM SX Eagle 12V.",
      brandSlug: "scott",
      categorySlug: "vtt",
      basePrice: 1099,
      imageKey: "vtt",
    },
    {
      name: "Giant Talon 0",
      subtitle: "Le semi-rigide accessible le plus fiable",
      description: "Fourche à air SXC32 avec rebond réglable et groupe Shimano Deore 1x12 vitesses.",
      brandSlug: "giant",
      categorySlug: "vtt",
      basePrice: 949,
      imageKey: "vtt",
    },
    {
      name: "Lapierre Edge 7.9",
      subtitle: "Géométrie moderne pour apprendre le VTT en confiance",
      description: "Roues 29 pouces franchissant tous les obstacles et freins Shimano MT200 progressifs.",
      brandSlug: "lapierre",
      categorySlug: "vtt",
      basePrice: 899,
      imageKey: "vtt",
    },
    {
      name: "Cube Aim SLX",
      subtitle: "Design soigné avec passages de câbles intégrés",
      description: "Transmission Shimano 2x9 vitesses et fourche télescopique avec blocage au guidon.",
      brandSlug: "cube",
      categorySlug: "vtt",
      basePrice: 699,
      imageKey: "vtt",
    },
    {
      name: "Trek Marlin 5 Gen 3",
      subtitle: "Le best-seller mondial du VTT polyvalent",
      description: "Pattes de fixation pour béquille et porte-bagages, freins à disque hydrauliques Tektro.",
      brandSlug: "trek",
      categorySlug: "vtt",
      basePrice: 599,
      imageKey: "vtt",
    },
    {
      name: "Specialized Rockhopper Comp 29",
      subtitle: "La légende du VTT réinventée pour tous",
      description: "Cadre aluminium A1 Premium léger et résistant, transmission MicroSHIFT 1x9 vitesses avec embrayage.",
      brandSlug: "specialized",
      categorySlug: "vtt",
      basePrice: 650,
      imageKey: "vtt",
    },

    // --- VÉLOS GRAVEL & AVENTURE (76 à 90) ---
    {
      name: "Canyon Grizl CF SLX 8 Di2",
      subtitle: "Le gravel taillé pour l'expédition bikepacking extrême",
      description: "Dégagement pneumatique phénoménal jusqu'à 50mm, groupe Shimano GRX Di2 et multiples points de fixation.",
      brandSlug: "canyon",
      categorySlug: "gravel",
      basePrice: 4799,
      imageKey: "gravel",
      isFeatured: true,
    },
    {
      name: "Specialized Diverge STR Pro",
      subtitle: "Suspension Future Shock avant et arrière",
      description: "La révolution du gravel : débattement sans flexion de cadre pour voler au-dessus des cailloux sans fatigue.",
      brandSlug: "specialized",
      categorySlug: "gravel",
      basePrice: 7999,
      imageKey: "gravel",
      isFeatured: true,
    },
    {
      name: "Trek Checkpoint SLR 7 AXS",
      subtitle: "Le gravel taillé pour la compétition Unbound",
      description: "Carbone OCLV série 700, boîte de rangement interne et transmission électronique SRAM Force AXS.",
      brandSlug: "trek",
      categorySlug: "gravel",
      basePrice: 6499,
      imageKey: "gravel",
    },
    {
      name: "Cannondale Topstone Carbon 2 Lefty",
      subtitle: "Fourche télescopique Lefty Oliver et suspension Kingpin",
      description: "L'amortissement le plus doux du marché gravel. 30mm de débattement sans amortisseur lourd.",
      brandSlug: "cannondale",
      categorySlug: "gravel",
      basePrice: 4899,
      imageKey: "gravel",
    },
    {
      name: "Giant Revolt Advanced Pro 1",
      subtitle: "Légèreté et adaptabilité d'empattement Flip Chip",
      description: "Tige de selle et cintre D-Fuse atténuant les chocs, groupe SRAM Rival eTap AXS et roues carbone CXR 1.",
      brandSlug: "giant",
      categorySlug: "gravel",
      basePrice: 4299,
      imageKey: "gravel",
    },
    {
      name: "Bianchi Impulso Pro GRX 820",
      subtitle: "Vitesse et aérodynamisme gravel à l'italienne",
      description: "Design inspiré des vélos de route de compétition pour rouler vite sur pistes blanches et asphalte.",
      brandSlug: "bianchi",
      categorySlug: "gravel",
      basePrice: 3790,
      imageKey: "gravel",
    },
    {
      name: "Scott Addict Gravel 20",
      subtitle: "Intégration absolue des câbles et géométrie moderne",
      description: "Transmission sans fil SRAM Rival eTap AXS et pneus Schwalbe G-One Bite 45mm ultra-adhérents.",
      brandSlug: "scott",
      categorySlug: "gravel",
      basePrice: 3499,
      imageKey: "gravel",
    },
    {
      name: "BMC Kaius 01 Three",
      subtitle: "Gravel aéro ultra-rapide taillé pour la course",
      description: "Cockpit monobloc fin, stratification carbone spécifique et transmission SRAM Rival AXS.",
      brandSlug: "bmc",
      categorySlug: "gravel",
      basePrice: 5299,
      imageKey: "gravel",
    },
    {
      name: "Orbea Terra M30TEAM",
      subtitle: "Personnalisable et espace de rangement Lockr dans le cadre",
      description: "Carbone OMR, boîte à outils intégrée dans le tube diagonal et groupe Shimano GRX 2x12 vitesses.",
      brandSlug: "orbea",
      categorySlug: "gravel",
      basePrice: 3199,
      imageKey: "gravel",
    },
    {
      name: "Cube Nuroad C:62 Race",
      subtitle: "Le champion du rapport prix/prestations gravel",
      description: "Cadre carbone C:62 léger de 1150g, groupe Shimano GRX 810 et roues Newmen Evolution SL X.R.25.",
      brandSlug: "cube",
      categorySlug: "gravel",
      basePrice: 2699,
      imageKey: "gravel",
    },
    {
      name: "Lapierre Crosshill 5.0",
      subtitle: "Le voyageur intrépide en aluminium",
      description: "Fourche carbone avec œillets pour sacoches de fourche et groupe complet Shimano GRX.",
      brandSlug: "lapierre",
      categorySlug: "gravel",
      basePrice: 1999,
      imageKey: "gravel",
    },
    {
      name: "Canyon Grail CF SL 7",
      subtitle: "Le gravel aéro avec cintre Double Decker innovant",
      description: "Filtration des vibrations exceptionnelle et réactivité fulgurante lors des relances.",
      brandSlug: "canyon",
      categorySlug: "gravel",
      basePrice: 2499,
      imageKey: "gravel",
    },
    {
      name: "Trek Checkpoint ALR 5",
      subtitle: "Aluminium robuste garanti à vie pour toutes vos aventures",
      description: "Carbone au niveau de la fourche, transmission Shimano GRX 11V et passages pour garde-boues intégraux.",
      brandSlug: "trek",
      categorySlug: "gravel",
      basePrice: 2299,
      imageKey: "gravel",
    },
    {
      name: "Cannondale Topstone 1 Alloy",
      subtitle: "Géométrie OutFront pour une stabilité sans faille",
      description: "Freins Shimano GRX hydrauliques, axes traversants et compatibilité tige de selle télescopique.",
      brandSlug: "cannondale",
      categorySlug: "gravel",
      basePrice: 1899,
      imageKey: "gravel",
    },
    {
      name: "Cube Nuroad Pro",
      subtitle: "Le gravel d'accès idéal pour s'évader du bitume",
      description: "Transmission Shimano Tiagra/GRX, freins mécaniques fiables et pneus Schwalbe 40mm.",
      brandSlug: "cube",
      categorySlug: "gravel",
      basePrice: 1099,
      imageKey: "gravel",
    },

    // --- VÉLOS URBAINS, FIXIE & CARGO (91 à 100) ---
    {
      name: "Canyon Commuter 7",
      subtitle: "Le vélotaf high-tech à courroie et vitesses dans le moyeu",
      description: "Courroie carbone Gates CDX propre et sans graisse, moyeu Shimano Alfine 11 vitesses et feux Supernova surpuissants.",
      brandSlug: "canyon",
      categorySlug: "velos-urbains",
      basePrice: 1799,
      imageKey: "urbain",
      isFeatured: true,
    },
    {
      name: "Cannondale Bad Boy 1",
      subtitle: "L'icône urbaine noire mate avec fourche Lefty LightPipe",
      description: "Bandeau LED blanc intégré dans la fourche avant monobras, LED rouge dans la tige de selle et courroie Gates.",
      brandSlug: "cannondale",
      categorySlug: "velos-urbains",
      basePrice: 2099,
      imageKey: "urbain",
      isFeatured: true,
    },
    {
      name: "BMC 257 AL ONE",
      subtitle: "Design minimaliste suisse pour citadins stylés",
      description: "Cadre aluminium premium brossé, éclairages intégrés StVZO et moyeu Shimano Alfine 8.",
      brandSlug: "bmc",
      categorySlug: "velos-urbains",
      basePrice: 1899,
      imageKey: "urbain",
    },
    {
      name: "Specialized Sirrus X 4.0",
      subtitle: "Le vélo fitness rapide sur route et sentiers du parc",
      description: "Suspension Future Shock 1.5 sous la potence, transmission 1x11 vitesses SRAM et pneus Pathfinder polyvalents.",
      brandSlug: "specialized",
      categorySlug: "velos-urbains",
      basePrice: 1499,
      imageKey: "urbain",
    },
    {
      name: "Trek FX 3 Disc",
      subtitle: "Légèreté, rapidité et efficacité pour vos trajets quotidiens",
      description: "Fourche carbone absorbant les irrégularités de la chaussée, cintre ergonomique IsoZone et transmission 1x10V.",
      brandSlug: "trek",
      categorySlug: "velos-urbains",
      basePrice: 999,
      imageKey: "urbain",
    },
    {
      name: "Giant Escape Disc 1",
      subtitle: "Fiable, équilibré et facile à vivre en ville",
      description: "Cadre aluminium ALUXX léger, freins à disque hydrauliques puissants par temps de pluie.",
      brandSlug: "giant",
      categorySlug: "velos-urbains",
      basePrice: 849,
      imageKey: "urbain",
    },
    {
      name: "Cube Hyde Pro",
      subtitle: "Transmission par courroie sans entretien et sans cambouis",
      description: "Moyeu Nexus 8 vitesses, pneus ballon Schwalbe Big Apple pour amortir les pavés et freins Shimano.",
      brandSlug: "cube",
      categorySlug: "velos-urbains",
      basePrice: 1099,
      imageKey: "urbain",
    },
    {
      name: "Orbea Carpe 20",
      subtitle: "Ligne épurée, élégance urbaine et géométrie agile",
      description: "Cadre alu garanti à vie, 9 vitesses Shimano et éclairages avant/arrière de sécurité.",
      brandSlug: "orbea",
      categorySlug: "velos-urbains",
      basePrice: 799,
      imageKey: "urbain",
    },
    {
      name: "Trek Dual Sport 2 Gen 5",
      subtitle: "Le vélo hybride à l'aise partout",
      description: "Pneus tout-chemin 650b confortables, câblage interne et fixations intégrées pour garde-boues et sacoches.",
      brandSlug: "trek",
      categorySlug: "velos-urbains",
      basePrice: 749,
      imageKey: "urbain",
    },
    {
      name: "Lapierre Shaper 1.0",
      subtitle: "Le vélo de ville sportif accessible à tous",
      description: "Cadre aluminium avec position de conduite relevée et rassurante, parfait pour garder la forme en ville.",
      brandSlug: "lapierre",
      categorySlug: "velos-urbains",
      basePrice: 549,
      imageKey: "urbain",
    },
  ];

  // Insérer les 100 vélos avec variantes de tailles de cadre
  const frameSizes = [
    { name: "Taille S (1m60 - 1m70)", skuSuffix: "S", stock: 4 },
    { name: "Taille M (1m70 - 1m80)", skuSuffix: "M", stock: 7 },
    { name: "Taille L (1m80 - 1m90)", skuSuffix: "L", stock: 6 },
    { name: "Taille XL (1m88 - 2m00)", skuSuffix: "XL", stock: 3 },
  ];

  const defaultBrandId = Array.from(brandMap.values())[0]!;
  const defaultCategoryId = Array.from(categoryMap.values())[0]!;

  for (let index = 0; index < bikesList.length; index++) {
    const b = bikesList[index];
    if (!b) continue;

    const slug = b.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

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
        categoryId,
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
        categoryId,
      },
    });

    // Image produit
    const imgList = bikeImages[b.imageKey];
    const imgUrl = imgList[index % imgList.length] ?? imgList[0]!;
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.create({
      data: {
        productId: product.id,
        url: imgUrl,
        altText: `${b.name} - Vue studio profil`,
        sortOrder: 0,
        isPrimary: true,
      },
    });

    // Variantes de taille de cadre S, M, L, XL
    for (const size of frameSizes) {
      const sku = `VELO-${String(index + 1).padStart(3, "0")}-${size.skuSuffix}`;
      const variant = await prisma.productVariant.upsert({
        where: { sku },
        update: {
          name: size.name,
          size: size.skuSuffix,
          price: b.basePrice,
          model: b.subtitle,
        },
        create: {
          productId: product.id,
          sku,
          name: size.name,
          size: size.skuSuffix,
          price: b.basePrice,
          model: b.subtitle,
          isActive: true,
        },
      });

      // Stock d'inventaire
      const inv = await prisma.inventory.upsert({
        where: { variantId: variant.id },
        update: { quantity: size.stock, reserved: 0 },
        create: {
          variantId: variant.id,
          quantity: size.stock,
          reserved: 0,
        },
      });

      // Mouvement initial de stock
      const existingMovement = await prisma.inventoryMovement.findFirst({
        where: { inventoryId: inv.id, type: InventoryMovementType.INITIAL },
      });
      if (!existingMovement) {
        await prisma.inventoryMovement.create({
          data: {
            inventoryId: inv.id,
            quantityDelta: size.stock,
            type: InventoryMovementType.INITIAL,
            reason: "Stock initial arrivage vélos 2026",
          },
        });
      }
    }

    if ((index + 1) % 20 === 0 || index === bikesList.length - 1) {
      console.log(`[seed] Processed ${index + 1}/${bikesList.length} bikes.`);
    }
  }

  // 9. Produits de Commerce Général (High-Tech, Électro, Outillage, Maison, Bagagerie)
  console.log("[seed] Seeding general commerce & destocking products...");
  const generalProductsList = [
    {
      name: "iPhone 15 Pro Max 256Go Titane Naturel",
      subtitle: "Puce A17 Pro, triple capteur 48 Mpx et port USB-C 10 Gb/s",
      description: "Smartphone haut de gamme Apple neuf sous blister constructeur. Finition titane aérospatiale, écran Super Retina XDR 6,7 pouces avec ProMotion 120 Hz, autonomie exceptionnelle. Garanti 2 ans.",
      brandSlug: "apple",
      categorySlug: "high-tech-multimedia",
      basePrice: 1099,
      compareAtPrice: 1479,
      imageUrl: "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "256 Go - Titane Naturel", size: "256 Go", stock: 15 },
        { name: "512 Go - Titane Bleu", size: "512 Go", stock: 8 },
      ],
    },
    {
      name: "Samsung Galaxy S24 Ultra 512Go Noir Onyx",
      subtitle: "Galaxy AI intégré, cadre titane et capteur photo révolutionnaire 200 Mpx",
      description: "Le fleuron technologique Samsung. Écran Dynamic AMOLED 2X 6,8 pouces 2600 nits, stylet S Pen intégré et puissance gaming avec le Snapdragon 8 Gen 3.",
      brandSlug: "samsung",
      categorySlug: "high-tech-multimedia",
      basePrice: 989,
      compareAtPrice: 1349,
      imageUrl: "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "256 Go - Noir Titane", size: "256 Go", stock: 12 },
        { name: "512 Go - Gris Titane", size: "512 Go", stock: 10 },
      ],
    },
    {
      name: "Casque Sans Fil Sony WH-1000XM5 Noir",
      subtitle: "Réduction de bruit active de référence et son Haute Résolution LDAC",
      description: "Le meilleur casque nomade du marché. Deux processeurs dédiés à la réduction de bruit, 8 microphones, 30 heures d'autonomie et charge ultra-rapide.",
      brandSlug: "sony",
      categorySlug: "high-tech-multimedia",
      basePrice: 269,
      compareAtPrice: 419,
      imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Coloris Noir Mat", size: "Standard", stock: 25 },
        { name: "Coloris Blanc Argenté", size: "Standard", stock: 18 },
      ],
    },
    {
      name: "Téléviseur LG OLED 55 pouces 4K Smart TV Série C3",
      subtitle: "Pixels auto-émissifs, processeur Alpha 9 Gen 6 AI, Dolby Vision & Atmos",
      description: "Expérience cinéma et gaming sans compromis. 4 ports HDMI 2.1 120Hz, compatibilité G-Sync et FreeSync, noirs parfaits et contrastes infinis.",
      brandSlug: "lg",
      categorySlug: "high-tech-multimedia",
      basePrice: 949,
      compareAtPrice: 1499,
      imageUrl: "https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "55 pouces (139 cm)", size: "55 pouces", stock: 7 },
        { name: "65 pouces (165 cm)", size: "65 pouces", stock: 5 },
      ],
    },
    {
      name: "Aspirateur Balai Sans Fil Dyson V15 Detect Absolute",
      subtitle: "Laser révélateur de poussière, capteur piezo et puissance 240 AW",
      description: "Nettoyage en profondeur scientifiquement prouvé. Brosse Digital Motorbar anti-emmêlement, écran LCD affichant les particules en temps réel et jusqu'à 60 minutes d'autonomie.",
      brandSlug: "dyson",
      categorySlug: "electromenager",
      basePrice: 499,
      compareAtPrice: 799,
      imageUrl: "https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Pack Absolute Complet", size: "Standard", stock: 14 },
      ],
    },
    {
      name: "Machine Expresso avec Broyeur DeLonghi Magnifica S",
      subtitle: "Café en grains fraîchement moulu, buse vapeur cappuccino et commande tactile",
      description: "Le plaisir du vrai café italien chez vous. Broyeur conique en acier avec 13 réglages de mouture, personnalisation de l'arôme et entretien facile.",
      brandSlug: "delonghi",
      categorySlug: "electromenager",
      basePrice: 279,
      compareAtPrice: 449,
      imageUrl: "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Finition Noir Silver", size: "Standard", stock: 20 },
      ],
    },
    {
      name: "Friteuse Sans Huile Philips Airfryer XXL Combi 7000",
      subtitle: "Capacité 2 kg / 8.3L, technologie Rapid Air et connectivité NutriU",
      description: "Cuisinez croustillant avec jusqu'à 99% d'huile en moins. Sonde de cuisson intégrée, 22 fonctions automatiques pour rôtir, griller et cuire facilement.",
      brandSlug: "philips",
      categorySlug: "electromenager",
      basePrice: 149,
      compareAtPrice: 249,
      imageUrl: "https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1200&q=80",
      isFeatured: false,
      variants: [
        { name: "Grand Format XXL 8.3L", size: "XXL", stock: 16 },
      ],
    },
    {
      name: "Pack Perceuse Visseuse à Percussion Makita 18V LXT",
      subtitle: "Moteur Brushless sans charbon, 2 batteries 5.0Ah et coffret Makpac",
      description: "L'outil indispensable des bricoleurs et professionnels. Couple maximal de 62 Nm, mandrin acier 13mm auto-serrant et éclairage LED double.",
      brandSlug: "makita",
      categorySlug: "outillage-bricolage",
      basePrice: 189,
      compareAtPrice: 329,
      imageUrl: "https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Coffret Makpac + 2x Batteries 5Ah", size: "18V", stock: 22 },
      ],
    },
    {
      name: "Nettoyeur Haute Pression Kärcher K5 Power Control Home",
      subtitle: "Pression 145 bars, moteur refroidi par eau et kit terrasse T 5 inclus",
      description: "Nettoyage extérieur puissant et sans effort pour terrasses, façades et véhicules. Pistolet G 160 Q Power Control et application smartphone guide.",
      brandSlug: "karcher",
      categorySlug: "outillage-bricolage",
      basePrice: 229,
      compareAtPrice: 379,
      imageUrl: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=80",
      isFeatured: false,
      variants: [
        { name: "Pack Home avec Nettoyeur T5", size: "145 Bars", stock: 15 },
      ],
    },
    {
      name: "Valise Cabine Rigide Samsonite Neopulse 55cm",
      subtitle: "100% Polycarbonate Makrolon ultraléger (2.2 kg) fabriqué en Europe",
      description: "Le summum de la bagagerie moderne. 4 roulettes doubles silencieuses à 360°, serrure à combinaison TSA intégrée et compartiments intérieurs doublés.",
      brandSlug: "samsonite",
      categorySlug: "mode-bagagerie",
      basePrice: 159,
      compareAtPrice: 269,
      imageUrl: "https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?auto=format&fit=crop&w=1200&q=80",
      isFeatured: true,
      variants: [
        { name: "Bleu Métallisé - 38 Litres", size: "55 cm (Cabine)", stock: 18 },
        { name: "Gris Titane - 38 Litres", size: "55 cm (Cabine)", stock: 14 },
      ],
    },
  ];

  for (let gIdx = 0; gIdx < generalProductsList.length; gIdx++) {
    const gp = generalProductsList[gIdx]!;
    const gSlug = gp.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase();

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
        categoryId: gCategoryId,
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
        categoryId: gCategoryId,
      },
    });

    await prisma.productImage.deleteMany({ where: { productId: gProduct.id } });
    await prisma.productImage.create({
      data: {
        productId: gProduct.id,
        url: gp.imageUrl,
        altText: `${gp.name} - Vue principale`,
        sortOrder: 0,
        isPrimary: true,
      },
    });

    for (let vIdx = 0; vIdx < gp.variants.length; vIdx++) {
      const gv = gp.variants[vIdx]!;
      const sku = `DESTOCK-${String(gIdx + 1).padStart(3, "0")}-${String(vIdx + 1)}`;
      const variant = await prisma.productVariant.upsert({
        where: { sku },
        update: {
          name: gv.name,
          size: gv.size,
          price: gp.basePrice,
          model: gp.subtitle,
        },
        create: {
          productId: gProduct.id,
          sku,
          name: gv.name,
          size: gv.size,
          price: gp.basePrice,
          model: gp.subtitle,
          isActive: true,
        },
      });

      const inv = await prisma.inventory.upsert({
        where: { variantId: variant.id },
        update: { quantity: gv.stock, reserved: 0 },
        create: {
          variantId: variant.id,
          quantity: gv.stock,
          reserved: 0,
        },
      });

      const existingMovement = await prisma.inventoryMovement.findFirst({
        where: { inventoryId: inv.id, type: InventoryMovementType.INITIAL },
      });
      if (!existingMovement) {
        await prisma.inventoryMovement.create({
          data: {
            inventoryId: inv.id,
            quantityDelta: gv.stock,
            type: InventoryMovementType.INITIAL,
            reason: "Stock arrivage déstockage général",
          },
        });
      }
    }
  }

  // 10. Coupons de bienvenue Destockage Pro en EUR
  await prisma.coupon.upsert({
    where: { code: "DESTOCK10" },
    update: {
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 100,
      isActive: true,
    },
    create: {
      code: "DESTOCK10",
      description: "10% de réduction immédiate dès 100 € d'achat sur tout le magasin",
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 100,
      isActive: true,
    },
  });

  await prisma.coupon.upsert({
    where: { code: "BIKE10" },
    update: {
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 300,
      isActive: true,
    },
    create: {
      code: "BIKE10",
      description: "10% de réduction immédiate dès 300 € d'achat sur les vélos",
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 300,
      isActive: true,
    },
  });

  console.log("[seed] Database seed completed successfully: Multi-category Destockage Pro catalog ready in EUR!");
}

main()
  .catch((e) => {
    console.error("[seed] Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
