import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";
import { getClientIp } from "@/lib/security/rate-limit";

import {
  GUEST_CART_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/modules/auth/constants";

export { GUEST_CART_COOKIE_NAME, SESSION_COOKIE_NAME };

export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  roleCode: RoleCode;
  roleName: string;
  permissions: string[];
  sessionId: string;
}

export function hashSessionToken(rawToken: string): string {
  const { SESSION_SECRET } = getServerEnv();
  return createHash("sha256")
    .update(`${rawToken}:${SESSION_SECRET}`)
    .digest("hex");
}

export function generateRawSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function createUserSession(
  userId: string,
  request?: Request,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const { SESSION_TTL_DAYS } = getServerEnv();
  const rawToken = generateRawSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      ipAddress: request ? getClientIp(request) : null,
      userAgent: request
        ? request.headers.get("user-agent")?.slice(0, 500) ?? null
        : null,
    },
  });

  return { rawToken, expiresAt };
}

export function isCookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;

  const appUrl = (
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  ).toLowerCase();

  // En HTTP direct (ex: IP VPS sans SSL), ne pas imposer 'Secure' pour que le navigateur conserve le cookie
  if (appUrl.startsWith("http://")) {
    return false;
  }

  return process.env.NODE_ENV === "production" && appUrl.startsWith("https://");
}

export async function setSessionCookie(
  rawToken: string,
  expiresAt: Date,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isCookieSecure(),
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  return getSessionUserFromToken(rawToken);
}

export async function getSessionUserFromToken(
  rawToken: string,
): Promise<AuthenticatedUser | null> {
  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          role: true,
        },
      },
    },
  });

  if (!session) return null;
  if (session.revokedAt !== null) return null;
  if (session.expiresAt <= new Date()) return null;
  if (!session.user.isActive) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    firstName: session.user.firstName,
    lastName: session.user.lastName,
    phone: session.user.phone,
    roleCode: session.user.role.code,
    roleName: session.user.role.name,
    permissions: session.user.role.permissions,
    sessionId: session.id,
  };
}

export async function revokeSessionByToken(rawToken: string): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await prisma.session.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserSessions(
  userId: string,
  exceptSessionId?: string,
): Promise<void> {
  await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
}
