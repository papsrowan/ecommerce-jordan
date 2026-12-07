import { describe, expect, it } from "vitest";
import { DEFAULT_WISE_PAYMENT_URL } from "@/lib/constants/payment";
import {
  ALLOWED_SHIPPING_METHOD_CODES,
  EXPRESS_PRO_SHIPPING_METHOD,
  isAllowedShippingMethodCode,
} from "@/lib/constants/shipping";
import {
  detectImageFormat,
  isSafeUploadFilename,
} from "@/lib/uploads/storage";
import {
  createProductSchema,
  updateProductSchema,
} from "@/modules/admin/admin.schemas";

describe("uploads storage validation", () => {
  it("detects valid JPEG, PNG, WebP, GIF, and AVIF magic bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(detectImageFormat(jpeg)).toEqual({
      ext: "jpg",
      mimeType: "image/jpeg",
    });

    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    expect(detectImageFormat(png)).toEqual({
      ext: "png",
      mimeType: "image/png",
    });

    const webp = Buffer.from("RIFF\x00\x00\x00\x00WEBP", "binary");
    expect(detectImageFormat(webp)).toEqual({
      ext: "webp",
      mimeType: "image/webp",
    });

    const gif = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00", "binary");
    expect(detectImageFormat(gif)).toEqual({
      ext: "gif",
      mimeType: "image/gif",
    });

    const avif = Buffer.from("\x00\x00\x00\x1cftypavif\x00\x00", "binary");
    expect(detectImageFormat(avif)).toEqual({
      ext: "avif",
      mimeType: "image/avif",
    });
  });

  it("rejects SVG, plain text, and truncated buffers", () => {
    expect(
      detectImageFormat(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")),
    ).toBeNull();
    expect(detectImageFormat(Buffer.from("hello world test payload"))).toBeNull();
    expect(detectImageFormat(Buffer.from([0xff, 0xd8]))).toBeNull();
  });

  it("validates safe filenames and blocks path traversal or dangerous extensions", () => {
    expect(
      isSafeUploadFilename("550e8400-e29b-41d4-a716-446655440000.webp"),
    ).toBe(true);
    expect(isSafeUploadFilename("image_01.jpg")).toBe(true);
    expect(isSafeUploadFilename("../secret.png")).toBe(false);
    expect(isSafeUploadFilename("sub/dir.png")).toBe(false);
    expect(isSafeUploadFilename("xss.svg")).toBe(false);
    expect(isSafeUploadFilename("script.js")).toBe(false);
  });

  it("accepts internal /api/uploads/ paths in createProductSchema", () => {
    const parsed = createProductSchema.safeParse({
      name: "Vélo Route Carbone",
      description: "Vélo route ultra léger en carbone complet.",
      basePrice: 1499,
      categoryId: "cat_123",
      images: [
        {
          url: "/api/uploads/550e8400-e29b-41d4-a716-446655440000.jpg",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          name: "Taille M",
          sku: "VR-CARB-M",
          price: 1499,
          initialStock: 5,
        },
      ],
    });
    expect(parsed.success).toBe(true);

    const invalid = createProductSchema.safeParse({
      name: "Vélo Route Carbone",
      description: "Vélo route ultra léger en carbone complet.",
      basePrice: 1499,
      categoryId: "cat_123",
      images: [{ url: "javascript:alert(1)", isPrimary: true, sortOrder: 0 }],
      variants: [{ name: "Taille M", sku: "VR-CARB-M", price: 1499, initialStock: 5 }],
    });
    expect(invalid.success).toBe(false);
  });

  it("validates product Wise paymentUrl and optional sizes", () => {
    const valid = updateProductSchema.safeParse({
      paymentUrl: DEFAULT_WISE_PAYMENT_URL,
      sizes: ["S", "M", "L"],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.paymentUrl).toBe(
        "https://wise.com/pay/r/PbKenV6SHPFfOBI",
      );
      expect(valid.data.sizes).toEqual(["S", "M", "L"]);
    }

    const emptyUrl = updateProductSchema.safeParse({ paymentUrl: "" });
    expect(emptyUrl.success).toBe(true);
    if (emptyUrl.success) {
      expect(emptyUrl.data.paymentUrl).toBeNull();
    }

    const badUrl = updateProductSchema.safeParse({
      paymentUrl: "not-a-valid-url",
    });
    expect(badUrl.success).toBe(false);
  });

  it("enforces free Livraison Express Pro (48-72h) as the only shipping method", () => {
    expect(ALLOWED_SHIPPING_METHOD_CODES).toEqual(["LIVRAISON_EXPRESS_PRO"]);
    expect(EXPRESS_PRO_SHIPPING_METHOD.price).toBe(0);
    expect(EXPRESS_PRO_SHIPPING_METHOD.name).toContain("Express Pro");
    expect(isAllowedShippingMethodCode("LIVRAISON_EXPRESS_PRO")).toBe(true);
    expect(isAllowedShippingMethodCode("LIVRAISON_SECURISEE")).toBe(false);
  });
});
