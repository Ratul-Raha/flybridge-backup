import type { ExpressLesson } from "../schema.ts";
import { buildExpressPrompts } from "./express.ts";
import { gradeAnswer, isScored, MAX_ATTEMPTS } from "./grade.ts";
import type { EngineEvent, EngineState, Prompt, TurnResult } from "./types.ts";

export { MAX_ATTEMPTS };

export function createEngine(lesson: ExpressLesson): EngineState {
  const prompts = buildExpressPrompts(lesson);
  return {
    lesson,
    prompts,
    index: 0,
    attempt: 0,
    phase: prompts[0]?.phase ?? "done",
    lastResult: null,
    completed: prompts.length === 0,
    scoredCount: 0,
    passedCount: 0,
  };
}

export function currentPrompt(state: EngineState): Prompt | null {
  return state.prompts[state.index] ?? null;
}

function grade(prompt: Prompt, text: string, lessonNumber: number, attempt: number): TurnResult {
  return gradeAnswer(prompt, text, lessonNumber, attempt);
}

function advance(state: EngineState): EngineState {
  const nextIndex = state.index + 1;
  const completed = nextIndex >= state.prompts.length;
  return {
    ...state,
    index: nextIndex,
    attempt: 0,
    phase: completed ? "done" : state.prompts[nextIndex].phase,
    lastResult: null,
    completed,
  };
}

export function reduce(state: EngineState, event: EngineEvent): EngineState {
  if (state.completed) return state;
  const prompt = currentPrompt(state);
  if (!prompt) return { ...state, completed: true, phase: "done" };

  switch (event.type) {
    case "START": {
      // move past intro/ack-only prompts automatically? No — UI decides. START is a no-op.
      return state;
    }

    case "CONTINUE": {
      // Only advance when the last result allows moving on, or prompt is ack-only.
      if (!isScored(prompt)) return advance(state);
      if (state.lastResult?.moveOn) return advance(state);
      return state;
    }

    case "SKIP": {
      // Reveal the model answer and mark as moved on (no score gain).
      const reveal: TurnResult = {
        passed: false,
        feedbackEn: `Model answer: "${prompt.modelAnswer}"`,
        feedbackBn: "উদাহরণটা দেখুন।",
        reveal: prompt.modelAnswer,
        attempts: state.attempt,
        moveOn: true,
      };
      const scoredCount = state.scoredCount + (isScored(prompt) ? 1 : 0);
      return { ...state, lastResult: reveal, scoredCount };
    }

    case "SUBMIT": {
      // Ack-only prompt (intro/watch/challenge with no acceptable answers): accept and move on.
      if (!isScored(prompt)) {
        const ack: TurnResult = {
          passed: true,
          feedbackEn: "Nice!",
          feedbackBn: "চলুন এগোই।",
          attempts: state.attempt + 1,
          moveOn: true,
        };
        return { ...state, attempt: state.attempt + 1, lastResult: ack };
      }

      const attempt = state.attempt + 1;
      const result = grade(prompt, event.text, state.lesson.number, attempt);
      const scoredBump = result.moveOn ? 1 : 0;
      const passedBump = result.moveOn && result.passed ? 1 : 0;
      return {
        ...state,
        attempt,
        lastResult: result,
        scoredCount: state.scoredCount + scoredBump,
        passedCount: state.passedCount + passedBump,
      };
    }

    default:
      return state;
  }
}

/** Convenience: submit text and, if the result moves on, advance. Returns [newState, result]. */
export function submitAndMaybeAdvance(state: EngineState, text: string): [EngineState, TurnResult | null] {
  const afterSubmit = reduce(state, { type: "SUBMIT", text });
  const result = afterSubmit.lastResult;
  if (result?.moveOn) {
    return [advance(afterSubmit), result];
  }
  return [afterSubmit, result];
}

export function engineScore(state: EngineState): number {
  if (state.scoredCount === 0) return 0;
  return Math.round((state.passedCount / state.scoredCount) * 100);
}
