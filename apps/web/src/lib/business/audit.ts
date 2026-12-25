import "server-only";

import { BusinessAuditLog } from "@/lib/business/models";
import type { BusinessActor } from "@/lib/business/auth";

export type AuditActor = Pick<BusinessActor, "userId" | "name" | "email"> & {
  source?: "web" | "mcp";
};

export async function logBusinessAudit(
  actor: AuditActor,
  action: string,
  opts: {
    entityType?: string;
    entityId?: string;
    projectId?: string | null;
    meta?: Record<string, unknown>;
    ip?: string;
    userAgent?: string;
  } = {}
) {
  try {
    await BusinessAuditLog.create({
      actorUserId: actor.userId,
      actorName: actor.name,
      actorEmail: actor.email,
      actorSource: actor.source ?? "web",
      action,
      entityType: opts.entityType ?? "",
      entityId: opts.entityId ?? "",
      projectId: opts.projectId || undefined,
      meta: opts.meta ?? {},
      ip: opts.ip ?? "",
      userAgent: opts.userAgent ?? "",
    });
  } catch (error) {
    console.error("[business] audit write failed", error);
  }
}
