import assert from "node:assert/strict";
import { test } from "node:test";

import { normalize, tokens } from "./spoken-english/evaluators/normalize.ts";
import { detectTraps } from "./spoken-english/evaluators/traps.ts";
import { matchesPhrase, phraseCoverage } from "./spoken-english/evaluators/phrases.ts";
import { parseSpokenNumber, parseDigitSequence, numbersMatch, digitSequencesMatch } from "./spoken-english/evaluators/numbers.ts";
import { parseSpelledName, spelledNameMatches } from "./spoken-english/evaluators/spelling.ts";

test("normalize lowercases, strips punctuation and fillers, expands contractions", () => {
  assert.equal(normalize("  Um, I'm   Rafi!!  "), "i am rafi");
  assert.equal(normalize("What's your name?"), "what is your name");
  assert.deepEqual(tokens("Hello, everyone!"), ["hello", "everyone"]);
});

test("trap rules catch the book's six Bangla traps", () => {
  const cases: Array<[string, string]> = [
    ["Myself Rafi", "myself-intro"],
    ["How is Rangpur?", "how-is-place"],
    ["My age is 24 years", "my-age-is"],
    ["My name spelling is R-A-F-I", "name-spelling"],
    ["He's my cousin brother", "cousin-brother"],
    ["I do job", "do-job"],
  ];
  for (const [text, id] of cases) {
    assert.deepEqual(
      detectTraps(text, 10).map((r) => r.id),
      [id],
      `expected ${text} to trigger ${id}`
    );
  }
});

test("trap rules do not flag correct forms", () => {
  const safe = [
    "I'm Rafi",
    "What's Rangpur like?",
    "How is your mother?",
    "I'm twenty-four",
    "He's my cousin",
    "I work at a bank",
    "I am a student",
  ];
  for (const text of safe) {
    assert.deepEqual(detectTraps(text, 10), [], `should not flag: ${text}`);
  }
});

test("trap rules respect lesson scope (only traps up to the lesson)", () => {
  assert.deepEqual(detectTraps("I do job", 1), []);
  assert.deepEqual(detectTraps("Myself Rafi", 1).map((r) => r.id), ["myself-intro"]);
});

test("phrase matching accepts clear answers and rejects misses", () => {
  assert.equal(matchesPhrase("I am Rafi", "I'm Rafi."), true);
  assert.equal(matchesPhrase("My name is Rafi Hasan", "My name is Rafi Hasan."), true);
  assert.equal(matchesPhrase("Nice to meet you too", "Nice to meet you too."), true);
  assert.equal(matchesPhrase("I like bananas", "I'm Rafi."), false);
  assert.ok(phraseCoverage("Hello everyone", "Hello, everyone!") >= 0.9);
});

test("number parsing handles 13/30 and digit sequences", () => {
  assert.equal(parseSpokenNumber("thirteen"), 13);
  assert.equal(parseSpokenNumber("thirty"), 30);
  assert.equal(parseSpokenNumber("15"), 15);
  assert.equal(parseSpokenNumber("fifty"), 50);
  assert.equal(numbersMatch("thirteen", 13), true);
  assert.equal(numbersMatch("thirty", 13), false);

  assert.equal(parseDigitSequence("zero one seven one two three four five six seven eight"), "01712345678");
  assert.equal(parseDigitSequence("0 1 7 1 2 3 4 5 6 7 8"), "01712345678");
  assert.equal(parseDigitSequence("oh one seven double seven"), "01777");
  assert.equal(digitSequencesMatch("my number is 0 1 7 1 2 3 4 5 6 7 8", "01712345678"), true);
});

test("spelling parsing collapses spoken letters", () => {
  assert.equal(parseSpelledName("r a f i"), "RAFI");
  assert.equal(parseSpelledName("R-A-F-I"), "RAFI");
  assert.equal(parseSpelledName("h a double s a n"), "HASSAN");
  assert.equal(parseSpelledName("B for ball, A for apple"), "BA");
  assert.equal(spelledNameMatches("my name is r a f i", "Rafi"), true);
});
