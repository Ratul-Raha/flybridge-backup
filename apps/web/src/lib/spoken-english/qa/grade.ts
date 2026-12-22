/**
 * Deterministic grading for the speaking pack. Runs before any model call:
 * the book's traps and the pack's `expected_phrases` are known and finite, so
 * most answers are decided here for free.
 */
import { normalize } from "../evaluators/normalize.ts";
import { matchesPhrase } from "../evaluators/phrases.ts";
import { detectTraps, type TrapRule } from "../evaluators/traps.ts";
import type { QaItem } from "./schema.ts";

export type RuleVerdict = {
  /** True when the rules alone settle the answer (no model call needed). */
  decided: boolean;
  passed: boolean;
  /** The expected phrase that matched, when one did. */
  matched?: string;
  trap?: TrapRule;
  empty?: boolean;
};

function matchesAny(transcript: string, phrases: string[]): string | undefined {
  return phrases.find((phrase) => matchesPhrase(transcript, phrase));
}

/**
 * Order of checks:
 * 1. silence → fail;
 * 2. a Bangla trap the book already teaches → fail with the book's correction;
 * 3. fixed answers (`personal_answer: false`) → compare with the sample answer;
 * 4. personal answers → pass as soon as one expected phrase is present.
 *    When none is present the wording may still be fine, so the verdict is
 *    left to the model.
 */
export function ruleGrade(
  item: Pick<QaItem, "lesson" | "sample_answer" | "expected_phrases" | "personal_answer">,
  transcript: string
): RuleVerdict {
  const said = normalize(transcript);
  if (!said) return { decided: true, passed: false, empty: true };

  const trap = detectTraps(transcript, item.lesson)[0];
  if (trap) return { decided: true, passed: false, trap };

  if (!item.personal_answer) {
    const matched = matchesAny(transcript, item.expected_phrases);
    const passed =
      !!matched || matchesPhrase(transcript, item.sample_answer);
    return { decided: true, passed, matched };
  }

  const matched = matchesAny(transcript, item.expected_phrases);
  if (matched) return { decided: true, passed: true, matched };

  return { decided: false, passed: false };
}
