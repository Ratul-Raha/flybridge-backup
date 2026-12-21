/**
 * Pure progress helpers. Kept separate from mongoose so the streak, review
 * queue and score rules can be unit tested without a database.
 */
export const REVIEW_AFTER_HITS = 2;
export const REVIEW_COOLDOWN_DAYS = 7;

/** UTC day key, so a streak never depends on the learner's timezone. */
export function utcDay(date: Date | string | number = Date.now()): string {
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
}

function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1) / 86_400_000;
}

/**
 * Consecutive-day streak. Completing twice on the same day never advances it;
 * a gap resets it to 1.
 */
export function nextStreak(
  prevCount: number,
  lastCompletedDay: string | null | undefined,
  today: string = utcDay()
): number {
  if (!lastCompletedDay) return 1;
  if (lastCompletedDay === today) return Math.max(1, prevCount);
  if (dayNumber(today) - dayNumber(lastCompletedDay) === 1) {
    return Math.max(1, prevCount) + 1;
  }
  return 1;
}

export type ReviewableTrap = {
  trapId: string;
  lessonId: string;
  right: string;
  hits: number;
  lastHitAt: Date | string | number;
  reviewedAt?: Date | string | number | null;
};

export type ReviewItem = {
  trapId: string;
  lessonId: string;
  right: string;
  hits: number;
};

/**
 * Traps hit at least twice and not reviewed in the cooldown window become a
 * quick-drill queue. Most-hit first, capped at five to keep it a quick review.
 */
export function buildReviewQueue(
  traps: ReviewableTrap[],
  now: Date | string | number = Date.now(),
  limit = 5
): ReviewItem[] {
  const today = dayNumber(utcDay(now));
  return traps
    .filter((t) => t.hits >= REVIEW_AFTER_HITS)
    .filter((t) => {
      if (!t.reviewedAt) return true;
      return today - dayNumber(utcDay(t.reviewedAt)) >= REVIEW_COOLDOWN_DAYS;
    })
    .sort((a, b) => b.hits - a.hits || +new Date(b.lastHitAt) - +new Date(a.lastHitAt))
    .slice(0, limit)
    .map(({ trapId, lessonId, right, hits }) => ({ trapId, lessonId, right, hits }));
}

/** Lesson score from deterministic results: 100 per passed prompt. */
export function scoreFromPrompts(passed: number, scored: number): number {
  if (scored <= 0) return 0;
  const cappedPassed = Math.max(0, Math.min(scored, passed));
  return Math.round((cappedPassed / scored) * 100);
}

export function dailyGoalMet(completedToday: number, goal: number): boolean {
  return completedToday >= Math.max(1, goal);
}
