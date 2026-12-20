import { z } from "zod";

/** English + optional Bangla. Bangla is always a separate field so the UI can
 *  control how much of it is shown (Bangla help: full / light / off). */
export const Bi = z.object({
  en: z.string().min(1),
  bn: z.string().optional(),
});

export const Speaker = z.enum(["rafi", "sara", "mr_tom", "lucky_khala", "officer"]);

export const ExpressLesson = z.object({
  id: z.string().min(1),
  unit: z.number().int().positive(),
  number: z.number().int().positive(),
  type: z.literal("express"),
  level: z.enum(["A1", "A2", "B1"]),
  title: z.string().min(1),
  intro: Bi,
  steps: z
    .array(
      z.object({
        n: z.number().int().positive(),
        label: z.string().min(1),
        phrases: z.array(z.string().min(1)).min(1),
        hint: Bi,
      })
    )
    .length(4),
  extraPhrases: z.array(
    z.object({ when: Bi, say: z.string().min(1), note: Bi.optional() })
  ),
  trap: z.object({
    id: z.string().min(1),
    wrong: z.string().min(1),
    right: z.string().min(1),
    banglaMeaning: z.string().min(1),
    explanation: Bi,
    tip: Bi.optional(),
  }),
  goldenDialogue: z.object({
    title: z.string().min(1),
    turns: z
      .array(
        z.object({
          speaker: Speaker,
          text: z.string().min(1),
          isMistake: z.boolean().optional(),
        })
      )
      .min(1),
  }),
  yourTurn: z.object({
    model: z.string().min(1),
    template: z.string().min(1),
    blanks: z.array(z.object({ key: z.string().min(1), prompt: Bi })).min(1),
    studentVariant: z.string().optional(),
  }),
  sayItAloud: z
    .array(
      z.object({
        situation: Bi,
        goodAnswers: z.array(z.string().min(1)).min(1),
      })
    )
    .length(3),
  challenge: Bi,
  nowYouCan: Bi,
});

/** Only `express` exists today. Story / game / challenge / check lessons are
 *  added here later; the engine dispatches on `type`, so existing lessons are
 *  never affected by a new type. */
export const Lesson = z.discriminatedUnion("type", [ExpressLesson]);

export type Bi = z.infer<typeof Bi>;
export type Speaker = z.infer<typeof Speaker>;
export type ExpressLesson = z.infer<typeof ExpressLesson>;
export type Lesson = z.infer<typeof Lesson>;

/** What the LLM tutor must return. Validated on every call; one retry on failure. */
export const TutorTurn = z.object({
  passed: z.boolean(),
  detectedErrors: z
    .array(
      z.object({
        type: z.enum([
          "bangla_trap",
          "grammar",
          "word_choice",
          "missing_target",
          "unclear",
        ]),
        said: z.string(),
        better: z.string(),
      })
    )
    .max(2),
  corrected: z.string().nullable(),
  praise: z.string(),
  feedbackEn: z.string(),
  feedbackBn: z.string().nullable(),
  characterReply: z.string().nullable(),
  nextHint: z.string().nullable(),
  moveOn: z.boolean(),
});

export type TutorTurn = z.infer<typeof TutorTurn>;

/** Human-readable reason a content file failed validation. */
export function formatLessonError(file: string, error: z.ZodError): string {
  const issues = error.issues
    .slice(0, 8)
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
  return `${file} is not a valid lesson:\n${issues.join("\n")}`;
}
