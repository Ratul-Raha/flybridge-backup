import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildReviewQueue,
  dailyGoalMet,
  nextStreak,
  scoreFromPrompts,
  utcDay,
  type ReviewableTrap,
} from "./spoken-english/progress.ts";

test("utcDay returns a stable UTC day key", () => {
  assert.equal(utcDay("2026-12-21T23:30:00Z"), "2026-12-21");
  assert.equal(utcDay(new Date("2026-12-21T00:30:00+06:00")), "2026-12-20");
});

test("streak grows on consecutive days, holds on the same day, resets after a gap", () => {
  assert.equal(nextStreak(0, null, "2026-12-21"), 1);
  assert.equal(nextStreak(3, "2026-12-21", "2026-12-21"), 3);
  assert.equal(nextStreak(3, "2026-12-20", "2026-12-21"), 4);
  assert.equal(nextStreak(7, "2026-12-18", "2026-12-21"), 1);
});

test("lesson score is passed / scored as a percentage", () => {
  assert.equal(scoreFromPrompts(3, 4), 75);
  assert.equal(scoreFromPrompts(0, 0), 0);
  assert.equal(scoreFromPrompts(5, 5), 100);
  assert.equal(scoreFromPrompts(9, 5), 100); // capped
});

test("daily goal is met at or above the goal", () => {
  assert.equal(dailyGoalMet(0, 1), false);
  assert.equal(dailyGoalMet(1, 1), true);
  assert.equal(dailyGoalMet(1, 2), false);
  assert.equal(dailyGoalMet(2, 2), true);
});

function trap(overrides: Partial<ReviewableTrap> & { trapId: string }): ReviewableTrap {
  return {
    lessonId: "u01-l01",
    right: "I'm Rafi.",
    hits: 2,
    lastHitAt: "2026-12-20T10:00:00Z",
    reviewedAt: null,
    ...overrides,
  };
}

test("review queue contains only frequent, un-reviewed traps, most-hit first", () => {
  const queue = buildReviewQueue(
    [
      trap({ trapId: "once", hits: 1 }),
      trap({ trapId: "cooled", reviewedAt: "2026-12-20T10:00:00Z" }),
      trap({ trapId: "fresh-reviewed", reviewedAt: "2026-12-21T10:00:00Z" }),
      trap({ trapId: "two", hits: 2 }),
      trap({ trapId: "five", hits: 5 }),
    ],
    "2026-12-21T12:00:00Z"
  );
  assert.deepEqual(
    queue.map((q) => q.trapId),
    ["five", "two"]
  );
  assert.equal(queue[0]?.right, "I'm Rafi.");
});

test("review queue is capped at five items", () => {
  const traps = Array.from({ length: 8 }, (_, i) =>
    trap({ trapId: `t${i}`, hits: 3, lastHitAt: `2026-12-2${i}T10:00:00Z` })
  );
  assert.equal(buildReviewQueue(traps, "2026-12-21T12:00:00Z").length, 5);
});
