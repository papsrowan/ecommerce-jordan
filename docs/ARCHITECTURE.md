# 🏛️ Architecture Technique & Modèle de Données

Ce document décrit l'architecture logicielle, les flux transactionnels et les choix de conception régissant la plateforme **Jordan Store**.

---

## 1. Principes Directeurs & Clean Architecture

L'application respecte les principes de la **Clean Architecture** et du **Domain-Driven Design (DDD)** allégé, adapté aux forces du Next.js App Router :

```text
┌────────────────────────────────────────────────────────┐
│                   Présentation (UI)                   │
│  - App Router Pages (Server & Client Components)       │
│  - Composants shadcn/ui & Tailwind CSS                 │
│  - TanStack Query (Gestion d'état serveur client)       │
└──────────────────────────┬─────────────────────────────┘
                           │ Appels HTTP / JSON
┌──────────────────────────▼─────────────────────────────┐
│                 Contrôleurs API (Handlers)             │
│  - src/app/api/**/route.ts                             │
│  - Validation Zod des requêtes entrantes               │
│  - Filtre Same-Origin & Rate Limiting                  │
│  - Guards d'authentification et permissions (RBAC)     │
└──────────────────────────┬─────────────────────────────┘
                           │ Invocation
┌──────────────────────────▼─────────────────────────────┐
│             Domaines Métier (Modules Services)         │
│  - src/modules/auth       - src/modules/catalog        │
│  - src/modules/cart       - src/modules/orders         │
│  - src/modules/payments   - src/modules/admin          │
│  Règles métier pures, calculs, orchestration, workflows│
└──────────────────────────┬─────────────────────────────┘
                           │ Abstraction & Transactions
┌──────────────────────────▼─────────────────────────────┐
│              Accès aux Données & Infrastructure        │
│  - Prisma ORM 6 (Requêtes typées, relations)           │
│  - PostgreSQL 16 (Contraintes, Index, Transactions)    │
│  - Adaptateurs externes (Stripe REST, Orange, MTN MoMo)│
└────────────────────────────────────────────────────────┘
```

### Règle d'or
- **Aucune dépendance inverse** : les services métier ne dépendent jamais de React ou du code HTTP Next.js.
- **Séparation stricte** : toute logique d'écriture en base de données transite par les services métier validés par Zod.

---

## 2. Modèle de Données (PostgreSQL / Prisma)

Le schéma normalisé comprend 19 modèles garantissant l'intégrité référentielle, avec contraintes d'unicité, cascades maîtrisées et index de recherche.

```mermaid
erDiagram
    User ||--o{ UserSession : has
    User ||--o{ Address : has
    User ||--o{ Order : places
    User ||--o{ Cart : owns
    User ||--o{ Review : writes
    User ||--o{ Wishlist : owns
    User }|--|| Role : assigned

    Category ||--o{ Product : categorizes
    Brand ||--o{ Product : produces
    Product ||--o{ ProductVariant : contains
    Product ||--o{ ProductImage : displays
    Product ||--o{ Review : receives
    ProductVariant ||--|| Inventory : tracks

    Cart ||--o{ CartItem : contains
    ProductVariant ||--o{ CartItem : references

    Order ||--o{ OrderItem : contains
    Order ||--o{ Payment : receives
    Order ||--o| Shipment : ships
    Order }o--o| Coupon : applies
    ProductVariant ||--o{ OrderItem : satisfies

    Inventory ||--o{ InventoryMovement : logs
```

### Principaux Modèles et Rôles :
1. **User & UserSession** : Gestion des comptes clients et administrateurs. Les tokens de session sont hachés en base de données avec scrypt (`sessionTokenHash`) pour empêcher toute usurpation en cas de fuite de la base.
2. **Role & Permission** : Système RBAC à 4 rôles (`SUPER_ADMIN`, `ADMIN`, `MANAGER`, `CUSTOMER`) avec vérification des permissions en code binaire ou chaînes structurées (`products:write`, `orders:update`, `users:manage`).
3. **Product & ProductVariant** : Séparation de l'article générique (nom, histoire, marque, catégorie) et de ses variantes commercialisables (pointure, coloris, SKU, code-barres).
4. **Inventory & InventoryMovement** : Suivi rigoureux de l'état des stocks :
   - `quantity` : stock physique réel en entrepôt.
   - `reserved` : stock alloué à des commandes en cours de finalisation ou expédition.
   - `Stock disponible = quantity - reserved`.
   - `InventoryMovement` conserve l'historique complet de chaque variation (`INITIAL`, `RESTOCK`, `RESERVE`, `RELEASE`, `DEDUCT`, `ADJUSTMENT`).
5. **Cart & CartItem** : Panier persistant pour les clients connectés ou anonymes (via cookie sécurisé). Unicité sur `(cartId, variantId)`.
6. **Order, OrderItem, Payment & Shipment** : Processus d'achat complet avec statut de commande (`PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`).

---

## 3. Gestion Concurrente & Réservation Atomique de Stock

Pour éliminer définitivement les risques de *survente* (deux clients commandant simultanément la dernière paire de sneakers disponible) :

### Algorithme de Réservation de Commande (`createOrder`)
Lors de la création de la commande :
1. Une transaction Prisma `$transaction` est initiée.
2. Pour chaque variante de produit dans le panier :
   ```sql
   UPDATE "Inventory"
   SET "reserved" = "reserved" + :quantity, "updatedAt" = NOW()
   WHERE "variantId" = :variantId
     AND ("quantity" - "reserved") >= :quantity;
   ```
3. Si le nombre de lignes mises à jour est égal à 0, l'article n'a plus assez de stock disponible : **la transaction entière est annulée (ROLLBACK)** et une exception `409 Conflict (Stock insuffisant)` est retournée au client.
4. Si la réservation réussit, la commande et ses lignes `OrderItem` sont persistées, et le panier est vidé.

### Cycle de vie du Stock lors des Changements de Statut
- **À la Livraison (`DELIVERED`)** : Le stock réservé est converti en décompte physique réel :
  `quantity = quantity - reservedQuantity` et `reserved = reserved - reservedQuantity`.
- **À l'Annulation (`CANCELLED`)** : Le stock réservé est immédiatement relâché :
  `reserved = reserved - reservedQuantity`. Aucun article n'est perdu.

---

## 4. Architecture de Paiement Multi-Fournisseurs

Le module de paiement repose sur le **Design Pattern Strategy (Adaptateur)** orchestré par une **Factory** :

```text
               ┌───────────────────────┐
               │    PaymentAdapter     │ (Interface)
               ├───────────────────────┤
               │ initiatePayment(...)  │
               │ verifyPayment(...)    │
               │ handleWebhook(...)    │
               └───────────▲───────────┘
                           │ Implémente
     ┌─────────────────────┼─────────────────────┬─────────────────────┐
┌────┴────────────┐ ┌──────┴───────────┐ ┌───────┴──────────┐ ┌────────┴──────────┐
│  StripeAdapter  │ │CashOnDeliveryAdap│ │OrangeMoneyAdapter│ │  MtnMomoAdapter   │
│  (Carte Banc.)  │ │  (À la livr.)    │ │  (WebPay Camer.) │ │  (Collection API) │
└─────────────────┘ └──────────────────┘ └──────────────────┘ └───────────────────┘
```

### Sécurité des Webhooks
- Aucun paiement n'est marqué payé arbitrairement par le frontend.
- Les passerelles de paiement (Stripe, MTN, Orange) notifient le backend via des routes de webhooks dédiées :
  - `POST /api/webhooks/payments/stripe` : Vérification de l'en-tête `stripe-signature` par calcul HMAC SHA-256 avec la clé secrète du webhook.
  - `POST /api/webhooks/payments/orange-money` : Vérification du token d'authentification de notification.
  - `POST /api/webhooks/payments/mtn-momo` : Validation du statut de la transaction auprès de l'API MTN avec `X-Reference-Id`.

---

## 5. Sécurité Applicative

| Vecteur | Mesure de Protection Mise en Œuvre |
| :--- | :--- |
| **Mots de passe** | Hachage asynchrone `scrypt` (Node.js natif) avec sel cryptographique de 16 octets et paramètres élevés (`N=16384, r=8, p=1`). |
| **Sessions** | Identifiant de session aléatoire de 32 octets stocké sous forme de condensat Scrypt dans la base de données. Comparaison via `crypto.timingSafeEqual` pour empêcher toute attaque temporelle. |
| **CSRF** | Contrôle strict `assertSameOrigin()` sur toutes les requêtes de mutation (`POST`, `PUT`, `PATCH`, `DELETE`). |
| **Brute-Force** | Rate Limiting mémoire par IP avec seuil glissant sur `/api/auth/login` (10 tentatives max / 15 minutes). |
| **Injections SQL** | Requêtes paramétrées automatiques garanties par Prisma ORM. |
| **XSS** | Échappement natif des composants React 19 et validation Zod de tous les payloads entrants. |
| **Secrets** | Ségrégation absolue des variables d'environnement serveur. Aucun secret exposé au client. |
