import type { PaymentProvider, PaymentStatus } from "@prisma/client";

export interface InitiatePaymentParams {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  customerEmail: string;
  customerPhone?: string | null;
  customerName: string;
  returnUrl?: string;
  cancelUrl?: string;
}

export interface InitiatePaymentResult {
  providerRef: string;
  checkoutUrl?: string | null;
  clientSecret?: string | null;
  qrCodeUrl?: string | null;
  instructions?: string | null;
  rawResponse?: Record<string, unknown>;
}

export interface VerifyPaymentResult {
  status: PaymentStatus;
  providerRef: string;
  amountPaid: number;
  currency: string;
  paidAt?: Date | null;
  failureReason?: string | null;
  rawResponse?: Record<string, unknown>;
}

export interface WebhookResult {
  handled: boolean;
  orderId?: string | null;
  providerRef?: string | null;
  status?: PaymentStatus;
  rawPayload?: Record<string, unknown>;
}

export interface PaymentAdapter {
  readonly provider: PaymentProvider;

  initiate(params: InitiatePaymentParams): Promise<InitiatePaymentResult>;

  verify(providerRef: string, orderId?: string): Promise<VerifyPaymentResult>;

  handleWebhook(
    rawBody: string,
    headers: Headers,
  ): Promise<WebhookResult>;
}
