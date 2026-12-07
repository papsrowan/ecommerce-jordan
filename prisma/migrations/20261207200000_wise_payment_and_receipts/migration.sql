-- Add BANK_TRANSFER payment provider
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'BANK_TRANSFER';

-- Add per-product Wise payment link
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "paymentUrl" TEXT;

-- Add payment receipt proof photo fields
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "receiptUrl" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "receiptUploadedAt" TIMESTAMP(3);
