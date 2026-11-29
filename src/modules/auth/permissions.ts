import { RoleCode } from "@prisma/client";

export type Permission =
  | "analytics:read"
  | "products:manage"
  | "categories:manage"
  | "brands:manage"
  | "inventory:manage"
  | "orders:manage"
  | "shipments:manage"
  | "customers:manage"
  | "coupons:manage"
  | "reviews:moderate"
  | "reports:export"
  | "settings:manage"
  | "users:manage_roles"
  | "audit:read"
  | "account:manage"
  | "orders:own"
  | "reviews:create";

export const ROLE_PERMISSIONS: Record<RoleCode, readonly Permission[]> = {
  SUPER_ADMIN: [
    "analytics:read",
    "products:manage",
    "categories:manage",
    "brands:manage",
    "inventory:manage",
    "orders:manage",
    "shipments:manage",
    "customers:manage",
    "coupons:manage",
    "reviews:moderate",
    "reports:export",
    "settings:manage",
    "users:manage_roles",
    "audit:read",
    "account:manage",
    "orders:own",
    "reviews:create",
  ],
  ADMIN: [
    "analytics:read",
    "products:manage",
    "categories:manage",
    "brands:manage",
    "inventory:manage",
    "orders:manage",
    "shipments:manage",
    "customers:manage",
    "coupons:manage",
    "reviews:moderate",
    "reports:export",
    "settings:manage",
    "account:manage",
    "orders:own",
    "reviews:create",
  ],
  MANAGER: [
    "analytics:read",
    "products:manage",
    "categories:manage",
    "brands:manage",
    "inventory:manage",
    "orders:manage",
    "shipments:manage",
    "account:manage",
    "orders:own",
    "reviews:create",
  ],
  CUSTOMER: ["account:manage", "orders:own", "reviews:create"],
};

export function hasPermission(
  roleCode: RoleCode,
  dbPermissions: string[],
  required: Permission,
): boolean {
  if (roleCode === RoleCode.SUPER_ADMIN || dbPermissions.includes("*")) {
    return true;
  }
  const roleDefaults = ROLE_PERMISSIONS[roleCode] ?? [];
  return roleDefaults.includes(required) || dbPermissions.includes(required);
}

export function isStaffRole(roleCode: RoleCode): boolean {
  return (
    roleCode === RoleCode.SUPER_ADMIN ||
    roleCode === RoleCode.ADMIN ||
    roleCode === RoleCode.MANAGER
  );
}
