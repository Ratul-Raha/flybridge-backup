import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Lesson } from "./spoken-english/schema.ts";
import { createEngine, currentPrompt, reduce, MAX_ATTEMPTS, engineScore } from "./spoken-english/engine/machine.ts";

function loadLesson() {
  const raw = JSON.parse(
    readFileSync("content/spoken-english/unit-01/lesson-01.json", "utf8")
  );
  return Lesson.parse(raw);
}

test("lesson-01.json validates against the schema", () => {
  const lesson = loadLesson();
  assert.equal(lesson.id, "u01-l01");
  assert.equal(lesson.type, "express");
  assert.equal(lesson.steps.length, 4);
});

test("engine walks express phases in order and completes", () => {
  const engine0 = createEngine(loadLesson());
  const phases: string[] = [];
  let state = engine0;

  // intro (ack)
  assert.equal(currentPrompt(state)?.phase, "intro");
  state = reduce(state, { type: "SUBMIT", text: "ok" });
  assert.equal(state.lastResult?.moveOn, true);
  state = reduce(state, { type: "CONTINUE" });

  // 4 learn steps
  const answers = ["Hello everyone", "I'm Rafi", "I'm a banker", "I'm from Rangpur"];
  for (const answer of answers) {
    const p = currentPrompt(state);
    assert.ok(p);
    assert.equal(p.phase, "learn");
    phases.push(p.phase);
    state = reduce(state, { type: "SUBMIT", text: answer });
    assert.equal(state.lastResult?.passed, true, `learn step should pass for: ${answer}`);
    state = reduce(state, { type: "CONTINUE" });
  }

  // trap
  assert.equal(currentPrompt(state)?.phase, "trap");
  state = reduce(state, { type: "SUBMIT", text: "I'm Rafi" });
  assert.equal(state.lastResult?.passed, true);
  state = reduce(state, { type: "CONTINUE" });

  // watch (ack)
  assert.equal(currentPrompt(state)?.phase, "watch");
  state = reduce(state, { type: "SUBMIT", text: "ok" });
  state = reduce(state, { type: "CONTINUE" });

  // roleplay
  assert.equal(currentPrompt(state)?.phase, "roleplay");
  state = reduce(state, { type: "SUBMIT", text: "Hello everyone I'm Rafi I'm a banker I'm from Rangpur" });
  assert.equal(state.lastResult?.passed, true);
  state = reduce(state, { type: "CONTINUE" });

  // fillSpeak
  assert.equal(currentPrompt(state)?.phase, "fillSpeak");
  state = reduce(state, { type: "SUBMIT", text: "Hello, everyone! I'm Rafi. I'm a banker. I work at a private bank. I'm from Rangpur, but I live in Dhaka. Nice to meet you." });
  assert.equal(state.lastResult?.passed, true);
  state = reduce(state, { type: "CONTINUE" });

  // 3 situations
  const situationAnswers = [
    "Hello, I'm Rafi. Nice to meet you.",
    "Nice to meet you too.",
    "What's your name?",
  ];
  for (const answer of situationAnswers) {
    assert.equal(currentPrompt(state)?.phase, "situations");
    state = reduce(state, { type: "SUBMIT", text: answer });
    assert.equal(state.lastResult?.passed, true, `situation should pass: ${answer}`);
    state = reduce(state, { type: "CONTINUE" });
  }

  // challenge (ack)
  assert.equal(currentPrompt(state)?.phase, "challenge");
  state = reduce(state, { type: "SUBMIT", text: "I will do it" });
  state = reduce(state, { type: "CONTINUE" });

  assert.equal(state.completed, true);
  assert.equal(state.phase, "done");
  assert.equal(engineScore(state), 100);
});

test("trap catches 'Myself Rafi' and allows retry then pass", () => {
  let state = createEngine(loadLesson());
  // move to learn step 2 (name)
  state = reduce(state, { type: "SUBMIT", text: "ok" }); // intro
  state = reduce(state, { type: "CONTINUE" });
  state = reduce(state, { type: "SUBMIT", text: "Hello everyone" }); // learn 1
  state = reduce(state, { type: "CONTINUE" });

  assert.equal(currentPrompt(state)?.id, "learn-2");

  // wrong (the trap)
  state = reduce(state, { type: "SUBMIT", text: "Myself Rafi" });
  assert.equal(state.lastResult?.passed, false);
  assert.equal(state.lastResult?.trapId, "myself-intro");
  assert.equal(state.lastResult?.moveOn, false);
  assert.equal(state.attempt, 1);

  // correct
  state = reduce(state, { type: "SUBMIT", text: "I'm Rafi" });
  assert.equal(state.lastResult?.passed, true);
  assert.equal(state.lastResult?.moveOn, true);
});

test("max attempts reveals model answer and moves on", () => {
  let state = createEngine(loadLesson());
  // go to learn-1
  state = reduce(state, { type: "SUBMIT", text: "ok" });
  state = reduce(state, { type: "CONTINUE" });
  assert.equal(currentPrompt(state)?.id, "learn-1");

  for (let i = 1; i <= MAX_ATTEMPTS; i++) {
    state = reduce(state, { type: "SUBMIT", text: "bla bla" });
    assert.equal(state.attempt, i);
  }
  assert.equal(state.lastResult?.passed, false);
  assert.equal(state.lastResult?.moveOn, true);
  assert.ok(state.lastResult?.reveal);
});
