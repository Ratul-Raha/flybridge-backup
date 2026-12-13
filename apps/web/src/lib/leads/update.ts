import "server-only";

import { Types } from "mongoose";
import { Lead, LEAD_STATUSES, LEAD_PRIORITIES, type LeadDoc } from "@/lib/models/lead";
import { sanitizeCustomFields } from "@/lib/leads";

/** A lead edit the caller should surface as an error, not a crash. */
export class LeadUpdateError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "LeadUpdateError";
    this.status = status;
  }
}

type LeadDocument = InstanceType<typeof import("@/lib/models/lead").Lead>;

/**
 * Apply a partial lead edit to a loaded lead document and save it. Shared by
 * `PATCH /api/admin/leads/[id]` and the MCP `update_lead` tool so both accept
 * exactly the same fields and validations.
 */
export async function applyLeadUpdate(
  lead: LeadDocument | LeadDoc,
  body: Record<string, unknown>,
  actorUserId?: string,
): Promise<void> {
  const doc = lead as LeadDocument;

  if (typeof body.name === "string" && body.name.trim()) doc.name = body.name.trim();
  if (typeof body.phone === "string") doc.phone = body.phone.trim() || undefined;

  if (typeof body.email === "string") {
    const email = body.email.trim().toLowerCase();
    if (!email) {
      doc.email = undefined;
    } else if (email !== doc.email) {
      const clash = await Lead.exists({ email, _id: { $ne: doc._id } });
      if (clash) throw new LeadUpdateError(409, "A lead with that email already exists");
      doc.email = email;
    }
  }

  if (typeof body.status === "string" && (LEAD_STATUSES as readonly string[]).includes(body.status)) {
    doc.status = body.status as never;
    if (body.status === "converted" && !doc.convertedAt) doc.convertedAt = new Date();
    if (body.status !== "converted") doc.convertedAt = null;
  }

  if (
    typeof body.priority === "string" &&
    (LEAD_PRIORITIES as readonly string[]).includes(body.priority)
  ) {
    doc.priority = body.priority as never;
  }

  if (body.customFields && typeof body.customFields === "object") {
    doc.customFields = {
      ...(doc.customFields as Record<string, unknown>),
      ...sanitizeCustomFields(body.customFields),
    };
  }

  if (body.owner === null || typeof body.owner === "string") {
    if (body.owner === "me") {
      doc.owner = actorUserId ? new Types.ObjectId(actorUserId) : null;
    } else {
      doc.owner =
        body.owner === null || !Types.ObjectId.isValid(body.owner)
          ? null
          : new Types.ObjectId(body.owner);
    }
  }

  if (body.followUpAt === null || typeof body.followUpAt === "string") {
    const date = body.followUpAt === null ? null : new Date(body.followUpAt);
    if (date && Number.isNaN(date.getTime())) {
      throw new LeadUpdateError(400, "followUpAt is not a valid date");
    }
    doc.followUpAt = date;
  }

  if (body.lastContactedAt === null || typeof body.lastContactedAt === "string") {
    const date = body.lastContactedAt === null ? null : new Date(body.lastContactedAt);
    if (date && Number.isNaN(date.getTime())) {
      throw new LeadUpdateError(400, "lastContactedAt is not a valid date");
    }
    doc.lastContactedAt = date;
  }

  if (Array.isArray(body.tags)) {
    doc.tags = body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20);
  }

  if (typeof body.note === "string" && body.note.trim()) {
    doc.notes.push({
      body: body.note.trim().slice(0, 2000),
      author: actorUserId ? new Types.ObjectId(actorUserId) : null,
    } as never);
    doc.lastContactedAt = new Date();
  }

  doc.lastActivityAt = new Date();
  await doc.save();
}
