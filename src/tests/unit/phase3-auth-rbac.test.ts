import { RoleCode } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  assertRateLimit,
  clearRateLimitStore,
} from "@/lib/security/rate-limit";
import { loginUser, registerUser } from "@/modules/auth/auth.service";
import { hasPermission } from "@/modules/auth/permissions";
import {
  getSessionUserFromToken,
  hashSessionToken,
  revokeAllUserSessions,
} from "@/modules/auth/session";
import {
  createUserAddress,
  listUserAddresses,
} from "@/modules/users/users.service";

describe("Phase 3: Auth, RBAC & Security", () => {
  const testEmail = `test-auth-${Date.now()}@jordan-store.local`;

  beforeEach(() => {
    clearRateLimitStore();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: testEmail },
    });
  });

  it("enforces RBAC permission matrix strictly across all 4 roles", () => {
    expect(hasPermission(RoleCode.SUPER_ADMIN, [], "users:manage_roles")).toBe(
      true,
    );
    expect(hasPermission(RoleCode.ADMIN, [], "coupons:manage")).toBe(true);
    expect(hasPermission(RoleCode.ADMIN, [], "users:manage_roles")).toBe(false);
    expect(hasPermission(RoleCode.MANAGER, [], "orders:manage")).toBe(true);
    expect(hasPermission(RoleCode.MANAGER, [], "coupons:manage")).toBe(false);
    expect(hasPermission(RoleCode.CUSTOMER, [], "orders:own")).toBe(true);
    expect(hasPermission(RoleCode.CUSTOMER, [], "products:manage")).toBe(false);
  });

  it("blocks abusive bursts via sliding-window rate limiter", () => {
    const key = "login:127.0.0.1";
    assertRateLimit(key, 2, 60_000);
    assertRateLimit(key, 2, 60_000);
    expect(() => assertRateLimit(key, 2, 60_000)).toThrowError(
      /Trop de tentatives/,
    );
  });

  it("rejects cross-origin POST requests", () => {
    const req = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
      },
    });
    expect(() => assertSameOrigin(req)).toThrowError(/cross-origin/);
  });

  it("registers, logs in, validates DB session hash, manages default address, and revokes sessions", async () => {
    const reg = await registerUser({
      email: testEmail,
      password: "Password123",
      firstName: "Test",
      lastName: "Client",
      phone: "+237699999999",
    });

    expect(reg.user.email).toBe(testEmail);
    expect(reg.user.roleCode).toBe(RoleCode.CUSTOMER);

    const sessionUser = await getSessionUserFromToken(reg.rawToken);
    expect(sessionUser?.id).toBe(reg.user.id);

    // Ensure raw token is never persisted in DB
    const dbSession = await prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(reg.rawToken) },
    });
    expect(dbSession).not.toBeNull();
    expect(dbSession?.tokenHash).not.toBe(reg.rawToken);

    // Wrong password fails
    await expect(
      loginUser({ email: testEmail, password: "WrongPassword1" }),
    ).rejects.toThrowError(/Identifiants incorrects/);

    // Valid login creates a new session
    const login = await loginUser({
      email: testEmail,
      password: "Password123",
    });
    expect(login.user.id).toBe(reg.user.id);

    // Address default swap
    const a1 = await createUserAddress(reg.user.id, {
      label: "Maison",
      fullName: "Test Client",
      phone: "+237699999999",
      country: "CM",
      city: "Douala",
      street: "Rue 1",
      isDefault: false,
    });
    expect(a1.isDefault).toBe(true);

    const a2 = await createUserAddress(reg.user.id, {
      label: "Bureau",
      fullName: "Test Client",
      phone: "+237699999999",
      country: "CM",
      city: "Yaoundé",
      street: "Avenue 2",
      isDefault: true,
    });
    expect(a2.isDefault).toBe(true);

    const addresses = await listUserAddresses(reg.user.id);
    const reloadedA1 = addresses.find((a) => a.id === a1.id);
    expect(reloadedA1?.isDefault).toBe(false);

    // Revoke all sessions
    await revokeAllUserSessions(reg.user.id);
    const afterRevoke = await getSessionUserFromToken(login.rawToken);
    expect(afterRevoke).toBeNull();
  });
});
