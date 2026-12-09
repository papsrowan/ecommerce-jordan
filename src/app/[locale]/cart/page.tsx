"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { toast } from "sonner";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/utils";
import type { SerializedCart } from "@/modules/cart/cart-session";

interface CartResponse {
  cart: SerializedCart;
}

export default function CartPage() {
  const t = useTranslations("cart");
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<CartResponse>({
    queryKey: ["cart"],
    queryFn: async () => {
      const res = await fetch("/api/cart", { credentials: "include" });
      if (!res.ok) throw new Error(t("loadError"));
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
        throw new Error(json?.error?.message ?? t("loadError"));
      }
      return json;
    },
    onSuccess: (data: CartResponse) => {
      queryClient.setQueryData(["cart"], data);
      toast.success(t("updated"));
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
        throw new Error(json?.error?.message ?? t("loadError"));
      }
      return json;
    },
    onSuccess: (data: CartResponse) => {
      queryClient.setQueryData(["cart"], data);
      toast.success(t("removed"));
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
          {t("title")}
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
            {t("loadError")}
          </div>
        )}

        {!isLoading && !isError && cart && cart.items.length === 0 && (
          <div className="mt-12 rounded-2xl border border-border bg-card p-16 text-center">
            <ShoppingBag className="mx-auto h-16 w-16 text-muted-foreground/30" />
            <h2 className="mt-4 text-xl font-semibold text-foreground">
              {t("emptyTitle")}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
              {t("emptyDesc")}
            </p>
            <Button asChild size="lg" className="mt-6">
              <Link href="/products">
                {t("exploreCatalog")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        )}

        {!isLoading && !isError && cart && cart.items.length > 0 && (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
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
                          {item.size && ` • ${t("size")} : ${item.size}`}
                          {item.color && ` • ${t("color")} : ${item.color}`}
                        </p>
                        <div className="mt-1 font-medium text-sm text-foreground">
                          {formatMoney(item.unitPrice, cart.currency)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6 pt-2 sm:pt-0 border-t sm:border-0 border-border">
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
                          aria-label={t("decreaseQty")}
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
                          aria-label={t("increaseQty")}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-right min-w-[90px]">
                        <span className="font-bold text-foreground">
                          {formatMoney(item.totalPrice, cart.currency)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItemMutation.mutate(item.id)}
                        disabled={removeItemMutation.isPending}
                        className="text-muted-foreground hover:text-destructive p-2 transition cursor-pointer"
                        aria-label={t("removeItem")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div>
              <Card className="sticky top-24">
                <CardContent className="p-6">
                  <h2 className="text-lg font-bold text-foreground mb-4">
                    {t("summary")}
                  </h2>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("subtotal", { count: cart.itemCount })}</span>
                      <span className="text-foreground font-medium">
                        {formatMoney(cart.subtotal, cart.currency)}
                      </span>
                    </div>

                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("expressShipping")}</span>
                      <span className="text-xs font-semibold text-emerald-600">
                        {t("free")}
                      </span>
                    </div>

                    <Separator className="my-2" />

                    <div className="flex justify-between text-base font-bold text-foreground">
                      <span>{t("estimatedTotal")}</span>
                      <span>{formatMoney(cart.total, cart.currency)}</span>
                    </div>
                  </div>

                  <Button asChild size="lg" className="w-full mt-6">
                    <Link href="/checkout">
                      {t("proceedCheckout")}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>

                  <div className="mt-4 text-center">
                    <Link
                      href="/products"
                      className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4"
                    >
                      {t("continueShopping")}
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
