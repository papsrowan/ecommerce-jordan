import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireAuth } from "@/modules/auth/guards";
import {
  listUserNotifications,
  markNotificationRead,
} from "@/modules/notifications/notifications.service";

const markReadSchema = z.object({
  notificationId: z.string().optional(),
});

export async function GET() {
  try {
    const authUser = await requireAuth();
    const result = await listUserNotifications(authUser.id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const authUser = await requireAuth();
    const body = await request.json().catch(() => ({}));
    const parsed = markReadSchema.parse(body);
    await markNotificationRead(authUser.id, parsed.notificationId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
