"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FolderTree, Languages, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  LOCALE_META,
  NON_DEFAULT_LOCALES,
  type NonDefaultLocale,
} from "@/i18n/routing";
import {
  countTranslatedLocales,
  parseCategoryTranslations,
  type CategoryTranslationsMap,
} from "@/lib/i18n/localize";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  translations?: CategoryTranslationsMap | null;
  parent: { id: string; name: string } | null;
  _count: {
    products: number;
  };
}

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [deletingCategory, setDeletingCategory] = useState<CategoryItem | null>(
    null,
  );
  const [translatingCategory, setTranslatingCategory] =
    useState<CategoryItem | null>(null);
  const [activeTransLocale, setActiveTransLocale] =
    useState<NonDefaultLocale>("en");
  const [transDraft, setTransDraft] = useState<CategoryTranslationsMap>({});

  const { data, isLoading } = useQuery<{ categories: CategoryItem[] }>({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/categories", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erreur lors du chargement des catégories.");
      return res.json();
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Le nom de la catégorie est requis.");

      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          sortOrder: Number(sortOrder) || 0,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Échec de création de la catégorie.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      toast.success("Nouvelle catégorie créée avec succès !");
      setIsCreateOpen(false);
      setName("");
      setDescription("");
      setSortOrder(0);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Impossible de supprimer cette catégorie.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setDeletingCategory(null);
      toast.success("Catégorie supprimée avec succès.");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const updateTranslationsMutation = useMutation({
    mutationFn: async () => {
      if (!translatingCategory) return;
      const res = await fetch(`/api/admin/categories/${translatingCategory.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ translations: transDraft }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Erreur lors de l'enregistrement des traductions.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setTranslatingCategory(null);
      setTransDraft({});
      toast.success("Traductions de la catégorie enregistrées !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const categories = data?.categories ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <FolderTree className="h-6 w-6 text-primary" />
            Gestion des Catégories
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Créez et organisez les rayons et types de vélos disponibles dans votre boutique.
          </p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="shadow-xs">
              <Plus className="h-4 w-4 mr-2" />
              Nouvelle catégorie
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Créer une catégorie</DialogTitle>
              <DialogDescription>
                Ajoutez un nouveau rayon de vélos au catalogue public.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label htmlFor="catName">Nom de la catégorie *</Label>
                <Input
                  id="catName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="catDesc">Description</Label>
                <Textarea
                  id="catDesc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1"
                  rows={3}
                />
              </div>

              <div>
                <Label htmlFor="catOrder">Ordre d&apos;affichage</Label>
                <Input
                  id="catOrder"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Les catégories avec un ordre faible apparaissent en premier dans le menu.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Annuler
              </Button>
              <Button
                onClick={() => createCategoryMutation.mutate()}
                disabled={createCategoryMutation.isPending}
              >
                {createCategoryMutation.isPending ? "Création..." : "Enregistrer la catégorie"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              Aucune catégorie trouvée. Créez votre première catégorie.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Identifiant (Slug)</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-center">Produits associés</TableHead>
                  <TableHead className="text-center">Ordre</TableHead>
                  <TableHead className="text-center">Statut</TableHead>
                  <TableHead className="text-center">Langues</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-semibold text-foreground">
                      {c.name}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {c.slug}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                      {c.description || "—"}
                    </TableCell>
                    <TableCell className="text-center font-semibold text-sm">
                      <Badge variant="secondary">
                        {c._count.products} produit(s)
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center text-xs">
                      {c.sortOrder}
                    </TableCell>
                    <TableCell className="text-center">
                      {c.isActive ? (
                        <Badge variant="outline" className="border-emerald-500 text-emerald-600">
                          Actif
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Inactif</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className="text-2xs">
                        {countTranslatedLocales(c.translations)}/5 langues
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTranslatingCategory(c);
                            setTransDraft(
                              parseCategoryTranslations(c.translations),
                            );
                            setActiveTransLocale("en");
                          }}
                          className="h-8 text-xs"
                        >
                          <Languages className="h-3.5 w-3.5 mr-1" />
                          Traductions
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingCategory(c)}
                          disabled={deleteCategoryMutation.isPending}
                          className="h-8 text-xs text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          Supprimer
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!deletingCategory}
        onOpenChange={(open) => !open && setDeletingCategory(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Supprimer cette catégorie ?</DialogTitle>
            <DialogDescription>
              Confirmez la suppression de la catégorie{" "}
              <span className="font-semibold text-foreground">
                {deletingCategory?.name}
              </span>
              . Les catégories contenant encore des produits doivent d&apos;abord être vidées.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingCategory(null)}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                deletingCategory &&
                deleteCategoryMutation.mutate(deletingCategory.id)
              }
              disabled={deleteCategoryMutation.isPending}
            >
              {deleteCategoryMutation.isPending
                ? "Suppression..."
                : "Confirmer la suppression"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!translatingCategory}
        onOpenChange={(open) => {
          if (!open) {
            setTranslatingCategory(null);
            setTransDraft({});
          }
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Traductions de la catégorie</DialogTitle>
            <DialogDescription>
              Version française de référence :{" "}
              <span className="font-semibold text-foreground">
                {translatingCategory?.name}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
              {NON_DEFAULT_LOCALES.map((loc) => {
                const entry = transDraft[loc];
                const filled = Boolean(
                  entry?.name?.trim() || entry?.description?.trim(),
                );
                const isSelected = activeTransLocale === loc;
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setActiveTransLocale(loc)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary"
                    }`}
                  >
                    <span>{LOCALE_META[loc].flag}</span>
                    <span>{LOCALE_META[loc].shortLabel}</span>
                    {filled && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? "bg-primary-foreground" : "bg-emerald-500"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg bg-secondary/40 p-3 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                Français (base) : {translatingCategory?.name}
              </div>
              {translatingCategory?.description && (
                <div className="text-muted-foreground">
                  {translatingCategory.description}
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="catTransName">
                Nom ({LOCALE_META[activeTransLocale].label})
              </Label>
              <Input
                id="catTransName"
                value={transDraft[activeTransLocale]?.name ?? ""}
                onChange={(e) =>
                  setTransDraft((prev) => ({
                    ...prev,
                    [activeTransLocale]: {
                      ...prev[activeTransLocale],
                      name: e.target.value,
                    },
                  }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="catTransDesc">
                Description ({LOCALE_META[activeTransLocale].label})
              </Label>
              <Textarea
                id="catTransDesc"
                rows={3}
                value={transDraft[activeTransLocale]?.description ?? ""}
                onChange={(e) =>
                  setTransDraft((prev) => ({
                    ...prev,
                    [activeTransLocale]: {
                      ...prev[activeTransLocale],
                      description: e.target.value,
                    },
                  }))
                }
                className="mt-1"
              />
            </div>

            <p className="text-2xs text-muted-foreground">
              Laissez un champ vide pour afficher automatiquement la version française par défaut dans cette langue.
            </p>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setTranslatingCategory(null);
                setTransDraft({});
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={() => updateTranslationsMutation.mutate()}
              disabled={updateTranslationsMutation.isPending}
            >
              {updateTranslationsMutation.isPending
                ? "Enregistrement..."
                : "Enregistrer les traductions"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
