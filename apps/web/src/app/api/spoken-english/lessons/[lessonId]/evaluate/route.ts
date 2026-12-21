import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { getLesson } from "@/lib/spoken-english/content";
import { buildLessonPrompts } from "@/lib/spoken-english/engine/modes.ts";
import { gradeAnswer, isScored } from "@/lib/spoken-english/engine/grade";
import { detectTraps } from "@/lib/spoken-english/evaluators/traps.ts";

export async function POST(
  request: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  try {
  const session = await readSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

    const { lessonId } = params;
    const body = (await request.json()) as {
      promptId?: string;
      text?: string;
      attempt?: number;
    };
    const promptId = typeof body.promptId === "string" ? body.promptId : "";
    const text = typeof body.text === "string" ? body.text : "";
    const attempt = typeof body.attempt === "number" && body.attempt > 0 ? Math.floor(body.attempt) : 1;

    const lesson = await getLesson(lessonId);
    if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

    const prompt = buildLessonPrompts(lesson).find((p) => p.id === promptId);
    if (!prompt) return NextResponse.json({ error: "Prompt not found" }, { status: 404 });

    // Ack-only prompt: no grading.
    if (!isScored(prompt)) {
      return NextResponse.json({
        passed: true,
        feedbackEn: "Nice!",
        feedbackBn: "চলুন এগোই।",
        attempts: attempt,
        moveOn: true,
        scored: false,
      });
    }

    const result = gradeAnswer(prompt, text, lesson.number, attempt);
    const trapHits = detectTraps(text, lesson.number).map((t) => ({
      trapId: t.id,
      right: t.right,
    }));
    return NextResponse.json({ ...result, scored: true, trapHits });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to evaluate" },
      { status: 500 }
    );
  }
}
