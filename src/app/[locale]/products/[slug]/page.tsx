import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { ProductDetailView } from "@/components/storefront/product-detail-view";
import { getProductBySlug } from "@/modules/catalog/catalog.service";
import { AppError } from "@/lib/errors/app-error";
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
    const product = await getProductBySlug(slug, locale);
    return {
      title: `${product.name} — Destockage Pro`,
      description:
        product.subtitle ?? product.description?.slice(0, 160) ?? undefined,
      alternates: buildAlternates(locale, `/products/${slug}`),
      openGraph: {
        images: product.images[0]
          ? [{ url: product.images[0].url }]
          : undefined,
      },
    };
  } catch {
    const t = await getTranslations({ locale, namespace: "metadata" });
    return { title: `${t("productNotFound")} — Destockage Pro` };
  }
}

export default async function ProductPage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  setRequestLocale(locale);

  let product: Awaited<ReturnType<typeof getProductBySlug>>;
  try {
    product = await getProductBySlug(slug, locale);
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) notFound();
    throw err;
  }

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
