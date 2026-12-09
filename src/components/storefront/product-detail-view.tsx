"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import { LOCALE_META, type AppLocale } from "@/i18n/routing";
import { cn, formatMoney } from "@/lib/utils";
import {
  ProductCard,
  type ProductCardDTO,
} from "@/components/storefront/product-card";

export interface ProductDetailDTO {
  id: string;
  name: string;
  slug: string;
  subtitle: string | null;
  description: string;
  basePrice: number;
  compareAtPrice: number | null;
  currency: string;
  ratingAvg: number;
  reviewCount: number;
  category: {
    id: string;
    name: string;
    slug: string;
    parent: { id: string; name: string; slug: string } | null;
  };
  brand: { id: string; name: string; slug: string } | null;
  images: Array<{ id: string; url: string; altText: string | null }>;
  variants: Array<{
    id: string;
    sku: string;
    name: string;
    size: string | null;
    color: string | null;
    colorHex: string | null;
    model: string | null;
    price: number;
    compareAtPrice: number | null;
    availableStock: number;
    lowStockThreshold: number;
  }>;
  reviews: Array<{
    id: string;
    rating: number;
    title: string | null;
    comment: string;
    isVerifiedPurchase: boolean;
    createdAt: Date | string;
    user: { id: string; firstName: string; lastName: string };
  }>;
  relatedProducts: ProductCardDTO[];
}

export function ProductDetailView({
  product,
}: {
  product: ProductDetailDTO;
}) {
  const t = useTranslations("product");
  const tCat = useTranslations("catalog");
  const tCart = useTranslations("cart");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const queryClient = useQueryClient();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants.find((v) => v.availableStock > 0)?.id ??
      product.variants[0]?.id ??
      "",
  );
  const [quantity, setQuantity] = useState(1);

  // Review state
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];

  const activeImage =
    product.images[selectedImageIdx] ?? product.images[0] ?? null;

  const addToCartMutation = useMutation({
    mutationFn: async () => {
      if (!activeVariant) throw new Error("Aucune variante sélectionnée.");
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          variantId: activeVariant.id,
          quantity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error?.message ?? "Impossible d'ajouter au panier.",
        );
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      toast.success(t("addedToCart"), {
        action: {
          label: t("viewCart"),
          onClick: () => router.push("/cart"),
        },
      });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const wishlistMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ productId: product.id }),
      });
      if (res.status === 401) throw new Error(tCat("wishlistLogin"));
      if (!res.ok) throw new Error(tCat("wishlistError"));
      return res.json() as Promise<{ wishlisted: boolean }>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      toast.success(
        data.wishlisted ? tCat("wishlistAdded") : tCat("wishlistRemoved"),
      );
    },
    onError: (err: Error) => toast.info(err.message),
  });

  const reviewMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/products/${product.slug}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          rating,
          title: reviewTitle || undefined,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        throw new Error(t("reviewLogin"));
      }
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Error");
      }
      return data;
    },
    onSuccess: () => {
      setReviewTitle("");
      setReviewComment("");
      toast.success(t("reviewSuccess"));
      router.refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const displayPrice = activeVariant?.price ?? product.basePrice;
  const displayCompareAt =
    activeVariant?.compareAtPrice ?? product.compareAtPrice;
  const availableStock = activeVariant?.availableStock ?? 0;
  const hasSizes = product.variants.some((v) => Boolean(v.size));
  const showVariantSelector = hasSizes || product.variants.length > 1;

  return (
    <div className="space-y-16">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          {t("home")}
        </Link>
        <span className="mx-2">/</span>
        {product.category.parent && (
          <>
            <Link
              href={`/categories/${product.category.parent.slug}`}
              className="hover:text-foreground"
            >
              {product.category.parent.name}
            </Link>
            <span className="mx-2">/</span>
          </>
        )}
        <Link
          href={`/categories/${product.category.slug}`}
          className="hover:text-foreground"
        >
          {product.category.name}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div className="space-y-4">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-border bg-secondary">
            {activeImage ? (
              <Image
                src={activeImage.url}
                alt={activeImage.altText ?? product.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                {t("noImage")}
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-lg border bg-secondary cursor-pointer",
                    selectedImageIdx === idx
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-border opacity-75 hover:opacity-100",
                  )}
                >
                  <Image
                    src={img.url}
                    alt={img.altText ?? product.name}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="flex flex-col space-y-6">
          <div>
            <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
              <span>{product.brand?.name ?? product.category.name}</span>
              {activeVariant && <span>• SKU : {activeVariant.sku}</span>}
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
              {product.name}
            </h1>
            {product.subtitle && (
              <p className="mt-1 text-base text-muted-foreground">
                {product.subtitle}
              </p>
            )}

            <div className="mt-4 flex items-center gap-4">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-bold">
                  {formatMoney(displayPrice, product.currency)}
                </span>
                {displayCompareAt && displayCompareAt > displayPrice && (
                  <span className="text-sm text-muted-foreground line-through">
                    {formatMoney(displayCompareAt, product.currency)}
                  </span>
                )}
              </div>

              {product.reviewCount > 0 && (
                <div className="flex items-center gap-1 text-sm">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span className="font-medium">
                    {product.ratingAvg.toFixed(1)}
                  </span>
                  <span className="text-muted-foreground">
                    ({t("reviewCount", { count: product.reviewCount })})
                  </span>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Variant / Optional Size Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                {showVariantSelector
                  ? hasSizes
                    ? activeVariant?.size
                      ? `${tCart("size")} : ${activeVariant.size}`
                      : t("chooseSize")
                    : t("variant")
                  : t("availability")}
              </span>
              {availableStock > 0 ? (
                <Badge variant="success">
                  {t("inStock", { count: availableStock })}
                </Badge>
              ) : (
                <Badge variant="destructive">{t("outOfStock")}</Badge>
              )}
            </div>

            {showVariantSelector && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {product.variants.map((variant) => {
                  const selected = variant.id === activeVariant?.id;
                  const disabled = variant.availableStock <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={cn(
                        "flex flex-col items-start rounded-lg border px-3 py-2 text-left text-xs transition cursor-pointer",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:bg-secondary",
                        disabled && "cursor-not-allowed opacity-40",
                      )}
                    >
                      <span className="font-semibold">
                        {variant.size ?? variant.name}
                      </span>
                      {(variant.color || variant.model) && (
                        <span
                          className={cn(
                            "truncate text-[11px]",
                            selected
                              ? "text-primary-foreground/80"
                              : "text-muted-foreground",
                          )}
                        >
                          {variant.color ?? variant.model}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quantity + CTA */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-md border border-border bg-card">
              <button
                type="button"
                aria-label={tCart("decreaseQty")}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-10 w-10 items-center justify-center hover:bg-secondary cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-medium">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={tCart("increaseQty")}
                onClick={() =>
                  setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))
                }
                className="flex h-10 w-10 items-center justify-center hover:bg-secondary cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              className="flex-1"
              disabled={availableStock <= 0 || addToCartMutation.isPending}
              onClick={() => addToCartMutation.mutate()}
            >
              <ShoppingBag className="h-4 w-4" />
              {addToCartMutation.isPending
                ? t("adding")
                : availableStock > 0
                  ? t("addToCart")
                  : t("unavailable")}
            </Button>

            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11"
              aria-label={tCat("addWishlist")}
              onClick={() => wishlistMutation.mutate()}
            >
              <Heart className="h-4 w-4" />
            </Button>
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">
            {product.description}
          </p>

          <div className="grid gap-3 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground sm:grid-cols-2">
            <div className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-emerald-600" />
              <span>{t("freeShipping")}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>{t("authenticWise")}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="space-y-6 border-t border-border pt-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{t("reviews")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("reviewCount", { count: product.reviewCount })}
            </p>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            {product.reviews.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  {t("noReviews")}
                </CardContent>
              </Card>
            ) : (
              product.reviews.map((rev) => (
                <Card key={rev.id}>
                  <CardContent className="space-y-2 p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {rev.user.firstName} {rev.user.lastName}
                        </span>
                        {rev.isVerifiedPurchase && (
                          <Badge variant="secondary" className="gap-1">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            {t("verifiedPurchase")}
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(rev.createdAt).toLocaleDateString(
                          LOCALE_META[locale].intlTag,
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            "h-3.5 w-3.5",
                            i < rev.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-border",
                          )}
                        />
                      ))}
                    </div>
                    {rev.title && (
                      <p className="text-sm font-medium">{rev.title}</p>
                    )}
                    <p className="text-sm text-muted-foreground">
                      {rev.comment}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="text-lg">{t("writeReview")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>{t("yourRating")}</Label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="p-1 cursor-pointer"
                      aria-label={`${n}/5`}
                    >
                      <Star
                        className={cn(
                          "h-5 w-5",
                          n <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-border",
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reviewTitle">{t("reviewTitle")}</Label>
                <Input
                  id="reviewTitle"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reviewComment">{t("reviewComment")}</Label>
                <Textarea
                  id="reviewComment"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
              </div>
              <Button
                className="w-full"
                disabled={
                  reviewComment.trim().length < 10 || reviewMutation.isPending
                }
                onClick={() => reviewMutation.mutate()}
              >
                {reviewMutation.isPending
                  ? t("publishing")
                  : t("publishReview")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Related Products */}
      {product.relatedProducts.length > 0 && (
        <section className="space-y-6 border-t border-border pt-12">
          <h2 className="text-2xl font-bold tracking-tight">
            {t("relatedProducts")}
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
