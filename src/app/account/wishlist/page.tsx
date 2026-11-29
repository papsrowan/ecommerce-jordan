"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { ProductCard, type ProductCardDTO } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface WishlistResponse {
  items: ProductCardDTO[];
  productIds: string[];
}

function WishlistSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
      ))}
    </div>
  );
}

export default function WishlistPage() {
  const { data, isLoading, isError } = useQuery<WishlistResponse>({
    queryKey: ["wishlist"],
    queryFn: async () => {
      const res = await fetch("/api/wishlist", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load wishlist");
      return res.json();
    },
  });

  return (
    <div>
      <div className="mb-6 flex items-center gap-2">
        <Heart className="h-5 w-5 text-accent" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Mes favoris
        </h1>
      </div>

      {isLoading && <WishlistSkeleton />}

      {isError && (
        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">
            Impossible de charger vos favoris. Veuillez réessayer.
          </p>
        </div>
      )}

      {!isLoading && !isError && data?.items.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-16 text-center">
          <Heart className="mx-auto h-12 w-12 text-muted-foreground/30" />
          <h2 className="mt-4 text-base font-semibold text-foreground">
            Aucun favori pour l&apos;instant
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Ajoutez des produits à vos favoris pour les retrouver ici.
          </p>
          <Button asChild className="mt-6">
            <Link href="/products">
              <ShoppingBag className="mr-2 h-4 w-4" />
              Découvrir le catalogue
            </Link>
          </Button>
        </div>
      )}

      {!isLoading && !isError && (data?.items ?? []).length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {data!.items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              initialWishlisted={true}
            />
          ))}
        </div>
      )}
    </div>
  );
}
