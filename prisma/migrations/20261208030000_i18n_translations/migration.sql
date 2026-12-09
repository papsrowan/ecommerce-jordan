-- Add multilingual translations JSONB column to Product and Category
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "translations" JSONB;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "translations" JSONB;
