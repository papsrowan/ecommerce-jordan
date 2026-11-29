import { NextResponse } from "next/server";
import { ZodError } from "zod";

export type ErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "OUT_OF_STOCK"
  | "RATE_LIMITED"
  | "PAYMENT_ERROR"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: unknown;

  constructor(
    message: string,
    code: ErrorCode = "BAD_REQUEST",
    statusCode = 400,
    details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown) {
    return new AppError(message, "BAD_REQUEST", 400, details);
  }

  static unauthorized(message = "Authentification requise.") {
    return new AppError(message, "UNAUTHORIZED", 401);
  }

  static forbidden(message = "Permissions insuffisantes.") {
    return new AppError(message, "FORBIDDEN", 403);
  }

  static notFound(message = "Ressource introuvable.") {
    return new AppError(message, "NOT_FOUND", 404);
  }

  static conflict(message: string, details?: unknown) {
    return new AppError(message, "CONFLICT", 409, details);
  }

  static outOfStock(message = "Stock insuffisant pour cet article.") {
    return new AppError(message, "OUT_OF_STOCK", 409);
  }

  static rateLimited(message = "Trop de requêtes. Veuillez réessayer plus tard.") {
    return new AppError(message, "RATE_LIMITED", 429);
  }

  static payment(message: string, details?: unknown) {
    return new AppError(message, "PAYMENT_ERROR", 422, details);
  }

  static internal(message = "Erreur interne du serveur.", details?: unknown) {
    return new AppError(message, "INTERNAL_ERROR", 500, details);
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (
    error &&
    typeof error === "object" &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("HANGING_PROMISE")
  ) {
    throw error;
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Les données fournies sont invalides.",
          details: error.flatten().fieldErrors,
        },
      },
      { status: 400 },
    );
  }

  console.error("[API_ERROR]", error);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Une erreur interne est survenue.",
      },
    },
    { status: 500 },
  );
}
