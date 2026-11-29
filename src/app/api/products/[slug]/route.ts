import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { getProductBySlug } from "@/modules/catalog/catalog.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug);
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}
