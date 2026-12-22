/**
 * Bulk email delivery: batching, pacing, retries and per-batch logging.
 *
 * Kept free of `server-only`, Resend and Mongo imports on purpose — the mailer,
 * the logger and the suppression lookup are injected, so this module can be
 * unit-tested with a mock mailer and no network or database.
 *
 * Why it exists: the provider rejects a `to` array longer than 50
 * ("Field `to` has a maximum of 50 items"), so a 500-recipient announcement
 * sent as one call failed outright and nobody received it.
 */

export const MAX_TO_PER_SEND = 50;
export const DEFAULT_BATCH_DELAY_MS = 250;
export const DEFAULT_RETRIES = 2;
export const DEFAULT_CONCURRENCY = 5;

export type BulkRecipient = { email: string; name?: string; id?: string };

export type MailerSend = (args: {
  from: string;
  to: string[];
  subject: string;
  html: string;
}) => Promise<{ error?: { message?: string } | null | undefined }>;

export type BatchLogEntry = {
  index: number;
  recipients: number;
  status: "sent" | "failed";
  attempts: number;
  error?: string;
  subject: string;
};

export type BulkSendInput = {
  from: string;
  recipients: BulkRecipient[];
  subject: string;
  html: string;
  /** Per-recipient rendering; when set, one provider call per recipient. */
  render?: (recipient: BulkRecipient) => { subject: string; html: string };
  batchSize?: number;
  delayMs?: number;
  retries?: number;
  concurrency?: number;
};

export type BulkDeps = {
  send: MailerSend;
  /** One call per batch, so the send log shows exactly which batch failed. */
  log?: (entry: BatchLogEntry) => Promise<void> | void;
  /** Addresses that must not be emailed (unsubscribed). */
  suppressed?: (emails: string[]) => Promise<string[]> | string[];
  sleep?: (ms: number) => Promise<void>;
};

export type BulkSendResult = {
  /** True only when every batch succeeded. */
  ok: boolean;
  error?: string;
  total: number;
  sent: number;
  failed: string[];
  batches: BatchLogEntry[];
  skipped: { invalid: number; suppressed: number; duplicate: number };
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function errorText(error: { message?: string } | null | undefined): string {
  return error?.message ?? "Unknown error";
}

/**
 * Drop unusable addresses, duplicates and suppressed (unsubscribed) addresses.
 * Everything removed is counted so callers can report it.
 */
export async function prepareRecipients(
  recipients: BulkRecipient[],
  suppressed?: (emails: string[]) => Promise<string[]> | string[],
): Promise<{ sendable: BulkRecipient[]; skipped: BulkSendResult["skipped"] }> {
  const skipped = { invalid: 0, suppressed: 0, duplicate: 0 };
  const seen = new Set<string>();
  const candidates: BulkRecipient[] = [];

  for (const recipient of recipients ?? []) {
    const email = String(recipient?.email ?? "").trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email)) {
      skipped.invalid += 1;
      continue;
    }
    if (seen.has(email)) {
      skipped.duplicate += 1;
      continue;
    }
    seen.add(email);
    candidates.push({ ...recipient, email });
  }

  if (candidates.length > 0 && suppressed) {
    const blocked = new Set(
      (await suppressed(candidates.map((r) => r.email))).map((e) => String(e).trim().toLowerCase()),
    );
    const sendable = candidates.filter((r) => !blocked.has(r.email));
    skipped.suppressed = candidates.length - sendable.length;
    return { sendable, skipped };
  }

  return { sendable: candidates, skipped };
}

async function sendOne(
  send: MailerSend,
  args: { from: string; to: string[]; subject: string; html: string },
): Promise<string | null> {
  try {
    const result = await send(args);
    if (result?.error) return errorText(result.error);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Unknown error";
  }
}

/** Run `worker` over `items` with at most `limit` in flight. */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * Send to many recipients in batches of at most `batchSize` (default 50, the
 * provider limit), pacing the batches and retrying a failed batch.
 *
 * With `render` set, each recipient gets their own provider call so
 * `{{user.name}}` style placeholders resolve per person; without it, each
 * batch is one call with a `to` array.
 */
export async function sendBulk(input: BulkSendInput, deps: BulkDeps): Promise<BulkSendResult> {
  const batchSize = Math.max(1, Math.min(input.batchSize ?? MAX_TO_PER_SEND, MAX_TO_PER_SEND));
  const delayMs = input.delayMs ?? DEFAULT_BATCH_DELAY_MS;
  const retries = Math.max(0, input.retries ?? DEFAULT_RETRIES);
  const concurrency = Math.max(1, input.concurrency ?? DEFAULT_CONCURRENCY);
  const sleep = deps.sleep ?? defaultSleep;

  const { sendable, skipped } = await prepareRecipients(input.recipients, deps.suppressed);
  const batches = chunk(sendable, batchSize);
  const log: BatchLogEntry[] = [];
  const failed: string[] = [];

  for (const [index, batch] of batches.entries()) {
    let pending = batch;
    let attempts = 0;
    let lastError: string | undefined;

    while (pending.length > 0 && attempts <= retries) {
      attempts += 1;
      const errors = new Map<string, string>();

      if (input.render) {
        const results = await mapWithConcurrency(pending, concurrency, async (recipient) => {
          const rendered = input.render!(recipient);
          const error = await sendOne(deps.send, {
            from: input.from,
            to: [recipient.email],
            subject: rendered.subject,
            html: rendered.html,
          });
          return { email: recipient.email, error };
        });
        for (const result of results) {
          if (result.error) errors.set(result.email, result.error);
        }
      } else {
        const error = await sendOne(deps.send, {
          from: input.from,
          to: pending.map((r) => r.email),
          subject: input.subject,
          html: input.html,
        });
        if (error) for (const recipient of pending) errors.set(recipient.email, error);
      }

      pending = pending.filter((recipient) => errors.has(recipient.email));
      lastError = errors.size > 0 ? [...errors.values()][0] : undefined;

      if (pending.length > 0 && attempts <= retries) {
        // Back off a little more on each retry.
        await sleep(delayMs * attempts);
      }
    }

    const entry: BatchLogEntry = {
      index,
      recipients: batch.length,
      status: pending.length === 0 ? "sent" : "failed",
      attempts,
      error: pending.length === 0 ? undefined : lastError,
      subject: input.subject.slice(0, 300),
    };
    log.push(entry);
    failed.push(...pending.map((r) => r.email));

    try {
      await deps.log?.(entry);
    } catch (logError) {
      // Logging must never break the send itself.
      console.error("email batch logging error", logError);
    }

    if (index < batches.length - 1 && delayMs > 0) await sleep(delayMs);
  }

  const sent = sendable.length - failed.length;
  return {
    ok: failed.length === 0,
    error: failed.length > 0 ? (log.find((b) => b.error)?.error ?? "Some batches failed") : undefined,
    total: sendable.length,
    sent,
    failed,
    batches: log,
    skipped,
  };
}
