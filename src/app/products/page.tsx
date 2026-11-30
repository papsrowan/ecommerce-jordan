import { Suspense } from "react";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { CatalogExplorer } from "@/components/storefront/catalog-explorer";
import {
  listCategoriesTree,
  listActiveBrands,
} from "@/modules/catalog/catalog.service";
import { Skeleton } from "@/components/ui/skeleton";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Catalogue Produits — Destockage Pro",
  description:
    "Explorez notre grand catalogue de déstockage : High-Tech, Électroménager, Mobilité & Vélos, Maison, Outillage et Mode à prix cassés.",
};

function CatalogSkeleton() {
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="w-full shrink-0 lg:w-64">
        <Skeleton className="h-96 rounded-xl" />
      </div>
      <div className="flex-1">
        <div className="mb-6 flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-9 w-40" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default async function ProductsPage() {
  const [categories, brands] = await Promise.all([
    listCategoriesTree(),
    listActiveBrands(),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Grand Déstockage Multimarques
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Explorez nos arrivages : High-Tech, Électroménager, Mobilité & Vélos, Maison et Outillage à prix cassés.
          </p>
        </div>
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogExplorer categories={categories} brands={brands} />
        </Suspense>
      </main>
      <StoreFooter />
    </div>
  );
}
