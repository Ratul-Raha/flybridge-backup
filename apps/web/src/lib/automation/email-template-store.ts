import "server-only";

import { connectDb } from "@/lib/db";
import { EmailTemplateOverride } from "@/lib/models/email-template";
import { CustomEmailTemplate } from "@/lib/models/custom-email-template";
import { EMAIL_TEMPLATES, emailTemplateById, type EmailTemplate } from "./email-templates";

export type ResolvedEmailTemplate = {
  subject: string;
  body: string;
  custom: boolean;
  updatedAt?: string;
};

export type EmailTemplateOverrideInput = {
  subject: string;
  body: string;
};

/** Fetch all saved overrides keyed by template id. */
export async function loadEmailTemplateOverrides(): Promise<Record<string, EmailTemplateOverrideInput>> {
  try {
    await connectDb();
    const docs = await EmailTemplateOverride.find().select("templateId subject body").lean();
    const map: Record<string, EmailTemplateOverrideInput> = {};
    for (const d of docs) {
      map[d.templateId] = { subject: d.subject ?? "", body: d.body ?? "" };
    }
    return map;
  } catch (error) {
    console.error("[email-templates] failed to load overrides:", error);
    return {};
  }
}

/** Built-in templates with any saved admin overrides applied. */
export async function mergedTemplates(): Promise<EmailTemplate[]> {
  const [overrides, custom] = await Promise.all([
    loadEmailTemplateOverrides(),
    listCustomTemplates(),
  ]);
  const builtins = EMAIL_TEMPLATES.map((t) => {
    const o = overrides[t.id];
    if (!o || (!o.subject && !o.body)) return t;
    return { ...t, subject: o.subject || t.subject, body: o.body || t.body };
  });
  return [...builtins, ...custom];
}

/** Resolve the effective template (subject + body) for a single template id. */
export async function resolveEmailTemplate(
  templateId: string
): Promise<{ subject: string; body: string } | undefined> {
  const builtin = emailTemplateById(templateId);
  if (!builtin) return undefined;
  try {
    await connectDb();
    const override = await EmailTemplateOverride.findOne({ templateId }).select("subject body").lean();
    if (!override || (!override.subject && !override.body)) {
      return { subject: builtin.subject, body: builtin.body };
    }
    return {
      subject: override.subject || builtin.subject,
      body: override.body || builtin.body,
    };
  } catch (error) {
    console.error("[email-templates] failed to resolve override:", error);
    return { subject: builtin.subject, body: builtin.body };
  }
}

export async function saveEmailTemplateOverride(
  templateId: string,
  input: EmailTemplateOverrideInput,
  userId: string | undefined
): Promise<{ ok: boolean; error?: string }> {
  if (!emailTemplateById(templateId)) {
    return { ok: false, error: "Unknown template" };
  }
  if (typeof input.subject !== "string" || typeof input.body !== "string") {
    return { ok: false, error: "subject and body are required" };
  }
  if (!input.subject.trim() || !input.body.trim()) {
    return { ok: false, error: "Subject and body cannot be empty" };
  }
  await connectDb();
  await EmailTemplateOverride.findOneAndUpdate(
    { templateId },
    { $set: { subject: input.subject, body: input.body, updatedBy: userId } },
    { upsert: true }
  );
  return { ok: true };
}

export async function resetEmailTemplateOverride(templateId: string): Promise<{ ok: boolean; error?: string }> {
  if (!emailTemplateById(templateId)) {
    return { ok: false, error: "Unknown template" };
  }
  await connectDb();
  await EmailTemplateOverride.deleteOne({ templateId });
  return { ok: true };
}

export const CUSTOM_TEMPLATE_PREFIX = "custom_";

export function customTemplateId(oid: string): string {
  return `${CUSTOM_TEMPLATE_PREFIX}${oid}`;
}

export function isCustomTemplateId(id: string): boolean {
  return id.startsWith(CUSTOM_TEMPLATE_PREFIX);
}

function stripCustomTemplatePrefix(id: string): string {
  return isCustomTemplateId(id) ? id.slice(CUSTOM_TEMPLATE_PREFIX.length) : id;
}

export type CustomTemplateInput = {
  name: string;
  description?: string;
  subject: string;
  body: string;
};

function validateCustomTemplate(input: CustomTemplateInput): string | null {
  if (typeof input.name !== "string" || !input.name.trim()) return "Name is required";
  if (typeof input.subject !== "string" || !input.subject.trim()) return "Subject cannot be empty";
  if (typeof input.body !== "string" || !input.body.trim()) return "HTML body cannot be empty";
  return null;
}

/** Admin-created templates, shaped like `EmailTemplate` so they merge into the
 *  browser and the composer picker. They carry no event binding (`events: []`). */
export async function listCustomTemplates(): Promise<EmailTemplate[]> {
  try {
    await connectDb();
    const docs = await CustomEmailTemplate.find().sort({ updatedAt: -1 }).lean();
    return docs.map((d) => ({
      id: customTemplateId(d._id.toString()),
      name: d.name,
      description: d.description ?? "",
      previewBody: d.description ?? "Custom email template",
      events: [],
      subject: d.subject ?? "",
      body: d.body ?? "",
    }));
  } catch (error) {
    console.error("[email-templates] failed to load custom templates:", error);
    return [];
  }
}

export async function createCustomTemplate(
  input: CustomTemplateInput,
  userId: string | undefined
): Promise<{ ok: boolean; error?: string; id?: string }> {
  const invalid = validateCustomTemplate(input);
  if (invalid) return { ok: false, error: invalid };
  await connectDb();
  const doc = await CustomEmailTemplate.create({
    name: input.name.trim(),
    description: (input.description ?? "").trim(),
    subject: input.subject,
    body: input.body,
    createdBy: userId,
  });
  return { ok: true, id: customTemplateId(doc._id.toString()) };
}

export async function updateCustomTemplate(
  id: string,
  input: CustomTemplateInput,
  userId: string | undefined
): Promise<{ ok: boolean; error?: string }> {
  const invalid = validateCustomTemplate(input);
  if (invalid) return { ok: false, error: invalid };
  await connectDb();
  const doc = await CustomEmailTemplate.findByIdAndUpdate(
    stripCustomTemplatePrefix(id),
    {
      $set: {
        name: input.name.trim(),
        description: (input.description ?? "").trim(),
        subject: input.subject,
        body: input.body,
        updatedBy: userId,
      },
    },
    { new: true }
  );
  if (!doc) return { ok: false, error: "Template not found" };
  return { ok: true };
}

export async function deleteCustomTemplate(id: string): Promise<{ ok: boolean; error?: string }> {
  await connectDb();
  const res = await CustomEmailTemplate.findByIdAndDelete(stripCustomTemplatePrefix(id));
  if (!res) return { ok: false, error: "Template not found" };
  return { ok: true };
}