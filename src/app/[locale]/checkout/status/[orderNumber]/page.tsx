import { Suspense } from "react";
import { PaymentStatus } from "@prisma/client";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Landmark,
  Lock,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PaymentReceiptUploader } from "@/components/checkout/payment-receipt-uploader";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { normalizeLocale } from "@/i18n/routing";
import { DEFAULT_WISE_PAYMENT_URL } from "@/lib/constants/payment";
import { prisma } from "@/lib/db/prisma";
import { localizeProduct } from "@/lib/i18n/localize";
import { formatMoney } from "@/lib/utils";
import { getSessionUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string; orderNumber: string }>;
}

export default async function CheckoutStatusPage({ params }: Props) {
  const { locale: rawLocale, orderNumber } = await params;
  const locale = normalizeLocale(rawLocale);
  setRequestLocale(locale);

  const [t, tCheckout, user, order] = await Promise.all([
    getTranslations({ locale, namespace: "paymentWise" }),
    getTranslations({ locale, namespace: "checkout" }),
    getSessionUser(),
    prisma.order.findUnique({
      where: { orderNumber },
      include: {
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
        shipment: { include: { shippingMethod: true } },
        items: {
          include: {
            variant: {
              select: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    subtitle: true,
                    description: true,
                    translations: true,
                    slug: true,
                    paymentUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const isStaff =
    user &&
    (user.roleCode === "SUPER_ADMIN" ||
      user.roleCode === "ADMIN" ||
      user.roleCode === "MANAGER");

  const canViewOrder =
    Boolean(order) &&
    Boolean(user) &&
    (order!.userId === user!.id || Boolean(isStaff));

  const visibleOrder = canViewOrder ? order : null;
  const latestPayment = visibleOrder?.payments[0] ?? null;
  const isPaid = visibleOrder?.paymentStatus === PaymentStatus.SUCCEEDED;
  const hasReceipt = Boolean(latestPayment?.receiptUrl);
  const amountFormatted = visibleOrder
    ? formatMoney(visibleOrder.totalAmount, visibleOrder.currency)
    : "";

  const productPaymentLinks = (visibleOrder?.items ?? []).map((item) => {
    const localizedName = item.variant?.product
      ? localizeProduct(item.variant.product, locale).name
      : item.productName;
    return {
      id: item.id,
      productName: localizedName,
      variantName: item.variantName,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      paymentUrl:
        item.variant?.product?.paymentUrl?.trim() || DEFAULT_WISE_PAYMENT_URL,
    };
  });

  const uniquePaymentUrls = Array.from(
    new Set(productPaymentLinks.map((item) => item.paymentUrl)),
  );
  const singlePaymentLink =
    uniquePaymentUrls.length === 1
      ? uniquePaymentUrls[0]
      : DEFAULT_WISE_PAYMENT_URL;

  const shippingMethod = visibleOrder?.shipment?.shippingMethod;
  const shippingDisplayName =
    !shippingMethod || shippingMethod.code === "LIVRAISON_EXPRESS_PRO"
      ? tCheckout("expressProName")
      : shippingMethod.name;

  return (
    <div className="flex min-h-screen flex-col bg-secondary/20">
      <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <div className="text-center">
          {isPaid || !visibleOrder ? (
            <>
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 mb-5">
                <CheckCircle2 className="h-10 w-10" />
              </div>

              <Badge
                variant="outline"
                className="mb-3 border-emerald-500 text-emerald-700 text-xs tracking-wide uppercase"
              >
                {isPaid ? t("confirmedBadge") : t("registeredBadge")}
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {t("confirmedTitle")}
              </h1>

              <p className="mt-3 text-base text-muted-foreground max-w-xl mx-auto">
                {isPaid ? t("confirmedDesc") : t("registeredDesc")}
              </p>
            </>
          ) : hasReceipt ? (
            <>
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 mb-5">
                <ShieldCheck className="h-10 w-10" />
              </div>

              <Badge
                variant="outline"
                className="mb-3 border-emerald-500 text-emerald-700 text-xs tracking-wide uppercase"
              >
                {t("receiptBadge")}
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {t("receiptTitle")}
              </h1>

              <p className="mt-3 text-base text-muted-foreground max-w-xl mx-auto">
                {t("receiptDesc")}
              </p>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary mb-5">
                <Landmark className="h-10 w-10" />
              </div>

              <Badge
                variant="outline"
                className="mb-3 border-emerald-600 text-emerald-700 text-xs tracking-wide uppercase"
              >
                {t("pendingBadge")}
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {t("pendingTitle")}
              </h1>

              <p className="mt-3 text-base text-muted-foreground max-w-xl mx-auto">
                {t("pendingDesc", { orderNumber })}
              </p>
            </>
          )}
        </div>

        {/* Trust Bar */}
        <div className="mt-8 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3.5">
            <Lock className="h-4 w-4 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold text-foreground">{t("wiseRegulated")}</p>
              <p className="text-2xs text-muted-foreground">
                {t("wiseRegulatedSub")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3.5">
            <PackageCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold text-foreground">{t("itemsReserved")}</p>
              <p className="text-2xs text-muted-foreground">
                {t("itemsReservedSub")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3.5">
            <Truck className="h-4 w-4 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold text-foreground">{t("expressFree")}</p>
              <p className="text-2xs text-muted-foreground">
                {t("expressFreeSub")}
              </p>
            </div>
          </div>
        </div>

        {/* Wise Payment + Receipt Steps */}
        {visibleOrder && !isPaid && (
          <div className="mt-6 space-y-6">
            <Card className="border-emerald-600/30 shadow-xs">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground text-background font-bold text-sm">
                    1
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      {t("step1Title")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("step1Desc", { orderNumber })}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-secondary/40 border border-border p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs text-muted-foreground block">
                      {t("totalAmount")}
                    </span>
                    <span className="text-2xl font-extrabold text-foreground">
                      {amountFormatted}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground block">
                      {t("orderRef")}
                    </span>
                    <span className="font-mono font-bold text-sm text-foreground">
                      {orderNumber}
                    </span>
                  </div>
                </div>

                {uniquePaymentUrls.length <= 1 ? (
                  <Button
                    asChild
                    size="lg"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
                  >
                    <a
                      href={singlePaymentLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Lock className="mr-2 h-4 w-4" />
                      {t("payViaWiseBtn", { amount: amountFormatted })}
                      <ExternalLink className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t("multiProductNote")}
                    </p>
                    {productPaymentLinks.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-foreground truncate">
                            {item.quantity}× {item.productName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.variantName} —{" "}
                            <span className="font-semibold text-foreground">
                              {formatMoney(item.lineTotal, visibleOrder.currency)}
                            </span>
                          </div>
                        </div>
                        <Button
                          asChild
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                        >
                          <a
                            href={item.paymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {t("payLineViaWise", {
                              amount: formatMoney(
                                item.lineTotal,
                                visibleOrder.currency,
                              ),
                            })}
                            <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                          </a>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground text-background font-bold text-sm">
                    2
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      {t("step2Title")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("step2Desc")}
                    </p>
                  </div>
                </div>

                <PaymentReceiptUploader
                  orderId={visibleOrder.id}
                  initialReceiptUrl={latestPayment?.receiptUrl ?? null}
                  initialUploadedAt={
                    latestPayment?.receiptUploadedAt?.toISOString() ?? null
                  }
                />
              </CardContent>
            </Card>
          </div>
        )}

        {/* Order Summary */}
        <Card className="mt-6 text-left border-border/80 bg-card">
          <CardContent className="p-6 space-y-3.5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-sm text-muted-foreground">
                {t("orderNumber")}
              </span>
              <span className="font-mono font-bold text-sm text-foreground">
                {orderNumber}
              </span>
            </div>

            {visibleOrder && (
              <>
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <span className="text-sm text-muted-foreground">
                    {t("delivery")}
                  </span>
                  <span className="text-sm font-medium text-emerald-700">
                    {shippingDisplayName} — {tCheckout("free")}
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-border pb-3">
                  <span className="text-sm text-muted-foreground">
                    {t("paymentMethod")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Landmark className="h-4 w-4 text-emerald-600" />
                    {t("paymentMethodValue")}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    {t("paymentStatus")}
                  </span>
                  {isPaid ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-500 text-emerald-600"
                    >
                      {t("statusPaid")}
                    </Badge>
                  ) : hasReceipt ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-500 text-emerald-700"
                    >
                      <Clock className="mr-1 h-3 w-3" />
                      {t("statusVerifying")}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-amber-500 text-amber-600"
                    >
                      {t("statusPending")}
                    </Badge>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button asChild size="lg" variant="default" className="w-full sm:w-auto">
            <Link
              href={
                visibleOrder
                  ? `/account/orders/${visibleOrder.id}`
                  : "/account/orders"
              }
            >
              {t("trackOrder")}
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
              {t("continueShopping")}
            </Link>
          </Button>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
