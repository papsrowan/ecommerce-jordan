import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import {
  adminCreateCoupon,
  adminListCoupons,
} from "@/modules/admin/admin.service";
import { createCouponSchema } from "@/modules/admin/admin.schemas";

export async function GET() {
  try {
    await requirePermission("coupons:manage");
    const coupons = await adminListCoupons();
    return NextResponse.json({ coupons });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requirePermission("coupons:manage");
    const body = await request.json();
    const input = createCouponSchema.parse(body);

    const coupon = await adminCreateCoupon(input);
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
