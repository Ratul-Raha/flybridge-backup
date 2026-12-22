import "server-only";

import { Resend } from "resend";

import { rewriteEmailLinks } from "./email-tracking";
import {
  MAX_TO_PER_SEND,
  sendBulk,
  type BatchLogEntry,
  type BulkRecipient,
  type MailerSend,
} from "./email/bulk";
import { suppressedEmails } from "./email/opt-out";

export { MAX_TO_PER_SEND };

// ---------------------------------------------------------------------------
// Core send
// ---------------------------------------------------------------------------

export type EmailTrackingContext = {
  /** Campaign slug stored on click rows and copied into utm_campaign. */
  campaign?: string;
  templateId?: string;
  /** Set false to leave links untouched (e.g. purely transactional mail). */
  trackLinks?: boolean;
  /** Send origin recorded on the EmailSend log row (bulk/automation/…). */
  kind?: "bulk" | "automation" | "transactional" | "test";
  /** User id of the admin who triggered the send (for the audit trail). */
  triggeredBy?: string;
};

type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  /** Click-tracking context; same-site links are wrapped in `/e/{token}`
   *  redirects unless `trackLinks: false` or tracking is unconfigured. */
  tracking?: EmailTrackingContext;
};

export type SendEmailResult = {
  ok: boolean;
  error?: string;
  /** Recipients the provider accepted. */
  sent: number;
  /** Recipients we attempted after filtering. */
  total: number;
  failed: string[];
  batches: BatchLogEntry[];
  skipped: { invalid: number; suppressed: number; duplicate: number };
};

export type BulkEmailInput = {
  recipients: BulkRecipient[];
  subject: string;
  html: string;
  /** Per-recipient rendering; one provider call per person. */
  render?: (recipient: BulkRecipient) => { subject: string; html: string };
  from?: string;
  tracking?: EmailTrackingContext;
  batchSize?: number;
  delayMs?: number;
  retries?: number;
};

/**
 * The mailer. `EMAIL_DRY_RUN=1` swaps Resend for a no-op that only logs, so a
 * campaign can be exercised end to end without delivering anything.
 */
function createMailer(apiKey: string): MailerSend {
  if (process.env.EMAIL_DRY_RUN === "1") {
    return async ({ to, subject }) => {
      console.info(`[email dry-run] ${to.length} recipient(s) — ${subject}`);
      return { error: null };
    };
  }
  const resend = new Resend(apiKey);
  return async ({ from, to, subject, html }) => {
    const result = await resend.emails.send({ from, to, subject, html });
    return { error: result.error ?? null };
  };
}

/**
 * Send to many recipients.
 *
 * Recipients are filtered (no address, duplicates, unsubscribed), split into
 * batches of at most `MAX_TO_PER_SEND` — the provider rejects a longer `to`
 * array — paced with a small delay, and a failed batch is retried. Each batch
 * gets its own EmailSend row, so a partial failure can never be counted as a
 * fully successful send.
 */
export async function sendBulkEmail(input: BulkEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = input.from ?? process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.error("email: RESEND_API_KEY / EMAIL_FROM not configured");
    return {
      ok: false,
      error: "Email not configured",
      sent: 0,
      total: 0,
      failed: [],
      batches: [],
      skipped: { invalid: 0, suppressed: 0, duplicate: 0 },
    };
  }

  if (!input.recipients || input.recipients.length === 0) {
    return {
      ok: false,
      error: "No recipients",
      sent: 0,
      total: 0,
      failed: [],
      batches: [],
      skipped: { invalid: 0, suppressed: 0, duplicate: 0 },
    };
  }

  const single = input.recipients.length === 1;
  const html =
    input.tracking?.trackLinks === false
      ? input.html
      : rewriteEmailLinks(input.html, {
          campaign: input.tracking?.campaign,
          templateId: input.tracking?.templateId,
          // Per-recipient tokens only when a single address is sent; batch
          // sends share one token so the same HTML works for the whole chunk.
          recipient: single ? input.recipients[0].email : undefined,
        });

  const kind = input.tracking?.kind ?? "transactional";

  const result = await sendBulk(
    {
      from,
      recipients: input.recipients,
      subject: input.subject,
      html,
      render: input.render,
      batchSize: input.batchSize,
      delayMs: input.delayMs,
      retries: input.retries,
    },
    {
      send: createMailer(apiKey),
      // Transactional mail (receipts, access) ignores marketing opt-outs.
      suppressed: kind === "transactional" ? undefined : (emails) => suppressedEmails(emails),
      log: (entry) =>
        logSend(
          {
            subject: entry.subject,
            tracking: input.tracking,
          },
          entry.recipients,
          entry.status,
          entry.error,
        ),
    },
  );

  return {
    ok: result.ok,
    error: result.error,
    sent: result.sent,
    total: result.total,
    failed: result.failed,
    batches: result.batches,
    skipped: result.skipped,
  };
}

/** Single logical email to one or more addresses. */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = Array.isArray(input.to) ? input.to : [input.to];
  return sendBulkEmail({
    recipients: to.map((email) => ({ email: String(email ?? "") })),
    subject: input.subject,
    html: input.html,
    from: input.from,
    tracking: input.tracking,
  });
}

async function logSend(
  input: { subject: string; tracking?: EmailTrackingContext },
  recipients: number,
  status: "sent" | "failed",
  error?: string,
): Promise<void> {
  try {
    const { connectDb } = await import("./db");
    await connectDb();
    const { EmailSend } = await import("./models/email-send");
    await EmailSend.create({
      kind: input.tracking?.kind ?? "transactional",
      campaign: input.tracking?.campaign ?? "email",
      templateId: input.tracking?.templateId,
      subject: input.subject.slice(0, 300),
      recipients,
      status,
      error,
      triggeredBy: input.tracking?.triggeredBy,
    });
  } catch (logError) {
    // Logging must never break the send itself.
    console.error("email send logging error", logError);
  }
}
