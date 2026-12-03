"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/ui/phone-input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from "@/modules/auth/auth.schemas";

export default function AccountProfilePage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{
    profile: {
      email: string;
      firstName: string;
      lastName: string;
      phone: string | null;
      role: { name: string };
    };
  }>({
    queryKey: ["account", "profile"],
    queryFn: async () => {
      const res = await fetch("/api/account/profile", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Impossible de charger le profil.");
      return res.json();
    },
  });

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { firstName: "", lastName: "", phone: "" },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  useEffect(() => {
    if (data?.profile) {
      profileForm.reset({
        firstName: data.profile.firstName,
        lastName: data.profile.lastName,
        phone: data.profile.phone ?? "",
      });
    }
  }, [data, profileForm]);

  async function onProfileSubmit(values: UpdateProfileInput) {
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(values),
    });
    const body = await res.json();
    if (!res.ok) {
      toast.error(body?.error?.message ?? "Erreur de mise à jour.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["account", "profile"] });
    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    toast.success("Informations personnelles mises à jour.");
  }

  async function onPasswordSubmit(values: ChangePasswordInput) {
    const res = await fetch("/api/account/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(values),
    });
    const body = await res.json();
    if (!res.ok) {
      toast.error(body?.error?.message ?? "Erreur de modification.");
      return;
    }
    passwordForm.reset();
    toast.success("Mot de passe modifié. Les autres sessions ont été fermées.");
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Informations personnelles</CardTitle>
          <CardDescription>
            Gérez votre identité et vos coordonnées de contact.
          </CardDescription>
        </CardHeader>
        <form onSubmit={profileForm.handleSubmit(onProfileSubmit)}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">Prénom</Label>
                <Input id="firstName" {...profileForm.register("firstName")} />
                {profileForm.formState.errors.firstName && (
                  <p className="text-xs text-destructive">
                    {profileForm.formState.errors.firstName.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Nom</Label>
                <Input id="lastName" {...profileForm.register("lastName")} />
                {profileForm.formState.errors.lastName && (
                  <p className="text-xs text-destructive">
                    {profileForm.formState.errors.lastName.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="email">Adresse e-mail</Label>
                <Input
                  id="email"
                  value={data?.profile.email ?? ""}
                  disabled
                  readOnly
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Téléphone</Label>
                <Controller
                  control={profileForm.control}
                  name="phone"
                  render={({ field }) => (
                    <PhoneInput
                      id="phone"
                      name={field.name}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={profileForm.formState.isSubmitting}
            >
              {profileForm.formState.isSubmitting
                ? "Enregistrement..."
                : "Enregistrer les modifications"}
            </Button>
          </CardContent>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sécurité du compte</CardTitle>
          <CardDescription>
            Modifiez votre mot de passe. Toutes vos autres sessions actives
            seront révoquées.
          </CardDescription>
        </CardHeader>
        <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Mot de passe actuel</Label>
              <Input
                id="currentPassword"
                type="password"
                {...passwordForm.register("currentPassword")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">Nouveau mot de passe</Label>
              <Input
                id="newPassword"
                type="password"
                {...passwordForm.register("newPassword")}
              />
              {passwordForm.formState.errors.newPassword && (
                <p className="text-xs text-destructive">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>
            <Button
              type="submit"
              variant="outline"
              disabled={passwordForm.formState.isSubmitting}
            >
              {passwordForm.formState.isSubmitting
                ? "Mise à jour..."
                : "Mettre à jour le mot de passe"}
            </Button>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
