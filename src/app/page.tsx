import Link from "next/link";
import { ArrowRight, ShieldCheck, Truck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { ProductCard } from "@/components/storefront/product-card";
import { getStoreHomeData } from "@/modules/catalog/catalog.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Jordan Store — Sneakers & Streetwear",
  description:
    "Explorez la collection Jordan Brand et Nike. Authenticité, style et performance réunis.",
};

export default async function HomePage() {
  const { settings, categories, featuredProducts, bestSellers, newArrivals } =
    await getStoreHomeData();

  const storeName = settings?.storeName ?? "Jordan Store";
  const heroBanner =
    settings?.heroTitle ??
    "Chaque paire, une signature.";
  const heroSubtitle =
    settings?.heroSubtitle ??
    "Explorez la collection exclusive Jordan Brand — authenticité garantie, livraison rapide au Cameroun.";

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-card">
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
            <Badge variant="secondary" className="mb-6">
              {storeName} — Nouvelle collection
            </Badge>
            <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-foreground sm:text-6xl">
              {heroBanner}
            </h1>
            <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
              {heroSubtitle}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Button asChild size="lg">
                <Link href="/products">
                  Voir le catalogue
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/products?sort=popular">Meilleures ventes</Link>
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
                  Authenticité garantie
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Chaque produit est vérifié avant expédition.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Truck className="mt-0.5 h-6 w-6 shrink-0 text-foreground" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Livraison rapide
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Livraison partout au Cameroun sous 24–72 h.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-foreground" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Expérience premium
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Interface épurée, paiement sécurisé.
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
                    Les paires préférées de nos clients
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
