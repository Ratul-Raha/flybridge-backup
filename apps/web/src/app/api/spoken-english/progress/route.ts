import { NextRequest, NextResponse } from "next/server";

import { connectDb } from "@/lib/db";
import { readSession } from "@/lib/auth/session";
import { revalidateUserDashboard } from "@/lib/dashboard/tags";
import { Course } from "@/lib/models/course";
import {
  SpokenEnglishProgress,
  SpokenEnglishTrapHit,
  type SpokenEnglishProgressDoc,
  type SpokenEnglishTrapHitDoc,
} from "@/lib/models/spoken-english-progress";
import { recordQuizScore } from "@/lib/courses/record-quiz-score";
import {
  buildReviewQueue,
  dailyGoalMet,
  nextStreak,
  scoreFromPrompts,
  utcDay,
} from "@/lib/spoken-english/progress";

export const runtime = "nodejs";

const COURSE_SLUG = "easy-smart-spoken-english";

type TrapHitInput = { trapId: string; right: string };

type CompletionInput = {
  lessonId: string;
  unit: number;
  number: number;
  totalPrompts: number;
  passedPrompts: number;
  trapHits: TrapHitInput[];
  mastered: boolean;
};

function readCompletion(value: unknown): CompletionInput | null {
  const body = (value ?? {}) as Record<string, unknown>;
  if (typeof body.lessonId !== "string" || !body.lessonId) return null;
  const trapHits: TrapHitInput[] = Array.isArray(body.trapHits)
    ? body.trapHits
        .filter((h): h is Record<string, unknown> => !!h && typeof h === "object")
        .map((h) => ({
          trapId: typeof h.trapId === "string" ? h.trapId : "",
          right: typeof h.right === "string" ? h.right : "",
        }))
        .filter((h) => h.trapId && h.right)
    : [];
  return {
    lessonId: body.lessonId,
    unit: Number.isFinite(body.unit) ? Math.max(1, Math.floor(body.unit as number)) : 1,
    number: Number.isFinite(body.number) ? Math.max(1, Math.floor(body.number as number)) : 1,
    totalPrompts: Number.isFinite(body.totalPrompts) ? Math.max(0, Math.floor(body.totalPrompts as number)) : 0,
    passedPrompts: Number.isFinite(body.passedPrompts) ? Math.max(0, Math.floor(body.passedPrompts as number)) : 0,
    trapHits: trapHits.slice(0, 20),
    mastered: body.mastered === true,
  };
}

type CompletedLesson = {
  lessonId: string;
  unit: number;
  number: number;
  score: number;
  totalPrompts: number;
  passedPrompts: number;
  attempts: number;
  completedAt: Date;
};

async function summary(userId: string) {
  const [progress, traps] = await Promise.all([
    SpokenEnglishProgress.findOne({ user: userId }).lean(),
    SpokenEnglishTrapHit.find({ user: userId }).lean(),
  ]);
  const today = utcDay();
  const completedLessons = ((progress?.completedLessons ?? []) as unknown as CompletedLesson[]);
  const completedToday = completedLessons.filter(
    (l) => utcDay(l.completedAt) === today
  ).length;
  const goal = Math.max(1, (progress?.dailyGoal as number | undefined) ?? 1);
  return {
    completedLessons,
    streak: (progress?.streakCount as number | undefined) ?? 0,
    lastCompletedDay: (progress?.lastCompletedDay as string | null | undefined) ?? null,
    dailyGoal: goal,
    completedToday,
    goalMet: dailyGoalMet(completedToday, goal),
    masteredUnits: ((progress?.masteredUnits ?? []) as number[]),
    reviewQueue: buildReviewQueue(traps as unknown as Parameters<typeof buildReviewQueue>[0]),
  };
}

export async function GET() {
  try {
    const session = await readSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await connectDb();
    return NextResponse.json(await summary(session.userId), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("spoken-english progress GET error", err);
    return NextResponse.json({ error: "Failed to load progress" }, { status: 500 });
  }
}

/** Mark a review-queue trap as practiced, so it leaves the queue for a week. */
export async function PATCH(request: NextRequest) {
  try {
    const session = await readSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const trapId = typeof body.trapId === "string" ? body.trapId : "";
    if (!trapId) return NextResponse.json({ error: "Missing trapId" }, { status: 400 });
    await connectDb();
    await SpokenEnglishTrapHit.updateOne(
      { user: session.userId, trapId },
      { $set: { reviewedAt: new Date() }, $inc: { reviewCount: 1 } }
    );
    return NextResponse.json(await summary(session.userId));
  } catch (err) {
    console.error("spoken-english progress PATCH error", err);
    return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await readSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const input = readCompletion(await request.json().catch(() => ({})));
    if (!input) {
      return NextResponse.json({ error: "Missing lessonId" }, { status: 400 });
    }
    await connectDb();

    const score = scoreFromPrompts(input.passedPrompts, input.totalPrompts);
    const now = new Date();
    const today = utcDay(now);

    // The simulator is the quiz for Unit 1: overwrite this lesson's score.
    const course = await Course.findOne({ slug: COURSE_SLUG }).lean();
    if (course) {
      const totalLessons = (course.modules ?? []).reduce(
        (n, m) => n + (m.lessons?.length ?? 0),
        0
      );
      await recordQuizScore({
        userId: session.userId,
        courseId: course._id,
        courseSlug: course.slug,
        totalLessons,
        moduleIndex: input.unit - 1,
        lessonIndex: input.number - 1,
        score,
        totalQuestions: input.totalPrompts,
        correctCount: input.passedPrompts,
      });
    }

    const existing = (await SpokenEnglishProgress.findOne({
      user: session.userId,
    }).lean()) as SpokenEnglishProgressDoc | null;

    const previous = ((existing?.completedLessons ?? []) as unknown as CompletedLesson[]);
    const idx = previous.findIndex((l) => l.lessonId === input.lessonId);
    const entry: CompletedLesson = {
      lessonId: input.lessonId,
      unit: input.unit,
      number: input.number,
      score,
      totalPrompts: input.totalPrompts,
      passedPrompts: input.passedPrompts,
      attempts: idx >= 0 ? (previous[idx].attempts ?? 1) + 1 : 1,
      completedAt: now,
    };
    const completedLessons = idx >= 0
      ? previous.map((l, i) => (i === idx ? entry : l))
      : [...previous, entry];

    const previousMastered = ((existing?.masteredUnits ?? []) as number[]);
    const masteredUnits = input.mastered && score >= 60
      ? [...new Set([...previousMastered, input.unit])]
      : previousMastered;

    await SpokenEnglishProgress.findOneAndUpdate(
      { user: session.userId },
      {
        $setOnInsert: { user: session.userId, dailyGoal: 1 },
        $set: {
          completedLessons,
          streakCount: nextStreak(existing?.streakCount ?? 0, existing?.lastCompletedDay, today),
          lastCompletedDay: today,
          masteredUnits,
        },
      },
      { upsert: true }
    );

    await Promise.all(
      input.trapHits.map((hit) =>
        SpokenEnglishTrapHit.findOneAndUpdate(
          { user: session.userId, trapId: hit.trapId },
          {
            $setOnInsert: {
              user: session.userId,
              trapId: hit.trapId,
              lessonId: input.lessonId,
            },
            $set: { right: hit.right, lessonId: input.lessonId, lastHitAt: now },
            $inc: { hits: 1 },
          },
          { upsert: true }
        )
      )
    );

    revalidateUserDashboard();
    return NextResponse.json(await summary(session.userId));
  } catch (err) {
    console.error("spoken-english progress POST error", err);
    return NextResponse.json(
      { error: "Failed to save progress", detail: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}
