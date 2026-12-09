import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { CatalogExplorer } from "@/components/storefront/catalog-explorer";
import {
  getCategoryBySlug,
  listCategoriesTree,
  listActiveBrands,
} from "@/modules/catalog/catalog.service";
import { AppError } from "@/lib/errors/app-error";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { normalizeLocale } from "@/i18n/routing";
import { buildAlternates } from "@/lib/i18n/seo";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  try {
    const category = await getCategoryBySlug(slug, locale);
    return {
      title: `${category.name} — Destockage Pro`,
      description: category.description ?? undefined,
      alternates: buildAlternates(locale, `/categories/${slug}`),
    };
  } catch {
    const t = await getTranslations({ locale, namespace: "metadata" });
    return { title: `${t("categoryNotFound")} — Destockage Pro` };
  }
}

function CatalogSkeleton() {
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <Skeleton className="h-96 w-64 rounded-xl" />
      <div className="flex-1 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default async function CategoryPage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  setRequestLocale(locale);

  let category: Awaited<ReturnType<typeof getCategoryBySlug>>;
  try {
    category = await getCategoryBySlug(slug, locale);
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) notFound();
    throw err;
  }

  const [tProduct, tHeader, categories, brands] = await Promise.all([
    getTranslations({ locale, namespace: "product" }),
    getTranslations({ locale, namespace: "header" }),
    listCategoriesTree(locale),
    listActiveBrands(),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex items-center gap-1 text-sm text-muted-foreground"
        >
          <Link href="/" className="hover:text-foreground">
            {tProduct("home")}
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link href="/products" className="hover:text-foreground">
            {tHeader("allProducts")}
          </Link>
          {category.parent && (
            <>
              <ChevronRight className="h-3 w-3" />
              <Link
                href={`/categories/${category.parent.slug}`}
                className="hover:text-foreground"
              >
                {category.parent.name}
              </Link>
            </>
          )}
          <ChevronRight className="h-3 w-3" />
          <span className="font-medium text-foreground">{category.name}</span>
        </nav>

        {/* Heading */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {category.name}
          </h1>
          {category.description && (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {category.description}
            </p>
          )}
          {/* Sub-categories */}
          {category.children.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {category.children.map((child) => (
                <Link
                  key={child.id}
                  href={`/categories/${child.slug}`}
                  className="rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  {child.name}
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Catalog with pre-filtered category */}
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogExplorer
            categories={categories}
            brands={brands}
            fixedCategorySlug={slug}
          />
        </Suspense>
      </main>
      <StoreFooter />
    </div>
  );
}
