import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getServerEnv } from "@/lib/env";
import { AppError } from "@/lib/errors/app-error";

export interface DetectedImageFormat {
  ext: "jpg" | "png" | "webp" | "gif" | "avif";
  mimeType: string;
}

export interface SavedUploadResult {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|avif)$/;

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

export function detectImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mimeType: "image/png" };
  }

  // GIF: GIF87a / GIF89a
  const gifHeader = buffer.subarray(0, 6).toString("ascii");
  if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
    return { ext: "gif", mimeType: "image/gif" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mimeType: "image/webp" };
  }

  // AVIF: ....ftypavif / ....ftypavis
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii");
    if (brand === "avif" || brand === "avis") {
      return { ext: "avif", mimeType: "image/avif" };
    }
  }

  return null;
}

export function isSafeUploadFilename(filename: string): boolean {
  return SAFE_FILENAME_REGEX.test(filename);
}

export function resolveUploadDirectory(): string {
  return path.resolve(getServerEnv().UPLOAD_DIR);
}

export async function saveUploadedImage(
  file: File,
): Promise<SavedUploadResult> {
  const { MAX_UPLOAD_SIZE_BYTES } = getServerEnv();

  if (file.size <= 0) {
    throw AppError.badRequest("Le fichier sélectionné est vide.");
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    const maxMb = Math.round((MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)) * 10) / 10;
    throw AppError.badRequest(
      `Fichier trop volumineux (taille maximale : ${maxMb} Mo).`,
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw AppError.badRequest(
      "Format d'image non pris en charge. Utilisez JPG, PNG, WebP, GIF ou AVIF.",
    );
  }

  const uploadDir = resolveUploadDirectory();
  await mkdir(uploadDir, { recursive: true });

  const filename = `${randomUUID()}.${detected.ext}`;
  const targetPath = path.resolve(uploadDir, filename);

  if (!targetPath.startsWith(uploadDir + path.sep)) {
    throw AppError.badRequest("Chemin de fichier invalide.");
  }

  await writeFile(targetPath, buffer);

  return {
    url: `/api/uploads/${filename}`,
    filename,
    mimeType: detected.mimeType,
    size: buffer.length,
  };
}

export async function readUploadedImage(
  filename: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!isSafeUploadFilename(filename)) {
    return null;
  }

  const uploadDir = resolveUploadDirectory();
  const targetPath = path.resolve(uploadDir, filename);

  if (!targetPath.startsWith(uploadDir + path.sep)) {
    return null;
  }

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = EXT_TO_MIME[ext];
  if (!mimeType) {
    return null;
  }

  try {
    const buffer = await readFile(targetPath);
    return { buffer, mimeType };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
}
