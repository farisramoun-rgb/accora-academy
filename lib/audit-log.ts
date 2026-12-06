import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";

export async function logAudit(entry: {
  actorId: string;
  actorName?: string | null;
  action: string;
  targetUserId?: string;
  targetLabel?: string;
  metadata?: Record<string, unknown>;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: entry.actorId,
      actorName: entry.actorName ?? undefined,
      action: entry.action,
      targetUserId: entry.targetUserId,
      targetLabel: entry.targetLabel,
      metadata: (entry.metadata as Prisma.InputJsonValue) ?? undefined,
    },
  });
}
