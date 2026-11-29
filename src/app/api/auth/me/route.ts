import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { getSessionUser } from "@/modules/auth/session";

export async function GET() {
  try {
    const user = await getSessionUser();
    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
