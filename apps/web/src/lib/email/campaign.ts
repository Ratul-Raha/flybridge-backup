import "server-only";

import { connectDb } from "@/lib/db";
import { User } from "@/lib/models/user";
import { Lead } from "@/lib/models/lead";
import { sendEmail } from "@/lib/email";
import { renderEmailSubject, renderEmailTemplate } from "@/lib/automation/render";
import {
  isCustomTemplateId,
  listCustomTemplates,
  resolveEmailTemplate,
} from "@/lib/automation/email-template-store";
import { emailCampaignSlug } from "@/lib/email-tracking";

/**
 * Shared email campaign layer.
 *
 * One implementation of "resolve recipients → validate content → render →
 * send → report" used by the admin HTTP routes (`/api/admin/email/send`,
 * `/api/admin/users/email`) and by the MCP email tools, so the admin UI and
 * Claude can never drift apart on validation, caps or logging.
 */

export const MAX_SUBJECT = 200;
export const MAX_HTML = 200_000;
/** `{{placeholder}}` rendering is one send per recipient, so it is capped lower. */
export const MAX_PERSONALIZED = 200;
/** Resend batch size used for non-personalized sends. */
export const SEND_BATCH = 100;
export const ALLOWED_ROLES = ["admin", "moderator", "user"] as const;

const HAS_PLACEHOLDERS = /\{\{\s*[\w.]+/;
const UNSAFE_HTML = /(<script[\s>]|<style[\s>])/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** An error whose message is safe to show an admin or an MCP client. */
export class EmailCampaignError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "EmailCampaignError";
    this.status = status;
  }
}

export type EmailRecipient = { id: string; name: string; email: string };

export type EmailAudience =
  | { type: "all" }
  | { type: "role"; roles?: string[] }
  | { type: "emails"; emails?: string[] };

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

/** Trim, lowercase, de-duplicate and validate a list of addresses. */
export function normalizeEmails(emails: unknown, max: number): string[] {
  const list = Array.isArray(emails) ? emails : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const email = String(raw ?? "").trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email) || seen.has(email)) continue;
    seen.add(email);
    out.push(email);
  }
  if (out.length === 0) throw new EmailCampaignError(400, "No valid email addresses");
  if (out.length > max) {
    throw new EmailCampaignError(400, `Select at most ${max} recipients`);
  }
  return out;
}

/**
 * Effective subject + body for a template id. Built-in ids resolve through
 * their saved admin override; `custom_<oid>` ids resolve to the custom
 * template itself (the admin routes only ever handled the built-ins).
 */
export async function resolveTemplateContent(
  templateId: string,
): Promise<{ subject: string; body: string }> {
  if (isCustomTemplateId(templateId)) {
    const custom = (await listCustomTemplates()).find((t) => t.id === templateId);
    if (!custom) throw new EmailCampaignError(400, "Unknown template");
    return { subject: custom.subject ?? "", body: custom.body ?? "" };
  }
  const template = await resolveEmailTemplate(templateId);
  if (!template) throw new EmailCampaignError(400, "Unknown template");
  return template;
}

/**
 * Validate the outgoing content. `subject` / `html` are optional when a
 * `templateId` is given: the template fills them in server-side.
 */
export async function resolveContent(input: {
  subject?: string;
  html?: string;
  templateId?: string;
}): Promise<{ subject: string; html: string; templateId?: string }> {
  const templateId = input.templateId?.trim() || undefined;
  let subject = (input.subject ?? "").trim();
  let html = input.html ?? "";

  if (templateId) {
    const template = await resolveTemplateContent(templateId);
    subject = template.subject || subject;
    html = template.body || html;
  }

  if (!subject) throw new EmailCampaignError(400, "Subject is required (max 200 chars)");
  if (subject.length > MAX_SUBJECT) {
    throw new EmailCampaignError(400, "Subject is required (max 200 chars)");
  }
  if (!html.trim()) throw new EmailCampaignError(400, "Email HTML is required");
  if (html.length > MAX_HTML) throw new EmailCampaignError(400, "Email HTML is too large");
  if (UNSAFE_HTML.test(html)) {
    throw new EmailCampaignError(400, "scripts/styles are not allowed in email HTML");
  }

  return { subject, html, templateId };
}

// ---------------------------------------------------------------------------
// Recipients
// ---------------------------------------------------------------------------

function assertCount(recipients: EmailRecipient[], max: number): EmailRecipient[] {
  if (recipients.length === 0) {
    throw new EmailCampaignError(400, "No recipients resolved for this audience");
  }
  if (recipients.length > max) {
    throw new EmailCampaignError(400, `Select at most ${max} recipients`);
  }
  return recipients;
}

/** De-duplicate by address, keeping the first row for each email. */
function dedupe(recipients: EmailRecipient[]): EmailRecipient[] {
  const seen = new Set<string>();
  const out: EmailRecipient[] = [];
  for (const r of recipients) {
    const email = r.email.trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email) || seen.has(email)) continue;
    seen.add(email);
    out.push({ id: r.id, name: r.name ?? "", email });
  }
  return out;
}

export async function recipientsFromEmails(emails: unknown, max: number): Promise<EmailRecipient[]> {
  return normalizeEmails(emails, max).map((email) => ({ id: "", name: "", email }));
}

export async function recipientsFromUsers(userIds: unknown, max: number): Promise<EmailRecipient[]> {
  const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String).filter(Boolean))];
  if (ids.length === 0) throw new EmailCampaignError(400, "No recipients selected");
  if (ids.length > max) throw new EmailCampaignError(400, `Select at most ${max} recipients`);

  await connectDb();
  const users = await User.find({ _id: { $in: ids } }, { name: 1, email: 1 }).lean();
  const recipients = dedupe(
    users.map((u) => ({
      id: u._id.toString(),
      name: (u.name as string) ?? "",
      email: (u.email as string) ?? "",
    })),
  );
  if (recipients.length === 0) {
    throw new EmailCampaignError(400, "No recipients have an email address");
  }
  return assertCount(recipients, max);
}

/**
 * Leads by id, by lead list, or by status. Leads without an email address are
 * skipped; the result is de-duplicated by address.
 */
export async function recipientsFromLeads(
  input: { leadIds?: string[]; listId?: string; status?: string },
  max: number,
): Promise<EmailRecipient[]> {
  const query: Record<string, unknown> = { email: { $regex: /@/ } };
  if (input.leadIds?.length) {
    query._id = { $in: [...new Set(input.leadIds.map(String))] };
  } else if (input.listId) {
    query.list = input.listId;
  } else if (input.status) {
    query.status = input.status;
  } else {
    throw new EmailCampaignError(400, "Provide leadIds, listId or status");
  }
  if (input.status) query.status = input.status;

  await connectDb();
  const leads = await Lead.find(query, { name: 1, email: 1 })
    .sort({ createdAt: -1 })
    .limit(max + 1)
    .lean();

  const recipients = dedupe(
    leads.map((l) => ({
      id: l._id.toString(),
      name: (l.name as string) ?? "",
      email: (l.email as string) ?? "",
    })),
  );
  if (recipients.length === 0) {
    throw new EmailCampaignError(400, "No leads with an email address matched");
  }
  return assertCount(recipients, max);
}

/** The admin campaign audience: everyone, one or more roles, or explicit addresses. */
export async function recipientsFromAudience(
  audience: EmailAudience,
  max: number,
): Promise<EmailRecipient[]> {
  if (audience.type === "emails") {
    return recipientsFromEmails(audience.emails, max);
  }

  let query: Record<string, unknown>;
  if (audience.type === "role") {
    const roles = (audience.roles ?? [])
      .map(String)
      .filter((r) => (ALLOWED_ROLES as readonly string[]).includes(r));
    query = { accountType: { $in: roles.length > 0 ? roles : [...ALLOWED_ROLES] } };
  } else {
    query = { accountType: { $in: [...ALLOWED_ROLES] } };
  }

  await connectDb();
  const users = await User.find({ ...query, email: { $regex: /@/ } })
    .select("name email")
    .sort({ createdAt: -1 })
    .limit(max + 1)
    .lean();

  const recipients = dedupe(
    users.map((u) => ({
      id: u._id.toString(),
      name: (u.name as string) ?? "",
      email: (u.email as string) ?? "",
    })),
  );
  return assertCount(recipients, max);
}

// ---------------------------------------------------------------------------
// Send
// ---------------------------------------------------------------------------

export type CampaignSendInput = {
  recipients: EmailRecipient[];
  subject: string;
  html: string;
  templateId?: string;
  /** Free-form campaign label; slugified onto the EmailSend / click rows. */
  campaign?: string;
  /** User id of whoever triggered the send, for the audit trail. */
  triggeredBy?: string;
  kind?: "bulk" | "automation" | "transactional" | "test";
  /** Extra render context per recipient, e.g. `{ lead: { … } }` for lead campaigns. */
  extraPayload?: (recipient: EmailRecipient) => Record<string, unknown>;
};

export type CampaignSendResult = {
  ok: true;
  sent: number;
  total: number;
  failed: string[];
  personalized: boolean;
  campaign: string;
  templateId?: string;
};

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Send one campaign to an already-resolved recipient list. Content with
 * `{{placeholders}}` is rendered per recipient (capped at MAX_PERSONALIZED);
 * everything else goes out in batches of 100.
 */
export async function sendCampaign(input: CampaignSendInput): Promise<CampaignSendResult> {
  const { recipients, subject, html } = input;
  if (recipients.length === 0) {
    throw new EmailCampaignError(400, "No recipients resolved for this audience");
  }

  const campaignSlug =
    emailCampaignSlug(input.campaign ?? input.templateId ?? "") || "admin-campaign";
  const personalized = HAS_PLACEHOLDERS.test(subject) || HAS_PLACEHOLDERS.test(html);
  if (personalized && recipients.length > MAX_PERSONALIZED) {
    throw new EmailCampaignError(
      400,
      `Templates with {{placeholders}} support at most ${MAX_PERSONALIZED} recipients`,
    );
  }

  const tracking = {
    campaign: campaignSlug,
    templateId: input.templateId,
    kind: input.kind ?? "bulk",
    triggeredBy: input.triggeredBy,
  };

  const failed: string[] = [];
  if (personalized) {
    for (const r of recipients) {
      const payload = {
        user: { id: r.id, name: r.name, email: r.email },
        ...(input.extraPayload?.(r) ?? {}),
      };
      const res = await sendEmail({
        to: r.email,
        subject: renderEmailSubject(subject, payload),
        html: renderEmailTemplate(html, payload),
        tracking,
      });
      if (!res.ok) failed.push(r.email);
    }
  } else {
    for (const batch of chunk(recipients, SEND_BATCH)) {
      const res = await sendEmail({
        to: batch.map((r) => r.email),
        subject,
        html,
        tracking,
      });
      if (!res.ok) failed.push(...batch.map((r) => r.email));
    }
  }

  return {
    ok: true,
    sent: recipients.length - failed.length,
    total: recipients.length,
    failed,
    personalized,
    campaign: campaignSlug,
    templateId: input.templateId,
  };
}
