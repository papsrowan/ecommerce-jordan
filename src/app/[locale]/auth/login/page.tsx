"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  useRouter as useNextRouter,
  useSearchParams,
} from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter as useIntlRouter } from "@/i18n/navigation";
import { LOCALES } from "@/i18n/routing";
import { loginSchema, type LoginInput } from "@/modules/auth/auth.schemas";

const LOCALE_PATH_REGEX = new RegExp(`^/(${LOCALES.join("|")})(/|$)`);

function LoginForm() {
  const t = useTranslations("auth");
  const intlRouter = useIntlRouter();
  const nextRouter = useNextRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const nextUrl = searchParams.get("next") || "/account";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(values),
    });

    const data = await res.json();
    if (!res.ok) {
      const msg = data?.error?.message ?? t("loginError");
      setServerError(msg);
      toast.error(msg);
      return;
    }

    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    await queryClient.invalidateQueries({ queryKey: ["cart"] });
    toast.success(t("loginSuccess"));

    const safeNext =
      nextUrl.startsWith("/") && !nextUrl.startsWith("//")
        ? nextUrl
        : "/account";

    if (
      safeNext === "/admin" ||
      safeNext.startsWith("/admin/") ||
      LOCALE_PATH_REGEX.test(safeNext)
    ) {
      nextRouter.push(safeNext);
      nextRouter.refresh();
    } else {
      intlRouter.push(safeNext);
      intlRouter.refresh();
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">{t("loginTitle")}</CardTitle>
        <CardDescription>{t("loginSub")}</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">{t("email")}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">{t("password")}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-4">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? t("loggingIn") : t("loginBtn")}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {t("noAccount")}{" "}
            <Link
              href="/auth/register"
              className="font-medium text-foreground underline underline-offset-4"
            >
              {t("createAccount")}
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense
          fallback={
            <div className="h-96 w-full max-w-md animate-pulse rounded-xl bg-muted" />
          }
        >
          <LoginForm />
        </Suspense>
      </main>
      <StoreFooter />
    </div>
  );
}
