"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Landmark,
  Lock,
  Phone,
  Plus,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/ui/phone-input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { EU_COUNTRIES, getEuCountryName } from "@/lib/constants/eu-countries";
import { formatMoney } from "@/lib/utils";
import type { SerializedCart } from "@/modules/cart/cart-session";

interface CartResponse {
  cart: SerializedCart;
}

interface AddressItem {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  country: string;
  city: string;
  district: string | null;
  street: string;
  postalCode: string | null;
  isDefault: boolean;
}

interface ShippingMethodItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price: number;
  freeThreshold: number | null;
}

type PaymentProviderChoice = "BANK_TRANSFER";

export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  // État du formulaire
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [useNewAddress, setUseNewAddress] = useState<boolean>(false);
  const [newAddress, setNewAddress] = useState({
    label: "Livraison",
    fullName: "",
    phone: "",
    country: "",
    city: "",
    district: "",
    street: "",
    postalCode: "",
    notes: "",
  });

  const [selectedShippingMethodId, setSelectedShippingMethodId] =
    useState<string>("");
  const [selectedPaymentProvider, setSelectedPaymentProvider] =
    useState<PaymentProviderChoice>("BANK_TRANSFER");
  const [orderNotes, setOrderNotes] = useState<string>("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("canceled") === "true") {
      toast.info(
        "Vous pouvez finaliser votre virement sécurisé Wise depuis le détail de votre commande.",
      );
    }
  }, []);

  // Récupération du panier
  const { data: cartData, isLoading: isCartLoading } = useQuery<CartResponse>({
    queryKey: ["cart"],
    queryFn: async () => {
      const res = await fetch("/api/cart", { credentials: "include" });
      if (!res.ok) throw new Error("Erreur de chargement du panier");
      return res.json();
    },
  });

  // Récupération des adresses
  const { data: addressesData, isLoading: isAddressesLoading } = useQuery<{
    addresses: AddressItem[];
  }>({
    queryKey: ["addresses"],
    queryFn: async () => {
      const res = await fetch("/api/account/addresses", {
        credentials: "include",
      });
      if (res.status === 401) {
        router.push("/auth/login?redirect=/checkout");
        throw new Error("Authentification requise");
      }
      if (!res.ok) throw new Error("Erreur adresses");
      const json = await res.json();
      if (json.addresses && json.addresses.length > 0 && !selectedAddressId) {
        const def = json.addresses.find((a: AddressItem) => a.isDefault);
        setSelectedAddressId(def ? def.id : json.addresses[0].id);
      } else if (!json.addresses || json.addresses.length === 0) {
        setUseNewAddress(true);
      }
      return json;
    },
  });

  // Récupération des modes de livraison
  const { data: shippingData, isLoading: isShippingLoading } = useQuery<{
    methods: ShippingMethodItem[];
  }>({
    queryKey: ["shipping-methods"],
    queryFn: async () => {
      const res = await fetch("/api/shipping-methods");
      if (!res.ok) throw new Error("Erreur modes de livraison");
      const json = await res.json();
      if (json.methods && json.methods.length > 0 && !selectedShippingMethodId) {
        setSelectedShippingMethodId(json.methods[0].id);
      }
      return json;
    },
  });

  const cart = cartData?.cart;
  const addresses = addressesData?.addresses ?? [];
  const shippingMethods = shippingData?.methods ?? [];

  // Calcul dynamique des frais de livraison choisis
  const activeShippingMethod = shippingMethods.find(
    (m) => m.id === selectedShippingMethodId,
  );

  let shippingCost = activeShippingMethod ? activeShippingMethod.price : 0;
  if (
    activeShippingMethod?.freeThreshold &&
    cart &&
    cart.subtotal >= activeShippingMethod.freeThreshold
  ) {
    shippingCost = 0;
  }

  const finalTotal = cart ? Math.max(0, cart.subtotal - cart.discountAmount) + shippingCost : 0;

  // Mutation de passage de commande
  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (!selectedShippingMethodId) {
        throw new Error("Veuillez sélectionner un mode de livraison.");
      }

      const payload: Record<string, unknown> = {
        shippingMethodId: selectedShippingMethodId,
        paymentProvider: selectedPaymentProvider,
        notes: orderNotes.trim() || undefined,
      };

      if (useNewAddress || addresses.length === 0) {
        if (!newAddress.fullName.trim()) throw new Error("Nom complet requis pour la livraison.");
        if (!newAddress.phone.trim()) throw new Error("Numéro de téléphone requis.");
        if (!newAddress.country.trim()) throw new Error("Pays requis.");
        if (!newAddress.city.trim()) throw new Error("Ville requise.");
        if (!newAddress.street.trim()) throw new Error("Adresse de rue requise.");

        payload.inlineAddress = {
          label: newAddress.label || "Livraison",
          fullName: newAddress.fullName.trim(),
          phone: newAddress.phone.trim(),
          country: newAddress.country.trim(),
          city: newAddress.city.trim(),
          district: newAddress.district.trim() || null,
          street: newAddress.street.trim(),
          postalCode: newAddress.postalCode.trim() || null,
          notes: newAddress.notes.trim() || null,
        };
      } else {
        if (!selectedAddressId) throw new Error("Veuillez choisir une adresse de livraison.");
        payload.shippingAddressId = selectedAddressId;
      }

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Erreur lors de la validation de la commande.");
      }

      const order = json.order;

      return {
        order,
      };
    },
    onSuccess: ({
      order,
    }: {
      order: { id: string; orderNumber: string };
    }) => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });

      toast.success(
        "Commande enregistrée ! Accès au lien de paiement sécurisé Wise...",
      );
      router.push(`/checkout/status/${order.orderNumber}`);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const isLoading = isCartLoading || isAddressesLoading || isShippingLoading;

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-48 mb-8" />
          <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
            <div className="space-y-6">
              <Skeleton className="h-64 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
            </div>
            <Skeleton className="h-96 rounded-xl" />
          </div>
        </main>
        <StoreFooter />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="flex min-h-screen flex-col">
        <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
        <main className="flex-1 mx-auto w-full max-w-md px-4 py-20 text-center">
          <h1 className="text-2xl font-bold">Votre panier est vide</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Veuillez ajouter des articles à votre panier avant de passer commande.
          </p>
          <Button asChild className="mt-6">
            <Link href="/products">Retourner à la boutique</Link>
          </Button>
        </main>
        <StoreFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-secondary/30">
      <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center gap-2">
          <Link
            href="/cart"
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Retour au panier
          </Link>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-8">
          Tunnel de commande
        </h1>

        <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
          {/* Colonne principale : Formulaires d'étapes */}
          <div className="space-y-6">
            {/* Étape 1 : Adresse de livraison */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background font-bold text-sm">
                    1
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-foreground">
                      Adresse de livraison
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Où souhaitez-vous recevoir votre colis ?
                    </p>
                  </div>
                </div>

                {addresses.length > 0 && (
                  <div className="mb-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {addresses.map((addr) => {
                        const isSelected =
                          !useNewAddress && selectedAddressId === addr.id;
                        return (
                          <div
                            key={addr.id}
                            onClick={() => {
                              setSelectedAddressId(addr.id);
                              setUseNewAddress(false);
                            }}
                            className={`p-4 rounded-xl border cursor-pointer transition relative ${
                              isSelected
                                ? "border-foreground bg-secondary/60 shadow-xs"
                                : "border-border bg-card hover:border-muted-foreground/40"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                {addr.label}
                              </span>
                              {isSelected && (
                                <div className="h-4 w-4 rounded-full bg-foreground text-background flex items-center justify-center">
                                  <Check className="h-2.5 w-2.5" />
                                </div>
                              )}
                            </div>
                            <div className="font-semibold text-sm mt-1 text-foreground">
                              {addr.fullName}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {addr.street},{" "}
                              {addr.postalCode ? `${addr.postalCode} ` : ""}
                              {addr.city}
                              {addr.district && ` (${addr.district})`}
                              {addr.country && `, ${getEuCountryName(addr.country)}`}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {addr.phone}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4">
                      <Button
                        type="button"
                        variant={useNewAddress ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => setUseNewAddress(!useNewAddress)}
                      >
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        {useNewAddress
                          ? "Utiliser une adresse enregistrée"
                          : "Ajouter une autre adresse pour cette commande"}
                      </Button>
                    </div>
                  </div>
                )}

                {(useNewAddress || addresses.length === 0) && (
                  <div className="space-y-4 pt-2 border-t border-border mt-4">
                    <h3 className="text-sm font-semibold text-foreground">
                      Nouvelle adresse de livraison
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="fullName">Nom complet *</Label>
                        <Input
                          id="fullName"
                          name="fullName"
                          value={newAddress.fullName}
                          onChange={(e) =>
                            setNewAddress({
                              ...newAddress,
                              fullName: e.target.value,
                            })
                          }
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="phone">Numéro de téléphone *</Label>
                        <PhoneInput
                          id="phone"
                          name="phone"
                          value={newAddress.phone}
                          countryCode={newAddress.country}
                          onChange={(value) =>
                            setNewAddress({
                              ...newAddress,
                              phone: value,
                            })
                          }
                          className="mt-1.5"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="country">Pays (Union européenne) *</Label>
                        <select
                          id="country"
                          name="country"
                          value={newAddress.country}
                          onChange={(e) =>
                            setNewAddress({
                              ...newAddress,
                              country: e.target.value,
                            })
                          }
                          className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                        >
                          <option value=""></option>
                          {EU_COUNTRIES.map((country) => (
                            <option key={country.code} value={country.code}>
                              {country.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label htmlFor="postalCode">Code postal</Label>
                        <Input
                          id="postalCode"
                          name="postalCode"
                          value={newAddress.postalCode}
                          onChange={(e) =>
                            setNewAddress({
                              ...newAddress,
                              postalCode: e.target.value,
                            })
                          }
                          className="mt-1.5"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="city">Ville *</Label>
                        <Input
                          id="city"
                          name="city"
                          value={newAddress.city}
                          onChange={(e) =>
                            setNewAddress({
                              ...newAddress,
                              city: e.target.value,
                            })
                          }
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="district">Complément d&apos;adresse</Label>
                        <Input
                          id="district"
                          name="district"
                          value={newAddress.district}
                          onChange={(e) =>
                            setNewAddress({
                              ...newAddress,
                              district: e.target.value,
                            })
                          }
                          className="mt-1.5"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="street">Adresse / Rue *</Label>
                      <Input
                        id="street"
                        name="street"
                        value={newAddress.street}
                        onChange={(e) =>
                          setNewAddress({
                            ...newAddress,
                            street: e.target.value,
                          })
                        }
                        className="mt-1.5"
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Étape 2 : Mode de livraison */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background font-bold text-sm">
                    2
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-foreground">
                      Mode de livraison
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Livraison Express Pro en 48-72h offerte sur tous les articles
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {shippingMethods.map((method) => {
                    const isSelected = selectedShippingMethodId === method.id;
                    const isFree =
                      method.freeThreshold !== null &&
                      cart.subtotal >= method.freeThreshold;
                    const displayPrice = isFree ? 0 : method.price;

                    return (
                      <div
                        key={method.id}
                        onClick={() => setSelectedShippingMethodId(method.id)}
                        className={`p-4 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                          isSelected
                            ? "border-foreground bg-secondary/60 shadow-xs"
                            : "border-border bg-card hover:border-muted-foreground/40"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Truck className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <div className="font-semibold text-sm text-foreground">
                              {method.name}
                            </div>
                            {method.description && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {method.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-bold text-sm text-foreground">
                            {displayPrice === 0
                              ? "Gratuit"
                              : formatMoney(displayPrice, cart.currency)}
                          </span>
                          {isFree && method.price > 0 && (
                            <span className="block text-2xs text-muted-foreground line-through">
                              {formatMoney(method.price, cart.currency)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Étape 3 : Mode de paiement */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background font-bold text-sm">
                    3
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-foreground">
                      Moyen de paiement
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Virement bancaire sécurisé via Wise — simple, rapide et protégé
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {/* Virement bancaire sécurisé Wise */}
                  <div
                    onClick={() => setSelectedPaymentProvider("BANK_TRANSFER")}
                    className="p-5 rounded-xl border border-emerald-600/40 bg-emerald-500/5 shadow-xs transition relative space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700">
                          <Landmark className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="font-bold text-base text-foreground block">
                            Virement bancaire sécurisé (Wise)
                          </span>
                          <span className="text-xs text-muted-foreground leading-relaxed block mt-0.5">
                            Règlement via lien de paiement officiel Wise (établissement financier régulé en Europe). Aucune donnée bancaire n&apos;est saisie ni stockée sur notre site.
                          </span>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className="border-emerald-600 text-emerald-700 font-semibold"
                      >
                        100% Sécurisé
                      </Badge>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3 pt-3 border-t border-border/60 text-xs">
                      <div className="rounded-lg bg-card/80 border border-border/70 p-3">
                        <span className="font-bold text-foreground block">
                          1. Stock réservé
                        </span>
                        <span className="text-muted-foreground text-2xs">
                          Vos articles sont immédiatement bloqués dès la validation.
                        </span>
                      </div>
                      <div className="rounded-lg bg-card/80 border border-border/70 p-3">
                        <span className="font-bold text-foreground block">
                          2. Virement Wise
                        </span>
                        <span className="text-muted-foreground text-2xs">
                          Cliquez sur le lien sécurisé Wise correspondant au montant exact.
                        </span>
                      </div>
                      <div className="rounded-lg bg-card/80 border border-border/70 p-3">
                        <span className="font-bold text-foreground block">
                          3. Photo du bordereau
                        </span>
                        <span className="text-muted-foreground text-2xs">
                          Envoyez votre justificatif dans l&apos;application pour confirmation rapide.
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
                      <span className="px-2 py-0.5 rounded bg-card border border-border font-semibold text-foreground">
                        WISE EUROPE
                      </span>
                      <span className="px-2 py-0.5 rounded bg-card border border-border font-semibold text-foreground">
                        VIREMENT SEPA / INSTANTANÉ
                      </span>
                      <span className="px-2 py-0.5 rounded bg-card border border-border font-semibold text-foreground">
                        SSL 256 BITS
                      </span>
                      <span className="px-2 py-0.5 rounded bg-card border border-border font-semibold text-emerald-700">
                        ZÉRO DONNÉE BANCAIRE STOCKÉE
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-border">
                  <Label htmlFor="orderNotes" className="text-xs font-semibold text-muted-foreground">
                    Instructions ou notes spécifiques pour la livraison (optionnel)
                  </Label>
                  <Textarea
                    id="orderNotes"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="mt-1.5 text-sm"
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Colonne latérale : Récapitulatif commande */}
          <div>
            <Card className="sticky top-24">
              <CardContent className="p-6">
                <h2 className="text-lg font-bold text-foreground mb-4">
                  Votre commande ({cart.itemCount})
                </h2>

                {/* Liste succincte des articles */}
                <div className="max-h-60 overflow-y-auto space-y-3 pr-1 mb-4">
                  {cart.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 text-xs">
                      <div className="relative h-12 w-12 shrink-0 rounded-md overflow-hidden bg-secondary">
                        {item.imageUrl ? (
                          <Image
                            src={item.imageUrl}
                            alt={item.productName}
                            fill
                            className="object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-foreground truncate">
                          {item.productName}
                        </div>
                        <div className="text-muted-foreground">
                          Qté : {item.quantity} {item.size && `• Taille : ${item.size}`}
                        </div>
                      </div>
                      <div className="font-bold text-foreground shrink-0">
                        {formatMoney(item.totalPrice, cart.currency)}
                      </div>
                    </div>
                  ))}
                </div>

                <Separator className="my-4" />

                {/* Détails financiers */}
                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Sous-total</span>
                    <span className="text-foreground font-medium">
                      {formatMoney(cart.subtotal, cart.currency)}
                    </span>
                  </div>

                  {cart.discountAmount > 0 && (
                    <div className="flex justify-between text-accent font-medium">
                      <span>Code promo ({cart.coupon?.code})</span>
                      <span>-{formatMoney(cart.discountAmount, cart.currency)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-muted-foreground">
                    <span>Livraison</span>
                    <span className="text-foreground font-medium">
                      {shippingCost === 0
                        ? "Gratuit"
                        : formatMoney(shippingCost, cart.currency)}
                    </span>
                  </div>

                  <Separator className="my-3" />

                  <div className="flex justify-between text-lg font-bold text-foreground">
                    <span>Total à régler</span>
                    <span>{formatMoney(finalTotal, cart.currency)}</span>
                  </div>
                </div>

                <Button
                  onClick={() => checkoutMutation.mutate()}
                  disabled={checkoutMutation.isPending}
                  size="lg"
                  className="w-full mt-6 font-bold"
                >
                  {checkoutMutation.isPending ? (
                    "Validation de votre commande..."
                  ) : (
                    <>
                      <Lock className="mr-2 h-4 w-4" />
                      Valider et accéder au virement Wise ({formatMoney(finalTotal, cart.currency)})
                    </>
                  )}
                </Button>

                <div className="mt-4 flex items-center justify-center gap-2 text-2xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>Réservation des stocks garantie par transaction atomique</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
