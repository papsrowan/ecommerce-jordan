import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Truck, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { ProductCard } from "@/components/storefront/product-card";
import { getStoreHomeData } from "@/modules/catalog/catalog.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Destockage Pro — Grandes Marques à Prix Cassés toute l'année",
  description:
    "Le grand magasin du déstockage en ligne. Multimédia, Électroménager, Mobilité, Maison, Outillage et Mode. Livraison Express Pro 48-72h gratuite et paiement sécurisé par virement Wise.",
};

export default async function HomePage() {
  const { settings, categories, featuredProducts, bestSellers, newArrivals } =
    await getStoreHomeData();

  const storeName = settings?.storeName ?? "Destockage Pro";
  const heroBanner =
    settings?.heroTitle ??
    "Grand Déstockage Multimarques. Des Prix Cassés Toute l'Année.";
  const heroSubtitle =
    settings?.heroSubtitle ??
    "Découvrez nos arrivages réguliers en direct des constructeurs et grossistes. High-Tech, Électroménager, Mobilité, Maison et Outillage à prix imbattables avec livraison Express Pro 48-72h gratuite et paiement par virement sécurisé Wise.";

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1">
        {/* Hero avec grande image claire, lumineuse et attractive */}
        <section className="relative min-h-[560px] sm:min-h-[620px] flex items-center overflow-hidden border-b border-border bg-slate-50 text-slate-900">
          {/* Image de fond claire avec lumière naturelle */}
          <div className="absolute inset-0 z-0">
            <Image
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=2000&q=85"
              alt="Bannière Destockage Pro Magasin & Produits"
              fill
              priority
              className="object-cover object-center brightness-95 scale-100 transition-transform duration-1000 ease-out"
            />
            {/* Dégradé clair et lumineux pour contraste parfait et lisibilité haut de gamme */}
            <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/45 backdrop-blur-[1px]" />
          </div>

          <div className="relative z-10 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
            <Badge variant="outline" className="mb-6 bg-white/90 border-slate-300 text-slate-800 font-semibold px-3 py-1 shadow-xs">
              <Zap className="h-3.5 w-3.5 mr-1 text-amber-500 fill-amber-500" />
              {storeName} — Commerce Général & Déstockage Multimarques
            </Badge>
            <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl text-slate-950 leading-tight">
              {heroBanner}
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-slate-700 sm:text-xl font-medium leading-relaxed">
              {heroSubtitle}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Button asChild size="lg" className="bg-slate-950 text-white hover:bg-slate-800 font-bold px-8 shadow-md">
                <Link href="/products">
                  Explorer tous les déstockages
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="bg-white/80 border-slate-300 text-slate-900 hover:bg-white shadow-xs">
                <Link href="/products?sort=popular">Arrivages & Bonnes Affaires</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Categories */}
        {categories.length > 0 && (
          <section className="border-b border-border">
            <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  Catégories
                </h2>
                <Link
                  href="/products"
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  Tout voir
                </Link>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/categories/${cat.slug}`}
                    className="rounded-full border border-border bg-card px-5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Featured Products */}
        {featuredProducts.length > 0 && (
          <section className="border-b border-border">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">
                    Produits vedettes
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Sélection exclusive de la saison
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/products?sort=newest">
                    Tout voir <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {featuredProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Value Props */}
        <section className="border-b border-border bg-secondary/40">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:grid-cols-3 sm:px-6 lg:px-8">
            <div className="flex items-start gap-4">
              <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-foreground" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Produits Neufs & Garantis
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Articles certifiés conformes, neufs avec garantie constructeur.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Truck className="mt-0.5 h-6 w-6 shrink-0 text-foreground" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Livraison Express Pro 48-72h Gratuite
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Expédition Express Pro offerte sur tous les articles avec suivi en direct.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-foreground" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Virement Sécurisé (Wise)
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Règlement protégé via lien officiel Wise avec confirmation par bordereau.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Best Sellers */}
        {bestSellers.length > 0 && (
          <section className="border-b border-border">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">
                    Meilleures ventes
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Les articles les plus plébiscités par nos clients
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/products?sort=popular">
                    Tout voir <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {bestSellers.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* New Arrivals */}
        {newArrivals.length > 0 && (
          <section>
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">
                    Nouveautés
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Fraîchement arrivées en stock
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/products?sort=newest">
                    Tout voir <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {newArrivals.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}
