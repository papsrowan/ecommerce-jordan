import { createHmac, timingSafeEqual } from "node:crypto";
import { PaymentProvider, PaymentStatus } from "@prisma/client";
import { getServerEnv } from "@/lib/env";
import { AppError } from "@/lib/errors/app-error";
import type {
  InitiatePaymentParams,
  InitiatePaymentResult,
  PaymentAdapter,
  VerifyPaymentResult,
  WebhookResult,
} from "../payment.types";

export class StripeAdapter implements PaymentAdapter {
  readonly provider: PaymentProvider = PaymentProvider.CARD;

  private getSecretKey(): string {
    const key = process.env.STRIPE_SECRET_KEY || getServerEnv().STRIPE_SECRET_KEY;
    if (!key) {
      throw AppError.internal(
        "Clé secrète Stripe non configurée sur le serveur.",
      );
    }
    return key;
  }

  private getWebhookSecret(): string {
    const secret =
      process.env.STRIPE_WEBHOOK_SECRET || getServerEnv().STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      throw AppError.internal(
        "Clé secrète de webhook Stripe non configurée sur le serveur.",
      );
    }
    return secret;
  }

  async initiate(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    const secretKey = this.getSecretKey();

    // Stripe attend les montants en centimes pour l'EUR
    const isZeroDecimal = ["XAF", "XOF", "JPY"].includes(
      params.currency.toUpperCase(),
    );
    const stripeAmount = isZeroDecimal
      ? Math.round(params.amount)
      : Math.round(params.amount * 100);

    const appUrl = (
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://148.230.113.252"
    ).replace(/\/$/, "");

    const successUrl =
      params.returnUrl ??
      `${appUrl}/checkout/status/${params.orderNumber}?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl =
      params.cancelUrl ??
      `${appUrl}/checkout/status/${params.orderNumber}?canceled=true`;

    const bodyParams = new URLSearchParams({
      mode: "payment",
      "payment_method_types[0]": "card",
      "line_items[0][price_data][currency]": params.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(stripeAmount),
      "line_items[0][price_data][product_data][name]": `Commande ${params.orderNumber} — Destockage Pro`,
      "line_items[0][quantity]": "1",
      customer_email: params.customerEmail,
      "metadata[orderId]": params.orderId,
      "metadata[orderNumber]": params.orderNumber,
      "payment_intent_data[metadata][orderId]": params.orderId,
      "payment_intent_data[metadata][orderNumber]": params.orderNumber,
      success_url: successUrl,
      cancel_url: cancelUrl,
    });

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: bodyParams.toString(),
    });

    const data = (await response.json()) as {
      id?: string;
      url?: string;
      error?: { message: string };
    };

    if (!response.ok || !data.id) {
      throw AppError.badRequest(
        `Erreur Stripe: ${data?.error?.message ?? "Impossible d'initier la session de paiement"}`,
      );
    }

    return {
      providerRef: data.id,
      checkoutUrl: data.url,
      rawResponse: data as Record<string, unknown>,
    };
  }

  async verify(providerRef: string): Promise<VerifyPaymentResult> {
    const secretKey = this.getSecretKey();

    const isCheckoutSession = providerRef.startsWith("cs_");
    const endpoint = isCheckoutSession
      ? `https://api.stripe.com/v1/checkout/sessions/${providerRef}`
      : `https://api.stripe.com/v1/payment_intents/${providerRef}`;

    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });

    const data = (await response.json()) as {
      id: string;
      status: string;
      payment_status?: string;
      amount_total?: number;
      amount_received?: number;
      currency?: string;
      created?: number;
      last_payment_error?: { message: string };
    };

    if (!response.ok) {
      return {
        status: PaymentStatus.FAILED,
        providerRef,
        amountPaid: 0,
        currency: "EUR",
        failureReason: data.last_payment_error?.message ?? "Paiement introuvable",
      };
    }

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (isCheckoutSession) {
      if (data.payment_status === "paid") {
        status = PaymentStatus.SUCCEEDED;
      } else if (data.status === "expired") {
        status = PaymentStatus.CANCELLED;
      }
    } else {
      if (data.status === "succeeded") {
        status = PaymentStatus.SUCCEEDED;
      } else if (
        data.status === "canceled" ||
        data.status === "requires_payment_method"
      ) {
        status = data.status === "canceled" ? PaymentStatus.CANCELLED : PaymentStatus.FAILED;
      }
    }

    const rawAmount = isCheckoutSession
      ? data.amount_total ?? 0
      : data.amount_received ?? 0;
    const currency = (data.currency ?? "EUR").toUpperCase();
    const isZeroDecimal = ["XAF", "XOF", "JPY"].includes(currency);
    const amountPaid = isZeroDecimal ? rawAmount : rawAmount / 100;

    return {
      status,
      providerRef: data.id,
      amountPaid,
      currency,
      paidAt: data.created ? new Date(data.created * 1000) : null,
      failureReason: data.last_payment_error?.message ?? null,
      rawResponse: data as Record<string, unknown>,
    };
  }

  async handleWebhook(
    rawBody: string,
    headers: Headers,
  ): Promise<WebhookResult> {
    const sigHeader = headers.get("stripe-signature");
    if (!sigHeader) {
      throw AppError.badRequest("En-tête stripe-signature manquant.");
    }

    const webhookSecret = this.getWebhookSecret();
    const parts = sigHeader.split(",").reduce<Record<string, string>>((acc, item) => {
      const [k, v] = item.trim().split("=");
      if (k && v) acc[k] = v;
      return acc;
    }, {});

    const timestamp = parts["t"];
    const expectedSig = parts["v1"];

    if (!timestamp || !expectedSig) {
      throw AppError.badRequest("Signature Stripe malformée.");
    }

    // Vérification HMAC SHA-256
    const payloadToSign = `${timestamp}.${rawBody}`;
    const hmac = createHmac("sha256", webhookSecret);
    hmac.update(payloadToSign);
    const computedSig = hmac.digest("hex");

    const expectedBuf = Buffer.from(expectedSig);
    const computedBuf = Buffer.from(computedSig);

    if (
      expectedBuf.length !== computedBuf.length ||
      !timingSafeEqual(expectedBuf, computedBuf)
    ) {
      throw AppError.forbidden("Signature Stripe invalide.");
    }

    const event = JSON.parse(rawBody) as {
      type: string;
      data: {
        object: {
          id: string;
          metadata?: { orderId?: string };
          payment_status?: string;
          status?: string;
        };
      };
    };

    const sessionOrIntent = event.data?.object;
    const orderId = sessionOrIntent?.metadata?.orderId ?? null;
    const providerRef = sessionOrIntent?.id ?? null;

    let status: PaymentStatus | undefined;
    if (
      event.type === "checkout.session.completed" ||
      event.type === "payment_intent.succeeded"
    ) {
      status = PaymentStatus.SUCCEEDED;
    } else if (
      event.type === "checkout.session.expired" ||
      event.type === "payment_intent.canceled"
    ) {
      status = PaymentStatus.CANCELLED;
    } else if (event.type === "payment_intent.payment_failed") {
      status = PaymentStatus.FAILED;
    }

    return {
      handled: true,
      orderId,
      providerRef,
      status,
      rawPayload: event as Record<string, unknown>,
    };
  }
}
