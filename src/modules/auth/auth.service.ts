import { NotificationType, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditLog } from "@/lib/security/audit";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import {
  createUserSession,
  revokeSessionByToken,
  type AuthenticatedUser,
} from "@/modules/auth/session";
import type { LoginInput, RegisterInput } from "@/modules/auth/auth.schemas";

async function mergeGuestCartIntoUserCart(
  userId: string,
  guestToken?: string | null,
): Promise<void> {
  if (!guestToken) return;

  const guestCart = await prisma.cart.findUnique({
    where: { guestToken },
    include: { items: true },
  });
  if (!guestCart || guestCart.items.length === 0) return;

  await prisma.$transaction(async (tx) => {
    const userCart = await tx.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    for (const item of guestCart.items) {
      await tx.cartItem.upsert({
        where: {
          cartId_variantId: {
            cartId: userCart.id,
            variantId: item.variantId,
          },
        },
        update: {
          quantity: { increment: item.quantity },
        },
        create: {
          cartId: userCart.id,
          variantId: item.variantId,
          quantity: item.quantity,
        },
      });
    }

    await tx.cart.delete({ where: { id: guestCart.id } });
  });
}

export async function registerUser(
  input: RegisterInput,
  options?: { request?: Request; guestCartToken?: string | null },
): Promise<{
  user: Omit<AuthenticatedUser, "sessionId">;
  rawToken: string;
  expiresAt: Date;
}> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) {
    throw AppError.conflict("Un compte existe déjà avec cette adresse e-mail.");
  }

  const customerRole = await prisma.role.findUnique({
    where: { code: RoleCode.CUSTOMER },
  });
  if (!customerRole) {
    throw new AppError(
      "Le rôle client par défaut est introuvable.",
      "INTERNAL_ERROR",
      500,
    );
  }

  const passwordHash = await hashPassword(input.password);

  const createdUser = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone ? input.phone : null,
      roleId: customerRole.id,
      wishlist: { create: {} },
      notifications: {
        create: {
          type: NotificationType.SYSTEM,
          title: "Bienvenue sur Destockage Pro",
          message:
            "Votre compte a été créé avec succès. Profitez du code WELCOME10 (-10%).",
          linkUrl: "/products",
        },
      },
    },
    include: { role: true },
  });

  await mergeGuestCartIntoUserCart(createdUser.id, options?.guestCartToken);

  const { rawToken, expiresAt } = await createUserSession(
    createdUser.id,
    options?.request,
  );

  await recordAuditLog({
    actorId: createdUser.id,
    action: "AUTH_REGISTER",
    entityType: "User",
    entityId: createdUser.id,
    request: options?.request,
  });

  return {
    user: {
      id: createdUser.id,
      email: createdUser.email,
      firstName: createdUser.firstName,
      lastName: createdUser.lastName,
      phone: createdUser.phone,
      roleCode: createdUser.role.code,
      roleName: createdUser.role.name,
      permissions: createdUser.role.permissions,
    },
    rawToken,
    expiresAt,
  };
}

export async function loginUser(
  input: LoginInput,
  options?: { request?: Request; guestCartToken?: string | null },
): Promise<{
  user: Omit<AuthenticatedUser, "sessionId">;
  rawToken: string;
  expiresAt: Date;
}> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { role: true },
  });

  if (!user) {
    await recordAuditLog({
      action: "AUTH_LOGIN_FAILED",
      entityType: "User",
      request: options?.request,
      metadata: { email: input.email, reason: "user_not_found" },
    });
    throw AppError.unauthorized("Identifiants incorrects.");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    await recordAuditLog({
      actorId: user.id,
      action: "AUTH_LOGIN_FAILED",
      entityType: "User",
      entityId: user.id,
      request: options?.request,
      metadata: { reason: "invalid_password" },
    });
    throw AppError.unauthorized("Identifiants incorrects.");
  }

  if (!user.isActive) {
    await recordAuditLog({
      actorId: user.id,
      action: "AUTH_LOGIN_BLOCKED",
      entityType: "User",
      entityId: user.id,
      request: options?.request,
    });
    throw AppError.forbidden(
      "Votre compte est désactivé. Contactez le support.",
    );
  }

  await mergeGuestCartIntoUserCart(user.id, options?.guestCartToken);

  const { rawToken, expiresAt } = await createUserSession(
    user.id,
    options?.request,
  );

  await recordAuditLog({
    actorId: user.id,
    action: "AUTH_LOGIN_SUCCESS",
    entityType: "User",
    entityId: user.id,
    request: options?.request,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      roleCode: user.role.code,
      roleName: user.role.name,
      permissions: user.role.permissions,
    },
    rawToken,
    expiresAt,
  };
}

export async function logoutUser(
  rawToken: string | undefined,
  actorId?: string | null,
  request?: Request,
): Promise<void> {
  if (rawToken) {
    await revokeSessionByToken(rawToken);
  }
  if (actorId) {
    await recordAuditLog({
      actorId,
      action: "AUTH_LOGOUT",
      entityType: "Session",
      request,
    });
  }
}
