import { PaymentProvider } from "@prisma/client";
import { AppError } from "@/lib/errors/app-error";
import type { PaymentAdapter } from "./payment.types";
import { CashOnDeliveryAdapter } from "./adapters/cash-on-delivery";
import { BankTransferAdapter } from "./adapters/bank-transfer";
import { StripeAdapter } from "./adapters/stripe";
import { OrangeMoneyAdapter } from "./adapters/orange-money";
import { MtnMoMoAdapter } from "./adapters/mtn-momo";

export function getPaymentAdapter(provider: PaymentProvider): PaymentAdapter {
  switch (provider) {
    case PaymentProvider.BANK_TRANSFER:
      return new BankTransferAdapter();
    case PaymentProvider.CASH_ON_DELIVERY:
      return new CashOnDeliveryAdapter();
    case PaymentProvider.CARD:
      return new StripeAdapter();
    case PaymentProvider.ORANGE_MONEY:
      return new OrangeMoneyAdapter();
    case PaymentProvider.MTN_MOMO:
      return new MtnMoMoAdapter();
    default:
      throw AppError.badRequest(
        `Fournisseur de paiement non pris en charge : ${provider}`,
      );
  }
}
