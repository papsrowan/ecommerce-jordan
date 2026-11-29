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

export class OrangeMoneyAdapter implements PaymentAdapter {
  readonly provider: PaymentProvider = PaymentProvider.ORANGE_MONEY;

  private async getAccessToken(): Promise<string> {
    const env = getServerEnv();
    if (!env.ORANGE_MONEY_CLIENT_ID || !env.ORANGE_MONEY_CLIENT_SECRET) {
      throw AppError.internal(
        "Identifiants Orange Money manquants sur le serveur.",
      );
    }

    const credentials = Buffer.from(
      `${env.ORANGE_MONEY_CLIENT_ID}:${env.ORANGE_MONEY_CLIENT_SECRET}`,
    ).toString("base64");

    const baseUrl = env.ORANGE_MONEY_API_URL.replace(/\/$/, "");
    const response = await fetch(`${baseUrl}/oauth/v3/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });

    const data = (await response.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!response.ok || !data.access_token) {
      throw AppError.badRequest(
        `Erreur authentification Orange Money: ${data.error_description ?? data.error ?? "Échec OAuth2"}`,
      );
    }

    return data.access_token;
  }

  async initiate(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    const env = getServerEnv();
    const token = await this.getAccessToken();
    const baseUrl = env.ORANGE_MONEY_API_URL.replace(/\/$/, "");

    const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const notifUrl = `${appUrl}/api/webhooks/payments/orange-money`;
    const returnUrl =
      params.returnUrl ?? `${appUrl}/checkout/status/${params.orderNumber}`;
    const cancelUrl = params.cancelUrl ?? `${appUrl}/cart`;

    const body = {
      merchant_key: env.ORANGE_MONEY_MERCHANT_KEY,
      currency: "OUV", // Devise Orange Money Cameroun pour XAF
      order_id: params.orderId,
      amount: Math.round(params.amount),
      return_url: returnUrl,
      cancel_url: cancelUrl,
      notif_url: notifUrl,
      lang: "fr",
      reference: params.orderNumber,
    };

    const response = await fetch(
      `${baseUrl}/orange-money-webpay/cm/v1/webpayment`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      },
    );

    const data = (await response.json()) as {
      payment_url?: string;
      pay_token?: string;
      notif_token?: string;
      message?: string;
    };

    if (!response.ok || !data.payment_url) {
      throw AppError.badRequest(
        `Erreur Orange Money: ${data.message ?? "Impossible d'initier le paiement"}`,
      );
    }

    return {
      providerRef: data.pay_token ?? params.orderNumber,
      checkoutUrl: data.payment_url,
      rawResponse: data as Record<string, unknown>,
    };
  }

  async verify(
    providerRef: string,
    orderId?: string,
  ): Promise<VerifyPaymentResult> {
    const env = getServerEnv();
    const token = await this.getAccessToken();
    const baseUrl = env.ORANGE_MONEY_API_URL.replace(/\/$/, "");

    const response = await fetch(
      `${baseUrl}/orange-money-webpay/cm/v1/transactionstatus`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          order_id: orderId,
          pay_token: providerRef,
        }),
      },
    );

    const data = (await response.json()) as {
      status?: string;
      amount?: number;
      txnid?: string;
      message?: string;
    };

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (data.status === "SUCCESS") {
      status = PaymentStatus.SUCCEEDED;
    } else if (data.status === "FAILED") {
      status = PaymentStatus.FAILED;
    } else if (data.status === "EXPIRED") {
      status = PaymentStatus.CANCELLED;
    }

    return {
      status,
      providerRef: data.txnid ?? providerRef,
      amountPaid: data.amount ?? 0,
      currency: "XAF",
      paidAt: status === PaymentStatus.SUCCEEDED ? new Date() : null,
      failureReason: status === PaymentStatus.FAILED ? data.message : null,
      rawResponse: data as Record<string, unknown>,
    };
  }

  async handleWebhook(rawBody: string): Promise<WebhookResult> {
    const payload = JSON.parse(rawBody) as {
      status?: string;
      notif_token?: string;
      txnid?: string;
      order_id?: string;
    };

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (payload.status === "SUCCESS") {
      status = PaymentStatus.SUCCEEDED;
    } else if (payload.status === "FAILED") {
      status = PaymentStatus.FAILED;
    }

    return {
      handled: true,
      orderId: payload.order_id ?? null,
      providerRef: payload.txnid ?? null,
      status,
      rawPayload: payload as Record<string, unknown>,
    };
  }
}
