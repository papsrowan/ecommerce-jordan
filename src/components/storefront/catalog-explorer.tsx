"use client";

import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { InstantSearch } from "@/components/storefront/instant-search";
import {
  ProductCard,
  type ProductCardDTO,
} from "@/components/storefront/product-card";
import { useRouter } from "@/i18n/navigation";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  children?: Array<{ id: string; name: string; slug: string }>;
}

interface BrandOption {
  id: string;
  name: string;
  slug: string;
}

export function CatalogExplorer({
  categories,
  brands,
  fixedCategorySlug,
}: {
  categories: CategoryOption[];
  brands: BrandOption[];
  fixedCategorySlug?: string;
}) {
  const locale = useLocale();
  const t = useTranslations("catalog");
  const router = useRouter();
  const searchParams = useSearchParams();

  const q = searchParams.get("q") ?? "";
  const category = fixedCategorySlug ?? searchParams.get("category") ?? "";
  const brand = searchParams.get("brand") ?? "";
  const minPrice = searchParams.get("minPrice") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";
  const inStock = searchParams.get("inStock") === "true";
  const sort = searchParams.get("sort") ?? "newest";
  const page = Number(searchParams.get("page") ?? "1");

  const [priceMinInput, setPriceMinInput] = useState(minPrice);
  const [priceMaxInput, setPriceMaxInput] = useState(maxPrice);

  function updateParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    if (!("page" in updates)) {
      next.set("page", "1");
    }
    const base = fixedCategorySlug
      ? `/categories/${fixedCategorySlug}`
      : "/products";
    const qs = next.toString();
    router.push(qs ? `${base}?${qs}` : base);
  }

  const queryString = new URLSearchParams({
    ...(q ? { q } : {}),
    ...(category ? { category } : {}),
    ...(brand ? { brand } : {}),
    ...(minPrice ? { minPrice } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    ...(inStock ? { inStock: "true" } : {}),
    sort,
    page: String(page),
    limit: "12",
    locale,
  }).toString();

  const { data, isLoading } = useQuery<{
    items: ProductCardDTO[];
    pagination: {
      page: number;
      total: number;
      totalPages: number;
    };
  }>({
    queryKey: ["catalog", queryString],
    queryFn: async () => {
      const res = await fetch(`/api/products?${queryString}`);
      if (!res.ok) throw new Error("Catalog load error");
      return res.json();
    },
  });

  const hasFilters = Boolean(
    q || (!fixedCategorySlug && category) || brand || minPrice || maxPrice || inStock,
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
      <aside className="space-y-6 rounded-xl border border-border bg-card p-5 h-fit">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <SlidersHorizontal className="h-4 w-4" />
            {t("filters")}
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPriceMinInput("");
                setPriceMaxInput("");
                router.push(
                  fixedCategorySlug
                    ? `/categories/${fixedCategorySlug}`
                    : "/products",
                );
              }}
            >
              <X className="h-3.5 w-3.5" />
              {t("reset")}
            </Button>
          )}
        </div>

        {!fixedCategorySlug && (
          <div className="space-y-2">
            <Label>{t("category")}</Label>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => updateParams({ category: null })}
                className={`block w-full rounded-md px-2.5 py-1.5 text-left text-sm cursor-pointer ${
                  !category
                    ? "bg-primary text-primary-foreground font-medium"
                    : "hover:bg-secondary text-muted-foreground"
                }`}
              >
                {t("allCategories")}
              </button>
              {categories.map((cat) => (
                <div key={cat.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => updateParams({ category: cat.slug })}
                    className={`block w-full rounded-md px-2.5 py-1.5 text-left text-sm cursor-pointer ${
                      category === cat.slug
                        ? "bg-primary text-primary-foreground font-medium"
                        : "hover:bg-secondary text-foreground"
                    }`}
                  >
                    {cat.name}
                  </button>
                  {cat.children?.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => updateParams({ category: sub.slug })}
                      className={`block w-full rounded-md py-1 pl-5 pr-2 text-left text-xs cursor-pointer ${
                        category === sub.slug
                          ? "bg-secondary font-semibold text-foreground"
                          : "hover:bg-secondary/60 text-muted-foreground"
                      }`}
                    >
                      {sub.name}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label>{t("brand")}</Label>
          <Select
            value={brand || "all"}
            onValueChange={(v) => updateParams({ brand: v === "all" ? null : v })}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("allBrands")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("allBrands")}</SelectItem>
              {brands.map((b) => (
                <SelectItem key={b.id} value={b.slug}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>{t("priceRange")}</Label>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min={0}
              placeholder={t("min")}
              value={priceMinInput}
              onChange={(e) => setPriceMinInput(e.target.value)}
            />
            <Input
              type="number"
              min={0}
              placeholder={t("max")}
              value={priceMaxInput}
              onChange={(e) => setPriceMaxInput(e.target.value)}
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() =>
              updateParams({
                minPrice: priceMinInput || null,
                maxPrice: priceMaxInput || null,
              })
            }
          >
            {t("apply")}
          </Button>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) =>
              updateParams({ inStock: e.target.checked ? "true" : null })
            }
            className="h-4 w-4 rounded border-input"
          />
          {t("inStockOnly")}
        </label>
      </aside>

      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-sm">
            <InstantSearch initialQuery={q} />
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {t("productsFound", { count: data?.pagination.total ?? 0 })}
            </span>
            <Select
              value={sort}
              onValueChange={(v) => updateParams({ sort: v })}
            >
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">{t("sortNewest")}</SelectItem>
                <SelectItem value="popular">{t("sortPopular")}</SelectItem>
                <SelectItem value="price_asc">{t("sortPriceAsc")}</SelectItem>
                <SelectItem value="price_desc">{t("sortPriceDesc")}</SelectItem>
                <SelectItem value="rating">{t("sortRating")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-96 rounded-xl" />
            ))}
          </div>
        ) : data?.items.length === 0 ? (
          <div className="rounded-xl border border-border bg-card px-6 py-16 text-center">
            <p className="text-base font-medium">{t("noProducts")}</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => router.push("/products")}
            >
              {t("resetFilters")}
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data?.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {data && data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateParams({ page: String(page - 1) })}
                >
                  {t("prev")}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {t("pageOf", {
                    page,
                    totalPages: data.pagination.totalPages,
                  })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => updateParams({ page: String(page + 1) })}
                >
                  {t("next")}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
