import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { requirePermission } from "@/modules/auth/guards";
import { getAdminDashboardKPIs } from "@/modules/admin/admin.service";

export async function GET() {
  try {
    await requirePermission("analytics:read");
    const kpis = await getAdminDashboardKPIs();
    return NextResponse.json(kpis);
  } catch (error) {
    return handleApiError(error);
  }
}
