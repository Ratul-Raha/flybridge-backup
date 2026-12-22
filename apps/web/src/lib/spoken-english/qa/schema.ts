import { z } from "zod";

/**
 * One question of the Unit 1 speaking pack (`content/spoken-english/u1-qa.json`).
 * The pack is the script: the teacher asks `question`, the learner answers, and
 * `sample_answer` is the model the teacher plays back.
 */
export const QaItem = z.object({
  id: z.string().min(1),
  unit: z.number().int().positive(),
  lesson: z.number().int().positive(),
  lesson_title: z.string().min(1),
  number: z.number().int().positive(),
  question: z.string().min(1),
  /** Pre-generated mp3 file name inside `public/spoken-english/qa-audio/`. */
  question_audio: z.string().min(1),
  sample_answer: z.string().min(1),
  /** Same answer, written the way it should be spoken by TTS. */
  answer_tts_text: z.string().min(1),
  answer_audio: z.string().min(1),
  /** True when the learner answers about their own life, so wording may vary. */
  personal_answer: z.boolean(),
  /** Any one of these phrases in the answer is enough. */
  expected_phrases: z.array(z.string()),
  hint_bn: z.string(),
});

export const QaPack = z.object({
  unit: z.number().int().positive(),
  title: z.string().min(1),
  items: z.array(QaItem).min(1),
  common_mistakes: z
    .array(
      z.object({
        wrong: z.string().min(1),
        right: z.string().min(1),
        lessons: z.array(z.number().int().positive()),
      })
    )
    .default([]),
});

export type QaItem = z.infer<typeof QaItem>;
export type QaPack = z.infer<typeof QaPack>;

/** What the browser is allowed to see before the learner has answered. */
export type PublicQaItem = {
  id: string;
  lesson: number;
  lessonTitle: string;
  number: number;
  question: string;
  questionAudio: string;
  personalAnswer: boolean;
  hintBn: string;
};

export type PublicQaLesson = {
  lesson: number;
  title: string;
  items: PublicQaItem[];
};

export function toPublicItem(item: QaItem): PublicQaItem {
  return {
    id: item.id,
    lesson: item.lesson,
    lessonTitle: item.lesson_title,
    number: item.number,
    question: item.question,
    questionAudio: item.question_audio,
    personalAnswer: item.personal_answer,
    hintBn: item.hint_bn,
  };
}

/** Group the pack into lessons, in book order. */
export function toPublicLessons(pack: QaPack): PublicQaLesson[] {
  const byLesson = new Map<number, PublicQaLesson>();
  for (const item of pack.items) {
    const existing = byLesson.get(item.lesson);
    if (existing) existing.items.push(toPublicItem(item));
    else
      byLesson.set(item.lesson, {
        lesson: item.lesson,
        title: item.lesson_title,
        items: [toPublicItem(item)],
      });
  }
  return [...byLesson.values()]
    .map((lesson) => ({
      ...lesson,
      items: [...lesson.items].sort((a, b) => a.number - b.number),
    }))
    .sort((a, b) => a.lesson - b.lesson);
}
