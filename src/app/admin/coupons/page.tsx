"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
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
  DialogTrigger,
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

interface CouponItem {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  minOrderAmount: number | null;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  _count: {
    redemptions: number;
  };
}

export default function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Formulaire
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState(15);
  const [minOrderAmount, setMinOrderAmount] = useState(30000);
  const [maxUses, setMaxUses] = useState(100);

  const { data, isLoading } = useQuery<{ coupons: CouponItem[] }>({
    queryKey: ["admin-coupons"],
    queryFn: async () => {
      const res = await fetch("/api/admin/coupons", { credentials: "include" });
      if (!res.ok) throw new Error("Erreur de chargement des coupons");
      return res.json();
    },
  });

  const createCouponMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim() || undefined,
        discountType,
        discountValue,
        minOrderAmount,
        maxUses,
      };

      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Erreur création coupon");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      setIsCreateOpen(false);
      setCode("");
      setDescription("");
      toast.success("Code promotionnel créé avec succès !");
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
            Promotions & Codes Promo
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Gestion des réductions en pourcentage ou montants fixes et limites d&apos;usage.
          </p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1.5 h-4 w-4" />
              Nouveau code promo
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Créer un code promotionnel</DialogTitle>
              <DialogDescription>
                Définissez la réduction appliquée lors du passage de commande.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label htmlFor="cCode">Code promo *</Label>
                <Input
                  id="cCode"
                  placeholder="Ex: PROMO2026"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="mt-1 uppercase font-mono"
                />
              </div>

              <div>
                <Label htmlFor="cDesc">Description</Label>
                <Input
                  id="cDesc"
                  placeholder="Ex: -15% pour le lancement"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Type de remise</Label>
                  <Select
                    value={discountType}
                    onValueChange={(v: "PERCENTAGE" | "FIXED") => setDiscountType(v)}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PERCENTAGE">Pourcentage (%)</SelectItem>
                      <SelectItem value="FIXED">Montant Fixe (FCFA)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="cVal">
                    Valeur {discountType === "PERCENTAGE" ? "(%)" : "(FCFA)"} *
                  </Label>
                  <Input
                    id="cVal"
                    type="number"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="cMin">Commande minimum (FCFA)</Label>
                  <Input
                    id="cMin"
                    type="number"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="cMax">Nombre d&apos;utilisations max</Label>
                  <Input
                    id="cMax"
                    type="number"
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value))}
                    className="mt-1"
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Annuler
              </Button>
              <Button
                onClick={() => createCouponMutation.mutate()}
                disabled={!code.trim() || discountValue <= 0 || createCouponMutation.isPending}
              >
                {createCouponMutation.isPending ? "Création..." : "Enregistrer le code"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Remise</TableHead>
                  <TableHead>Min. Commande</TableHead>
                  <TableHead>Utilisations</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.coupons.map((coupon) => (
                  <TableRow key={coupon.id}>
                    <TableCell className="font-mono font-bold text-xs text-foreground">
                      {coupon.code}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {coupon.description ?? "—"}
                    </TableCell>
                    <TableCell className="font-semibold text-xs text-foreground">
                      {coupon.discountType === "PERCENTAGE"
                        ? `-${coupon.discountValue}%`
                        : `-${formatMoney(coupon.discountValue, "XAF")}`}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {coupon.minOrderAmount
                        ? formatMoney(coupon.minOrderAmount, "XAF")
                        : "Aucun"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {coupon.usedCount} / {coupon.maxUses ?? "∞"}
                    </TableCell>
                    <TableCell>
                      {coupon.isActive ? (
                        <Badge variant="outline" className="border-emerald-500 text-emerald-600 text-2xs">
                          Actif
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-2xs">
                          Inactif
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
