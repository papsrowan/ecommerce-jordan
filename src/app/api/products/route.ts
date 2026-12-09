import { NextResponse } from "next/server";
import { normalizeLocale } from "@/i18n/routing";
import { handleApiError } from "@/lib/errors/app-error";
import { catalogQuerySchema } from "@/modules/catalog/catalog.schemas";
import { listCatalogProducts } from "@/modules/catalog/catalog.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const locale = normalizeLocale(searchParams.get("locale"));
    const parsed = catalogQuerySchema.parse({
      q: searchParams.get("q") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      brand: searchParams.get("brand") ?? undefined,
      minPrice: searchParams.get("minPrice") ?? undefined,
      maxPrice: searchParams.get("maxPrice") ?? undefined,
      inStock: searchParams.get("inStock") ?? undefined,
      sort: searchParams.get("sort") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const result = await listCatalogProducts(parsed, locale);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
