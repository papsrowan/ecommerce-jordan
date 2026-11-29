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

    // Stripe attend les montants en sous-unités pour les devises à décimales (ex: centimes pour EUR/USD),
    // mais pour le XAF (zéro-décimale), le montant est direct.
    const isZeroDecimal = ["XAF", "XOF", "JPY"].includes(
      params.currency.toUpperCase(),
    );
    const stripeAmount = isZeroDecimal
      ? Math.round(params.amount)
      : Math.round(params.amount * 100);

    const bodyParams = new URLSearchParams({
      amount: String(stripeAmount),
      currency: params.currency.toLowerCase(),
      "metadata[orderId]": params.orderId,
      "metadata[orderNumber]": params.orderNumber,
      receipt_email: params.customerEmail,
      description: `Commande ${params.orderNumber} - Jordan Store`,
      "automatic_payment_methods[enabled]": "true",
    });

    const response = await fetch("https://api.stripe.com/v1/payment_intents", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: bodyParams.toString(),
    });

    const data = (await response.json()) as {
      id?: string;
      client_secret?: string;
      error?: { message: string };
    };

    if (!response.ok || !data.id) {
      throw AppError.badRequest(
        `Erreur Stripe: ${data?.error?.message ?? "Impossible d'initier le paiement"}`,
      );
    }

    return {
      providerRef: data.id,
      clientSecret: data.client_secret,
      rawResponse: data as Record<string, unknown>,
    };
  }

  async verify(providerRef: string): Promise<VerifyPaymentResult> {
    const secretKey = this.getSecretKey();

    const response = await fetch(
      `https://api.stripe.com/v1/payment_intents/${providerRef}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      },
    );

    const data = (await response.json()) as {
      id: string;
      status: string;
      amount_received: number;
      currency: string;
      created: number;
      last_payment_error?: { message: string };
    };

    if (!response.ok) {
      return {
        status: PaymentStatus.FAILED,
        providerRef,
        amountPaid: 0,
        currency: "XAF",
        failureReason: data.last_payment_error?.message ?? "Paiement introuvable",
      };
    }

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (data.status === "succeeded") {
      status = PaymentStatus.SUCCEEDED;
    } else if (
      data.status === "canceled" ||
      data.status === "requires_payment_method"
    ) {
      status = data.status === "canceled" ? PaymentStatus.CANCELLED : PaymentStatus.FAILED;
    }

    const isZeroDecimal = ["XAF", "XOF", "JPY"].includes(
      data.currency.toUpperCase(),
    );
    const amountPaid = isZeroDecimal
      ? data.amount_received
      : data.amount_received / 100;

    return {
      status,
      providerRef: data.id,
      amountPaid,
      currency: data.currency.toUpperCase(),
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
        };
      };
    };

    const paymentIntent = event.data?.object;
    const orderId = paymentIntent?.metadata?.orderId ?? null;
    const providerRef = paymentIntent?.id ?? null;

    let status: PaymentStatus | undefined;
    if (event.type === "payment_intent.succeeded") {
      status = PaymentStatus.SUCCEEDED;
    } else if (event.type === "payment_intent.payment_failed") {
      status = PaymentStatus.FAILED;
    } else if (event.type === "payment_intent.canceled") {
      status = PaymentStatus.CANCELLED;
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
