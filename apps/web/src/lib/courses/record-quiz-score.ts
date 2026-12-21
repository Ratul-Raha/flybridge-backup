import type mongoose from "mongoose";

import { CourseProgress, type QuizScoreEntry } from "@/lib/models/course-progress";

/**
 * Shared `course-progress.quizScores` writer.
 *
 * Both the AI quiz submit route and the spoken-english simulator use this so a
 * retake always *replaces* the entry for that lesson instead of appending a
 * duplicate. The simulator is the quiz for Unit 1, so it overwrites an older
 * AI-quiz score for the same lesson.
 */
export type RecordQuizScoreInput = {
  userId: string;
  courseId: mongoose.Types.ObjectId | string;
  courseSlug: string;
  totalLessons: number;
  moduleIndex: number;
  lessonIndex: number;
  score: number;
  totalQuestions: number;
  correctCount: number;
};

export type RecordedQuizScore = {
  quizScores: QuizScoreEntry[];
  avgScore: number;
  /** All lessons have a score and the average meets the certificate gate. */
  passed: boolean;
  isRetake: boolean;
};

export async function recordQuizScore(
  input: RecordQuizScoreInput
): Promise<RecordedQuizScore> {
  const existingProgress = await CourseProgress.findOne({
    user: input.userId,
    course: input.courseId,
  });

  let quizScores: QuizScoreEntry[] =
    (existingProgress?.quizScores as unknown as QuizScoreEntry[]) ?? [];

  const existingIdx = quizScores.findIndex(
    (s) => s.moduleIndex === input.moduleIndex && s.lessonIndex === input.lessonIndex
  );

  const isRetake = existingIdx >= 0;
  const entry: QuizScoreEntry = {
    moduleIndex: input.moduleIndex,
    lessonIndex: input.lessonIndex,
    score: input.score,
    totalQuestions: input.totalQuestions,
    correctCount: input.correctCount,
    attempts: isRetake ? (quizScores[existingIdx].attempts ?? 1) + 1 : 1,
  };

  if (isRetake) {
    quizScores = quizScores.map((s, i) => (i === existingIdx ? entry : s));
  } else {
    quizScores = [...quizScores, entry];
  }

  const avgScore =
    quizScores.length > 0
      ? Math.round(
          quizScores.reduce((sum, q) => sum + q.score, 0) / quizScores.length
        )
      : 0;

  const passed = avgScore >= 60 && quizScores.length === input.totalLessons;

  await CourseProgress.findOneAndUpdate(
    { user: input.userId, course: input.courseId },
    {
      $setOnInsert: {
        user: input.userId,
        course: input.courseId,
        courseSlug: input.courseSlug,
        totalQuizzes: input.totalLessons,
      },
      $set: {
        quizScores,
        overallPercentage: avgScore,
        completedQuizzes: quizScores.length,
        passed,
      },
    },
    { upsert: true }
  );

  return { quizScores, avgScore, passed, isRetake };
}
