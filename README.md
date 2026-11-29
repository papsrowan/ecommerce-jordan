# 🏀 Jordan Store - Plateforme E-Commerce Haute Performance

Plateforme e-commerce professionnelle, moderne, sécurisée et évolutive dédiée à l'univers des sneakers et du streetwear d'exception (**Air Jordan, Nike Dunk, Streetwear premium**).

Conçue et développée selon les standards les plus stricts de l'ingénierie logicielle : **Next.js 16 App Router**, **React 19**, **TypeScript strict**, **Prisma ORM**, **PostgreSQL 16**, **Docker multi-stage**, authentification scrypt avec sessions en base de données, contrôle d'accès basé sur les rôles (**RBAC**), et passerelle de paiements multi-fournisseurs (**Stripe, Orange Money, MTN MoMo, Paiement à la livraison**).

---

## 🚀 Fonctionnalités Principales

### 🛒 Expérience Client (Storefront)
- **Page d'Accueil Dynamique** : Hero banner éditorial, bannière promotionnelle configurable, carrousels de nouveautés et meilleures ventes.
- **Catalogue & Navigation** :
  - Catégories hiérarchiques et marques.
  - Recherche instantanée avec autocomplétion (debounce, mise en cache côté client TanStack Query).
  - Filtres multi-critères : par prix (fourchette), catégorie, marque et disponibilité en stock.
  - Tri dynamique : popularité, nouveautés, prix croissant/décroissant.
- **Fiches Produits Riches** :
  - Galerie photos multi-vues.
  - Gestion des variantes : pointures (EU 40 à 46), coloris, SKU dédiés.
  - Disponibilité des stocks en temps réel (badges rupture/stock faible).
  - Avis et notes clients vérifiés avec modération.
- **Liste d'envies (Wishlist)** : Sauvegarde instantanée des modèles favoris.
- **Panier Dynamique** :
  - Support des paniers anonymes (cookies sécurisés) et fusion automatique lors de la connexion.
  - Gestion des quantités et vérification du stock restant en temps réel.
  - Système de codes promotionnels (réduction en pourcentage ou montant fixe).
- **Tunnel de Commande Optimisé (Checkout)** :
  - Choix du mode de livraison (Standard, Express, Retrait en boutique).
  - Carnet d'adresses client complet.
  - Multi-paiements : Carte Bancaire (Stripe REST + Webhook HMAC), Orange Money (Cameroun WebPay), MTN Mobile Money (Collection API), Paiement à la livraison (Cash on Delivery).
  - **Réservation de stock atomique** sans condition de course (*race condition*).
- **Espace Client Dédié** :
  - Historique détaillé des commandes avec statut en direct.
  - Gestion du profil et des adresses favorites de livraison.
  - Centre de notifications personnelles.

### 🛡️ Espace Administrateur (`/admin`)
- **Dashboard Analytique** :
  - Métriques clés (KPIs) : Chiffre d'affaires total, Commandes traitées, Nouveaux clients, Taux de conversion.
  - Graphique vectoriel dynamique de l'évolution des ventes sur 7 jours.
  - Alertes d'inventaire sur les stocks faibles et ruptures imminentes.
  - Top 5 des produits les plus vendus.
- **Gestion du Catalogue (CRUD)** :
  - Création et modification de produits avec variantes et stocks initiaux.
  - Archivage / Désactivation en un clic.
- **Gestion des Stocks & Mouvements** :
  - Vue temps réel des stocks physiques, réservés et disponibles à la vente.
  - Journal d'ajustement des stocks avec traçabilité (`InventoryMovement`).
- **Gestion des Commandes** :
  - Suivi des commandes, modification des statuts (`PENDING` ➔ `CONFIRMED` ➔ `SHIPPED` ➔ `DELIVERED` ➔ `CANCELLED`).
  - Décompte physique automatique lors de la livraison et libération de stock lors d'une annulation.
  - Ajout de numéros de suivi et notes internes.
- **Gestion des Clients & RBAC** :
  - Liste des utilisateurs, volume de commandes et montant total dépensé.
  - Attribution des rôles réservée au `SUPER_ADMIN`.
- **Codes Promotionnels & Coupons** :
  - Création de coupons avec plafonds de dépense, dates de validité et limites d'utilisation.
- **Paramètres de la Boutique** :
  - Nom commercial, devise de référence (XAF/FCFA par défaut), bannières promotionnelles et textes d'accroche.
- **Rapports & Exports** :
  - Export direct des commandes au format CSV.

---

## 🛠️ Stack Technique

| Domaine | Technologies |
| :--- | :--- |
| **Frontend** | [Next.js 16 (App Router)](https://nextjs.org), [React 19](https://react.dev), [TypeScript 5](https://www.typescriptlang.org), [Tailwind CSS v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com), [Lucide React](https://lucide.dev), [TanStack Query v5](https://tanstack.com/query) |
| **Backend** | Next.js Server Actions & Route Handlers, [Prisma ORM 6](https://www.prisma.io), [Zod v4](https://zod.dev) |
| **Base de Données** | [PostgreSQL 16](https://www.postgresql.org) (Conteneur Docker optimisé avec volumes persistants) |
| **Sécurité** | Hachage Scrypt, Sessions DB révocables, Anti-CSRF / Same-Origin, Rate-Limiting anti-brute force, Signatures HMAC SHA-256 |
| **Infrastructure** | [Docker](https://www.docker.com), [Docker Compose](https://docs.docker.com/compose/), [Nginx](https://nginx.org) Reverse-Proxy |
| **Tests** | [Vitest](https://vitest.dev) (Unitaires & Intégration), [Playwright](https://playwright.dev) (End-to-End) |

---

## 📋 Prérequis

- [Node.js](https://nodejs.org) >= 20.x
- [Docker Desktop](https://www.docker.com/products/docker-desktop) & Docker Compose
- Gestionnaire de paquets `npm`

---

## ⚙️ Configuration Rapide

### 1. Cloner le projet et installer les dépendances
```bash
git clone <url-du-depot>
cd ecommerce-jordan
npm install
```

### 2. Variables d'environnement
Créez votre fichier `.env` à partir du gabarit `.env.example` :
```bash
cp .env.example .env
```

Vérifiez les valeurs fondamentales de votre fichier `.env` :
```env
DATABASE_URL="postgresql://postgres:postgres_secure_pass_2026@localhost:5432/ecommerce_jordan?schema=public"
APP_URL="http://localhost:3000"
SESSION_SECRET="generer_une_cle_secrete_aleatoire_d_au_moins_32_caracteres"
DEFAULT_CURRENCY="XAF"
```

### 3. Démarrer la base de données PostgreSQL avec Docker
```bash
docker compose up -d postgres
```

### 4. Appliquer les migrations Prisma et initialiser les données (Seed)
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### 5. Lancer le serveur de développement Next.js
```bash
npm run dev
```
Rendez-vous sur [http://localhost:3000](http://localhost:3000).

---

## 👥 Comptes de Démonstration (Seed)

| Rôle | Email | Mot de passe | Permissions |
| :--- | :--- | :--- | :--- |
| **SUPER_ADMIN** | `admin@jordandemo.cm` | `AdminJordan2026!` | Accès total, gestion des utilisateurs, rôles, boutiques et finances |
| **MANAGER** | `manager@jordandemo.cm` | `ManagerJordan2026!` | Gestion du catalogue, des stocks, des expéditions et des commandes |
| **CUSTOMER** | `client@jordandemo.cm` | `ClientJordan2026!` | Navigation, panier, tunnel d'achat et suivi personnel |

---

## 🧪 Tests & Qualité

Le projet intègre une couverture de tests automatisés complète :

### Tests Unitaires & Intégration (Vitest)
```bash
npm run test
```
*Exécute 52 tests d'intégration couvrant le schéma, l'authentification scrypt, le catalogue, les calculs de taxes/remises, la réservation atomique de stocks, les adaptateurs de paiement et les services d'administration.*

### Vérification Stricte des Types (TypeScript)
```bash
npm run typecheck
```

### Linter (ESLint)
```bash
npm run lint
```

### Tests End-to-End (Playwright)
```bash
npm run test:e2e
```

### Build de Production Standalone
```bash
npm run build
```

---

## 🐳 Déploiement avec Docker Compose

Pour exécuter l'ensemble de la pile en environnement isolé de production :

```bash
# Démarrer Next.js + PostgreSQL + Nginx
docker compose -f docker-compose.prod.yml up -d --build

# Exécuter les migrations
docker compose -f docker-compose.prod.yml exec web npx prisma migrate deploy
```

Consultez le guide détaillé [docs/DEPLOYMENT.md](file:///c:/Users/ETAME%20EBOA%20YANN%20ROWA/Documents/ecommerce-jordan/docs/DEPLOYMENT.md) pour la mise en production sur VPS Linux Ubuntu avec SSL Let's Encrypt.

---

## 📚 Documentation Technique

- [Architecture & Schéma de Données (docs/ARCHITECTURE.md)](file:///c:/Users/ETAME%20EBOA%20YANN%20ROWA/Documents/ecommerce-jordan/docs/ARCHITECTURE.md)
- [Guide de Déploiement VPS Linux & Nginx SSL (docs/DEPLOYMENT.md)](file:///c:/Users/ETAME%20EBOA%20YANN%20ROWA/Documents/ecommerce-jordan/docs/DEPLOYMENT.md)

---

## 📄 Licence
Ce projet est développé à des fins commerciales professionnelles et privées. Tous droits réservés © 2026 Jordan Store.
