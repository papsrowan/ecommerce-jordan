"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, ExternalLink, Eye, FileImage, Package } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { getEuCountryName } from "@/lib/constants/eu-countries";
import { formatMoney } from "@/lib/utils";

interface AdminOrderProductItem {
  id: string;
  productName: string;
  variantName: string;
  sku: string;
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
}

interface AdminShippingAddressSnapshot {
  fullName?: string;
  phone?: string;
  country?: string;
  city?: string;
  district?: string | null;
  street?: string;
  postalCode?: string | null;
}

interface AdminOrderItem {
  id: string;
  orderNumber: string;
  status: string;
  subtotalAmount: number;
  discountAmount: number;
  shippingAmount: number;
  totalAmount: number;
  currency: string;
  notes?: string | null;
  shippingAddressSnapshot?: AdminShippingAddressSnapshot | null;
  createdAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  items: AdminOrderProductItem[];
  payments: Array<{
    id?: string;
    status: string;
    provider: string;
    receiptUrl?: string | null;
    receiptUploadedAt?: string | null;
  }>;
  shipment: {
    status: string;
    trackingNumber: string | null;
    shippingMethod?: { name: string } | null;
  } | null;
  _count: {
    items: number;
  };
}

interface AdminOrdersResponse {
  orders: AdminOrderItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const statusOptions = [
  { value: "ALL", label: "Tous les statuts" },
  { value: "PENDING_PAYMENT", label: "En attente paiement" },
  { value: "CONFIRMED", label: "Confirmée" },
  { value: "PROCESSING", label: "En préparation" },
  { value: "SHIPPED", label: "Expédiée" },
  { value: "DELIVERED", label: "Livrée" },
  { value: "CANCELLED", label: "Annulée" },
];

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [page, setPage] = useState(1);

  // État de mise à jour de statut & aperçu détaillé
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderItem | null>(null);
  const [detailOrder, setDetailOrder] = useState<AdminOrderItem | null>(null);
  const [newStatus, setNewStatus] = useState<string>("PROCESSING");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [note, setNote] = useState("");
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);

  const { data, isLoading } = useQuery<AdminOrdersResponse>({
    queryKey: ["admin-orders", page, selectedStatus],
    queryFn: async () => {
      const url = new URL("/api/admin/orders", window.location.origin);
      url.searchParams.set("page", String(page));
      if (selectedStatus !== "ALL") {
        url.searchParams.set("status", selectedStatus);
      }
      const res = await fetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Erreur de chargement des commandes");
      return res.json();
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async () => {
      if (!selectedOrder) return;
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          orderId: selectedOrder.id,
          status: newStatus,
          trackingNumber: trackingNumber.trim() || undefined,
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Erreur de mise à jour");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      setIsUpdateOpen(false);
      setTrackingNumber("");
      setNote("");
      toast.success("Statut de la commande mis à jour");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const confirmPaymentMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          orderId,
          status: "CONFIRMED",
          note: "Bordereau de virement vérifié et paiement confirmé par l'administrateur.",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Erreur lors de la validation du paiement.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      setDetailOrder(null);
      toast.success("Paiement validé et commande confirmée !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Gestion des Commandes
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Suivi des statuts de préparation, expédition et livraisons clients.
          </p>
        </div>

        {/* Filtre par statut */}
        <div className="w-56">
          <Select
            value={selectedStatus}
            onValueChange={(val) => {
              setSelectedStatus(val);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Filtrer par statut" />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Numéro</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="min-w-[260px]">Produits commandés</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Paiement</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.orders.map((order) => {
                  const payment = order.payments[0];
                  const items = order.items ?? [];
                  return (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono font-bold text-xs align-top">
                        {order.orderNumber}
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="font-semibold text-xs text-foreground">
                          {order.user.firstName} {order.user.lastName}
                        </div>
                        <div className="text-2xs text-muted-foreground">
                          {order.user.email}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground align-top">
                        {new Date(order.createdAt).toLocaleDateString("fr-FR")}
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="space-y-1.5">
                          {items.slice(0, 3).map((item) => {
                            const thumb =
                              item.imageUrl ??
                              item.variant?.product?.images?.[0]?.url ??
                              null;
                            const slug = item.variant?.product?.slug;
                            return (
                              <div
                                key={item.id}
                                className="flex items-center gap-2 text-xs"
                              >
                                <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded border border-border bg-secondary">
                                  {thumb ? (
                                    <Image
                                      src={thumb}
                                      alt={item.productName}
                                      fill
                                      className="object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                      <Package className="h-3.5 w-3.5" />
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-2xs font-bold text-foreground">
                                      ×{item.quantity}
                                    </span>
                                    {slug ? (
                                      <Link
                                        href={`/products/${slug}`}
                                        className="truncate font-medium text-foreground hover:underline"
                                        title={item.productName}
                                      >
                                        {item.productName}
                                      </Link>
                                    ) : (
                                      <span
                                        className="truncate font-medium text-foreground"
                                        title={item.productName}
                                      >
                                        {item.productName}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-2xs text-muted-foreground truncate">
                                    {item.variantName} ·{" "}
                                    {formatMoney(item.lineTotal, order.currency)}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                          {items.length > 3 && (
                            <button
                              type="button"
                              onClick={() => setDetailOrder(order)}
                              className="text-2xs font-semibold text-primary hover:underline cursor-pointer"
                            >
                              +{items.length - 3} autre(s) produit(s) — voir tout
                            </button>
                          )}
                          {items.length === 0 && (
                            <span className="text-xs text-muted-foreground">
                              {order._count.items} article(s)
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-xs align-top">
                        {formatMoney(order.totalAmount, order.currency)}
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="flex flex-col gap-1">
                          <Badge variant="outline" className="text-2xs w-fit">
                            {payment?.provider === "BANK_TRANSFER"
                              ? "Virement Wise"
                              : payment?.provider ?? "N/A"}{" "}
                            : {payment?.status ?? "—"}
                          </Badge>
                          {payment?.receiptUrl && (
                            <button
                              type="button"
                              onClick={() => setDetailOrder(order)}
                              className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-2xs font-semibold text-emerald-700 w-fit hover:underline cursor-pointer"
                            >
                              <FileImage className="h-3 w-3" />
                              Bordereau reçu
                            </button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="align-top">
                        <Badge
                          variant={
                            order.status === "DELIVERED"
                              ? "accent"
                              : order.status === "CANCELLED"
                                ? "destructive"
                                : "secondary"
                          }
                          className="text-2xs"
                        >
                          {order.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs h-8"
                            onClick={() => setDetailOrder(order)}
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            Détails
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs h-8"
                            onClick={() => {
                              setSelectedOrder(order);
                              setNewStatus(order.status);
                              setTrackingNumber(order.shipment?.trackingNumber ?? "");
                              setIsUpdateOpen(true);
                            }}
                          >
                            Modifier statut
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Modal de modification de statut */}
      <Dialog open={isUpdateOpen} onOpenChange={setIsUpdateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Modifier le statut de {selectedOrder?.orderNumber}
            </DialogTitle>
            <DialogDescription>
              La mise à jour enverra une notification en temps réel au client.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label>Nouveau statut</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CONFIRMED">Confirmée</SelectItem>
                  <SelectItem value="PROCESSING">En préparation</SelectItem>
                  <SelectItem value="SHIPPED">Expédiée (En transit)</SelectItem>
                  <SelectItem value="DELIVERED">Livrée (Décompte final du stock)</SelectItem>
                  <SelectItem value="CANCELLED">Annulée (Libération du stock)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newStatus === "SHIPPED" && (
              <div>
                <Label htmlFor="trk">Numéro de suivi transporteur</Label>
                <Input
                  id="trk"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="mt-1"
                />
              </div>
            )}

            <div>
              <Label htmlFor="orderNote">Note administrative / interne</Label>
              <Input
                id="orderNote"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUpdateOpen(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => updateStatusMutation.mutate()}
              disabled={updateStatusMutation.isPending}
            >
              {updateStatusMutation.isPending
                ? "Mise à jour..."
                : "Appliquer le statut"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de détail complet d'une commande */}
      <Dialog
        open={!!detailOrder}
        onOpenChange={(open) => !open && setDetailOrder(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Commande {detailOrder?.orderNumber}
            </DialogTitle>
            <DialogDescription>
              {detailOrder
                ? `${detailOrder.user.firstName} ${detailOrder.user.lastName} (${detailOrder.user.email}) — ${new Date(detailOrder.createdAt).toLocaleDateString("fr-FR")}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {detailOrder && (
            <div className="space-y-4 py-2">
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Produits commandés ({detailOrder.items.length})
                </h4>
                <div className="divide-y divide-border rounded-lg border border-border">
                  {detailOrder.items.map((item) => {
                    const thumb =
                      item.imageUrl ??
                      item.variant?.product?.images?.[0]?.url ??
                      null;
                    const slug = item.variant?.product?.slug;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 p-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-border bg-secondary">
                            {thumb ? (
                              <Image
                                src={thumb}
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
                                className="font-semibold text-foreground hover:underline block truncate"
                              >
                                {item.productName}
                              </Link>
                            ) : (
                              <div className="font-semibold text-foreground truncate">
                                {item.productName}
                              </div>
                            )}
                            <div className="text-muted-foreground">
                              {item.variantName} · SKU : {item.sku}
                            </div>
                            <div className="text-muted-foreground">
                              {formatMoney(item.unitPrice, detailOrder.currency)} ×{" "}
                              {item.quantity}
                            </div>
                          </div>
                        </div>
                        <div className="font-bold text-foreground shrink-0">
                          {formatMoney(item.lineTotal, detailOrder.currency)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {detailOrder.shippingAddressSnapshot && (
                <div className="rounded-lg border border-border bg-secondary/20 p-3 text-xs space-y-1">
                  <div className="font-bold uppercase tracking-wider text-muted-foreground text-2xs">
                    Livraison
                  </div>
                  <div className="font-semibold text-foreground">
                    {detailOrder.shippingAddressSnapshot.fullName}
                  </div>
                  <div className="text-muted-foreground">
                    {detailOrder.shippingAddressSnapshot.street}
                    {detailOrder.shippingAddressSnapshot.district
                      ? ` (${detailOrder.shippingAddressSnapshot.district})`
                      : ""}
                    ,{" "}
                    {detailOrder.shippingAddressSnapshot.postalCode
                      ? `${detailOrder.shippingAddressSnapshot.postalCode} `
                      : ""}
                    {detailOrder.shippingAddressSnapshot.city}
                    {detailOrder.shippingAddressSnapshot.country
                      ? `, ${getEuCountryName(detailOrder.shippingAddressSnapshot.country)}`
                      : ""}
                  </div>
                  {detailOrder.shippingAddressSnapshot.phone && (
                    <div className="text-muted-foreground">
                      Tél : {detailOrder.shippingAddressSnapshot.phone}
                    </div>
                  )}
                  {detailOrder.shipment?.shippingMethod?.name && (
                    <div className="text-foreground pt-1">
                      Mode : {detailOrder.shipment.shippingMethod.name}
                    </div>
                  )}
                </div>
              )}

              {detailOrder.payments[0]?.receiptUrl && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                      <FileImage className="h-4 w-4" />
                      Bordereau de paiement envoyé par le client
                    </div>
                    <a
                      href={detailOrder.payments[0].receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Ouvrir en grand
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <a
                    href={detailOrder.payments[0].receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block relative h-56 w-full overflow-hidden rounded-lg border border-border bg-card"
                  >
                    <Image
                      src={detailOrder.payments[0].receiptUrl}
                      alt="Bordereau de paiement client"
                      fill
                      className="object-contain"
                    />
                  </a>
                  {detailOrder.payments[0].receiptUploadedAt && (
                    <p className="text-2xs text-muted-foreground">
                      Reçu le{" "}
                      {new Date(
                        detailOrder.payments[0].receiptUploadedAt,
                      ).toLocaleString("fr-FR")}
                    </p>
                  )}
                </div>
              )}

              <Separator />

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Sous-total</span>
                  <span>
                    {formatMoney(detailOrder.subtotalAmount, detailOrder.currency)}
                  </span>
                </div>
                {detailOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-accent">
                    <span>Réduction</span>
                    <span>
                      -{formatMoney(detailOrder.discountAmount, detailOrder.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>Livraison</span>
                  <span>
                    {detailOrder.shippingAmount === 0
                      ? "Gratuit"
                      : formatMoney(detailOrder.shippingAmount, detailOrder.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-foreground pt-1">
                  <span>Total</span>
                  <span>
                    {formatMoney(detailOrder.totalAmount, detailOrder.currency)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            {detailOrder && detailOrder.status === "PENDING_PAYMENT" && (
              <Button
                onClick={() => confirmPaymentMutation.mutate(detailOrder.id)}
                disabled={confirmPaymentMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                {confirmPaymentMutation.isPending
                  ? "Validation..."
                  : "Valider le paiement & Confirmer"}
              </Button>
            )}
            <Button variant="outline" onClick={() => setDetailOrder(null)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
