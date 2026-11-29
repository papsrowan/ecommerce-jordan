"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

interface InventoryVariantItem {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  reserved: number;
  lowStockThreshold: number;
}

export default function AdminInventoryPage() {
  const queryClient = useQueryClient();
  const [selectedVariant, setSelectedVariant] = useState<InventoryVariantItem | null>(null);
  const [delta, setDelta] = useState<number>(10);
  const [reason, setReason] = useState("Réapprovisionnement fournisseur");
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);

  const { data, isLoading } = useQuery<{
    products: Array<{
      id: string;
      name: string;
      variants: Array<{
        id: string;
        name: string;
        sku: string;
        inventory: {
          quantity: number;
          reserved: number;
          lowStockThreshold: number;
        } | null;
      }>;
    }>;
  }>({
    queryKey: ["admin-inventory"],
    queryFn: async () => {
      const res = await fetch("/api/admin/products?limit=100", {
        credentials: "include",
      });
      return res.json();
    },
  });

  const adjustStockMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVariant) return;
      const res = await fetch("/api/admin/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          variantId: selectedVariant.variantId,
          quantityDelta: delta,
          reason,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Erreur ajustement stock");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      setIsAdjustOpen(false);
      toast.success("Stock ajusté et mouvement consigné avec succès");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  // Aplatir la liste des variantes avec leurs stocks
  const allVariants: InventoryVariantItem[] = (data?.products ?? []).flatMap(
    (p) =>
      p.variants.map((v) => ({
        variantId: v.id,
        productName: p.name,
        variantName: v.name,
        sku: v.sku,
        quantity: v.inventory?.quantity ?? 0,
        reserved: v.inventory?.reserved ?? 0,
        lowStockThreshold: v.inventory?.lowStockThreshold ?? 5,
      })),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Gestion des Stocks & Inventaire
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Suivi des quantités physiques, réservations en direct et historique des mouvements.
        </p>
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
                  <TableHead>Produit</TableHead>
                  <TableHead>Variante</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Physique</TableHead>
                  <TableHead>Réservé</TableHead>
                  <TableHead>Disponible</TableHead>
                  <TableHead>État</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allVariants.map((item) => {
                  const available = Math.max(0, item.quantity - item.reserved);
                  const isLow = available <= item.lowStockThreshold;

                  return (
                    <TableRow key={item.variantId}>
                      <TableCell className="font-semibold text-xs text-foreground">
                        {item.productName}
                      </TableCell>
                      <TableCell className="text-xs">{item.variantName}</TableCell>
                      <TableCell className="font-mono text-2xs text-muted-foreground">
                        {item.sku}
                      </TableCell>
                      <TableCell className="font-bold text-xs">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="text-xs text-amber-600 font-medium">
                        {item.reserved}
                      </TableCell>
                      <TableCell className="font-bold text-xs text-foreground">
                        {available}
                      </TableCell>
                      <TableCell>
                        {isLow ? (
                          <Badge variant="destructive" className="text-2xs flex items-center gap-1 w-fit">
                            <AlertTriangle className="h-3 w-3" />
                            Alerte (≤ {item.lowStockThreshold})
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-500 text-emerald-600 text-2xs">
                            Optimal
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs h-8"
                          onClick={() => {
                            setSelectedVariant(item);
                            setDelta(10);
                            setIsAdjustOpen(true);
                          }}
                        >
                          <RefreshCw className="mr-1.5 h-3 w-3" />
                          Ajuster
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

      {/* Modal d'ajustement du stock */}
      <Dialog open={isAdjustOpen} onOpenChange={setIsAdjustOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Ajuster le stock : {selectedVariant?.productName} ({selectedVariant?.variantName})
            </DialogTitle>
            <DialogDescription>
              Un mouvement traçable sera créé dans le journal d&apos;inventaire.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="delta">
                Variation de quantité (+ pour ajout, - pour retrait)
              </Label>
              <Input
                id="delta"
                type="number"
                value={delta}
                onChange={(e) => setDelta(Number(e.target.value))}
                className="mt-1"
              />
              <p className="text-2xs text-muted-foreground mt-1">
                Stock actuel : {selectedVariant?.quantity} | Nouveau stock calculé :{" "}
                {(selectedVariant?.quantity ?? 0) + delta}
              </p>
            </div>

            <div>
              <Label htmlFor="adjReason">Motif du mouvement *</Label>
              <Input
                id="adjReason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex: Réception arrivage, Inventaire tournant, Casse..."
                className="mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAdjustOpen(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => adjustStockMutation.mutate()}
              disabled={!reason.trim() || delta === 0 || adjustStockMutation.isPending}
            >
              {adjustStockMutation.isPending ? "Ajustement..." : "Valider l'ajustement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
