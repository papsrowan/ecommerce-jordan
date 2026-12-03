"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Save, Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/ui/phone-input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

interface StoreSettingData {
  id: string;
  storeName: string;
  storeTagline: string | null;
  contactEmail: string;
  contactPhone: string | null;
  currency: string;
  freeShippingThreshold: number | null;
  heroTitle: string;
  heroSubtitle: string;
  heroBannerUrl: string | null;
  promoBannerText: string | null;
  promoBannerActive: boolean;
}

function SettingsForm({ settings }: { settings: StoreSettingData }) {
  const queryClient = useQueryClient();

  const [storeName, setStoreName] = useState(settings.storeName);
  const [storeTagline, setStoreTagline] = useState(settings.storeTagline ?? "");
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [contactPhone, setContactPhone] = useState(settings.contactPhone ?? "");
  const [currency, setCurrency] = useState(settings.currency);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(
    settings.freeShippingThreshold ?? 500,
  );
  const [heroTitle, setHeroTitle] = useState(settings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(settings.heroSubtitle);
  const [promoBannerText, setPromoBannerText] = useState(
    settings.promoBannerText ?? "",
  );

  const updateSettingsMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        storeName,
        storeTagline: storeTagline || null,
        contactEmail,
        contactPhone: contactPhone || null,
        currency,
        freeShippingThreshold,
        heroTitle,
        heroSubtitle,
        promoBannerText: promoBannerText || null,
        promoBannerActive: true,
      };

      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Erreur mise à jour");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      toast.success("Paramètres de la boutique mis à jour avec succès");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Identité & Contact
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="sName">Nom de la boutique</Label>
              <Input
                id="sName"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="sTag">Slogan commercial</Label>
              <Input
                id="sTag"
                value={storeTagline}
                onChange={(e) => setStoreTagline(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="sEmail">Email de contact</Label>
              <Input
                id="sEmail"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="sPhone">Téléphone assistance</Label>
              <PhoneInput
                id="sPhone"
                value={contactPhone}
                onChange={setContactPhone}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="sCurr">Devise principale</Label>
              <Input
                id="sCurr"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="mt-1 font-mono uppercase"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">
            Expédition & Livraison
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="sFree">
              Seuil de livraison offerte ({currency})
            </Label>
            <Input
              id="sFree"
              type="number"
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(Number(e.target.value))}
              className="mt-1 max-w-xs"
            />
            <p className="text-2xs text-muted-foreground mt-1">
              Les paniers dont le montant atteint ce chiffre bénéficieront automatiquement de la gratuité sur les livraisons standard.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">
            Bannières d&apos;accueil & Promotionnelles
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="hTitle">Titre principal (Hero Header)</Label>
            <Input
              id="hTitle"
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="hSub">Sous-titre d&apos;accroche (Hero Subtitle)</Label>
            <Textarea
              id="hSub"
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="mt-1"
              rows={2}
            />
          </div>

          <div>
            <Label htmlFor="pBanner">Texte du bandeau promo défilant</Label>
            <Input
              id="pBanner"
              value={promoBannerText}
              onChange={(e) => setPromoBannerText(e.target.value)}
              className="mt-1"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          size="lg"
          onClick={() => updateSettingsMutation.mutate()}
          disabled={updateSettingsMutation.isPending}
        >
          <Save className="mr-2 h-4 w-4" />
          {updateSettingsMutation.isPending ? "Enregistrement..." : "Enregistrer les modifications"}
        </Button>
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const { data, isLoading } = useQuery<{ settings: StoreSettingData }>({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const res = await fetch("/api/admin/settings", { credentials: "include" });
      if (!res.ok) throw new Error("Erreur chargement paramètres");
      return res.json();
    },
  });

  if (isLoading || !data?.settings) {
    return (
      <div className="space-y-6 max-w-4xl">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Paramètres Généraux de la Boutique
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Identité commerciale, textes d&apos;accroche promotionnels et règles de livraison.
        </p>
      </div>

      <SettingsForm key={data.settings.id} settings={data.settings} />
    </div>
  );
}
