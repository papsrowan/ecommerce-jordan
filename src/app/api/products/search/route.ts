import { NextResponse } from "next/server";
import { normalizeLocale } from "@/i18n/routing";
import { handleApiError } from "@/lib/errors/app-error";
import { quickSearchProducts } from "@/modules/catalog/catalog.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";
    const locale = normalizeLocale(searchParams.get("locale"));
    const items = await quickSearchProducts(q, locale);
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
