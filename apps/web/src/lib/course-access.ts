import "server-only";

import { PlatformReview } from "@/lib/models/platform-review";
import { flatIndexOf } from "@/lib/course-preview";

/**
 * Review-gated access for free enrollments.
 *
 * The rule (as specified): when a course has the review gate enabled, a student
 * who enrolled for free (no paid order) can open only the first
 * `reviewGateFreeLessons` lessons until they leave a platform review about the
 * app. Review is checked FIRST — if the user already reviewed, the gate never
 * applies. Paid students and staff are never gated.
 */

export type ReviewGateState = {
  /** The gate is switched on for this course. */
  active: boolean;
  /** Number of leading lessons that stay free before the gate kicks in. */
  freeLessons: number;
  /** The user has already left a platform review (about the app). */
  hasReview: boolean;
  /** Gate applies to this user (free enrollment + no review yet). */
  locked: boolean;
};

export async function reviewGateState(opts: {
  course: { reviewGateEnabled?: boolean; reviewGateFreeLessons?: number };
  userId: string | null;
  email?: string | null;
  /** True when the enrollment has no paid order (i.e. it was free). */
  freeEnrollment: boolean;
}): Promise<ReviewGateState> {
  const active = opts.course.reviewGateEnabled === true;
  const freeLessons = Math.max(0, opts.course.reviewGateFreeLessons ?? 5);

  // Review is checked first — an existing review disables the gate.
  let hasReview = false;
  if (active && opts.freeEnrollment && (opts.userId || opts.email)) {
    const or: Record<string, unknown>[] = [];
    if (opts.userId) or.push({ user: opts.userId });
    if (opts.email) or.push({ email: String(opts.email).trim().toLowerCase() });
    if (or.length) {
      hasReview = Boolean(await PlatformReview.exists({ $or: or }));
    }
  }

  const locked = active && opts.freeEnrollment && !hasReview;
  return { active, freeLessons, hasReview, locked };
}

/** Whether a specific flat lesson index is locked behind the review gate. */
export function lessonLockedByReview(state: ReviewGateState, flatIndex: number): boolean {
  return state.locked && flatIndex >= state.freeLessons;
}

/** Convenience for module/lesson-position callers (quiz routes): resolve the flat
 *  index internally and report whether that lesson is review-locked. */
export async function isLessonReviewLocked(opts: {
  course: {
    reviewGateEnabled?: boolean;
    reviewGateFreeLessons?: number;
    modules?: { lessons?: unknown[] | null }[] | null;
  };
  userId: string | null;
  email?: string | null;
  freeEnrollment: boolean;
  moduleIndex: number;
  lessonIndex: number;
}): Promise<boolean> {
  const flat = flatIndexOf(opts.course as never, opts.moduleIndex, opts.lessonIndex);
  if (flat < 0) return false;
  const state = await reviewGateState({
    course: opts.course,
    userId: opts.userId,
    email: opts.email,
    freeEnrollment: opts.freeEnrollment,
  });
  return lessonLockedByReview(state, flat);
}
