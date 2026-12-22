import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { getProvider } from "@/lib/ai/provider";
import { getQaItem } from "@/lib/spoken-english/qa/content";
import { ruleGrade } from "@/lib/spoken-english/qa/grade";
import {
  runJudge,
  type JudgeCall,
  type QaJudgement,
} from "@/lib/spoken-english/qa/judge";
import { normalize } from "@/lib/spoken-english/evaluators/normalize";

export const runtime = "nodejs";

// Next.js route files may only export handlers and route config, so this
// stays module-local (the UI keeps its own copy for the counter).
const MAX_ATTEMPTS = 3;

type GradeResponse = {
  passed: boolean;
  via: "rules" | "model" | "fallback";
  praise: string;
  feedbackEn: string;
  feedbackBn: string | null;
  corrected: string | null;
  trapId?: string;
  trapRight?: string;
  sampleAnswer: string;
  answerTtsText: string;
  answerAudio: string;
  attempts: number;
  moveOn: boolean;
};

function getCache(): Map<string, QaJudgement> {
  const g = globalThis as unknown as { __spokenQaJudgeCache?: Map<string, QaJudgement> };
  if (!g.__spokenQaJudgeCache) g.__spokenQaJudgeCache = new Map<string, QaJudgement>();
  return g.__spokenQaJudgeCache;
}

const callModel: JudgeCall = async ({ system, user }) => {
  const provider = await getProvider();
  const stream = await provider.streamChat({
    model: process.env.AI_MODEL ?? "",
    system,
    messages: [{ role: "user", content: user }],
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
};

export async function POST(request: NextRequest) {
  try {
    const session = await readSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const itemId = typeof body.itemId === "string" ? body.itemId : "";
    const transcript = typeof body.transcript === "string" ? body.transcript.slice(0, 800) : "";
    const attempts =
      typeof body.attempt === "number" && body.attempt > 0 ? Math.floor(body.attempt) : 1;

    const item = await getQaItem(itemId);
    if (!item) return NextResponse.json({ error: "Question not found" }, { status: 404 });

    const verdict = ruleGrade(item, transcript);
    let passed = verdict.passed;
    let via: GradeResponse["via"] = "rules";
    let praise = passed ? "Good job!" : "Good try!";
    let feedbackEn = passed
      ? "That sounds natural."
      : `Listen to the sample answer: "${item.sample_answer}"`;
    let feedbackBn: string | null = null;
    let corrected: string | null = passed ? null : item.sample_answer;

    if (verdict.empty) {
      feedbackEn = "I didn't catch that. Please say it again.";
      feedbackBn = "শুনতে পাইনি। আবার বলুন।";
      corrected = null;
    } else if (verdict.trap) {
      feedbackEn = `We say "${verdict.trap.right}", not that.`;
      feedbackBn = item.hint_bn || null;
      corrected = verdict.trap.right;
    } else if (!verdict.decided) {
      // Free-form answer: let the model judge it, with one cached copy per wording.
      const cache = getCache();
      const key = `${item.id}|${normalize(transcript)}`;
      const cachedJudgement = cache.get(key);
      if (cachedJudgement) {
        via = "model";
        ({ passed, praise, feedbackEn, feedbackBn, corrected } = cachedJudgement);
      } else {
        const outcome = await runJudge(item, transcript, callModel);
        via = outcome.usedFallback ? "fallback" : "model";
        ({ passed, praise, feedbackEn, feedbackBn, corrected } = outcome.judgement);
        if (!outcome.usedFallback) cache.set(key, outcome.judgement);
      }
    }

    const response: GradeResponse = {
      passed,
      via,
      praise,
      feedbackEn,
      feedbackBn,
      corrected,
      trapId: verdict.trap?.id,
      trapRight: verdict.trap?.right,
      sampleAnswer: item.sample_answer,
      answerTtsText: item.answer_tts_text,
      answerAudio: item.answer_audio,
      attempts,
      moveOn: passed || attempts >= MAX_ATTEMPTS,
    };

    return NextResponse.json(response, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("spoken-english qa grade error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not check that answer" },
      { status: 502 }
    );
  }
}
