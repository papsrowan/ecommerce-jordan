import { NextResponse } from "next/server";
import { normalizeLocale } from "@/i18n/routing";
import { handleApiError } from "@/lib/errors/app-error";
import { getProductBySlug } from "@/modules/catalog/catalog.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const { searchParams } = new URL(request.url);
    const locale = normalizeLocale(searchParams.get("locale"));
    const product = await getProductBySlug(slug, locale);
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}
