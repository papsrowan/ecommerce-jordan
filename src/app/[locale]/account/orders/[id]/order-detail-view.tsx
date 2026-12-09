"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  Landmark,
  MapPin,
  RotateCcw,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentReceiptUploader } from "@/components/checkout/payment-receipt-uploader";
import { Link } from "@/i18n/navigation";
import { LOCALE_META, type AppLocale } from "@/i18n/routing";
import { getEuCountryName } from "@/lib/constants/eu-countries";
import { DEFAULT_WISE_PAYMENT_URL } from "@/lib/constants/payment";
import { formatMoney } from "@/lib/utils";

interface OrderDetailResponse {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    currency: string;
    subtotalAmount: number;
    discountAmount: number;
    shippingAmount: number;
    totalAmount: number;
    notes: string | null;
    createdAt: string;
    shippingAddressSnapshot: {
      fullName: string;
      phone: string;
      street: string;
      city: string;
      district?: string | null;
      country: string;
    };
    items: Array<{
      id: string;
      productName: string;
      variantName: string;
      sku: string;
      imageUrl: string | null;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
      variant?: {
        product?: {
          paymentUrl?: string | null;
        };
      };
    }>;
    payments: Array<{
      id: string;
      provider: string;
      status: string;
      amount: number;
      receiptUrl?: string | null;
      receiptUploadedAt?: string | null;
    }>;
    shipment: {
      id: string;
      status: string;
      carrier: string | null;
      trackingNumber: string | null;
      shippedAt: string | null;
      deliveredAt: string | null;
      shippingMethod: {
        name: string;
      };
    } | null;
    statusHistory: Array<{
      id: string;
      toStatus: string;
      note: string | null;
      createdAt: string;
    }>;
  };
}

export function OrderDetailView() {
  const t = useTranslations("account");
  const tPay = useTranslations("paymentWise");
  const locale = useLocale() as AppLocale;
  const params = useParams();
  const queryClient = useQueryClient();
  const id = params?.id as string;

  const [cancelReason, setCancelReason] = useState("");
  const [isCancelOpen, setIsCancelOpen] = useState(false);

  const statusOrder = [
    { key: "PENDING_PAYMENT", label: t("stepPlaced") },
    { key: "CONFIRMED", label: t("stepConfirmed") },
    { key: "PROCESSING", label: t("stepPreparing") },
    { key: "SHIPPED", label: t("stepShipped") },
    { key: "DELIVERED", label: t("stepDelivered") },
  ];

  function getStatusLabel(status: string) {
    switch (status) {
      case "PENDING_PAYMENT":
        return t("statusPending");
      case "CONFIRMED":
        return t("statusConfirmed");
      case "PROCESSING":
        return t("statusProcessing");
      case "SHIPPED":
        return t("statusShipped");
      case "DELIVERED":
        return t("statusDelivered");
      case "CANCELLED":
        return t("statusCancelled");
      default:
        return status;
    }
  }

  const { data, isLoading, isError } = useQuery<OrderDetailResponse>({
    queryKey: ["order", id],
    queryFn: async () => {
      const res = await fetch(`/api/orders/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Order load error");
      return res.json();
    },
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/orders/${id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason: cancelReason }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Cancel error");
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order", id] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      setIsCancelOpen(false);
      toast.success(t("orderCancelled"));
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  if (isError || !data?.order) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center text-destructive">
        {t("noOrders")}
        <div className="mt-4">
          <Button asChild variant="outline" size="sm">
            <Link href="/account/orders">{t("backToOrders")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const order = data.order;
  const isCancellable =
    order.status === "PENDING_PAYMENT" || order.status === "CONFIRMED";

  const currentStepIdx = statusOrder.findIndex((s) => s.key === order.status);
  const isCancelled = order.status === "CANCELLED";

  const createdDateStr = new Date(order.createdAt).toLocaleDateString(
    LOCALE_META[locale].intlTag,
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/account/orders"
            className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground mb-2"
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            {t("backToOrders")}
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground font-mono">
              {order.orderNumber}
            </h1>
            {isCancelled ? (
              <Badge variant="destructive">{t("statusCancelled")}</Badge>
            ) : (
              <Badge variant="secondary" className="border">
                {getStatusLabel(order.status)}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {t("orderedAt", { date: createdDateStr })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {order.status === "PENDING_PAYMENT" &&
            order.paymentStatus !== "SUCCEEDED" && (
              <Button
                asChild
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Link href={`/checkout/status/${order.orderNumber}`}>
                  <Landmark className="mr-1.5 h-3.5 w-3.5" />
                  {t("finalizeWise")}
                </Link>
              </Button>
            )}

          {isCancellable && (
            <Dialog open={isCancelOpen} onOpenChange={setIsCancelOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {t("cancelOrder")}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t("cancelTitle")}</DialogTitle>
                  <DialogDescription>{t("cancelDesc")}</DialogDescription>
                </DialogHeader>
                <div className="space-y-1.5 py-2">
                  <Label htmlFor="cancelReason">{t("cancelReasonLabel")}</Label>
                  <Input
                    id="cancelReason"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                  />
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setIsCancelOpen(false)}
                  >
                    {t("keepOrder")}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => cancelMutation.mutate()}
                    disabled={cancelMutation.isPending}
                  >
                    {cancelMutation.isPending
                      ? t("cancelling")
                      : t("confirmCancel")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Wise Payment & Receipt */}
      {!isCancelled &&
        (order.status === "PENDING_PAYMENT" ||
          Boolean(order.payments[0]?.receiptUrl)) && (
          <Card className="border-emerald-600/30">
            <CardContent className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-emerald-600" />
                  <div>
                    <h2 className="text-sm font-bold text-foreground">
                      {t("wiseCardTitle")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {order.paymentStatus === "SUCCEEDED"
                        ? t("wiseCardPaid")
                        : t("wiseCardPending")}
                    </p>
                  </div>
                </div>
                {order.paymentStatus !== "SUCCEEDED" && (
                  <Button
                    asChild
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <a
                      href={
                        order.items[0]?.variant?.product?.paymentUrl?.trim() ||
                        DEFAULT_WISE_PAYMENT_URL
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {tPay("payLineViaWise", {
                        amount: formatMoney(order.totalAmount, order.currency),
                      })}
                      <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                    </a>
                  </Button>
                )}
              </div>

              <PaymentReceiptUploader
                orderId={order.id}
                initialReceiptUrl={order.payments[0]?.receiptUrl ?? null}
                initialUploadedAt={order.payments[0]?.receiptUploadedAt ?? null}
                disabled={order.paymentStatus === "SUCCEEDED"}
                onUploaded={() => {
                  void queryClient.invalidateQueries({
                    queryKey: ["order", id],
                  });
                }}
              />
            </CardContent>
          </Card>
        )}

      {/* Timeline */}
      {!isCancelled && (
        <Card>
          <CardContent className="p-6">
            <h2 className="text-sm font-bold text-foreground mb-4">
              {t("progressTitle")}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {statusOrder.map((step, idx) => {
                const isPassed = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                return (
                  <div
                    key={step.key}
                    className={`p-3 rounded-xl border text-center transition ${
                      isCurrent
                        ? "border-foreground bg-foreground text-background font-bold shadow-xs"
                        : isPassed
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium"
                          : "border-border text-muted-foreground opacity-50"
                    }`}
                  >
                    <div className="text-xs">{step.label}</div>
                  </div>
                );
              })}
            </div>

            {order.shipment?.trackingNumber && (
              <div className="mt-4 p-3 rounded-lg bg-secondary/50 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-muted-foreground" />
                  <span>{order.shipment.carrier ?? "Express Pro"}</span>
                </div>
                <div className="font-mono font-bold">
                  {order.shipment.trackingNumber}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Items & Financial Summary */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardContent className="p-6">
            <h2 className="text-base font-bold text-foreground mb-4">
              {t("orderedItems", { count: order.items.length })}
            </h2>
            <div className="divide-y divide-border">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative h-14 w-14 shrink-0 rounded-lg bg-secondary overflow-hidden border border-border">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.productName}
                          fill
                          className="object-cover"
                        />
                      ) : null}
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-foreground">
                        {item.productName}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {item.variantName} • SKU : {item.sku}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {item.quantity} ×{" "}
                        {formatMoney(item.unitPrice, order.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="font-bold text-sm text-foreground text-right">
                    {formatMoney(item.lineTotal, order.currency)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardContent className="p-6 space-y-4">
              <h2 className="text-base font-bold text-foreground">
                {t("financialSummary")}
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>{t("subtotal")}</span>
                  <span className="font-medium text-foreground">
                    {formatMoney(order.subtotalAmount, order.currency)}
                  </span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-accent font-medium">
                    <span>{t("discount")}</span>
                    <span>
                      -{formatMoney(order.discountAmount, order.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>{t("shipping")}</span>
                  <span className="font-medium text-foreground">
                    {order.shippingAmount === 0
                      ? t("free")
                      : formatMoney(order.shippingAmount, order.currency)}
                  </span>
                </div>
                <Separator className="my-2" />
                <div className="flex justify-between text-sm font-bold text-foreground">
                  <span>{t("total")}</span>
                  <span>{formatMoney(order.totalAmount, order.currency)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <MapPin className="h-4 w-4 text-foreground" />
                <span>{t("shippingAddress")}</span>
              </div>
              <div className="text-xs text-muted-foreground leading-relaxed">
                <p className="font-semibold text-foreground">
                  {order.shippingAddressSnapshot.fullName}
                </p>
                <p>{order.shippingAddressSnapshot.street}</p>
                <p>
                  {order.shippingAddressSnapshot.city}
                  {order.shippingAddressSnapshot.district &&
                    ` (${order.shippingAddressSnapshot.district})`}
                  ,{" "}
                  {getEuCountryName(
                    order.shippingAddressSnapshot.country,
                    locale,
                  )}
                </p>
                <p className="mt-1 font-mono text-foreground">
                  {order.shippingAddressSnapshot.phone}
                </p>
              </div>

              {order.notes && (
                <div className="pt-2 border-t border-border mt-3 text-2xs text-muted-foreground italic">
                  &quot;{order.notes}&quot;
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
