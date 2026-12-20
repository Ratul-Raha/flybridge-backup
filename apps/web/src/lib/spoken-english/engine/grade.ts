import { detectTraps } from "../evaluators/traps.ts";
import { bestPhraseMatch } from "../evaluators/phrases.ts";
import { normalize } from "../evaluators/normalize.ts";
import type { Prompt, TurnResult } from "./types.ts";

export const MAX_ATTEMPTS = 3;

export function isScored(prompt: Pick<Prompt, "acceptable">): boolean {
  return prompt.acceptable.length > 0;
}

export function gradeAnswer(
  prompt: Pick<Prompt, "acceptable" | "modelAnswer" | "trapId" | "kind" | "phase">,
  text: string,
  lessonNumber: number,
  attempt: number
): TurnResult {
  const said = normalize(text);
  if (!said) {
    return {
      passed: false,
      feedbackEn: "I didn't catch that. Please try again.",
      feedbackBn: "শুনতে পাইনি। আবার বলুন।",
      attempts: attempt,
      moveOn: false,
    };
  }

  const trapHit =
    detectTraps(text, lessonNumber).find((t) => !prompt.trapId || t.id === prompt.trapId) ??
    detectTraps(text, lessonNumber)[0];
  const trapRelevant =
    !!trapHit &&
    (prompt.kind === "trap" ||
      trapHit.id === prompt.trapId ||
      prompt.phase === "learn" ||
      prompt.phase === "roleplay" ||
      prompt.phase === "fillSpeak");

  const match = bestPhraseMatch(text, prompt.acceptable);
  const passed = match.passed && !trapRelevant;

  if (passed) {
    return {
      passed: true,
      matched: match.target,
      feedbackEn: "Good job!",
      feedbackBn: "দারুণ হয়েছে!",
      attempts: attempt,
      moveOn: true,
    };
  }

  const revealNow = attempt >= MAX_ATTEMPTS;
  if (trapRelevant) {
    return {
      passed: false,
      trapId: trapHit!.id,
      feedbackEn: `Almost. Say: "${prompt.modelAnswer}"`,
      feedbackBn: "বাংলার ফাঁদে পা পড়েছে। সঠিকটা বলুন।",
      reveal: revealNow ? prompt.modelAnswer : undefined,
      attempts: attempt,
      moveOn: revealNow,
    };
  }

  return {
    passed: false,
    feedbackEn: revealNow
      ? `Here's a good answer: "${prompt.modelAnswer}"`
      : "Not quite. Try again.",
    feedbackBn: revealNow ? "এইভাবে বললে ভালো হয়।" : "আরেকবার চেষ্টা করুন।",
    reveal: revealNow ? prompt.modelAnswer : undefined,
    attempts: attempt,
    moveOn: revealNow,
  };
}
