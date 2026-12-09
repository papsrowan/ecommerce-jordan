"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, Star } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { cn, formatMoney } from "@/lib/utils";

export interface ProductCardDTO {
  id: string;
  name: string;
  slug: string;
  subtitle: string | null;
  basePrice: number;
  compareAtPrice: number | null;
  currency: string;
  isFeatured: boolean;
  ratingAvg: number;
  reviewCount: number;
  category: { id: string; name: string; slug: string };
  brand: { id: string; name: string; slug: string } | null;
  primaryImage: string | null;
  inStock: boolean;
  colors: Array<{ color: string; colorHex: string }>;
}

export function ProductCard({
  product,
  initialWishlisted = false,
}: {
  product: ProductCardDTO;
  initialWishlisted?: boolean;
}) {
  const t = useTranslations("catalog");
  const queryClient = useQueryClient();
  const [wishlisted, setWishlisted] = useState(initialWishlisted);

  const wishlistMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ productId: product.id }),
      });
      if (res.status === 401) {
        throw new Error("AUTH_REQUIRED");
      }
      if (!res.ok) {
        throw new Error("WISHLIST_ERROR");
      }
      return res.json() as Promise<{ wishlisted: boolean }>;
    },
    onSuccess: (data) => {
      setWishlisted(data.wishlisted);
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      toast.success(data.wishlisted ? t("wishlistAdded") : t("wishlistRemoved"));
    },
    onError: (err) => {
      if (err.message === "AUTH_REQUIRED") {
        toast.info(t("wishlistLogin"));
      } else {
        toast.error(t("wishlistError"));
      }
    },
  });

  const hasDiscount =
    product.compareAtPrice !== null &&
    product.compareAtPrice > product.basePrice;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-secondary">
        <Link href={`/products/${product.slug}`} className="block h-full w-full">
          {product.primaryImage ? (
            <Image
              src={product.primaryImage}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
              {t("imageUnavailable")}
            </div>
          )}
        </Link>

        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {!product.inStock && (
            <Badge variant="destructive">{t("outOfStock")}</Badge>
          )}
          {product.inStock && hasDiscount && (
            <Badge variant="accent">{t("promo")}</Badge>
          )}
        </div>

        <button
          type="button"
          onClick={() => wishlistMutation.mutate()}
          disabled={wishlistMutation.isPending}
          aria-label={wishlisted ? t("removeWishlist") : t("addWishlist")}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-card/90 text-foreground shadow-xs backdrop-blur-xs transition hover:bg-card cursor-pointer"
        >
          <Heart
            className={cn(
              "h-4 w-4 transition-colors",
              wishlisted ? "fill-accent text-accent" : "text-foreground",
            )}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{product.brand?.name ?? product.category.name}</span>
          {product.reviewCount > 0 && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {product.ratingAvg.toFixed(1)} ({product.reviewCount})
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-1 font-semibold text-foreground hover:underline"
        >
          {product.name}
        </Link>

        {product.subtitle && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
            {product.subtitle}
          </p>
        )}

        <div className="mt-auto flex items-baseline justify-between gap-2 pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold text-foreground">
              {formatMoney(product.basePrice, product.currency)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted-foreground line-through">
                {formatMoney(product.compareAtPrice!, product.currency)}
              </span>
            )}
          </div>

          {product.colors.length > 0 && (
            <div className="flex items-center gap-1">
              {product.colors.slice(0, 3).map((c) => (
                <span
                  key={c.color}
                  title={c.color}
                  className="h-3 w-3 rounded-full border border-border"
                  style={{ backgroundColor: c.colorHex }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
