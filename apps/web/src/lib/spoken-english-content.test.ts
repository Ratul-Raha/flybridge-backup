import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { Lesson, formatLessonError } from "./spoken-english/schema.ts";

const CONTENT_DIR = path.join("content", "spoken-english");

function lessonFiles(): string[] {
  const files: string[] = [];
  for (const unit of readdirSync(CONTENT_DIR).sort()) {
    const dir = path.join(CONTENT_DIR, unit);
    for (const file of readdirSync(dir).sort()) {
      if (file.endsWith(".json")) files.push(path.join(dir, file));
    }
  }
  return files;
}

test("every content file validates against its Zod schema", () => {
  const files = lessonFiles();
  assert.ok(files.length >= 6, `expected lessons 1-6, found ${files.length}`);
  for (const file of files) {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    const parsed = Lesson.safeParse(raw);
    assert.ok(
      parsed.success,
      `${file} should validate: ${parsed.success ? "" : formatLessonError(file, parsed.error)}`
    );
  }
});

test("lessons 1-6 exist once each with their book trap", () => {
  const traps = new Map<string, string>([
    ["u01-l01", "myself-intro"],
    ["u01-l02", "how-is-place"],
    ["u01-l03", "my-age-is"],
    ["u01-l04", "name-spelling"],
    ["u01-l05", "cousin-brother"],
    ["u01-l06", "do-job"],
  ]);
  const seen = new Set<string>();
  for (const file of lessonFiles()) {
    const lesson = Lesson.parse(JSON.parse(readFileSync(file, "utf8")));
    if (!traps.has(lesson.id)) continue;
    assert.ok(!seen.has(lesson.id), `duplicate lesson ${lesson.id}`);
    seen.add(lesson.id);
    assert.equal(lesson.type, "express");
    if (lesson.type === "express") {
      assert.equal(lesson.trap.id, traps.get(lesson.id));
      assert.equal(lesson.steps.length, 4);
      assert.equal(lesson.sayItAloud.length, 3);
    }
  }
  for (const id of traps.keys()) assert.ok(seen.has(id), `missing lesson ${id}`);
});

test("schema errors name the offending field", () => {
  const bad = Lesson.safeParse({ id: "u01-l99", type: "express" });
  assert.equal(bad.success, false);
  if (!bad.success) {
    const message = formatLessonError("lesson-99.json", bad.error);
    assert.match(message, /lesson-99\.json is not a valid lesson/);
    assert.match(message, /\b(title|intro|steps|unit|number):/);
  }
});
