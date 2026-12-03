"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/ui/phone-input";
import { Skeleton } from "@/components/ui/skeleton";
import { EU_COUNTRIES, getEuCountryName } from "@/lib/constants/eu-countries";
import { addressSchema, type AddressInput } from "@/modules/auth/auth.schemas";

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
  notes: string | null;
  isDefault: boolean;
}

export default function AddressesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useQuery<{ addresses: AddressItem[] }>({
    queryKey: ["account", "addresses"],
    queryFn: async () => {
      const res = await fetch("/api/account/addresses", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erreur de chargement des adresses.");
      return res.json();
    },
  });

  const form = useForm<AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: "Domicile",
      fullName: "",
      phone: "",
      country: "",
      city: "",
      district: "",
      street: "",
      postalCode: "",
      notes: "",
      isDefault: false,
    },
  });
  const selectedCountry = useWatch({
    control: form.control,
    name: "country",
  });

  async function onCreate(values: AddressInput) {
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(values),
    });
    const body = await res.json();
    if (!res.ok) {
      toast.error(body?.error?.message ?? "Impossible d'ajouter l'adresse.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["account", "addresses"] });
    form.reset();
    setOpen(false);
    toast.success("Adresse ajoutée.");
  }

  async function handleSetDefault(addr: AddressItem) {
    const res = await fetch(`/api/account/addresses/${addr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...addr, isDefault: true }),
    });
    if (!res.ok) {
      toast.error("Impossible de définir l'adresse par défaut.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["account", "addresses"] });
    toast.success("Adresse par défaut mise à jour.");
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/account/addresses/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      toast.error("Impossible de supprimer l'adresse.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["account", "addresses"] });
    toast.success("Adresse supprimée.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Adresses de livraison</h2>
          <p className="text-sm text-muted-foreground">
            Enregistrez vos adresses pour accélérer vos commandes.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Nouvelle adresse
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajouter une adresse</DialogTitle>
            </DialogHeader>
            <form onSubmit={form.handleSubmit(onCreate)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="label">Libellé</Label>
                  <Input id="label" {...form.register("label")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Destinataire</Label>
                  <Input id="fullName" {...form.register("fullName")} />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Téléphone</Label>
                  <Controller
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <PhoneInput
                        id="phone"
                        name={field.name}
                        value={field.value ?? ""}
                        countryCode={selectedCountry}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    )}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="country">Pays (Union européenne)</Label>
                  <select
                    id="country"
                    {...form.register("country")}
                    className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                  >
                    <option value=""></option>
                    {EU_COUNTRIES.map((country) => (
                      <option key={country.code} value={country.code}>
                        {country.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="postalCode">Code postal</Label>
                  <Input id="postalCode" {...form.register("postalCode")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city">Ville</Label>
                  <Input id="city" {...form.register("city")} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="district">Complément d&apos;adresse</Label>
                <Input id="district" {...form.register("district")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="street">Adresse / Rue</Label>
                <Input id="street" {...form.register("street")} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  {...form.register("isDefault")}
                  className="h-4 w-4 rounded border-input"
                />
                Définir comme adresse par défaut
              </label>
              <Button
                type="submit"
                className="w-full"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? "Ajout..." : "Enregistrer"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : data?.addresses.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <MapPin className="h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">Aucune adresse enregistrée</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ajoutez votre première adresse de livraison pour commander plus
              rapidement.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data?.addresses.map((addr) => (
            <Card key={addr.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-base">{addr.label}</CardTitle>
                {addr.isDefault && <Badge variant="secondary">Par défaut</Badge>}
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">{addr.fullName}</p>
                <p>{addr.street}</p>
                <p>
                  {addr.postalCode ? `${addr.postalCode} ` : ""}
                  {addr.city}
                  {addr.district ? ` (${addr.district})` : ""},{" "}
                  {getEuCountryName(addr.country)}
                </p>
                <p>{addr.phone}</p>
                <div className="flex items-center gap-2 pt-3">
                  {!addr.isDefault && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSetDefault(addr)}
                    >
                      Définir par défaut
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(addr.id)}
                    aria-label="Supprimer l'adresse"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
