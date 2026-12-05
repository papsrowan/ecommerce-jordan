"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Archive,
  Images,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import {
  ProductImageUploader,
  type UploadedProductImage,
} from "@/components/admin/product-image-uploader";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/utils";

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  basePrice: number;
  compareAtPrice: number | null;
  currency: string;
  isActive: boolean;
  isFeatured: boolean;
  salesCount: number;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
  variantCount: number;
  totalStock: number;
  primaryImage: string | null;
  images: Array<{
    id: string;
    url: string;
    altText: string | null;
    isPrimary: boolean;
    sortOrder: number;
  }>;
}

interface ProductsResponse {
  products: ProductItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Formulaire nouveau produit
  const [name, setName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [basePrice, setBasePrice] = useState(1299);
  const [compareAtPrice, setCompareAtPrice] = useState<number | "">("");
  const [categoryId, setCategoryId] = useState("");
  const [uploadedImages, setUploadedImages] = useState<UploadedProductImage[]>([]);
  const [variantName, setVariantName] = useState("Taille Standard");
  const [variantSku, setVariantSku] = useState("");
  const [variantStock, setVariantStock] = useState(10);

  // Édition rapide de prix
  const [editingPriceProduct, setEditingPriceProduct] = useState<ProductItem | null>(null);
  const [editBasePrice, setEditBasePrice] = useState<number>(0);
  const [editCompareAtPrice, setEditCompareAtPrice] = useState<number | "">("");

  // Édition des images d'un produit existant
  const [editingImagesProduct, setEditingImagesProduct] = useState<ProductItem | null>(null);
  const [editProductImages, setEditProductImages] = useState<UploadedProductImage[]>([]);

  // Récupérer les catégories existantes
  const { data: catData } = useQuery<{ categories: Array<{ id: string; name: string }> }>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      return res.json();
    },
  });

  const categories = catData?.categories ?? [];

  const { data, isLoading } = useQuery<ProductsResponse>({
    queryKey: ["admin-products", page, search],
    queryFn: async () => {
      const url = new URL("/api/admin/products", window.location.origin);
      url.searchParams.set("page", String(page));
      if (search) url.searchParams.set("q", search);
      const res = await fetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Erreur de chargement des produits");
      return res.json();
    },
  });

  const createProductMutation = useMutation({
    mutationFn: async () => {
      const targetCategory = categoryId || categories[0]?.id;
      if (!targetCategory) throw new Error("Veuillez sélectionner une catégorie.");
      if (uploadedImages.length === 0) {
        throw new Error("Veuillez ajouter au moins une image depuis votre appareil.");
      }

      const payload = {
        name: name.trim(),
        subtitle: subtitle.trim() || undefined,
        description: description.trim(),
        basePrice,
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
        currency: "EUR",
        categoryId: targetCategory,
        images: uploadedImages.map((img, idx) => ({
          url: img.url,
          isPrimary: img.isPrimary,
          sortOrder: idx,
        })),
        variants: [
          {
            name: variantName.trim(),
            sku: variantSku.trim() || `SKU-${Date.now().toString().slice(-6)}`,
            price: basePrice,
            compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
            initialStock: variantStock,
          },
        ],
      };

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erreur de création.");
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setIsCreateOpen(false);
      setName("");
      setSubtitle("");
      setDescription("");
      setUploadedImages([]);
      setCompareAtPrice("");
      toast.success("Produit créé avec succès !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const updateImagesMutation = useMutation({
    mutationFn: async () => {
      if (!editingImagesProduct) return;
      if (editProductImages.length === 0) {
        throw new Error("Au moins une image est requise.");
      }

      const res = await fetch(`/api/admin/products/${editingImagesProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          images: editProductImages.map((img, idx) => ({
            url: img.url,
            altText: img.altText ?? null,
            isPrimary: img.isPrimary,
            sortOrder: idx,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Erreur lors de la mise à jour des images.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setEditingImagesProduct(null);
      setEditProductImages([]);
      toast.success("Images du produit mises à jour !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const updatePriceMutation = useMutation({
    mutationFn: async () => {
      if (!editingPriceProduct) return;
      const res = await fetch(`/api/admin/products/${editingPriceProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          basePrice: editBasePrice,
          compareAtPrice: editCompareAtPrice ? Number(editCompareAtPrice) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erreur lors de la mise à jour du prix.");
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setEditingPriceProduct(null);
      toast.success("Prix mis à jour avec succès !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Impossible d'archiver ce produit.");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Produit archivé");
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
            Gestion des Produits
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Catalogue, variantes, fiches techniques et stocks associés.
          </p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1.5 h-4 w-4" />
              Nouveau produit
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Ajouter un produit au catalogue</DialogTitle>
              <DialogDescription>
                Créez une nouvelle référence avec sa variante et son stock initial.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="pName">Nom du produit *</Label>
                  <Input
                    id="pName"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="pSub">Sous-titre / Modèle</Label>
                  <Input
                    id="pSub"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="pDesc">Description détaillée *</Label>
                <Textarea
                  id="pDesc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1"
                  rows={3}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label htmlFor="pPrice">Prix de vente (€) *</Label>
                  <Input
                    id="pPrice"
                    type="number"
                    value={basePrice}
                    onChange={(e) => setBasePrice(Number(e.target.value))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="pCompare">Ancien prix barré (€)</Label>
                  <Input
                    id="pCompare"
                    type="number"
                    value={compareAtPrice}
                    onChange={(e) =>
                      setCompareAtPrice(e.target.value ? Number(e.target.value) : "")
                    }
                    className="mt-1"
                  />
                  <p className="text-2xs text-muted-foreground mt-0.5">
                    Sera affiché barré si supérieur au prix de vente.
                  </p>
                </div>
                <div>
                  <Label htmlFor="pCat">Catégorie *</Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Images du produit *</Label>
                <ProductImageUploader
                  images={uploadedImages}
                  onChange={setUploadedImages}
                  disabled={createProductMutation.isPending}
                />
              </div>

              <div className="border-t border-border pt-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  Première variante & Stock
                </h4>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="vName">Nom variante</Label>
                    <Input
                      id="vName"
                      value={variantName}
                      onChange={(e) => setVariantName(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="vSku">SKU (optionnel)</Label>
                    <Input
                      id="vSku"
                      value={variantSku}
                      onChange={(e) => setVariantSku(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="vStock">Stock physique initial</Label>
                    <Input
                      id="vStock"
                      type="number"
                      value={variantStock}
                      onChange={(e) => setVariantStock(Number(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Annuler
              </Button>
              <Button
                onClick={() => createProductMutation.mutate()}
                disabled={
                  !name.trim() ||
                  !description.trim() ||
                  uploadedImages.length === 0 ||
                  createProductMutation.isPending
                }
              >
                {createProductMutation.isPending
                  ? "Création..."
                  : "Enregistrer le produit"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Barre de recherche */}
      <div className="flex items-center gap-2 max-w-sm">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom, modèle, SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Table des produits */}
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
                  <TableHead className="w-14">Aperçu</TableHead>
                  <TableHead>Produit</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Prix</TableHead>
                  <TableHead>Variantes / Stock</TableHead>
                  <TableHead>Ventes</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="relative h-10 w-10 rounded-md bg-secondary overflow-hidden border">
                        {product.primaryImage ? (
                          <Image
                            src={product.primaryImage}
                            alt={product.name}
                            fill
                            className="object-cover"
                          />
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/products/${product.slug}`}
                        className="font-semibold text-foreground hover:underline"
                      >
                        {product.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {product.category?.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-bold text-xs text-foreground">
                          {formatMoney(product.basePrice, product.currency)}
                        </span>
                        {product.compareAtPrice && product.compareAtPrice > product.basePrice && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-2xs text-muted-foreground line-through">
                              {formatMoney(product.compareAtPrice, product.currency)}
                            </span>
                            <span className="rounded bg-destructive/10 px-1 py-0.2 text-2xs font-semibold text-destructive">
                              -{Math.round(((product.compareAtPrice - product.basePrice) / product.compareAtPrice) * 100)}%
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPriceProduct(product);
                            setEditBasePrice(product.basePrice);
                            setEditCompareAtPrice(product.compareAtPrice ?? "");
                          }}
                          className="text-3xs text-primary hover:underline text-left mt-0.5 cursor-pointer font-medium"
                        >
                          Modifier prix
                        </button>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <span className="font-semibold">{product.totalStock}</span>{" "}
                      en stock ({product.variantCount} var.)
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {product.salesCount}
                    </TableCell>
                    <TableCell>
                      {product.isActive ? (
                        <Badge variant="outline" className="border-emerald-500 text-emerald-600">
                          Actif
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Archivé</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingImagesProduct(product);
                            setEditProductImages(
                              product.images.map((img, idx) => ({
                                url: img.url,
                                altText: img.altText,
                                isPrimary: img.isPrimary,
                                sortOrder: img.sortOrder ?? idx,
                              })),
                            );
                          }}
                          className="h-8 text-xs"
                        >
                          <Images className="h-3.5 w-3.5 mr-1" />
                          Images
                        </Button>
                        {product.isActive && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteProductMutation.mutate(product.id)}
                            disabled={deleteProductMutation.isPending}
                            className="h-8 text-xs text-destructive hover:text-destructive"
                          >
                            <Archive className="h-3.5 w-3.5 mr-1" />
                            Archiver
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {data && data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3">
              <span className="text-xs text-muted-foreground">
                Page {data.pagination.page} sur {data.pagination.totalPages} ({data.pagination.total} articles)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Précédent
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Suivant
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialogue de modification rapide de prix et ancien prix barré */}
      <Dialog
        open={!!editingPriceProduct}
        onOpenChange={(open) => !open && setEditingPriceProduct(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Modifier les tarifs</DialogTitle>
            <DialogDescription>
              {editingPriceProduct?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="editBasePrice">Nouveau prix de vente principal (€) *</Label>
              <Input
                id="editBasePrice"
                type="number"
                value={editBasePrice}
                onChange={(e) => setEditBasePrice(Number(e.target.value))}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="editComparePrice">Ancien prix barré (€)</Label>
              <Input
                id="editComparePrice"
                type="number"
                value={editCompareAtPrice}
                onChange={(e) =>
                  setEditCompareAtPrice(e.target.value ? Number(e.target.value) : "")
                }
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Sera affiché en petit et barré à côté du prix principal avec le pourcentage de remise calculé.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingPriceProduct(null)}
            >
              Annuler
            </Button>
            <Button
              onClick={() => updatePriceMutation.mutate()}
              disabled={updatePriceMutation.isPending}
            >
              {updatePriceMutation.isPending ? "Enregistrement..." : "Appliquer le prix"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue de modification des images produit depuis l'appareil */}
      <Dialog
        open={!!editingImagesProduct}
        onOpenChange={(open) => {
          if (!open) {
            setEditingImagesProduct(null);
            setEditProductImages([]);
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier les images du produit</DialogTitle>
            <DialogDescription>
              {editingImagesProduct?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <ProductImageUploader
              images={editProductImages}
              onChange={setEditProductImages}
              disabled={updateImagesMutation.isPending}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingImagesProduct(null);
                setEditProductImages([]);
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={() => updateImagesMutation.mutate()}
              disabled={
                editProductImages.length === 0 || updateImagesMutation.isPending
              }
            >
              {updateImagesMutation.isPending
                ? "Enregistrement..."
                : "Enregistrer les images"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
