import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditLog } from "@/lib/security/audit";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { revokeAllUserSessions } from "@/modules/auth/session";
import type {
  AddressInput,
  ChangePasswordInput,
  UpdateProfileInput,
} from "@/modules/auth/auth.schemas";

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      avatarUrl: true,
      createdAt: true,
      role: {
        select: { code: true, name: true },
      },
    },
  });

  if (!user) throw AppError.notFound("Utilisateur introuvable.");
  return user;
}

export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput,
  request?: Request,
) {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone ?? null,
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
    },
  });

  await recordAuditLog({
    actorId: userId,
    action: "USER_PROFILE_UPDATED",
    entityType: "User",
    entityId: userId,
    request,
  });

  return updated;
}

export async function changeUserPassword(
  userId: string,
  currentSessionId: string,
  input: ChangePasswordInput,
  request?: Request,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) throw AppError.notFound("Utilisateur introuvable.");

  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw AppError.badRequest("Le mot de passe actuel est incorrect.");
  }

  const nextHash = await hashPassword(input.newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: nextHash },
  });

  await revokeAllUserSessions(userId, currentSessionId);

  await recordAuditLog({
    actorId: userId,
    action: "USER_PASSWORD_CHANGED",
    entityType: "User",
    entityId: userId,
    request,
  });
}

export async function listUserAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
}

export async function createUserAddress(userId: string, input: AddressInput) {
  return prisma.$transaction(async (tx) => {
    const existingCount = await tx.address.count({ where: { userId } });
    const shouldBeDefault = input.isDefault || existingCount === 0;

    if (shouldBeDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        userId,
        label: input.label,
        fullName: input.fullName,
        phone: input.phone,
        country: input.country,
        city: input.city,
        district: input.district ?? null,
        street: input.street,
        postalCode: input.postalCode ?? null,
        notes: input.notes ?? null,
        isDefault: shouldBeDefault,
      },
    });
  });
}

export async function updateUserAddress(
  userId: string,
  addressId: string,
  input: AddressInput,
) {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
  });
  if (!existing) {
    throw AppError.notFound("Adresse introuvable.");
  }

  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true, id: { not: addressId } },
        data: { isDefault: false },
      });
    }

    return tx.address.update({
      where: { id: addressId },
      data: {
        label: input.label,
        fullName: input.fullName,
        phone: input.phone,
        country: input.country,
        city: input.city,
        district: input.district ?? null,
        street: input.street,
        postalCode: input.postalCode ?? null,
        notes: input.notes ?? null,
        isDefault: input.isDefault,
      },
    });
  });
}

export async function deleteUserAddress(
  userId: string,
  addressId: string,
): Promise<void> {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
  });
  if (!existing) {
    throw AppError.notFound("Adresse introuvable.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.address.delete({ where: { id: addressId } });

    if (existing.isDefault) {
      const replacement = await tx.address.findFirst({
        where: { userId },
        orderBy: { updatedAt: "desc" },
      });
      if (replacement) {
        await tx.address.update({
          where: { id: replacement.id },
          data: { isDefault: true },
        });
      }
    }
  });
}
