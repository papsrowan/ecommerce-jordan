import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { formatMoney, slugify } from "@/lib/utils";
import { AppError } from "@/lib/errors/app-error";

describe("Phase 2 Core Foundations", () => {
  it("hashes and verifies passwords using scrypt", async () => {
    const hash = await hashPassword("MySecurePass#2026");
    expect(hash).toContain(":");
    expect(await verifyPassword("MySecurePass#2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("formats XAF and EUR currency correctly", () => {
    expect(formatMoney(125000, "XAF")).toContain("FCFA");
    expect(formatMoney(1999, "EUR")).toContain("€");
  });

  it("slugifies accented strings cleanly", () => {
    expect(slugify("Édition Spéciale Jordan 4 Retro!")).toBe(
      "edition-speciale-jordan-4-retro",
    );
  });

  it("builds typed AppError instances with proper HTTP status codes", () => {
    const err = AppError.forbidden();
    expect(err.code).toBe("FORBIDDEN");
    expect(err.statusCode).toBe(403);
  });
});
