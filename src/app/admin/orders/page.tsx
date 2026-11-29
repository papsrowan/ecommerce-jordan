"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
// lucide-react icons removed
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/utils";

interface AdminOrderItem {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string;
  createdAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  payments: Array<{
    status: string;
    provider: string;
  }>;
  shipment: {
    status: string;
    trackingNumber: string | null;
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

  // État de mise à jour de statut
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderItem | null>(null);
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
                  <TableHead>Articles</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Paiement</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.orders.map((order) => {
                  const payment = order.payments[0];
                  return (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono font-bold text-xs">
                        {order.orderNumber}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-xs text-foreground">
                          {order.user.firstName} {order.user.lastName}
                        </div>
                        <div className="text-2xs text-muted-foreground">
                          {order.user.email}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString("fr-FR")}
                      </TableCell>
                      <TableCell className="text-xs">
                        {order._count.items} article(s)
                      </TableCell>
                      <TableCell className="font-bold text-xs">
                        {formatMoney(order.totalAmount, order.currency)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-2xs">
                          {payment?.provider ?? "N/A"} : {payment?.status ?? "—"}
                        </Badge>
                      </TableCell>
                      <TableCell>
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
                      <TableCell className="text-right">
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
                  placeholder="Ex: DHL-2026-999 ou CAMPOST-01"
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
                placeholder="Ex: Préparé par entrepôt Akwa"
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
    </div>
  );
}
