import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getClientIp } from "@/lib/security/rate-limit";

interface AuditInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  request?: Request;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    const ipAddress = input.request ? getClientIp(input.request) : null;
    const userAgent = input.request
      ? input.request.headers.get("user-agent")?.slice(0, 500) ?? null
      : null;

    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        ipAddress,
        userAgent,
        metadata: (input.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      },
    });
  } catch (error) {
    console.error("[AUDIT_LOG_ERROR]", error);
  }
}
