import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { getProvider } from "@/lib/ai/provider";
import { getLesson } from "@/lib/spoken-english/content";
import { buildLessonPrompts } from "@/lib/spoken-english/engine/modes.ts";
import { detectTraps } from "@/lib/spoken-english/evaluators/traps.ts";
import {
  buildTutorPrompt,
  tutorTrapContext,
} from "@/lib/spoken-english/prompts/build-tutor-prompt.ts";
import { runTutorTurn, type TutorInput } from "@/lib/spoken-english/tutor.ts";
import type { TutorTurn } from "@/lib/spoken-english/schema.ts";

export const runtime = "nodejs";

type TutorHistory = Array<{ role: "learner" | "teacher"; text: string }>;

function getCache(): Map<string, TutorTurn> {
  const g = globalThis as unknown as { __spokenTutorCache?: Map<string, TutorTurn> };
  if (!g.__spokenTutorCache) g.__spokenTutorCache = new Map<string, TutorTurn>();
  return g.__spokenTutorCache;
}

function readBody(value: unknown): {
  lessonId: string;
  promptId: string;
  text: string;
  attempt: number;
  history: TutorHistory;
  character: unknown;
} {
  const body = (value ?? {}) as Record<string, unknown>;
  const history: TutorHistory = Array.isArray(body.history)
    ? body.history
        .filter((h): h is Record<string, unknown> => !!h && typeof h === "object")
        .map((h): { role: "learner" | "teacher"; text: string } => ({
          role: h.role === "teacher" ? "teacher" : "learner",
          text: typeof h.text === "string" ? h.text.slice(0, 400) : "",
        }))
        .filter((h) => h.text.length > 0)
    : [];
  return {
    lessonId: typeof body.lessonId === "string" ? body.lessonId : "",
    promptId: typeof body.promptId === "string" ? body.promptId : "",
    text: typeof body.text === "string" ? body.text.slice(0, 800) : "",
    attempt: typeof body.attempt === "number" && body.attempt > 0 ? Math.floor(body.attempt) : 1,
    history: history.slice(-4),
    character: body.character,
  };
}

export async function POST(request: NextRequest) {
  try {
    const session = await readSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = readBody(await request.json().catch(() => ({})));
    const lesson = await getLesson(body.lessonId);
    if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

    const prompt = buildLessonPrompts(lesson).find((p) => p.id === body.promptId);
    if (!prompt) return NextResponse.json({ error: "Prompt not found" }, { status: 404 });

    const trap = tutorTrapContext(lesson);
    const traps = detectTraps(body.text, lesson.number).map((t) => ({ id: t.id, right: t.right }));
    const meta = prompt.meta as { label?: string; character?: string; model?: string } | undefined;
    const { system, user } = buildTutorPrompt({
      lesson: {
        title: lesson.title,
        trap,
      },
      stepLabel: meta?.label ?? prompt.kind,
      targetPhrases: prompt.acceptable,
      character: body.character ?? meta?.character,
      attempt: body.attempt,
      transcript: body.text,
      detectedTraps: traps,
      history: body.history,
      modelAnswer: prompt.modelAnswer,
    });

    const input: TutorInput = {
      lessonId: lesson.id,
      promptId: prompt.id,
      attempt: body.attempt,
      transcript: body.text,
      system,
      user,
      detectedTraps: traps,
      trapExplanationBn: trap?.explanation?.bn,
      modelAnswer: prompt.modelAnswer,
    };

    const outcome = await runTutorTurn(input, {
      cache: getCache(),
      callModel: async ({ system: sys, user: usr }) => {
        const provider = await getProvider();
        const stream = await provider.streamChat({
          model: process.env.AI_MODEL ?? "",
          system: sys,
          messages: [{ role: "user", content: usr }],
          jsonMode: true,
          maxTokens: 220,
          signal: AbortSignal.timeout(15_000),
        });
        const reader = stream.getReader();
        let full = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            full += value?.text ?? "";
          }
        } finally {
          reader.releaseLock();
        }
        return full;
      },
    });

    return NextResponse.json({ ...outcome.turn, ...outcome });
  } catch (err) {
    console.error("spoken-english tutor error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tutor is unavailable" },
      { status: 502 }
    );
  }
}
