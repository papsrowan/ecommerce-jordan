import { PaymentProvider, PaymentStatus } from "@prisma/client";
import type {
  InitiatePaymentParams,
  InitiatePaymentResult,
  PaymentAdapter,
  VerifyPaymentResult,
  WebhookResult,
} from "../payment.types";

export class CashOnDeliveryAdapter implements PaymentAdapter {
  readonly provider: PaymentProvider = PaymentProvider.CASH_ON_DELIVERY;

  async initiate(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    return {
      providerRef: `COD-${params.orderNumber}`,
      instructions:
        "Le montant de la commande sera collecté en espèces ou Mobile Money directement à la livraison.",
    };
  }

  async verify(providerRef: string): Promise<VerifyPaymentResult> {
    return {
      status: PaymentStatus.PENDING,
      providerRef,
      amountPaid: 0,
      currency: "XAF",
    };
  }

  async handleWebhook(): Promise<WebhookResult> {
    return { handled: false };
  }
}
