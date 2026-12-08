import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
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

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const category = await getCategoryBySlug(slug);
    return {
      title: `${category.name} — Destockage Pro`,
      description: category.description ?? undefined,
    };
  } catch {
    return { title: "Catégorie introuvable — Destockage Pro" };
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
  const { slug } = await params;

  let category: Awaited<ReturnType<typeof getCategoryBySlug>>;
  try {
    category = await getCategoryBySlug(slug);
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) notFound();
    throw err;
  }

  const [categories, brands] = await Promise.all([
    listCategoriesTree(),
    listActiveBrands(),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Fil d'ariane" className="mb-6 flex items-center gap-1 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">Accueil</Link>
          <ChevronRight className="h-3 w-3" />
          <Link href="/products" className="hover:text-foreground">Catalogue</Link>
          {category.parent && (
            <>
              <ChevronRight className="h-3 w-3" />
              <Link href={`/categories/${category.parent.slug}`} className="hover:text-foreground">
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
