import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { listCategoriesTree } from "@/modules/catalog/catalog.service";

export async function GET() {
  try {
    const categories = await listCategoriesTree();
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}
