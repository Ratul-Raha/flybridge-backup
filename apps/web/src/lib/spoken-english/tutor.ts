/**
 * Tutor turn orchestration: parse → Zod validate → one retry → safe fallback.
 * Pure enough to unit test: the network call is injected as `callModel`.
 * The API route is the only place that talks to the AI provider.
 */
import { createHash } from "node:crypto";
import { TutorTurn, type TutorTurn as TutorTurnType } from "./schema.ts";
import { normalize } from "./evaluators/normalize.ts";

export type TutorInput = {
  lessonId: string;
  promptId: string;
  attempt: number;
  transcript: string;
  system: string;
  user: string;
  /** Facts already found by deterministic rules; the LLM only words the reply. */
  detectedTraps: Array<{ id: string; right?: string }>;
  trapExplanationBn?: string;
  modelAnswer?: string;
};

export type TutorCall = (args: { system: string; user: string }) => Promise<string>;

export type TutorDependencies = {
  callModel: TutorCall;
  cache?: Map<string, TutorTurnType>;
};

export type TutorOutcome = {
  turn: TutorTurnType;
  cached: boolean;
  retried: boolean;
  usedFallback: boolean;
};

function stripCodeFences(raw: string): string {
  const text = raw.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  return (match ? match[1] : text).trim();
}

/** Parse and validate a raw model reply. Throws a readable validation error. */
export function parseTutorTurn(raw: string): TutorTurnType {
  const jsonText = stripCodeFences(raw);
  let value: unknown;
  try {
    value = JSON.parse(jsonText);
  } catch (err) {
    throw new Error(`Tutor returned invalid JSON: ${(err as Error).message}`);
  }
  const parsed = TutorTurn.safeParse(value);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Tutor JSON failed validation: ${detail}`);
  }
  return parsed.data;
}

export function tutorCacheKey(input: TutorInput): string {
  return createHash("sha1")
    .update(`${input.lessonId}|${input.promptId}|${normalize(input.transcript)}`)
    .digest("hex");
}

/** Deterministic, friendly answer when the model is unavailable or unreliable. */
export function fallbackTutorTurn(input: TutorInput): TutorTurnType {
  const trap = input.detectedTraps[0];
  const hasTrap = !!trap;
  return {
    passed: false,
    detectedErrors: hasTrap
      ? [{ type: "bangla_trap", said: input.transcript.trim().slice(0, 80), better: trap!.right ?? "" }]
      : [],
    corrected: input.modelAnswer ?? null,
    praise: "Good try!",
    feedbackEn: hasTrap && trap!.right
      ? `Say "${trap!.right}" instead.`
      : "Let's say it together. Listen and try again.",
    feedbackBn: hasTrap ? input.trapExplanationBn ?? null : null,
    characterReply: null,
    nextHint: input.modelAnswer ? `Try again: ${input.modelAnswer}` : "Try again.",
    moveOn: false,
  };
}

/**
 * Run one tutor turn. Invalid JSON / schema failures trigger exactly one retry
 * with the validation error appended. A second failure returns a safe fallback
 * instead of throwing into the UI.
 */
export async function runTutorTurn(
  input: TutorInput,
  deps: TutorDependencies
): Promise<TutorOutcome> {
  const cache = deps.cache;
  const key = tutorCacheKey(input);
  if (cache?.has(key)) {
    return { turn: cache.get(key)!, cached: true, retried: false, usedFallback: false };
  }

  let retried = false;
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const user = retried
      ? `${input.user}\n\nYour last reply failed validation (${lastError}). Return ONLY one valid JSON object matching the schema.`
      : input.user;
    try {
      const raw = await deps.callModel({ system: input.system, user });
      const turn = parseTutorTurn(raw);
      cache?.set(key, turn);
      return { turn, cached: false, retried, usedFallback: false };
    } catch (err) {
      lastError = err instanceof Error ? err.message : "unknown validation error";
      retried = true;
    }
  }

  const turn = fallbackTutorTurn(input);
  cache?.set(key, turn);
  return { turn, cached: false, retried: true, usedFallback: true };
}
