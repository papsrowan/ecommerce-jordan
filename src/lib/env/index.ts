import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL est requise"),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET doit contenir au moins 32 caractères"),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().positive().default(5_242_880),
  NEXT_PUBLIC_APP_NAME: z.string().default("Jordan Store"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),

  // Stripe
  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),

  // Orange Money
  ORANGE_MONEY_API_URL: z
    .string()
    .default("https://api.orange.com/orange-money-webpay/dev/v1"),
  ORANGE_MONEY_CLIENT_ID: z.string().optional().default(""),
  ORANGE_MONEY_CLIENT_SECRET: z.string().optional().default(""),
  ORANGE_MONEY_MERCHANT_KEY: z.string().optional().default(""),
  ORANGE_MONEY_WEBHOOK_SECRET: z.string().optional().default(""),

  // MTN Mobile Money
  MTN_MOMO_API_URL: z
    .string()
    .default("https://sandbox.momodeveloper.mtn.com"),
  MTN_MOMO_TARGET_ENV: z.string().default("sandbox"),
  MTN_MOMO_SUBSCRIPTION_KEY: z.string().optional().default(""),
  MTN_MOMO_API_USER: z.string().optional().default(""),
  MTN_MOMO_API_KEY: z.string().optional().default(""),
  MTN_MOMO_WEBHOOK_SECRET: z.string().optional().default(""),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  if (process.env.SKIP_ENV_VALIDATION === "1") {
    return {
      NODE_ENV:
        (process.env.NODE_ENV as "development" | "test" | "production") ??
        "production",
      DATABASE_URL:
        process.env.DATABASE_URL ??
        "postgresql://placeholder:placeholder@localhost:5432/placeholder",
      SESSION_SECRET:
        process.env.SESSION_SECRET ??
        "build_time_placeholder_secret_key_minimum_32_chars",
      SESSION_TTL_DAYS: 7,
      UPLOAD_DIR: process.env.UPLOAD_DIR ?? "./uploads",
      MAX_UPLOAD_SIZE_BYTES: 5_242_880,
      NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME ?? "Jordan Store",
      NEXT_PUBLIC_APP_URL:
        process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
      ORANGE_MONEY_API_URL:
        "https://api.orange.com/orange-money-webpay/dev/v1",
      ORANGE_MONEY_CLIENT_ID: "",
      ORANGE_MONEY_CLIENT_SECRET: "",
      ORANGE_MONEY_MERCHANT_KEY: "",
      ORANGE_MONEY_WEBHOOK_SECRET: "",
      MTN_MOMO_API_URL: "https://sandbox.momodeveloper.mtn.com",
      MTN_MOMO_TARGET_ENV: "sandbox",
      MTN_MOMO_SUBSCRIPTION_KEY: "",
      MTN_MOMO_API_USER: "",
      MTN_MOMO_API_KEY: "",
      MTN_MOMO_WEBHOOK_SECRET: "",
    };
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Configuration environnement invalide : ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
