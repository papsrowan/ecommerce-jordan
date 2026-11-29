import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { listActiveBrands } from "@/modules/catalog/catalog.service";

export async function GET() {
  try {
    const brands = await listActiveBrands();
    return NextResponse.json({ brands });
  } catch (error) {
    return handleApiError(error);
  }
}
