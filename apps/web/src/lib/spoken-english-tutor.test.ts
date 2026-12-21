import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Lesson, type TutorTurn as TutorTurnType } from "./spoken-english/schema.ts";
import { buildTutorPrompt } from "./spoken-english/prompts/build-tutor-prompt.ts";
import { runTutorTurn, parseTutorTurn, type TutorInput } from "./spoken-english/tutor.ts";

function lessonContext() {
  const raw = JSON.parse(readFileSync("content/spoken-english/unit-01/lesson-01.json", "utf8"));
  const lesson = Lesson.parse(raw);
  if (lesson.type !== "express") throw new Error("expected express lesson");
  return lesson;
}

function makeInput(): TutorInput {
  const lesson = lessonContext();
  const { system, user } = buildTutorPrompt({
    lesson: {
      title: lesson.title,
      trap: {
        wrong: lesson.trap.wrong,
        right: lesson.trap.right,
        explanation: lesson.trap.explanation,
      },
    },
    stepLabel: lesson.steps[1].label,
    targetPhrases: lesson.steps[1].phrases,
    character: "sara",
    attempt: 1,
    transcript: "hi myself rafi",
    detectedTraps: [{ id: "myself-intro", right: "I'm Rafi." }],
    history: [{ role: "teacher", text: "Hello! What's your name?" }],
    modelAnswer: lesson.yourTurn.model,
  });
  return {
    lessonId: lesson.id,
    promptId: "roleplay",
    attempt: 1,
    transcript: "hi myself rafi",
    system,
    user,
    detectedTraps: [{ id: "myself-intro", right: "I'm Rafi." }],
    trapExplanationBn: lesson.trap.explanation.bn,
    modelAnswer: lesson.yourTurn.model,
  };
}

const SAMPLE_TURN = {
  passed: false,
  detectedErrors: [{ type: "bangla_trap", said: "Myself Rafi", better: "I'm Rafi" }],
  corrected: "Hi! I'm Rafi.",
  praise: "Good start, you said hello clearly!",
  feedbackEn: 'We say "I\'m Rafi", not "Myself Rafi".',
  feedbackBn: 'পরিচয় দিতে ইংরেজিতে "Myself" বলা হয় না। শুরু করুন I\'m দিয়ে।',
  characterReply: 'You mean, "I\'m Rafi"?',
  nextHint: "Try again: I'm Rafi.",
  moveOn: false,
};

test("tutor prompt is built from lesson JSON and includes all rules", () => {
  const input = makeInput();
  for (const part of [
    "How to introduce yourself",
    "Name",
    "I'm Rafi.",
    "My name is Rafi Hasan.",
    'wrong="Myself Rafi." right="I\'m Rafi."',
    "Sara",
    "LEARNER ATTEMPT NUMBER: 1 of 3",
    "hi myself rafi",
    "myself-intro -> I'm Rafi.",
    "LAST 4 TURNS:",
    "Output ONLY JSON",
  ]) {
    assert.ok(
      `${input.system}\n${input.user}`.includes(part),
      `prompt should include: ${part}`
    );
  }
  assert.match(input.system, /Don't Translate, Just Express/);
  assert.match(input.system, /Max 20 words per reply/);
});

test("sample exchange validates into a TutorTurn", () => {
  const turn = parseTutorTurn(`\`\`\`json\n${JSON.stringify(SAMPLE_TURN)}\n\`\`\``);
  assert.deepEqual(turn, SAMPLE_TURN);
});

test("invalid JSON triggers exactly one retry, then a valid turn", async () => {
  const input = makeInput();
  const seen: string[] = [];
  const outcome = await runTutorTurn(input, {
    callModel: async ({ user }) => {
      seen.push(user);
      return seen.length === 1 ? "I cannot return JSON" : JSON.stringify(SAMPLE_TURN);
    },
  });
  assert.equal(outcome.retried, true);
  assert.equal(outcome.usedFallback, false);
  assert.equal(outcome.turn.characterReply, SAMPLE_TURN.characterReply);
  assert.equal(seen.length, 2);
  assert.match(seen[1], /failed validation/);
});

test("two failures return a safe fallback instead of throwing", async () => {
  const outcome = await runTutorTurn(makeInput(), {
    callModel: async () => "{ broken json",
  });
  assert.equal(outcome.usedFallback, true);
  assert.equal(outcome.turn.passed, false);
  assert.equal(outcome.turn.moveOn, false);
  assert.equal(outcome.turn.detectedErrors[0]?.type, "bangla_trap");
  assert.match(outcome.turn.feedbackEn, /Say "I'm Rafi\."/);
});

test("off-script learner is steered back without overriding pass/fail", async () => {
  const input = makeInput();
  const outcome = await runTutorTurn(input, {
    callModel: async () => JSON.stringify({
      ...SAMPLE_TURN,
      passed: false,
      detectedErrors: [{ type: "unclear", said: "football", better: "What's your name?" }],
      corrected: null,
      praise: "Nice try!",
      feedbackEn: "Let's stay on our question.",
      feedbackBn: null,
      characterReply: "I asked your name. What's your name?",
      nextHint: "What's your name?",
    }),
  });
  assert.equal(outcome.turn.detectedErrors[0]?.type, "unclear");
  assert.match(outcome.turn.characterReply ?? "", /What's your name/);
  assert.equal(outcome.turn.moveOn, false);
});

test("identical turns are cached and never call the model twice", async () => {
  const input = makeInput();
  let calls = 0;
  const deps = {
    cache: new Map<string, TutorTurnType>(),
    callModel: async () => {
      calls++;
      return JSON.stringify(SAMPLE_TURN);
    },
  };
  const first = await runTutorTurn(input, deps);
  const second = await runTutorTurn(input, deps);
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(calls, 1);
});
