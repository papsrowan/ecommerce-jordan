"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { ArrowRight, Clock, Package, ShoppingBag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { LOCALE_META, type AppLocale } from "@/i18n/routing";
import { formatMoney } from "@/lib/utils";

interface OrderItemSummary {
  id: string;
  orderNumber: string;
  status: string;
  createdAt: string;
  totalAmount: number;
  currency: string;
  items: Array<{
    id: string;
    productName: string;
    variantName: string;
    imageUrl: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    variant?: {
      product?: {
        slug: string;
        images: Array<{ url: string }>;
      };
    } | null;
  }>;
  payments: Array<{
    status: string;
    provider: string;
  }>;
  shipment: {
    status: string;
    trackingNumber: string | null;
  } | null;
}

interface OrdersResponse {
  orders: OrderItemSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function AccountOrdersPage() {
  const t = useTranslations("account");
  const locale = useLocale() as AppLocale;

  const { data, isLoading, isError } = useQuery<OrdersResponse>({
    queryKey: ["orders"],
    queryFn: async () => {
      const res = await fetch("/api/orders", { credentials: "include" });
      if (!res.ok) throw new Error("Orders error");
      return res.json();
    },
  });

  function getStatusBadge(status: string) {
    switch (status) {
      case "PENDING_PAYMENT":
        return <Badge variant="secondary">{t("statusPending")}</Badge>;
      case "CONFIRMED":
        return (
          <Badge
            variant="outline"
            className="border-emerald-500 text-emerald-600"
          >
            {t("statusConfirmed")}
          </Badge>
        );
      case "PROCESSING":
        return (
          <Badge variant="secondary" className="bg-blue-500/10 text-blue-600">
            {t("statusProcessing")}
          </Badge>
        );
      case "SHIPPED":
        return (
          <Badge
            variant="secondary"
            className="bg-purple-500/10 text-purple-600"
          >
            {t("statusShipped")}
          </Badge>
        );
      case "DELIVERED":
        return <Badge variant="accent">{t("statusDelivered")}</Badge>;
      case "CANCELLED":
        return <Badge variant="destructive">{t("statusCancelled")}</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center gap-2">
        <Package className="h-5 w-5 text-foreground" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          {t("ordersTitle")}
        </h1>
      </div>

      {isLoading && (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center text-destructive">
          {t("noOrders")}
        </div>
      )}

      {!isLoading && !isError && data?.orders.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-16 text-center">
          <Package className="mx-auto h-12 w-12 text-muted-foreground/30" />
          <h2 className="mt-4 text-base font-semibold text-foreground">
            {t("noOrders")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto">
            {t("noOrdersSub")}
          </p>
          <Button asChild className="mt-6">
            <Link href="/products">
              <ShoppingBag className="mr-2 h-4 w-4" />
              {t("discoverProducts")}
            </Link>
          </Button>
        </div>
      )}

      {!isLoading && !isError && (data?.orders ?? []).length > 0 && (
        <div className="space-y-4">
          {data!.orders.map((order) => {
            const dateStr = new Date(order.createdAt).toLocaleDateString(
              LOCALE_META[locale].intlTag,
              { day: "numeric", month: "long", year: "numeric" },
            );

            return (
              <Card
                key={order.id}
                className="overflow-hidden hover:shadow-xs transition"
              >
                <CardContent className="p-5 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-foreground">
                          {order.orderNumber}
                        </span>
                        {getStatusBadge(order.status)}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                        <Clock className="h-3 w-3" />
                        <span>{t("orderedOn", { date: dateStr })}</span>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="text-xs text-muted-foreground block">
                        {t("totalAmount")}
                      </span>
                      <span className="font-bold text-base text-foreground">
                        {formatMoney(order.totalAmount, order.currency)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-4">
                    <div className="divide-y divide-border/70 rounded-lg border border-border/70 bg-secondary/20">
                      {order.items.map((item, idx) => {
                        const img =
                          item.imageUrl ??
                          item.variant?.product?.images?.[0]?.url ??
                          null;
                        const slug = item.variant?.product?.slug;
                        return (
                          <div
                            key={item.id ?? idx}
                            className="flex items-center justify-between gap-3 p-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative h-12 w-12 rounded-lg border border-border bg-secondary overflow-hidden shrink-0">
                                {img ? (
                                  <Image
                                    src={img}
                                    alt={item.productName}
                                    fill
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                    <Package className="h-4 w-4" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0">
                                {slug ? (
                                  <Link
                                    href={`/products/${slug}`}
                                    className="text-sm font-semibold text-foreground hover:underline block truncate"
                                  >
                                    {item.productName}
                                  </Link>
                                ) : (
                                  <div className="text-sm font-semibold text-foreground truncate">
                                    {item.productName}
                                  </div>
                                )}
                                <div className="text-xs text-muted-foreground">
                                  {item.variantName} · {t("qtyShort")} :{" "}
                                  {item.quantity}
                                </div>
                              </div>
                            </div>
                            <div className="text-sm font-semibold text-foreground shrink-0">
                              {formatMoney(item.lineTotal, order.currency)}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-end">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/account/orders/${order.id}`}>
                          {t("detailsAndTracking")}
                          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
