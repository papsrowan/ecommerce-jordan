import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { ProductDetailView } from "@/components/storefront/product-detail-view";
import {
  getProductBySlug,
  listCatalogProducts,
} from "@/modules/catalog/catalog.service";
import { AppError } from "@/lib/errors/app-error";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getProductBySlug(slug);
    return {
      title: `${product.name} — Destockage Pro`,
      description:
        product.subtitle ?? product.description?.slice(0, 160) ?? undefined,
      openGraph: {
        images: product.images[0]
          ? [{ url: product.images[0].url }]
          : undefined,
      },
    };
  } catch {
    return { title: "Produit introuvable — Destockage Pro" };
  }
}

export async function generateStaticParams() {
  try {
    const { items } = await listCatalogProducts({
      page: 1,
      limit: 48,
      sort: "popular",
      inStock: false,
    });
    return items.map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;

  let product: Awaited<ReturnType<typeof getProductBySlug>>;
  try {
    product = await getProductBySlug(slug);
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) notFound();
    throw err;
  }

  // Reserved for future personalization
  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <ProductDetailView product={product} />
      </main>
      <StoreFooter />
    </div>
  );
}
