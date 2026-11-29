import { randomUUID } from "node:crypto";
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

export class MtnMoMoAdapter implements PaymentAdapter {
  readonly provider: PaymentProvider = PaymentProvider.MTN_MOMO;

  private async getAccessToken(): Promise<string> {
    const env = getServerEnv();
    if (
      !env.MTN_MOMO_SUBSCRIPTION_KEY ||
      !env.MTN_MOMO_API_USER ||
      !env.MTN_MOMO_API_KEY
    ) {
      throw AppError.internal(
        "Identifiants MTN MoMo manquants sur le serveur.",
      );
    }

    const credentials = Buffer.from(
      `${env.MTN_MOMO_API_USER}:${env.MTN_MOMO_API_KEY}`,
    ).toString("base64");

    const baseUrl = env.MTN_MOMO_API_URL.replace(/\/$/, "");
    const response = await fetch(`${baseUrl}/collection/token/`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Ocp-Apim-Subscription-Key": env.MTN_MOMO_SUBSCRIPTION_KEY,
        "X-Target-Environment": env.MTN_MOMO_TARGET_ENV,
      },
    });

    const data = (await response.json()) as {
      access_token?: string;
      error?: string;
    };

    if (!response.ok || !data.access_token) {
      throw AppError.badRequest(
        `Erreur authentification MTN MoMo: ${data.error ?? "Échec OAuth2"}`,
      );
    }

    return data.access_token;
  }

  async initiate(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    const env = getServerEnv();
    const token = await this.getAccessToken();
    const referenceId = randomUUID();
    const baseUrl = env.MTN_MOMO_API_URL.replace(/\/$/, "");

    // Nettoyage du numéro de téléphone (format international sans +)
    const phone = (params.customerPhone ?? "").replace(/\D/g, "");
    if (!phone) {
      throw AppError.badRequest(
        "Numéro de téléphone requis pour le paiement MTN Mobile Money.",
      );
    }

    // Devise : en sandbox MTN n'accepte souvent que EUR, en production XAF
    const currency =
      env.MTN_MOMO_TARGET_ENV === "sandbox" ? "EUR" : params.currency;

    const body = {
      amount: String(Math.round(params.amount)),
      currency,
      externalId: params.orderNumber,
      payer: {
        partyIdType: "MSISDN",
        partyId: phone,
      },
      payerMessage: `Paiement ${params.orderNumber} Jordan Store`,
      payeeNote: `Commande ${params.orderNumber}`,
    };

    const response = await fetch(`${baseUrl}/collection/v1_0/requesttopay`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Reference-Id": referenceId,
        "X-Target-Environment": env.MTN_MOMO_TARGET_ENV,
        "Ocp-Apim-Subscription-Key": env.MTN_MOMO_SUBSCRIPTION_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok && response.status !== 202) {
      const errText = await response.text();
      throw AppError.badRequest(
        `Erreur MTN MoMo RequestToPay: ${errText || "Échec de l'initialisation"}`,
      );
    }

    return {
      providerRef: referenceId,
      instructions: `Une notification de paiement de ${params.amount} ${params.currency} a été envoyée sur votre téléphone MTN (${phone}). Veuillez composer votre code secret pour valider.`,
      rawResponse: { referenceId, status: "PENDING" },
    };
  }

  async verify(providerRef: string): Promise<VerifyPaymentResult> {
    const env = getServerEnv();
    const token = await this.getAccessToken();
    const baseUrl = env.MTN_MOMO_API_URL.replace(/\/$/, "");

    const response = await fetch(
      `${baseUrl}/collection/v1_0/requesttopay/${providerRef}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Target-Environment": env.MTN_MOMO_TARGET_ENV,
          "Ocp-Apim-Subscription-Key": env.MTN_MOMO_SUBSCRIPTION_KEY,
        },
      },
    );

    const data = (await response.json()) as {
      financialTransactionId?: string;
      externalId?: string;
      amount?: string;
      currency?: string;
      status?: "SUCCESSFUL" | "FAILED" | "PENDING";
      reason?: string;
    };

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (data.status === "SUCCESSFUL") {
      status = PaymentStatus.SUCCEEDED;
    } else if (data.status === "FAILED") {
      status = PaymentStatus.FAILED;
    }

    return {
      status,
      providerRef: data.financialTransactionId ?? providerRef,
      amountPaid: Number(data.amount ?? 0),
      currency: data.currency ?? "XAF",
      paidAt: status === PaymentStatus.SUCCEEDED ? new Date() : null,
      failureReason: status === PaymentStatus.FAILED ? data.reason : null,
      rawResponse: data as Record<string, unknown>,
    };
  }

  async handleWebhook(rawBody: string): Promise<WebhookResult> {
    const payload = JSON.parse(rawBody) as {
      financialTransactionId?: string;
      externalId?: string;
      status?: string;
    };

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (payload.status === "SUCCESSFUL") {
      status = PaymentStatus.SUCCEEDED;
    } else if (payload.status === "FAILED") {
      status = PaymentStatus.FAILED;
    }

    return {
      handled: true,
      providerRef: payload.financialTransactionId ?? null,
      status,
      rawPayload: payload as Record<string, unknown>,
    };
  }
}
