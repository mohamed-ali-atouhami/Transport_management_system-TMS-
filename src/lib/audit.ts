import type { Prisma, UserRole as PrismaUserRole } from "@prisma/client";
import type { Actor } from "@/lib/auth/rbac";
import { prisma } from "@/lib/prisma";

export type AuditEntityType = "TRIP" | "SHIPMENT" | "USER";

export const AUDIT_ACTION = {
  STATUS_CHANGE: "STATUS_CHANGE",
  CREATED: "CREATED",
  DELETED: "DELETED",
  ROLE_ASSIGNED: "ROLE_ASSIGNED",
  DEACTIVATED: "DEACTIVATED",
} as const;

export type RecordAuditInput = {
  actor: Actor | null;
  entityType: AuditEntityType;
  entityId: string;
  action: string;
  fromValue?: string | null;
  toValue?: string | null;
  detail?: Prisma.InputJsonValue;
};

function actorRoleToPrisma(role: Actor["role"]): PrismaUserRole {
  return role.toUpperCase() as PrismaUserRole;
}

export async function recordAuditEvent(
  input: RecordAuditInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? prisma;
  await client.auditEvent.create({
    data: {
      actorUserId: input.actor?.userId ?? null,
      actorRole: input.actor ? actorRoleToPrisma(input.actor.role) : null,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      fromValue: input.fromValue ?? null,
      toValue: input.toValue ?? null,
      detail: input.detail ?? undefined,
    },
  });
}