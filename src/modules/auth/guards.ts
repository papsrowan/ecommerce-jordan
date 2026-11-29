import { RoleCode } from "@prisma/client";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors/app-error";
import { hasPermission, type Permission } from "@/modules/auth/permissions";
import {
  getSessionUser,
  type AuthenticatedUser,
} from "@/modules/auth/session";

export async function requireAuth(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    throw AppError.unauthorized("Vous devez être connecté pour continuer.");
  }
  return user;
}

export async function requirePermission(
  permission: Permission,
): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (!hasPermission(user.roleCode, user.permissions, permission)) {
    throw AppError.forbidden(
      "Vous n'avez pas les permissions requises pour cette action.",
    );
  }
  return user;
}

export async function requireRole(
  allowedRoles: RoleCode[],
): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.roleCode)) {
    throw AppError.forbidden("Accès réservé à un rôle autorisé.");
  }
  return user;
}

export async function requirePageAuth(
  redirectTo = "/auth/login",
): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(redirectTo);
  }
  return user;
}

export async function requirePagePermission(
  permission: Permission,
): Promise<AuthenticatedUser> {
  const user = await requirePageAuth("/auth/login");
  if (!hasPermission(user.roleCode, user.permissions, permission)) {
    redirect("/");
  }
  return user;
}
