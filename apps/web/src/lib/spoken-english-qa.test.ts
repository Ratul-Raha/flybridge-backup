import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { QaPack, toPublicLessons } from "./spoken-english/qa/schema.ts";
import { ruleGrade } from "./spoken-english/qa/grade.ts";
import {
  buildJudgePrompt,
  fallbackJudgement,
  parseJudgement,
  runJudge,
} from "./spoken-english/qa/judge.ts";

const pack = QaPack.parse(
  JSON.parse(
    readFileSync(path.join("content", "spoken-english", "u1-qa.json"), "utf8")
  )
);
const item = (id: string) => {
  const found = pack.items.find((i) => i.id === id);
  assert.ok(found, `missing item ${id}`);
  return found;
};

test("the pack validates and holds 10 lessons of 5 questions", () => {
  const lessons = toPublicLessons(pack);
  assert.equal(lessons.length, 10);
  for (const lesson of lessons) assert.equal(lesson.items.length, 5);
});

test("the public pack never leaks answer keys", () => {
  for (const lesson of toPublicLessons(pack)) {
    for (const publicItem of lesson.items) {
      assert.equal("sample_answer" in publicItem, false);
      assert.equal("expected_phrases" in publicItem, false);
      assert.equal("answer_audio" in publicItem, false);
    }
  }
});

test("silence fails without a model call", () => {
  const verdict = ruleGrade(item("u1-l1-1"), "   ");
  assert.equal(verdict.decided, true);
  assert.equal(verdict.passed, false);
  assert.equal(verdict.empty, true);
});

test("a Bangla trap fails and names the book's correction", () => {
  const verdict = ruleGrade(item("u1-l1-1"), "Hello, myself Rafi");
  assert.equal(verdict.decided, true);
  assert.equal(verdict.passed, false);
  assert.equal(verdict.trap?.id, "myself-intro");
});

test("a personal answer passes on any expected phrase", () => {
  assert.equal(ruleGrade(item("u1-l1-1"), "Hi, my name is Tanvir").passed, true);
  assert.equal(ruleGrade(item("u1-l1-3"), "I'm from Sylhet").passed, true);
});

test("a personal answer without the expected phrase is left to the model", () => {
  const verdict = ruleGrade(item("u1-l1-3"), "Rangpur, it is a nice place");
  assert.equal(verdict.decided, false);
});

test("a fixed answer is decided by the rules", () => {
  assert.equal(ruleGrade(item("u1-l1-5"), "Nice to meet you too, Sara").passed, true);
  assert.equal(ruleGrade(item("u1-l1-5"), "See you tomorrow").passed, false);
});

test("the judge prompt carries the question, sample and transcript", () => {
  const { system, user } = buildJudgePrompt(item("u1-l1-3"), "Rangpur");
  assert.match(system, /Don't Translate, Just Express/);
  assert.match(user, /Where are you from\?/);
  assert.match(user, /I'm from Rangpur\./);
  assert.match(user, /"Rangpur"/);
});

test("invalid JSON triggers exactly one retry, then the fallback", async () => {
  let calls = 0;
  const outcome = await runJudge(item("u1-l1-3"), "Rangpur", async () => {
    calls++;
    return "not json";
  });
  assert.equal(calls, 2);
  assert.equal(outcome.usedFallback, true);
  assert.deepEqual(outcome.judgement, fallbackJudgement());
});

test("a valid reply is used as-is", async () => {
  let calls = 0;
  const outcome = await runJudge(item("u1-l1-3"), "Rangpur", async () => {
    calls++;
    return '```json\n{"passed":true,"praise":"Nice!","feedbackEn":"Clear answer.","feedbackBn":null,"corrected":null}\n```';
  });
  assert.equal(calls, 1);
  assert.equal(outcome.usedFallback, false);
  assert.equal(outcome.judgement.passed, true);
});

test("parseJudgement rejects a reply that breaks the schema", () => {
  assert.throws(() => parseJudgement('{"passed":"yes"}'), /failed validation/);
});
