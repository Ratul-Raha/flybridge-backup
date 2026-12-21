import assert from "node:assert/strict";
import { test } from "node:test";

import {
  toPronunciationData,
  pronunciationFeedback,
} from "./spoken-english/pronunciation.ts";

test("Azure pronunciation payload maps to the app's camelCase shape", () => {
  const data = toPronunciationData({
    AccuracyScore: 88,
    FluencyScore: 76,
    CompletenessScore: 100,
    PronScore: 82,
    ProsodyScore: 74,
    Words: [
      { Word: "thirteen", AccuracyScore: 91, ErrorType: "None" },
      { Word: "thirty", AccuracyScore: 42, ErrorType: "Mispronunciation" },
    ],
  });

  assert.equal(data.pronunciationScore, 82);
  assert.equal(data.accuracyScore, 88);
  assert.equal(data.fluencyScore, 76);
  assert.equal(data.completenessScore, 100);
  assert.equal(data.prosodyScore, 74);
  assert.deepEqual(data.words, [
    { word: "thirteen", accuracyScore: 91, errorType: "None" },
    { word: "thirty", accuracyScore: 42, errorType: "Mispronunciation" },
  ]);
});

test("pronunciation feedback is short, encourages retry and names the weak word", () => {
  const base = toPronunciationData({ PronScore: 82 });
  assert.equal(pronunciationFeedback(base).level, "great");
  assert.match(pronunciationFeedback(base).message, /Clear pronunciation/);

  assert.equal(pronunciationFeedback({ ...base, pronunciationScore: 65 }).level, "ok");

  const weak = toPronunciationData({
    PronScore: 40,
    Words: [
      { Word: "thirteen", AccuracyScore: 90, ErrorType: "None" },
      { Word: "thirty", AccuracyScore: 30, ErrorType: "Mispronunciation" },
    ],
  });
  const retry = pronunciationFeedback(weak);
  assert.equal(retry.level, "retry");
  assert.match(retry.message, /thirty/);
});

test("missing Azure score degrades to advice, not a failure", () => {
  const result = pronunciationFeedback({});
  assert.equal(result.level, "ok");
  assert.ok(result.message.length > 0);
});
