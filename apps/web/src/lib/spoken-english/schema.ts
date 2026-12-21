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

/** Fields every lesson type shares. */
const BaseLesson = {
  id: z.string().min(1),
  unit: z.number().int().positive(),
  number: z.number().int().positive(),
  level: z.enum(["A1", "A2", "B1"]),
  title: z.string().min(1),
  intro: Bi,
  challenge: Bi,
  nowYouCan: Bi,
};

/** Lesson 7 — a story with learner gap lines and comprehension checks. */
export const StoryLesson = z.object({
  ...BaseLesson,
  type: z.literal("story"),
  scenes: z
    .array(
      z.object({
        n: z.number().int().positive(),
        title: Bi,
        turns: z
          .array(
            z.object({
              speaker: Speaker,
              text: z.string().min(1).optional(),
              gap: z.boolean().optional(),
              instructionBn: z.string().optional(),
              acceptableAnswers: z.array(z.string().min(1)).optional(),
            })
          )
          .min(1),
        mistake: z
          .object({ wrong: z.string().min(1), right: z.string().min(1), explanation: Bi })
          .optional(),
      })
    )
    .min(1),
  trueFalse: z
    .array(
      z.object({
        id: z.string().min(1),
        statement: Bi,
        answer: z.boolean(),
        explanation: Bi,
      })
    )
    .min(1),
});

/** Lesson 8 — five speaking games. Each config carries its own answer key. */
const GameBase = {
  id: z.string().min(1),
  title: Bi,
  instruction: Bi,
};

export const GameLesson = z.object({
  ...BaseLesson,
  type: z.literal("game"),
  games: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({
          ...GameBase,
          kind: z.literal("whoAmI"),
          answers: z
            .array(z.object({ name: z.string().min(1), hints: z.array(Bi).min(1) }))
            .min(1),
        }),
        z.object({
          ...GameBase,
          kind: z.literal("race30"),
          questions: z
            .array(
              z.object({
                prompt: Bi,
                acceptableAnswers: z.array(z.string().min(1)).min(1),
              })
            )
            .min(1),
        }),
        z.object({
          ...GameBase,
          kind: z.literal("finishIt"),
          starters: z
            .array(
              z.object({
                starter: z.string().min(1),
                acceptableAnswers: z.array(z.string().min(1)).min(1),
              })
            )
            .min(1),
        }),
        z.object({
          ...GameBase,
          kind: z.literal("numberPingPong"),
          pairs: z
            .array(z.object({ prompt: Bi, expected: z.string().min(1) }))
            .min(1),
        }),
        z.object({
          ...GameBase,
          kind: z.literal("spellItFast"),
          names: z
            .array(z.object({ name: z.string().min(1), spelled: z.string().min(1) }))
            .min(1),
        }),
      ])
    )
    .min(1),
});

/** Lesson 9 — the six-line "About me" builder, 3C check and missions. */
export const ChallengeLesson = z.object({
  ...BaseLesson,
  type: z.literal("challenge"),
  template: z.object({
    title: Bi,
    lines: z
      .array(
        z.object({
          key: z.string().min(1),
          prompt: Bi,
          example: z.string().min(1),
        })
      )
      .min(1),
  }),
  threeC: z
    .array(
      z.object({
        id: z.enum(["clear", "complete", "confident"]),
        label: Bi,
        question: Bi,
      })
    )
    .length(3),
  missions: z
    .array(
      z.object({
        id: z.string().min(1),
        title: Bi,
        instruction: Bi,
        acceptableAnswers: z.array(z.string().min(1)).min(1),
      })
    )
    .min(1),
});

/** Lesson 10 — scored unit check, new-staff form and Can-Do list. */
export const CheckLesson = z.object({
  ...BaseLesson,
  type: z.literal("check"),
  fixTraps: z
    .array(
      z.object({
        id: z.string().min(1),
        wrong: z.string().min(1),
        right: z.string().min(1),
        trapId: z.string().optional(),
        explanation: Bi,
      })
    )
    .min(1),
  fillGaps: z
    .array(
      z.object({
        id: z.string().min(1),
        prompt: Bi,
        template: z.string().min(1),
        answers: z.array(z.string().min(1)).min(1),
      })
    )
    .min(1),
  reading: z.object({
    title: Bi,
    text: Bi,
    items: z
      .array(
        z.object({
          id: z.string().min(1),
          statement: Bi,
          answer: z.boolean(),
          explanation: Bi,
        })
      )
      .min(1),
  }),
  form: z.object({
    title: Bi,
    fields: z
      .array(
        z.object({
          key: z.string().min(1),
          label: Bi,
          acceptableAnswers: z.array(z.string().min(1)).min(1),
        })
      )
      .min(1),
  }),
  speakingTask: z.object({
    prompt: Bi,
    acceptableAnswers: z.array(z.string().min(1)).min(1),
  }),
  canDo: z.array(z.object({ id: z.string().min(1), text: Bi })).min(1),
});

/** The engine dispatches on `type`; adding a type never changes older lessons. */
export const Lesson = z.discriminatedUnion("type", [
  ExpressLesson,
  StoryLesson,
  GameLesson,
  ChallengeLesson,
  CheckLesson,
]);

export type Bi = z.infer<typeof Bi>;
export type Speaker = z.infer<typeof Speaker>;
export type ExpressLesson = z.infer<typeof ExpressLesson>;
export type StoryLesson = z.infer<typeof StoryLesson>;
export type GameLesson = z.infer<typeof GameLesson>;
export type ChallengeLesson = z.infer<typeof ChallengeLesson>;
export type CheckLesson = z.infer<typeof CheckLesson>;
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
