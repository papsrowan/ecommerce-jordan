import Image from "next/image";
import type { Metadata } from "next";
import { ArrowRight, ShieldCheck, Truck, Sparkles, Zap } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { ProductCard } from "@/components/storefront/product-card";
import { Link } from "@/i18n/navigation";
import { normalizeLocale } from "@/i18n/routing";
import { buildAlternates } from "@/lib/i18n/seo";
import { getStoreHomeData } from "@/modules/catalog/catalog.service";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    title: t("titleDefault"),
    description: t("description"),
    alternates: buildAlternates(locale, "/"),
  };
}

export default async function HomePage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  setRequestLocale(locale);

  const [t, homeData] = await Promise.all([
    getTranslations({ locale, namespace: "home" }),
    getStoreHomeData(locale),
  ]);

  const { settings, categories, featuredProducts, bestSellers, newArrivals } =
    homeData;

  const storeName = settings?.storeName ?? "Destockage Pro";
  const heroBanner =
    locale === "fr" && settings?.heroTitle
      ? settings.heroTitle
      : t("heroTitle");
  const heroSubtitle =
    locale === "fr" && settings?.heroSubtitle
      ? settings.heroSubtitle
      : t("heroSubtitle");

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative min-h-[560px] sm:min-h-[620px] flex items-center overflow-hidden border-b border-border bg-slate-50 text-slate-900">
          <div className="absolute inset-0 z-0">
            <Image
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=2000&q=85"
              alt={storeName}
              fill
              priority
              className="object-cover object-center brightness-95 scale-100 transition-transform duration-1000 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/45 backdrop-blur-[1px]" />
          </div>

          <div className="relative z-10 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
            <Badge
              variant="outline"
              className="mb-6 bg-white/90 border-slate-300 text-slate-800 font-semibold px-3 py-1 shadow-xs"
            >
              <Zap className="h-3.5 w-3.5 mr-1 text-amber-500 fill-amber-500" />
              {storeName} — {t("badge")}
            </Badge>
            <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl text-slate-950 leading-tight">
              {heroBanner}
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-slate-700 sm:text-xl font-medium leading-relaxed">
              {heroSubtitle}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Button
                asChild
                size="lg"
                className="bg-slate-950 text-white hover:bg-slate-800 font-bold px-8 shadow-md"
              >
                <Link href="/products">
                  {t("exploreAll")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="bg-white/80 border-slate-300 text-slate-900 hover:bg-white shadow-xs"
              >
                <Link href="/products?sort=popular">{t("dealsButton")}</Link>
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
                  {t("categories")}
                </h2>
                <Link
                  href="/products"
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {t("viewAll")}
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
                    {t("featured")}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("featuredSub")}
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/products?sort=newest">
                    {t("viewAll")} <ArrowRight className="ml-1 h-4 w-4" />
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
                  {t("guaranteedTitle")}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("guaranteedDesc")}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Truck className="mt-0.5 h-6 w-6 shrink-0 text-foreground" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  {t("shippingTitle")}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("shippingDesc")}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-foreground" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  {t("paymentTitle")}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("paymentDesc")}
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
                    {t("bestSellers")}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("bestSellersSub")}
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/products?sort=popular">
                    {t("viewAll")} <ArrowRight className="ml-1 h-4 w-4" />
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
                    {t("newArrivals")}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("newArrivalsSub")}
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/products?sort=newest">
                    {t("viewAll")} <ArrowRight className="ml-1 h-4 w-4" />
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
