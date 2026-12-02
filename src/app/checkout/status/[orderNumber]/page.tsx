import { Suspense } from "react";
import Link from "next/link";
import { PaymentStatus } from "@prisma/client";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { prisma } from "@/lib/db/prisma";
import { formatMoney } from "@/lib/utils";
import { getSessionUser } from "@/modules/auth/session";
import { verifyOrderPayment } from "@/modules/payments/payments.service";
import { RetryPaymentButton } from "./retry-payment-button";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ session_id?: string; canceled?: string }>;
}

export default async function CheckoutStatusPage({
  params,
  searchParams,
}: Props) {
  const { orderNumber } = await params;
  const { session_id: sessionId, canceled } = await searchParams;
  const isCanceled = canceled === "true";

  const user = await getSessionUser();
  const isStaff =
    user &&
    (user.roleCode === "SUPER_ADMIN" ||
      user.roleCode === "ADMIN" ||
      user.roleCode === "MANAGER");

  let order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  const canViewOrder =
    Boolean(order) &&
    Boolean(user) &&
    (order!.userId === user!.id || Boolean(isStaff));

  // Vérification automatique auprès de Stripe au retour sur le site
  // (garantit la confirmation immédiate même si le webhook arrive légèrement après ou en HTTP)
  if (
    canViewOrder &&
    order &&
    !isCanceled &&
    order.paymentStatus !== PaymentStatus.SUCCEEDED &&
    (Boolean(sessionId) || order.payments[0]?.providerRef?.startsWith("cs_"))
  ) {
    try {
      await verifyOrderPayment(order.id, isStaff ? undefined : user!.id);
      order = await prisma.order.findUnique({
        where: { orderNumber },
        include: {
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      });
    } catch (error) {
      console.error("[checkout-status] Stripe verify error:", error);
    }
  }

  const visibleOrder = canViewOrder ? order : null;
  const isPaid = visibleOrder?.paymentStatus === PaymentStatus.SUCCEEDED;
  const isPendingOrFailed = Boolean(visibleOrder) && !isPaid;
  const amountFormatted = visibleOrder
    ? formatMoney(visibleOrder.totalAmount, visibleOrder.currency)
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-14 sm:px-6 text-center">
        {isPaid || !visibleOrder ? (
          <>
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 mb-6">
              <CheckCircle2 className="h-10 w-10" />
            </div>

            <Badge
              variant="secondary"
              className="mb-3 text-xs tracking-wide uppercase"
            >
              {isPaid ? "Paiement confirmé" : "Commande enregistrée"}
            </Badge>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Merci pour votre commande !
            </h1>

            <p className="mt-3 text-base text-muted-foreground">
              {isPaid
                ? "Votre paiement par carte bancaire a bien été validé et votre commande est transmise à notre équipe logistique."
                : "Votre commande a bien été enregistrée. Consultez votre espace client pour suivre son statut."}
            </p>
          </>
        ) : isCanceled ? (
          <>
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 mb-6">
              <AlertCircle className="h-10 w-10" />
            </div>

            <Badge
              variant="outline"
              className="mb-3 border-amber-500 text-amber-600 text-xs tracking-wide uppercase"
            >
              Paiement annulé
            </Badge>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Votre règlement n&apos;a pas été finalisé
            </h1>

            <p className="mt-3 text-base text-muted-foreground">
              Aucun débit n&apos;a été effectué sur votre carte bancaire. Votre
              commande reste réservée : vous pouvez relancer le paiement sécurisé
              Stripe ci-dessous.
            </p>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 mb-6">
              <Clock className="h-10 w-10" />
            </div>

            <Badge
              variant="outline"
              className="mb-3 border-amber-500 text-amber-600 text-xs tracking-wide uppercase"
            >
              Paiement en attente
            </Badge>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Finalisez votre paiement par carte
            </h1>

            <p className="mt-3 text-base text-muted-foreground">
              Votre commande a été enregistrée mais le paiement Stripe est
              toujours en attente de confirmation.
            </p>
          </>
        )}

        <Card className="mt-8 text-left border-border/80 bg-card/60 backdrop-blur-xs">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <span className="text-sm text-muted-foreground">
                Numéro de commande
              </span>
              <span className="font-mono font-bold text-base text-foreground">
                {orderNumber}
              </span>
            </div>

            {visibleOrder && (
              <>
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <span className="text-sm text-muted-foreground">
                    Montant total
                  </span>
                  <span className="font-bold text-base text-foreground">
                    {amountFormatted}
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-border pb-4">
                  <span className="text-sm text-muted-foreground">
                    Moyen de paiement
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <CreditCard className="h-4 w-4 text-primary" />
                    Carte bancaire (Stripe)
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-border pb-4">
                  <span className="text-sm text-muted-foreground">
                    Statut du paiement
                  </span>
                  {isPaid ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-500 text-emerald-600"
                    >
                      Payée & Confirmée
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-amber-500 text-amber-600"
                    >
                      {isCanceled ? "Annulé" : "En attente de règlement"}
                    </Badge>
                  )}
                </div>
              </>
            )}

            <div className="space-y-2 text-xs text-muted-foreground leading-relaxed">
              <p className="flex items-start gap-2">
                <PackageCheck className="h-4 w-4 text-foreground shrink-0 mt-0.5" />
                <span>
                  {isPaid
                    ? "Vos articles sont confirmés dans notre inventaire sécurisé. Vous recevrez les mises à jour d'expédition sur votre compte Destockage Pro."
                    : "Vos articles sont temporairement réservés. Finalisez votre paiement sécurisé par carte pour déclencher la préparation de votre colis."}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          {isPendingOrFailed && visibleOrder && (
            <RetryPaymentButton
              orderId={visibleOrder.id}
              amountLabel={amountFormatted ?? undefined}
              className="w-full sm:w-auto font-bold"
            />
          )}

          <Button
            asChild
            size="lg"
            variant={isPendingOrFailed ? "outline" : "default"}
            className="w-full sm:w-auto"
          >
            <Link
              href={
                visibleOrder
                  ? `/account/orders/${visibleOrder.id}`
                  : "/account/orders"
              }
            >
              Voir ma commande
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            size="lg"
            className="w-full sm:w-auto"
          >
            <Link href="/products">
              <ShoppingBag className="mr-2 h-4 w-4" />
              Continuer mes achats
            </Link>
          </Button>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
