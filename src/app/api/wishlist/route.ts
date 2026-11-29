import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireAuth } from "@/modules/auth/guards";
import {
  getUserWishlist,
  toggleWishlistItem,
} from "@/modules/catalog/wishlist.service";

const toggleSchema = z.object({
  productId: z.string().min(1),
});

export async function GET() {
  try {
    const authUser = await requireAuth();
    const wishlist = await getUserWishlist(authUser.id);
    return NextResponse.json(wishlist);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const body = await request.json();
    const { productId } = toggleSchema.parse(body);
    const result = await toggleWishlistItem(authUser.id, productId);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
