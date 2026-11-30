"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Shield } from "lucide-react";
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

interface CustomerItem {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: { code: string; name: string };
  orderCount: number;
  totalSpent: number;
  createdAt: string;
}

interface CustomersResponse {
  customers: CustomerItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function AdminCustomersPage() {
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<CustomerItem | null>(null);
  const [newRole, setNewRole] = useState<string>("CUSTOMER");
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);

  const { data, isLoading } = useQuery<CustomersResponse>({
    queryKey: ["admin-customers"],
    queryFn: async () => {
      const res = await fetch("/api/admin/customers", { credentials: "include" });
      if (!res.ok) throw new Error("Erreur de chargement des clients");
      return res.json();
    },
  });

  const assignRoleMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) return;
      const res = await fetch(`/api/admin/users/${selectedUser.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ roleCode: newRole }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erreur attribution rôle");
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
      setIsRoleModalOpen(false);
      toast.success("Rôle utilisateur mis à jour avec succès");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Gestion des Utilisateurs & Clients
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Comptes clients, historique d&apos;achats et attribution des privilèges d&apos;administration.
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
                  <TableHead>Utilisateur</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Téléphone</TableHead>
                  <TableHead>Commandes</TableHead>
                  <TableHead>Total Dépensé</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.customers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-semibold text-xs text-foreground">
                      {user.firstName} {user.lastName}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {user.email}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {user.phone ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {user.orderCount} commande(s)
                    </TableCell>
                    <TableCell className="font-bold text-xs text-foreground">
                      {formatMoney(user.totalSpent, "EUR")}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          user.role.code === "SUPER_ADMIN"
                            ? "accent"
                            : user.role.code === "ADMIN" || user.role.code === "MANAGER"
                              ? "outline"
                              : "secondary"
                        }
                        className="text-2xs"
                      >
                        {user.role.name}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-8"
                        onClick={() => {
                          setSelectedUser(user);
                          setNewRole(user.role.code);
                          setIsRoleModalOpen(true);
                        }}
                      >
                        <Shield className="mr-1.5 h-3 w-3" />
                        Gérer rôle
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Modal d'attribution de rôle */}
      <Dialog open={isRoleModalOpen} onOpenChange={setIsRoleModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Modifier le rôle de {selectedUser?.firstName} {selectedUser?.lastName}
            </DialogTitle>
            <DialogDescription>
              Ce droit détermine les permissions d&apos;accès au panneau d&apos;administration.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <Label>Sélectionner le rôle</Label>
            <Select value={newRole} onValueChange={setNewRole}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CUSTOMER">Client (achats uniquement)</SelectItem>
                <SelectItem value="MANAGER">Manager (stocks, commandes, produits)</SelectItem>
                <SelectItem value="ADMIN">Administrateur (gestion globale boutique)</SelectItem>
                <SelectItem value="SUPER_ADMIN">Super Administrateur (accès total)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRoleModalOpen(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => assignRoleMutation.mutate()}
              disabled={assignRoleMutation.isPending}
            >
              {assignRoleMutation.isPending ? "Modification..." : "Enregistrer le rôle"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
