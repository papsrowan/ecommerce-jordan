"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, Package, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
    variant: {
      product: {
        images: Array<{ url: string }>;
      };
    };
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

function getStatusBadge(status: string) {
  switch (status) {
    case "PENDING_PAYMENT":
      return <Badge variant="secondary">En attente de paiement</Badge>;
    case "CONFIRMED":
      return <Badge variant="outline" className="border-emerald-500 text-emerald-600">Confirmée</Badge>;
    case "PROCESSING":
      return <Badge variant="secondary" className="bg-blue-500/10 text-blue-600">En préparation</Badge>;
    case "SHIPPED":
      return <Badge variant="secondary" className="bg-purple-500/10 text-purple-600">Expédiée</Badge>;
    case "DELIVERED":
      return <Badge variant="accent">Livrée</Badge>;
    case "CANCELLED":
      return <Badge variant="destructive">Annulée</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export default function AccountOrdersPage() {
  const { data, isLoading, isError } = useQuery<OrdersResponse>({
    queryKey: ["orders"],
    queryFn: async () => {
      const res = await fetch("/api/orders", { credentials: "include" });
      if (!res.ok) throw new Error("Erreur de chargement des commandes");
      return res.json();
    },
  });

  return (
    <div>
      <div className="mb-6 flex items-center gap-2">
        <Package className="h-5 w-5 text-foreground" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Mes commandes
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
          Impossible de récupérer l&apos;historique de vos commandes.
        </div>
      )}

      {!isLoading && !isError && data?.orders.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-16 text-center">
          <Package className="mx-auto h-12 w-12 text-muted-foreground/30" />
          <h2 className="mt-4 text-base font-semibold text-foreground">
            Aucune commande enregistrée
          </h2>
          <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto">
            Vous n&apos;avez pas encore passé de commande sur Destockage Pro.
          </p>
          <Button asChild className="mt-6">
            <Link href="/products">
              <ShoppingBag className="mr-2 h-4 w-4" />
              Découvrir nos produits
            </Link>
          </Button>
        </div>
      )}

      {!isLoading && !isError && (data?.orders ?? []).length > 0 && (
        <div className="space-y-4">
          {data!.orders.map((order) => {
            const dateStr = new Date(order.createdAt).toLocaleDateString(
              "fr-FR",
              { day: "numeric", month: "long", year: "numeric" },
            );

            return (
              <Card key={order.id} className="overflow-hidden hover:shadow-xs transition">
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
                        <span>Commandé le {dateStr}</span>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="text-xs text-muted-foreground block">
                        Montant total
                      </span>
                      <span className="font-bold text-base text-foreground">
                        {formatMoney(order.totalAmount, order.currency)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    {/* Miniatures d'articles */}
                    <div className="flex items-center gap-2">
                      {order.items.slice(0, 3).map((item, idx) => {
                        const img = item.variant?.product?.images?.[0]?.url;
                        return (
                          <div
                            key={item.id ?? idx}
                            className="relative h-12 w-12 rounded-lg border border-border bg-secondary overflow-hidden shrink-0"
                          >
                            {img ? (
                              <Image
                                src={img}
                                alt="Produit"
                                fill
                                className="object-cover"
                              />
                            ) : null}
                          </div>
                        );
                      })}
                      {order.items.length > 3 && (
                        <span className="text-xs text-muted-foreground pl-1">
                          +{order.items.length - 3} autre(s)
                        </span>
                      )}
                    </div>

                    <Button asChild variant="outline" size="sm">
                      <Link href={`/account/orders/${order.id}`}>
                        Détails & Suivi
                        <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Link>
                    </Button>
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
