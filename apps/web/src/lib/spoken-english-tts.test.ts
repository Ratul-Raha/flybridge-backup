import assert from "node:assert/strict";
import { test } from "node:test";

import { buildSsml, isHdVoice, ttsHash } from "./spoken-english/tts.ts";

const HD_OMNI = "en-US-Ava:DragonHDOmniLatestNeural";

test("Dragon HD Omni uses an expressive style instead of prosody", () => {
  const ssml = buildSsml({
    text: "Nice to meet you, Rafi!",
    voice: HD_OMNI,
    style: "encouraging",
    enhancePronunciation: true,
  });

  assert.match(ssml, /<mstts:express-as style="encouraging">/);
  assert.match(ssml, /parameters="enhancePronunciation=true"/);
  assert.doesNotMatch(ssml, /<prosody/);
  assert.equal(isHdVoice(HD_OMNI), true);
});

test("an empty HD style lets Azure choose the delivery naturally", () => {
  const ssml = buildSsml({ text: "Nice to meet you.", voice: HD_OMNI, style: "" });

  assert.doesNotMatch(ssml, /express-as/);
  assert.doesNotMatch(ssml, /<prosody/);
});

test("slow HD speech uses the supported slow style", () => {
  const ssml = buildSsml({
    text: "Where are you from?",
    voice: HD_OMNI,
    style: "encouraging",
    slow: true,
  });

  assert.match(ssml, /<mstts:express-as style="slow">/);
  assert.doesNotMatch(ssml, /style="encouraging"/);
  assert.doesNotMatch(ssml, /<prosody/);
});

test("older neural voices retain prosody rate control", () => {
  const ssml = buildSsml({
    text: "Where are you from?",
    voice: "en-US-JennyNeural",
    style: "encouraging",
    slow: true,
    enhancePronunciation: true,
  });

  assert.match(ssml, /<prosody rate="-10%">/);
  assert.doesNotMatch(ssml, /express-as/);
  assert.doesNotMatch(ssml, /enhancePronunciation/);
});

test("text and voice names are XML escaped", () => {
  const ssml = buildSsml({
    text: `Rafi & Sara <say "hi">`,
    voice: HD_OMNI,
    style: "calm",
  });

  assert.match(ssml, /Rafi &amp; Sara &lt;say &quot;hi&quot;&gt;/);
  assert.doesNotMatch(ssml, /<say "hi">/);
});

test("the cache key changes when delivery settings change", () => {
  const text = "Nice to meet you.";
  const calm = buildSsml({ text, voice: HD_OMNI, style: "calm" });
  const encouraging = buildSsml({ text, voice: HD_OMNI, style: "encouraging" });

  assert.notEqual(
    ttsHash(calm, "audio-48khz-192kbitrate-mono-mp3"),
    ttsHash(encouraging, "audio-48khz-192kbitrate-mono-mp3"),
  );
  assert.notEqual(
    ttsHash(calm, "audio-48khz-192kbitrate-mono-mp3"),
    ttsHash(calm, "audio-24khz-96kbitrate-mono-mp3"),
  );
});
