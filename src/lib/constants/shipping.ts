export const ALLOWED_SHIPPING_METHOD_CODES = [
  "LIVRAISON_SECURISEE",
  "LIVRAISON_PREMIUM_MONTE",
] as const;

export type AllowedShippingMethodCode =
  (typeof ALLOWED_SHIPPING_METHOD_CODES)[number];

export function isAllowedShippingMethodCode(
  code: string,
): code is AllowedShippingMethodCode {
  return (ALLOWED_SHIPPING_METHOD_CODES as readonly string[]).includes(code);
}
