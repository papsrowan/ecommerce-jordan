export const ALLOWED_SHIPPING_METHOD_CODES = [
  "LIVRAISON_EXPRESS_PRO",
] as const;

export type AllowedShippingMethodCode =
  (typeof ALLOWED_SHIPPING_METHOD_CODES)[number];

export const EXPRESS_PRO_SHIPPING_METHOD = {
  code: "LIVRAISON_EXPRESS_PRO",
  name: "Livraison Express Pro (48-72h)",
  description:
    "Livraison Express Pro offerte sur tous les articles partout en Union européenne sous 48 à 72h avec suivi en temps réel.",
  price: 0,
  freeThreshold: 0,
  estimatedDaysMin: 2,
  estimatedDaysMax: 3,
  isActive: true,
} as const;

export function isAllowedShippingMethodCode(
  code: string,
): code is AllowedShippingMethodCode {
  return (ALLOWED_SHIPPING_METHOD_CODES as readonly string[]).includes(code);
}
