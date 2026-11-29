import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/modules/auth/guards";
import { createReviewSchema } from "@/modules/catalog/catalog.schemas";
import { createOrUpdateProductReview } from "@/modules/catalog/reviews.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    assertSameOrigin(request);
    const authUser = await requirePermission("reviews:create");
    const { slug } = await context.params;
    const body = await request.json();
    const input = createReviewSchema.parse(body);

    const review = await createOrUpdateProductReview(authUser.id, slug, input);
    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
