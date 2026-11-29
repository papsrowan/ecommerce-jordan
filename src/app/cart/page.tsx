"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/utils";
import type { SerializedCart } from "@/modules/cart/cart-session";

interface CartResponse {
  cart: SerializedCart;
}

export default function CartPage() {
  const queryClient = useQueryClient();
  const [couponCode, setCouponCode] = useState("");

  const { data, isLoading, isError } = useQuery<CartResponse>({
    queryKey: ["cart"],
    queryFn: async () => {
      const res = await fetch("/api/cart", { credentials: "include" });
      if (!res.ok) throw new Error("Erreur de chargement du panier");
      return res.json();
    },
  });

  const cart = data?.cart;

  const updateQuantityMutation = useMutation({
    mutationFn: async ({
      itemId,
      quantity,
    }: {
      itemId: string;
      quantity: number;
    }) => {
      const res = await fetch(`/api/cart/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ quantity }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Impossible de mettre à jour la quantité.",
        );
      }
      return json;
    },
    onSuccess: (data: CartResponse) => {
      queryClient.setQueryData(["cart"], data);
      toast.success("Panier actualisé");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const res = await fetch(`/api/cart/items/${itemId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Impossible de retirer l'article.",
        );
      }
      return json;
    },
    onSuccess: (data: CartResponse) => {
      queryClient.setQueryData(["cart"], data);
      toast.success("Article retiré du panier");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const applyCouponMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await fetch("/api/cart/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Code promotionnel invalide.",
        );
      }
      return json;
    },
    onSuccess: (data: { cart: SerializedCart; message: string }) => {
      queryClient.setQueryData(["cart"], { cart: data.cart });
      setCouponCode("");
      toast.success(data.message);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const removeCouponMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/cart/coupon", {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Impossible de retirer le coupon.",
        );
      }
      return json;
    },
    onSuccess: (data: { cart: SerializedCart; message: string }) => {
      queryClient.setQueryData(["cart"], { cart: data.cart });
      toast.success(data.message);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Votre Panier
        </h1>

        {isLoading && (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-80 rounded-xl" />
          </div>
        )}

        {isError && (
          <div className="mt-8 rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center text-destructive">
            Une erreur est survenue lors du chargement de votre panier.
          </div>
        )}

        {!isLoading && !isError && cart && cart.items.length === 0 && (
          <div className="mt-12 rounded-2xl border border-border bg-card p-16 text-center">
            <ShoppingBag className="mx-auto h-16 w-16 text-muted-foreground/30" />
            <h2 className="mt-4 text-xl font-semibold text-foreground">
              Votre panier est vide
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
              Découvrez nos modèles exclusifs Jordan et Nike pour commencer vos achats.
            </p>
            <Button asChild size="lg" className="mt-6">
              <Link href="/products">
                Explorer le catalogue
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        )}

        {!isLoading && !isError && cart && cart.items.length > 0 && (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
            {/* Liste des articles */}
            <div className="space-y-4">
              {cart.items.map((item) => (
                <Card key={item.id} className="overflow-hidden">
                  <CardContent className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-secondary">
                        {item.imageUrl ? (
                          <Image
                            src={item.imageUrl}
                            alt={item.productName}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                            N/A
                          </div>
                        )}
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground line-clamp-1">
                          {item.productName}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {item.variantName}
                          {item.size && ` • Pointure : ${item.size}`}
                          {item.color && ` • Coloris : ${item.color}`}
                        </p>
                        <div className="mt-1 font-medium text-sm text-foreground">
                          {formatMoney(item.unitPrice, cart.currency)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6 pt-2 sm:pt-0 border-t sm:border-0 border-border">
                      {/* Contrôle de quantité */}
                      <div className="flex items-center border border-border rounded-lg bg-background">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantityMutation.mutate({
                              itemId: item.id,
                              quantity: Math.max(1, item.quantity - 1),
                            })
                          }
                          disabled={
                            item.quantity <= 1 ||
                            updateQuantityMutation.isPending
                          }
                          className="p-2 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                          aria-label="Diminuer la quantité"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantityMutation.mutate({
                              itemId: item.id,
                              quantity: Math.min(
                                item.availableStock,
                                item.quantity + 1,
                              ),
                            })
                          }
                          disabled={
                            item.quantity >= item.availableStock ||
                            updateQuantityMutation.isPending
                          }
                          className="p-2 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                          aria-label="Augmenter la quantité"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Sous-total de ligne */}
                      <div className="text-right min-w-[90px]">
                        <span className="font-bold text-foreground">
                          {formatMoney(item.totalPrice, cart.currency)}
                        </span>
                      </div>

                      {/* Bouton supprimer */}
                      <button
                        type="button"
                        onClick={() => removeItemMutation.mutate(item.id)}
                        disabled={removeItemMutation.isPending}
                        className="text-muted-foreground hover:text-destructive p-2 transition cursor-pointer"
                        aria-label="Supprimer cet article"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {/* Code promotionnel */}
              <Card>
                <CardContent className="p-4 sm:p-6">
                  {cart.coupon ? (
                    <div className="flex items-center justify-between bg-secondary/50 rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-accent" />
                        <div>
                          <span className="text-sm font-bold text-foreground">
                            {cart.coupon.code}
                          </span>
                          <span className="ml-2 text-xs text-muted-foreground">
                            {cart.coupon.discountType === "PERCENTAGE"
                              ? `(-${cart.coupon.discountValue}%)`
                              : `(-${formatMoney(cart.coupon.discountValue, cart.currency)})`}
                          </span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeCouponMutation.mutate()}
                        disabled={removeCouponMutation.isPending}
                        className="text-xs text-destructive hover:text-destructive"
                      >
                        Retirer
                      </Button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (couponCode.trim()) {
                          applyCouponMutation.mutate(couponCode.trim());
                        }
                      }}
                      className="flex gap-2"
                    >
                      <Input
                        placeholder="Code promo (ex: WELCOME10)"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        className="uppercase font-mono"
                      />
                      <Button
                        type="submit"
                        disabled={!couponCode.trim() || applyCouponMutation.isPending}
                      >
                        Appliquer
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Récapitulatif de la commande */}
            <div>
              <Card className="sticky top-24">
                <CardContent className="p-6">
                  <h2 className="text-lg font-bold text-foreground mb-4">
                    Récapitulatif
                  </h2>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Sous-total ({cart.itemCount} articles)</span>
                      <span className="text-foreground font-medium">
                        {formatMoney(cart.subtotal, cart.currency)}
                      </span>
                    </div>

                    {cart.discountAmount > 0 && (
                      <div className="flex justify-between text-accent font-medium">
                        <span>Réduction</span>
                        <span>-{formatMoney(cart.discountAmount, cart.currency)}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-muted-foreground">
                      <span>Frais de livraison</span>
                      <span className="text-xs text-muted-foreground">
                        Calculés à l&apos;étape suivante
                      </span>
                    </div>

                    <Separator className="my-2" />

                    <div className="flex justify-between text-base font-bold text-foreground">
                      <span>Total estimé</span>
                      <span>{formatMoney(cart.total, cart.currency)}</span>
                    </div>
                  </div>

                  <Button asChild size="lg" className="w-full mt-6">
                    <Link href="/checkout">
                      Passer la commande
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>

                  <div className="mt-4 text-center">
                    <Link
                      href="/products"
                      className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4"
                    >
                      Continuer mes achats
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}
