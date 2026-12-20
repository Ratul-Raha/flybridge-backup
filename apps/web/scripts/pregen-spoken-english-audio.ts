/**
 * Pre-generate Azure TTS mp3s for every fixed spoken line in spoken-english lessons.
 *
 * Usage (from apps/web):
 *   node --experimental-strip-types --env-file=.env.local scripts/pregen-spoken-english-audio.ts
 *
 * Requires AZURE_SPEECH_KEY and AZURE_SPEECH_REGION. Safe to re-run (skips existing files).
 */
import { mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

const CONTENT_DIR = path.join(process.cwd(), "content", "spoken-english");
const OUT_DIR = path.join(process.cwd(), "public", "spoken-english", "audio");
const VOICE = process.env.AZURE_SPEECH_VOICE || "en-US-JennyNeural";

function hash(voice: string, rate: string, text: string): string {
  return createHash("sha1").update(`${voice}|${rate}|${text}`).digest("hex");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function ssml(text: string, voice: string, rate: string): string {
  const lang = voice.split("-").slice(0, 2).join("-") || "en-US";
  return `<speak version="1.0" xml:lang="${lang}"><voice name="${voice}"><prosody rate="${rate}">${escapeXml(text)}</prosody></voice></speak>`;
}

type Lesson = {
  intro?: { en: string };
  steps?: Array<{ phrases: string[]; label: string }>;
  trap?: { wrong: string; right: string; explanation: { en: string } };
  goldenDialogue?: { turns: Array<{ text: string }> };
  yourTurn?: { model: string };
  sayItAloud?: Array<{ goodAnswers: string[]; situation: { en: string } }>;
  challenge?: { en: string };
  nowYouCan?: { en: string };
  extraPhrases?: Array<{ say: string }>;
};

function collectLines(lesson: Lesson): string[] {
  const lines: string[] = [];
  if (lesson.intro?.en) lines.push(lesson.intro.en);
  for (const step of lesson.steps ?? []) {
    for (const p of step.phrases) lines.push(p);
    lines.push(`Step ${step.phrases.length ? "" : ""}${step.label}`.trim());
  }
  if (lesson.trap) {
    lines.push(lesson.trap.wrong);
    lines.push(lesson.trap.right);
    lines.push(lesson.trap.explanation.en);
  }
  for (const t of lesson.goldenDialogue?.turns ?? []) lines.push(t.text);
  if (lesson.yourTurn?.model) lines.push(lesson.yourTurn.model);
  for (const s of lesson.sayItAloud ?? []) {
    lines.push(s.situation.en);
    for (const a of s.goodAnswers) lines.push(a);
  }
  if (lesson.challenge?.en) lines.push(lesson.challenge.en);
  if (lesson.nowYouCan?.en) lines.push(lesson.nowYouCan.en);
  for (const e of lesson.extraPhrases ?? []) lines.push(e.say);
  return [...new Set(lines.map((l) => l.trim()).filter(Boolean))];
}

async function synthesize(text: string, rate: string): Promise<Buffer> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error("AZURE_SPEECH_KEY/AZURE_SPEECH_REGION missing");

  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-16khz-64kbitrate-mono-mp3",
      "User-Agent": "flybridge-spoken-english-pregen",
    },
    body: ssml(text, VOICE, rate),
  });
  if (!res.ok) {
    throw new Error(`TTS ${res.status}: ${await res.text().catch(() => "")}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const unitDirs = (await readdir(CONTENT_DIR, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const texts = new Set<string>();
  for (const dir of unitDirs) {
    const files = (await readdir(path.join(CONTENT_DIR, dir))).filter((f) => f.endsWith(".json")).sort();
    for (const file of files) {
      const lesson = JSON.parse(await readFile(path.join(CONTENT_DIR, dir, file), "utf8")) as Lesson;
      for (const line of collectLines(lesson)) texts.add(line);
    }
  }

  const rates = ["0%", "-10%"];
  let made = 0;
  let skipped = 0;
  for (const text of texts) {
    for (const rate of rates) {
      const name = `${hash(VOICE, rate, text)}.mp3`;
      const out = path.join(OUT_DIR, name);
      try {
        await stat(out);
        skipped++;
        continue;
      } catch {
        // generate
      }
      const buf = await synthesize(text, rate);
      await writeFile(out, buf);
      made++;
      console.log(`+ ${name} (${rate}) ${text.slice(0, 60)}`);
    }
  }

  console.log(`Done. generated=${made} skipped=${skipped} voice=${VOICE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
