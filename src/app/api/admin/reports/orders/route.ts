import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { requirePermission } from "@/modules/auth/guards";
import { adminExportOrdersCSV } from "@/modules/admin/admin.service";

export async function GET() {
  try {
    await requirePermission("reports:export");
    const csv = await adminExportOrdersCSV();

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="commandes-jordan-store-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
