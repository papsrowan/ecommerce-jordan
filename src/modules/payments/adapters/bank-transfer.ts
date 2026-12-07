import { PaymentProvider, PaymentStatus } from "@prisma/client";
import { DEFAULT_WISE_PAYMENT_URL } from "@/lib/constants/payment";
import type {
  InitiatePaymentParams,
  InitiatePaymentResult,
  PaymentAdapter,
  VerifyPaymentResult,
  WebhookResult,
} from "../payment.types";

export class BankTransferAdapter implements PaymentAdapter {
  readonly provider: PaymentProvider = PaymentProvider.BANK_TRANSFER;

  async initiate(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    return {
      providerRef: `WISE-${params.orderNumber}`,
      checkoutUrl: DEFAULT_WISE_PAYMENT_URL,
      instructions:
        "Effectuez votre virement sécurisé via le lien Wise correspondant puis téléversez la photo de votre bordereau de paiement.",
    };
  }

  async verify(providerRef: string): Promise<VerifyPaymentResult> {
    return {
      status: PaymentStatus.INITIATED,
      providerRef,
      amountPaid: 0,
      currency: "EUR",
    };
  }

  async handleWebhook(): Promise<WebhookResult> {
    return { handled: false };
  }
}
