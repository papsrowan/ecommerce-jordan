"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Images,
  Languages,
  Link2,
  Plus,
  Ruler,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  LOCALE_META,
  NON_DEFAULT_LOCALES,
  type NonDefaultLocale,
} from "@/i18n/routing";
import {
  countTranslatedLocales,
  parseProductTranslations,
  type ProductTranslationsMap,
} from "@/lib/i18n/localize";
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
  subtitle: string | null;
  description: string;
  slug: string;
  basePrice: number;
  compareAtPrice: number | null;
  currency: string;
  paymentUrl: string | null;
  translations?: ProductTranslationsMap | null;
  isActive: boolean;
  isFeatured: boolean;
  salesCount: number;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
  variantCount: number;
  totalStock: number;
  primaryImage: string | null;
  sizes: string[];
  variants: Array<{
    id: string;
    name: string;
    size: string | null;
    sku: string;
    quantity: number;
    reserved: number;
  }>;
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
  const [paymentUrl, setPaymentUrl] = useState("");
  const [sizeInput, setSizeInput] = useState("");
  const [productSizes, setProductSizes] = useState<string[]>([]);
  const [uploadedImages, setUploadedImages] = useState<UploadedProductImage[]>([]);
  const [variantName, setVariantName] = useState("Standard");
  const [variantSku, setVariantSku] = useState("");
  const [variantStock, setVariantStock] = useState(10);

  // Édition rapide de prix
  const [editingPriceProduct, setEditingPriceProduct] = useState<ProductItem | null>(null);
  const [editBasePrice, setEditBasePrice] = useState<number>(0);
  const [editCompareAtPrice, setEditCompareAtPrice] = useState<number | "">("");

  // Édition des images d'un produit existant
  const [editingImagesProduct, setEditingImagesProduct] = useState<ProductItem | null>(null);
  const [editProductImages, setEditProductImages] = useState<UploadedProductImage[]>([]);

  // Édition du lien de paiement Wise d'un produit existant
  const [editingPaymentProduct, setEditingPaymentProduct] = useState<ProductItem | null>(null);
  const [editPaymentUrl, setEditPaymentUrl] = useState("");

  // Édition des tailles optionnelles d'un produit existant
  const [editingSizesProduct, setEditingSizesProduct] = useState<ProductItem | null>(null);
  const [editSizesList, setEditSizesList] = useState<string[]>([]);
  const [editSizeInput, setEditSizeInput] = useState("");

  // Confirmation de suppression produit
  const [deletingProduct, setDeletingProduct] = useState<ProductItem | null>(null);

  // Édition rapide du stock (quantité) par variante / taille
  const [editingStockProduct, setEditingStockProduct] =
    useState<ProductItem | null>(null);
  const [editStockValues, setEditStockValues] = useState<Record<string, number>>(
    {},
  );

  // Édition des traductions produit (EN, DE, ES, IT, NL)
  const [translatingProduct, setTranslatingProduct] =
    useState<ProductItem | null>(null);
  const [activeTransLocale, setActiveTransLocale] =
    useState<NonDefaultLocale>("en");
  const [transDraft, setTransDraft] = useState<ProductTranslationsMap>({});

  function parseSizeTokens(raw: string): string[] {
    return raw
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function appendSizes(
    raw: string,
    current: string[],
    setter: (next: string[]) => void,
    clearInput: () => void,
  ) {
    const parts = parseSizeTokens(raw);
    if (parts.length === 0) return;
    const merged = Array.from(new Set([...current, ...parts]));
    setter(merged);
    clearInput();
  }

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

      const finalSizes = Array.from(
        new Set([...productSizes, ...parseSizeTokens(sizeInput)]),
      );
      const baseSku = variantSku.trim() || `SKU-${Date.now().toString().slice(-6)}`;
      const variantsPayload =
        finalSizes.length > 0
          ? finalSizes.map((sz, idx) => ({
              name: `Taille ${sz}`,
              size: sz,
              sku: `${baseSku}-${sz.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6) || idx + 1}`,
              price: basePrice,
              compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
              initialStock: variantStock,
            }))
          : [
              {
                name: variantName.trim() || "Standard",
                size: null,
                sku: baseSku,
                price: basePrice,
                compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
                initialStock: variantStock,
              },
            ];

      const payload = {
        name: name.trim(),
        subtitle: subtitle.trim() || undefined,
        description: description.trim(),
        basePrice,
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
        currency: "EUR",
        categoryId: targetCategory,
        paymentUrl: paymentUrl.trim() || null,
        images: uploadedImages.map((img, idx) => ({
          url: img.url,
          isPrimary: img.isPrimary,
          sortOrder: idx,
        })),
        variants: variantsPayload,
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
      setPaymentUrl("");
      setSizeInput("");
      setProductSizes([]);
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

  const updatePaymentUrlMutation = useMutation({
    mutationFn: async () => {
      if (!editingPaymentProduct) return;
      const res = await fetch(`/api/admin/products/${editingPaymentProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          paymentUrl: editPaymentUrl.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Erreur lors de la mise à jour du lien de paiement.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setEditingPaymentProduct(null);
      setEditPaymentUrl("");
      toast.success("Lien de paiement Wise mis à jour !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const updateSizesMutation = useMutation({
    mutationFn: async () => {
      if (!editingSizesProduct) return;
      const finalSizes = Array.from(
        new Set([...editSizesList, ...parseSizeTokens(editSizeInput)]),
      );
      const res = await fetch(`/api/admin/products/${editingSizesProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          sizes: finalSizes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Erreur lors de la mise à jour des tailles.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setEditingSizesProduct(null);
      setEditSizesList([]);
      setEditSizeInput("");
      toast.success("Options de taille mises à jour !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const updateStockMutation = useMutation({
    mutationFn: async () => {
      if (!editingStockProduct) return;
      const variantStocks = editingStockProduct.variants.map((v) => ({
        variantId: v.id,
        quantity: Math.max(0, Number(editStockValues[v.id] ?? v.quantity) || 0),
      }));

      const res = await fetch(`/api/admin/products/${editingStockProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ variantStocks }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Erreur lors de la mise à jour du stock.",
        );
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      setEditingStockProduct(null);
      setEditStockValues({});
      toast.success("Stock mis à jour avec succès !");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const updateTranslationsMutation = useMutation({
    mutationFn: async () => {
      if (!translatingProduct) return;
      const res = await fetch(`/api/admin/products/${translatingProduct.id}`, {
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
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setTranslatingProduct(null);
      setTransDraft({});
      toast.success("Traductions du produit enregistrées !");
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
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Impossible de supprimer ce produit.");
      }
      return json as { deleted?: boolean; archived?: boolean; message?: string };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setDeletingProduct(null);
      toast.success(data?.message ?? "Produit supprimé.");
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
                <Label htmlFor="pPayUrl">Lien de paiement Wise (avec montant du produit)</Label>
                <Input
                  id="pPayUrl"
                  type="url"
                  value={paymentUrl}
                  onChange={(e) => setPaymentUrl(e.target.value)}
                  className="mt-1"
                />
                <p className="text-2xs text-muted-foreground">
                  Lien Wise spécifique à ce produit. Si laissé vide, le lien Wise principal de la boutique sera utilisé.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label>Images du produit *</Label>
                <ProductImageUploader
                  images={uploadedImages}
                  onChange={setUploadedImages}
                  disabled={createProductMutation.isPending}
                />
              </div>

              <div className="border-t border-border pt-3 space-y-3">
                <div>
                  <Label htmlFor="pSizes">Tailles disponibles (optionnel)</Label>
                  <div className="mt-1 flex gap-2">
                    <Input
                      id="pSizes"
                      value={sizeInput}
                      onChange={(e) => setSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          appendSizes(sizeInput, productSizes, setProductSizes, () =>
                            setSizeInput(""),
                          );
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        appendSizes(sizeInput, productSizes, setProductSizes, () =>
                          setSizeInput(""),
                        )
                      }
                    >
                      Ajouter
                    </Button>
                  </div>
                  <p className="text-2xs text-muted-foreground mt-1">
                    Optionnel : ajoutez une ou plusieurs tailles séparées par une virgule (ex. S, M, L ou 40, 41, 42). Laissez vide si le produit n&apos;a pas de taille.
                  </p>
                  {productSizes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {productSizes.map((sz) => (
                        <Badge
                          key={sz}
                          variant="secondary"
                          className="gap-1 pr-1 text-xs"
                        >
                          {sz}
                          <button
                            type="button"
                            onClick={() =>
                              setProductSizes(productSizes.filter((s) => s !== sz))
                            }
                            className="rounded-full p-0.5 hover:bg-muted cursor-pointer"
                            aria-label={`Retirer la taille ${sz}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Variante & Stock initial
                </h4>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="vName">Nom variante</Label>
                    <Input
                      id="vName"
                      value={variantName}
                      onChange={(e) => setVariantName(e.target.value)}
                      disabled={productSizes.length > 0}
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
                        className="font-semibold text-foreground hover:underline block"
                      >
                        {product.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {product.paymentUrl ? (
                          <a
                            href={product.paymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-2xs font-semibold text-emerald-700 hover:underline"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Lien Wise
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : (
                          <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-2xs font-medium text-amber-700">
                            Lien Wise à définir
                          </span>
                        )}
                        {product.sizes && product.sizes.length > 0 && (
                          <span className="text-2xs text-muted-foreground">
                            Tailles : {product.sizes.join(", ")}
                          </span>
                        )}
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">
                          {countTranslatedLocales(product.translations)}/5 langues
                        </span>
                      </div>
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
                      <div className="flex flex-col gap-0.5">
                        <div>
                          <span className="font-semibold">{product.totalStock}</span>{" "}
                          en stock ({product.variantCount} var.)
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStockProduct(product);
                            const initialMap: Record<string, number> = {};
                            for (const v of product.variants ?? []) {
                              initialMap[v.id] = v.quantity;
                            }
                            setEditStockValues(initialMap);
                          }}
                          className="text-3xs text-primary hover:underline text-left mt-0.5 cursor-pointer font-medium"
                        >
                          Modifier stock
                        </button>
                      </div>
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
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingPaymentProduct(product);
                            setEditPaymentUrl(product.paymentUrl ?? "");
                          }}
                          className="h-8 text-xs"
                        >
                          <Link2 className="h-3.5 w-3.5 mr-1" />
                          Lien paiement
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingSizesProduct(product);
                            setEditSizesList(product.sizes ?? []);
                            setEditSizeInput("");
                          }}
                          className="h-8 text-xs"
                        >
                          <Ruler className="h-3.5 w-3.5 mr-1" />
                          Tailles
                        </Button>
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
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTranslatingProduct(product);
                            setTransDraft(
                              parseProductTranslations(product.translations),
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
                          onClick={() => setDeletingProduct(product)}
                          disabled={deleteProductMutation.isPending}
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

      {/* Dialogue de modification du lien de paiement Wise */}
      <Dialog
        open={!!editingPaymentProduct}
        onOpenChange={(open) => {
          if (!open) {
            setEditingPaymentProduct(null);
            setEditPaymentUrl("");
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Lien de paiement Wise</DialogTitle>
            <DialogDescription>
              {editingPaymentProduct?.name} —{" "}
              {editingPaymentProduct
                ? formatMoney(
                    editingPaymentProduct.basePrice,
                    editingPaymentProduct.currency,
                  )
                : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div>
              <Label htmlFor="editPaymentUrl">URL du lien de paiement Wise</Label>
              <Input
                id="editPaymentUrl"
                type="url"
                value={editPaymentUrl}
                onChange={(e) => setEditPaymentUrl(e.target.value)}
                className="mt-1"
              />
              <p className="text-2xs text-muted-foreground mt-1">
                Ce lien sera proposé au client lors du règlement par virement pour ce produit.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingPaymentProduct(null);
                setEditPaymentUrl("");
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={() => updatePaymentUrlMutation.mutate()}
              disabled={updatePaymentUrlMutation.isPending}
            >
              {updatePaymentUrlMutation.isPending
                ? "Enregistrement..."
                : "Enregistrer le lien"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue de modification des tailles optionnelles */}
      <Dialog
        open={!!editingSizesProduct}
        onOpenChange={(open) => {
          if (!open) {
            setEditingSizesProduct(null);
            setEditSizesList([]);
            setEditSizeInput("");
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Options de taille (optionnel)</DialogTitle>
            <DialogDescription>
              {editingSizesProduct?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div>
              <Label htmlFor="editSizeInput">Ajouter une ou plusieurs tailles</Label>
              <div className="mt-1 flex gap-2">
                <Input
                  id="editSizeInput"
                  value={editSizeInput}
                  onChange={(e) => setEditSizeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      appendSizes(
                        editSizeInput,
                        editSizesList,
                        setEditSizesList,
                        () => setEditSizeInput(""),
                      );
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    appendSizes(
                      editSizeInput,
                      editSizesList,
                      setEditSizesList,
                      () => setEditSizeInput(""),
                    )
                  }
                >
                  Ajouter
                </Button>
              </div>
              <p className="text-2xs text-muted-foreground mt-1">
                Séparez plusieurs tailles par une virgule. Retirez toutes les tailles pour rendre le produit sans choix de taille.
              </p>
            </div>

            {editSizesList.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {editSizesList.map((sz) => (
                  <Badge key={sz} variant="secondary" className="gap-1 pr-1 text-xs">
                    {sz}
                    <button
                      type="button"
                      onClick={() =>
                        setEditSizesList(editSizesList.filter((s) => s !== sz))
                      }
                      className="rounded-full p-0.5 hover:bg-muted cursor-pointer"
                      aria-label={`Retirer la taille ${sz}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucune taille configurée (produit en taille unique / sans taille).
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingSizesProduct(null);
                setEditSizesList([]);
                setEditSizeInput("");
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={() => updateSizesMutation.mutate()}
              disabled={updateSizesMutation.isPending}
            >
              {updateSizesMutation.isPending
                ? "Enregistrement..."
                : "Enregistrer les tailles"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue de confirmation de suppression produit */}
      <Dialog
        open={!!deletingProduct}
        onOpenChange={(open) => !open && setDeletingProduct(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Supprimer ce produit ?</DialogTitle>
            <DialogDescription>
              Vous êtes sur le point de supprimer{" "}
              <span className="font-semibold text-foreground">
                {deletingProduct?.name}
              </span>
              . Si ce produit n&apos;est associé à aucune commande, il sera supprimé définitivement ; sinon il sera archivé pour préserver l&apos;historique des commandes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingProduct(null)}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                deletingProduct && deleteProductMutation.mutate(deletingProduct.id)
              }
              disabled={deleteProductMutation.isPending}
            >
              {deleteProductMutation.isPending
                ? "Suppression..."
                : "Confirmer la suppression"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue de modification du stock (quantité) par variante / taille */}
      <Dialog
        open={!!editingStockProduct}
        onOpenChange={(open) => {
          if (!open) {
            setEditingStockProduct(null);
            setEditStockValues({});
          }
        }}
      >
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier le stock (quantité)</DialogTitle>
            <DialogDescription>
              {editingStockProduct?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {(editingStockProduct?.variants ?? []).map((variant) => (
              <div
                key={variant.id}
                className="flex items-center justify-between gap-4 rounded-lg border border-border bg-secondary/20 p-3"
              >
                <div className="min-w-0">
                  <Label
                    htmlFor={`stock-${variant.id}`}
                    className="text-sm font-semibold text-foreground block"
                  >
                    {variant.size ? `Taille ${variant.size}` : variant.name}
                  </Label>
                  <span className="text-2xs text-muted-foreground font-mono">
                    {variant.sku}
                    {variant.reserved > 0
                      ? ` · ${variant.reserved} réservé(s)`
                      : ""}
                  </span>
                </div>
                <Input
                  id={`stock-${variant.id}`}
                  type="number"
                  min={variant.reserved}
                  value={editStockValues[variant.id] ?? variant.quantity}
                  onChange={(e) =>
                    setEditStockValues((prev) => ({
                      ...prev,
                      [variant.id]: Math.max(0, Number(e.target.value)),
                    }))
                  }
                  className="w-24 text-center font-semibold"
                />
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingStockProduct(null);
                setEditStockValues({});
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={() => updateStockMutation.mutate()}
              disabled={updateStockMutation.isPending}
            >
              {updateStockMutation.isPending
                ? "Enregistrement..."
                : "Enregistrer le stock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue de traductions produit (EN, DE, ES, IT, NL) */}
      <Dialog
        open={!!translatingProduct}
        onOpenChange={(open) => {
          if (!open) {
            setTranslatingProduct(null);
            setTransDraft({});
          }
        }}
      >
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Traductions de la fiche produit</DialogTitle>
            <DialogDescription>
              Version française de référence :{" "}
              <span className="font-semibold text-foreground">
                {translatingProduct?.name}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
              {NON_DEFAULT_LOCALES.map((loc) => {
                const entry = transDraft[loc];
                const filled = Boolean(
                  entry?.name?.trim() ||
                    entry?.subtitle?.trim() ||
                    entry?.description?.trim(),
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
                Français (base) : {translatingProduct?.name}
              </div>
              {translatingProduct?.subtitle && (
                <div className="text-muted-foreground">
                  {translatingProduct.subtitle}
                </div>
              )}
              {translatingProduct?.description && (
                <div className="text-muted-foreground line-clamp-3">
                  {translatingProduct.description}
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="prodTransName">
                Nom ({LOCALE_META[activeTransLocale].label})
              </Label>
              <Input
                id="prodTransName"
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
              <Label htmlFor="prodTransSub">
                Sous-titre ({LOCALE_META[activeTransLocale].label})
              </Label>
              <Input
                id="prodTransSub"
                value={transDraft[activeTransLocale]?.subtitle ?? ""}
                onChange={(e) =>
                  setTransDraft((prev) => ({
                    ...prev,
                    [activeTransLocale]: {
                      ...prev[activeTransLocale],
                      subtitle: e.target.value,
                    },
                  }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="prodTransDesc">
                Description ({LOCALE_META[activeTransLocale].label})
              </Label>
              <Textarea
                id="prodTransDesc"
                rows={4}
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
                setTranslatingProduct(null);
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
