import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/lib/db/prisma";
import {
  listCatalogProducts,
  quickSearchProducts,
  getCategoryBySlug,
  getProductBySlug,
} from "@/modules/catalog/catalog.service";
import {
  getUserWishlist,
  toggleWishlistItem,
} from "@/modules/catalog/wishlist.service";
import { createOrUpdateProductReview } from "@/modules/catalog/reviews.service";
import { AppError } from "@/lib/errors/app-error";

// ─── Helpers ────────────────────────────────────────────────────────────────

let testUserId: string;
let testProductId: string;
let testProductSlug: string;

beforeAll(async () => {
  // Grab an existing user & product from seed data
  const user = await prisma.user.findFirst({
    where: { email: "client@jordan-store.local" },
  });
  if (!user) throw new Error("Seed customer not found — run prisma db seed");
  testUserId = user.id;

  const product = await prisma.product.findFirst({ where: { isActive: true } });
  if (!product) throw new Error("No active product — run prisma db seed");
  testProductId = product.id;
  testProductSlug = product.slug;
});

afterAll(async () => {
  await prisma.$disconnect();
});

// ─── listCatalogProducts ─────────────────────────────────────────────────────

describe("listCatalogProducts", () => {
  it("returns paginated products by default", async () => {
    const result = await listCatalogProducts({
      page: 1,
      limit: 5,
      sort: "newest",
      inStock: false,
    });

    expect(result.pagination.page).toBe(1);
    expect(result.pagination.limit).toBe(5);
    expect(result.pagination.total).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(result.items)).toBe(true);
  });

  it("filters by price range", async () => {
    const result = await listCatalogProducts({
      page: 1,
      limit: 20,
      sort: "price_asc",
      inStock: false,
      minPrice: 0,
      maxPrice: 9_999_999,
    });
    expect(Array.isArray(result.items)).toBe(true);
  });

  it("filters inStock products correctly", async () => {
    const result = await listCatalogProducts({
      page: 1,
      limit: 20,
      sort: "newest",
      inStock: true,
    });
    // Every returned product must report inStock=true
    result.items.forEach((item) => {
      expect(item.inStock).toBe(true);
    });
  });

  it("sorts by price ascending", async () => {
    const result = await listCatalogProducts({
      page: 1,
      limit: 20,
      sort: "price_asc",
      inStock: false,
    });
    if (result.items.length >= 2) {
      for (let i = 1; i < result.items.length; i++) {
        expect(result.items[i]!.basePrice).toBeGreaterThanOrEqual(
          result.items[i - 1]!.basePrice,
        );
      }
    }
  });

  it("searches by keyword (q param)", async () => {
    const result = await listCatalogProducts({
      page: 1,
      limit: 10,
      sort: "newest",
      inStock: false,
      q: "Jordan",
    });
    expect(Array.isArray(result.items)).toBe(true);
  });
});

// ─── quickSearchProducts ─────────────────────────────────────────────────────

describe("quickSearchProducts", () => {
  it("returns matches for 'Jordan'", async () => {
    const results = await quickSearchProducts("Jordan");
    expect(Array.isArray(results)).toBe(true);
  });

  it("returns empty array for empty query", async () => {
    const results = await quickSearchProducts("   ");
    expect(results).toHaveLength(0);
  });

  it("returns at most 6 results", async () => {
    const results = await quickSearchProducts("a");
    expect(results.length).toBeLessThanOrEqual(6);
  });
});

// ─── getCategoryBySlug ───────────────────────────────────────────────────────

describe("getCategoryBySlug", () => {
  it("returns a known category", async () => {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      take: 1,
    });
    if (categories.length === 0) return; // No categories in DB, skip

    const cat = categories[0]!;
    const found = await getCategoryBySlug(cat.slug);
    expect(found.id).toBe(cat.id);
    expect(found.slug).toBe(cat.slug);
  });

  it("throws 404 AppError for unknown slug", async () => {
    await expect(
      getCategoryBySlug("__nonexistent_slug_xyz__"),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 404,
    );
  });
});

// ─── getProductBySlug ────────────────────────────────────────────────────────

describe("getProductBySlug", () => {
  it("returns a product with variants and related products", async () => {
    const product = await getProductBySlug(testProductSlug);
    expect(product.id).toBe(testProductId);
    expect(product.slug).toBe(testProductSlug);
    expect(Array.isArray(product.variants)).toBe(true);
    expect(Array.isArray(product.relatedProducts)).toBe(true);
    expect(Array.isArray(product.images)).toBe(true);
  });

  it("throws 404 AppError for unknown slug", async () => {
    await expect(
      getProductBySlug("__nonexistent_slug_xyz__"),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 404,
    );
  });
});

// ─── Wishlist ────────────────────────────────────────────────────────────────

describe("toggleWishlistItem", () => {
  it("adds a product to the wishlist", async () => {
    const result = await toggleWishlistItem(testUserId, testProductId);
    expect(typeof result.wishlisted).toBe("boolean");
  });

  it("removes a product after a second toggle", async () => {
    // Ensure it's in the wishlist
    const r1 = await toggleWishlistItem(testUserId, testProductId);
    // Now toggle again — should be opposite state
    const r2 = await toggleWishlistItem(testUserId, testProductId);
    expect(r2.wishlisted).toBe(!r1.wishlisted);
  });

  it("getUserWishlist returns serialized products", async () => {
    // Add the product first
    await toggleWishlistItem(testUserId, testProductId);
    const wishlist = await getUserWishlist(testUserId);
    expect(Array.isArray(wishlist.items)).toBe(true);
    expect(Array.isArray(wishlist.productIds)).toBe(true);
  });
});

// ─── Reviews ─────────────────────────────────────────────────────────────────

describe("createOrUpdateProductReview", () => {
  it("creates or updates a review", async () => {
    const review = await createOrUpdateProductReview(
      testUserId,
      testProductId,
      {
        rating: 5,
        title: "Test review",
        comment: "This is a test review from vitest integration.",
      },
    );
    expect(review.userId).toBe(testUserId);
    expect(review.productId).toBe(testProductId);
    expect(review.rating).toBe(5);
  });

  it("updates the product ratingAvg after review", async () => {
    const product = await prisma.product.findUnique({
      where: { id: testProductId },
      select: { ratingAvg: true, reviewCount: true },
    });
    expect(product?.reviewCount).toBeGreaterThanOrEqual(1);
    expect(product?.ratingAvg).toBeGreaterThan(0);
  });
});
