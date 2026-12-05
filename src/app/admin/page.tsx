"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/utils";

interface DashboardData {
  totalRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  pendingOrdersCount: number;
  lowStockCount: number;
  lowStockVariants: Array<{
    variantId: string;
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    reserved: number;
    lowStockThreshold: number;
  }>;
  topProducts: Array<{
    id: string;
    name: string;
    slug: string;
    salesCount: number;
    basePrice: number;
    currency: string;
  }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    totalAmount: number;
    currency: string;
    status: string;
    paymentStatus: string;
    createdAt: string;
    items: Array<{
      id: string;
      productName: string;
      variantName: string;
      quantity: number;
      imageUrl: string | null;
    }>;
  }>;
  salesTimeline: Array<{
    date: string;
    revenue: number;
  }>;
}

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<DashboardData>({
    queryKey: ["admin-kpis"],
    queryFn: async () => {
      const res = await fetch("/api/admin/analytics", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erreur de chargement des statistiques");
      return res.json();
    },
  });

  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({
      orderId,
      status,
    }: {
      orderId: string;
      status: string;
    }) => {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderId, status }),
      });
      if (!res.ok) throw new Error("Erreur mise à jour statut");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      toast.success("Statut de commande mis à jour");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center text-destructive">
        Impossible de charger les données du tableau de bord.
      </div>
    );
  }

  const maxRevenue = Math.max(...data.salesTimeline.map((s) => s.revenue), 1);

  return (
    <div className="space-y-8">
      {/* Titre */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Vue d&apos;ensemble & Performances
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Suivi en temps réel des ventes, commandes et stocks de Destockage Pro.
        </p>
      </div>

      {/* Cartes de KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Chiffre d'affaires */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase">
                Chiffre d&apos;affaires
              </span>
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-3 text-2xl font-extrabold text-foreground">
              {formatMoney(data.totalRevenue, "EUR")}
            </div>
            <p className="mt-1 text-2xs text-muted-foreground">
              Commandes confirmées & livrées
            </p>
          </CardContent>
        </Card>

        {/* Commandes totales */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase">
                Commandes
              </span>
              <ShoppingBag className="h-4 w-4 text-foreground" />
            </div>
            <div className="mt-3 text-2xl font-extrabold text-foreground">
              {data.totalOrders}
            </div>
            <p className="mt-1 text-2xs text-muted-foreground">
              {data.pendingOrdersCount} en attente de paiement
            </p>
          </CardContent>
        </Card>

        {/* Clients */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase">
                Clients inscrits
              </span>
              <Users className="h-4 w-4 text-foreground" />
            </div>
            <div className="mt-3 text-2xl font-extrabold text-foreground">
              {data.totalCustomers}
            </div>
            <p className="mt-1 text-2xs text-muted-foreground">
              Comptes clients actifs
            </p>
          </CardContent>
        </Card>

        {/* Alertes de stock */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase">
                Alertes Stock
              </span>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-3 text-2xl font-extrabold text-foreground">
              {data.lowStockCount}
            </div>
            <p className="mt-1 text-2xs text-muted-foreground">
              Variantes sous le seuil critique (≤ 5)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Graphique des ventes sur 7 jours */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-foreground" />
            Évolution des ventes (7 derniers jours)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3 h-48 pt-6 px-2">
            {data.salesTimeline.map((item) => {
              const heightPct = Math.round((item.revenue / maxRevenue) * 100);
              return (
                <div
                  key={item.date}
                  className="flex-1 flex flex-col items-center h-full justify-end group"
                >
                  <div className="text-2xs font-bold text-muted-foreground mb-2 opacity-0 group-hover:opacity-100 transition truncate max-w-full">
                    {formatMoney(item.revenue, "EUR")}
                  </div>
                  <div
                    style={{ height: `${Math.max(8, heightPct)}%` }}
                    className="w-full bg-foreground/90 hover:bg-accent rounded-t-md transition-all duration-300"
                  />
                  <div className="text-2xs text-muted-foreground mt-2 font-medium">
                    {item.date}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Grille : Commandes récentes & Top Produits */}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Dernières commandes */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold">
              Commandes récentes
            </CardTitle>
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link href="/admin/orders">
                Toutes les commandes <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentOrders.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                Aucune commande pour le moment.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {data.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-foreground">
                          {order.orderNumber}
                        </span>
                        <Badge variant="outline" className="text-2xs">
                          {order.status}
                        </Badge>
                      </div>
                      <div className="text-muted-foreground mt-0.5">
                        {order.customerName} ({order.customerEmail})
                      </div>
                      {order.items && order.items.length > 0 && (
                        <div className="text-2xs text-foreground/80 mt-1 line-clamp-2">
                          {order.items
                            .map((item) => `${item.quantity}× ${item.productName}`)
                            .join(" · ")}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="font-bold text-foreground">
                          {formatMoney(order.totalAmount, order.currency)}
                        </div>
                        <div className="text-2xs text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString("fr-FR")}
                        </div>
                      </div>

                      {order.status === "CONFIRMED" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="text-xs h-7"
                          onClick={() =>
                            updateOrderStatusMutation.mutate({
                              orderId: order.id,
                              status: "PROCESSING",
                            })
                          }
                          disabled={updateOrderStatusMutation.isPending}
                        >
                          Préparer
                        </Button>
                      )}
                      {order.status === "PROCESSING" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="text-xs h-7"
                          onClick={() =>
                            updateOrderStatusMutation.mutate({
                              orderId: order.id,
                              status: "SHIPPED",
                            })
                          }
                          disabled={updateOrderStatusMutation.isPending}
                        >
                          Expédier
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top 5 Produits & Alertes Stock */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" />
                Meilleures ventes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {data.topProducts.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-muted-foreground w-4">
                        #{idx + 1}
                      </span>
                      <Link
                        href={`/products/${p.slug}`}
                        className="font-medium text-foreground hover:underline truncate max-w-[170px]"
                      >
                        {p.name}
                      </Link>
                    </div>
                    <span className="font-semibold text-foreground">
                      {p.salesCount} ventes
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {data.lowStockVariants.length > 0 && (
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardHeader>
                <CardTitle className="text-base font-bold text-amber-700 dark:text-amber-400 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Ruptures imminentes ({data.lowStockVariants.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.lowStockVariants.slice(0, 4).map((v) => (
                  <div
                    key={v.variantId}
                    className="flex items-center justify-between text-xs text-muted-foreground"
                  >
                    <span className="truncate max-w-[180px]">
                      {v.productName} ({v.variantName})
                    </span>
                    <span className="font-bold text-destructive">
                      {v.quantity} restant(s)
                    </span>
                  </div>
                ))}
                <div className="pt-2">
                  <Button asChild variant="outline" size="sm" className="w-full text-xs">
                    <Link href="/admin/inventory">Gérer les stocks</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
