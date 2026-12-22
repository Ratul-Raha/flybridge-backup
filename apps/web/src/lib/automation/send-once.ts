/**
 * "Send this email at most once" policy for automations.
 *
 * Pure and dependency-free (no `server-only`, no Mongo) so it can be unit
 * tested; the database-backed ledger lives in `lib/automation/send-ledger.ts`.
 *
 * Why: the "Certificate push at 50% progress" automation is gated on
 * `progress_gte 50`, which is a *state*, not a crossing. `course.progress_updated`
 * fires on every quiz submission (including retakes), so once a learner is
 * above 50% the email re-sent on every update — 57 times in 30 days for one
 * recipient. The same template is also the Day-12 step of the onboarding
 * nurture, which is a second way to send it twice.
 */

export type SendOnceScope = {
  userId?: string | null;
  /** Course the send belongs to, or null for a course-less step (nurture Day 12). */
  courseId?: string | null;
  templateId?: string | null;
};

export type SendLedger = {
  /** Has this exact (user, course, template) already been sent? */
  has(userId: string, courseId: string | null, templateId: string): Promise<boolean>;
  /** Has this user already received this template for any course? */
  hasAny(userId: string, templateId: string): Promise<boolean>;
  /** Record the send. Returns false when another request claimed it first. */
  claim(userId: string, courseId: string | null, templateId: string): Promise<boolean>;
};

/**
 * Templates that must only ever go out once per learner, regardless of how
 * often their trigger fires. `nurture-certificate` is used by both the 50%
 * progress automation and the Day-12 nurture step.
 */
export const SEND_ONCE_TEMPLATES = new Set(["nurture-certificate"]);

export function isSendOnceTemplate(templateId?: string | null, nodeFlag?: boolean): boolean {
  if (nodeFlag === true) return true;
  return !!templateId && SEND_ONCE_TEMPLATES.has(templateId);
}

/** Pull the (user, course, template) scope out of an event payload. */
export function scopeFromPayload(
  payload: Record<string, unknown> | null | undefined,
  templateId: string | null | undefined,
): SendOnceScope {
  const user = (payload?.user ?? {}) as { id?: unknown };
  const course = (payload?.course ?? {}) as { id?: unknown };
  const userId = typeof user.id === "string" && user.id ? user.id : null;
  const courseId = typeof course.id === "string" && course.id ? course.id : null;
  return { userId, courseId, templateId: templateId ?? null };
}

/**
 * Decide whether this send may go out, claiming it when it may.
 *
 * - Per (user, course, template): a learner gets the certificate email once per
 *   course, no matter how many progress updates arrive.
 * - Course-less sends (nurture Day 12) are suppressed if the learner already
 *   received that template for any course, and a course send is suppressed if
 *   the course-less nurture step already sent it — so the two automations can
 *   never both email the same person.
 *
 * Returns true when the caller should send. A missing user or template means
 * there is nothing to key on, so the send is allowed.
 */
export async function claimSendOnce(
  ledger: SendLedger,
  scope: SendOnceScope,
): Promise<boolean> {
  const userId = scope.userId ?? null;
  const templateId = scope.templateId ?? null;
  if (!userId || !templateId) return true;

  const courseId = scope.courseId ?? null;

  if (courseId === null) {
    if (await ledger.hasAny(userId, templateId)) return false;
    return ledger.claim(userId, null, templateId);
  }

  if (await ledger.has(userId, courseId, templateId)) return false;
  // The nurture step has no course context; if it already sent this template,
  // do not send it again for a course.
  if (await ledger.has(userId, null, templateId)) return false;
  return ledger.claim(userId, courseId, templateId);
}
