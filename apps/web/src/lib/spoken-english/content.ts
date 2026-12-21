import "server-only";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Lesson, formatLessonError, type Lesson as LessonType } from "./schema.ts";

export type LessonSummary = {
  id: string;
  unit: number;
  number: number;
  type: string;
  level: string;
  title: string;
};

const CONTENT_DIR = path.join(process.cwd(), "content", "spoken-english");

async function readLessonFile(filePath: string): Promise<LessonType> {
  const raw = await readFile(filePath, "utf8");
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    throw new Error(`${path.basename(filePath)} is not valid JSON: ${(err as Error).message}`);
  }
  const parsed = Lesson.safeParse(json);
  if (!parsed.success) {
    throw new Error(formatLessonError(path.basename(filePath), parsed.error));
  }
  return parsed.data;
}

export async function listLessons(): Promise<LessonSummary[]> {
  const lessons: LessonSummary[] = [];
  let unitDirs: string[] = [];
  try {
    unitDirs = (await readdir(CONTENT_DIR, { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
  } catch {
    return [];
  }

  for (const dir of unitDirs) {
    const dirPath = path.join(CONTENT_DIR, dir);
    const files = (await readdir(dirPath)).filter((f) => f.endsWith(".json")).sort();
    for (const file of files) {
      const lesson = await readLessonFile(path.join(dirPath, file));
      lessons.push({
        id: lesson.id,
        unit: lesson.unit,
        number: lesson.number,
        type: lesson.type,
        level: lesson.level,
        title: lesson.title,
      });
    }
  }

  return lessons.sort((a, b) => a.unit - b.unit || a.number - b.number);
}

export async function getLesson(lessonId: string): Promise<LessonType | null> {
  // lessonId like "u01-l01" -> unit-01/lesson-01.json
  const m = /^u(\d{2})-l(\d{2})$/.exec(lessonId);
  if (!m) return null;
  const unitDir = `unit-${m[1]}`;
  const file = `lesson-${m[2]}.json`;
  const filePath = path.join(CONTENT_DIR, unitDir, file);
  try {
    return await readLessonFile(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}
