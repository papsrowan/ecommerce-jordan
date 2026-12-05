import { NextResponse } from "next/server";
import { AppError, handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { saveUploadedImage } from "@/lib/uploads/storage";
import { requirePermission } from "@/modules/auth/guards";

const MAX_FILES_PER_REQUEST = 10;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requirePermission("products:manage");

    const formData = await request.formData();
    const rawEntries = [
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ];

    const files = rawEntries.filter(
      (entry): entry is File => entry instanceof File,
    );

    if (files.length === 0) {
      throw AppError.badRequest("Aucun fichier image n'a été envoyé.");
    }

    if (files.length > MAX_FILES_PER_REQUEST) {
      throw AppError.badRequest(
        `Vous pouvez téléverser au maximum ${MAX_FILES_PER_REQUEST} images à la fois.`,
      );
    }

    const uploaded = [];
    for (const file of files) {
      const saved = await saveUploadedImage(file);
      uploaded.push(saved);
    }

    return NextResponse.json(
      {
        files: uploaded,
        url: uploaded[0]?.url ?? null,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
