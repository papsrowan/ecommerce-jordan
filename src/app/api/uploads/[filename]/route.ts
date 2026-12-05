import { NextResponse } from "next/server";
import { readUploadedImage } from "@/lib/uploads/storage";

interface RouteContext {
  params: Promise<{ filename: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { filename } = await context.params;
  const result = await readUploadedImage(filename);

  if (!result) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Image introuvable." } },
      { status: 404 },
    );
  }

  return new NextResponse(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": result.mimeType,
      "Content-Length": String(result.buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
