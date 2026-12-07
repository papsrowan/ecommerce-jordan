import { z } from "zod";

export const addCartItemSchema = z.object({
  variantId: z.string().min(1, "Variante requise."),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(20),
});

export const applyCouponSchema = z.object({
  code: z.string().trim().min(1, "Code promo requis.").max(50).toUpperCase(),
});

// ─── Checkout ───────────────────────────────────────────────────────────────

const inlineAddressSchema = z.object({
  label: z.string().trim().min(2).max(40).default("Livraison"),
  fullName: z.string().trim().min(2, "Nom complet requis.").max(100),
  phone: z.string().trim().min(6, "Téléphone requis.").max(30),
  country: z.string().trim().min(2, "Pays requis.").max(4),
  city: z.string().trim().min(2, "Ville requise.").max(80),
  district: z.string().trim().max(80).optional().nullable(),
  street: z.string().trim().min(4, "Adresse détaillée requise.").max(200),
  postalCode: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const checkoutSchema = z
  .object({
    // Address: either use a saved address ID, or provide inline
    shippingAddressId: z.string().optional(),
    inlineAddress: inlineAddressSchema.optional(),
    shippingMethodId: z.string().min(1, "Méthode de livraison requise."),
    paymentProvider: z
      .enum([
        "BANK_TRANSFER",
        "CARD",
        "CASH_ON_DELIVERY",
        "ORANGE_MONEY",
        "MTN_MOMO",
      ])
      .default("BANK_TRANSFER"),
    couponCode: z.string().trim().max(50).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.shippingAddressId ?? data.inlineAddress, {
    message: "Une adresse de livraison est requise.",
    path: ["shippingAddressId"],
  });

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING_PAYMENT",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
  ]),
  note: z.string().trim().max(500).optional(),
  trackingNumber: z.string().trim().max(100).optional(),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
