import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Lesson } from "./spoken-english/schema.ts";
import { buildLessonPrompts } from "./spoken-english/engine/modes.ts";
import { toPublicLesson, toPublicPrompts } from "./spoken-english/public.ts";
import { detectTraps } from "./spoken-english/evaluators/traps.ts";
import { gradeAnswer, isScored } from "./spoken-english/engine/grade.ts";
import type { PromptKind } from "./spoken-english/engine/types.ts";

function load(n: number) {
  const file = `content/spoken-english/unit-01/lesson-${String(n).padStart(2, "0")}.json`;
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const parsed = Lesson.safeParse(raw);
  assert.ok(parsed.success, `${file}: ${parsed.success ? "" : parsed.error.message}`);
  return parsed.data;
}

test("lessons 7-10 validate and dispatch to their own prompt builders", () => {
  const expected: Record<number, { type: string; kinds: PromptKind[] }> = {
    7: { type: "story", kinds: ["intro", "watch", "storyGap", "trap", "trueFalse"] },
    8: { type: "game", kinds: ["intro", "game", "number", "spell"] },
    9: { type: "challenge", kinds: ["intro", "watch", "fillGap", "mission"] },
    10: { type: "check", kinds: ["intro", "fixTrap", "fillGap", "watch", "trueFalse", "formItem", "speaking", "canDo"] },
  };
  for (const [n, exp] of Object.entries(expected)) {
    const lesson = load(Number(n));
    assert.equal(lesson.type, exp.type);
    const kinds = new Set(buildLessonPrompts(lesson).map((p) => p.kind));
    for (const kind of exp.kinds) assert.ok(kinds.has(kind), `lesson ${n} should have ${kind}`);
  }
});

test("lesson 10 has all six book traps and Can-Do boxes", () => {
  const lesson = load(10);
  assert.equal(lesson.type, "check");
  if (lesson.type !== "check") return;
  assert.deepEqual(
    lesson.fixTraps.map((t) => t.trapId),
    ["myself-intro", "how-is-place", "my-age-is", "name-spelling", "cousin-brother", "do-job"]
  );
  assert.equal(lesson.canDo.length, 6);
  for (const item of lesson.fixTraps) {
    const hits = detectTraps(item.wrong, 10).map((t) => t.id);
    assert.ok(hits.includes(item.trapId ?? ""), `rule should catch ${item.wrong}`);
  }
});

test("deterministic grader scores non-express prompts", () => {
  const lesson = load(8);
  const numberPrompt = buildLessonPrompts(lesson).find((p) => p.kind === "number");
  assert.ok(numberPrompt);
  assert.ok(isScored(numberPrompt));
  const passed = gradeAnswer(numberPrompt, "thirteen", lesson.number, 1);
  assert.equal(passed.passed, true);
  const failed = gradeAnswer(numberPrompt, "thirty", lesson.number, 1);
  assert.equal(failed.passed, false);
});

test("public projection contains no grading answer keys", () => {
  for (const n of [7, 8, 9, 10]) {
    const lesson = load(n);
    const prompts = toPublicPrompts(lesson);
    const serialized = JSON.stringify({ lesson: toPublicLesson(lesson), prompts });
    for (const key of ["acceptable", "modelAnswer", "trapId", "acceptableAnswers", '"answer":true', '"answer":false']) {
      assert.ok(!serialized.includes(key), `lesson ${n} leaked ${key}`);
    }
  }
});

test("public prompts keep display meta but drop model answers", () => {
  const express = load(1);
  const roleplay = toPublicPrompts(express).find((p) => p.kind === "roleplay");
  assert.ok(roleplay);
  assert.equal((roleplay.meta as { character?: string })?.character, "sara");
  assert.equal((roleplay.meta as { model?: string })?.model, undefined);
  const fill = toPublicPrompts(express).find((p) => p.kind === "fillSpeak");
  assert.equal((fill?.meta as { yourTurn?: unknown })?.yourTurn, undefined);
});
