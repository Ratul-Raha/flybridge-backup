/**
 * Pre-generate Azure TTS mp3s for every question and sample answer in the
 * Unit 1 speaking pack.
 *
 * Usage (from apps/web):
 *   node --experimental-strip-types --env-file=.env.local scripts/pregen-spoken-english-qa-audio.ts
 *   ... --dry-run        only count what is missing
 *   ... --lesson 3       one lesson only
 *
 * Requires AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.
 * Voices: AZURE_SPEECH_VOICE (teacher, asks) and AZURE_SPEECH_VOICE_STUDENT
 * (sample answers). Existing files are skipped, so it is safe to re-run.
 */
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const PACK_FILE = path.join(process.cwd(), "content", "spoken-english", "u1-qa.json");
const OUT_DIR = path.join(process.cwd(), "public", "spoken-english", "qa-audio");
const TEACHER_VOICE = process.env.AZURE_SPEECH_VOICE || "en-US-JennyNeural";
const STUDENT_VOICE = process.env.AZURE_SPEECH_VOICE_STUDENT || "en-US-GuyNeural";
const RATE = "-8%"; // a little slower: the learners are A1

type Item = {
  lesson: number;
  question: string;
  question_audio: string;
  answer_tts_text: string;
  answer_audio: string;
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function ssml(text: string, voice: string): string {
  const lang = voice.split("-").slice(0, 2).join("-") || "en-US";
  return (
    `<speak version="1.0" xml:lang="${lang}">` +
    `<voice name="${escapeXml(voice)}"><prosody rate="${RATE}">${escapeXml(text)}</prosody></voice>` +
    `</speak>`
  );
}

async function exists(file: string): Promise<boolean> {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function synthesize(text: string, voice: string): Promise<Buffer> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error("Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION first.");

  const response = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-16khz-64kbitrate-mono-mp3",
        "User-Agent": "flybridge-spoken-english",
      },
      body: ssml(text, voice),
    }
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Azure TTS failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const lessonArg = process.argv.indexOf("--lesson");
  const onlyLesson = lessonArg >= 0 ? Number(process.argv[lessonArg + 1]) : null;

  const pack = JSON.parse(await readFile(PACK_FILE, "utf8")) as { items: Item[] };
  const jobs: Array<{ file: string; text: string; voice: string }> = [];
  for (const item of pack.items) {
    if (onlyLesson && item.lesson !== onlyLesson) continue;
    jobs.push({ file: item.question_audio, text: item.question, voice: TEACHER_VOICE });
    jobs.push({ file: item.answer_audio, text: item.answer_tts_text, voice: STUDENT_VOICE });
  }

  await mkdir(OUT_DIR, { recursive: true });
  const missing: typeof jobs = [];
  for (const job of jobs) {
    if (!(await exists(path.join(OUT_DIR, job.file)))) missing.push(job);
  }

  console.log(
    `${missing.length} files to make (${missing.reduce((n, j) => n + j.text.length, 0)} characters)`
  );
  if (dryRun || missing.length === 0) return;

  for (const job of missing) {
    const audio = await synthesize(job.text, job.voice);
    await writeFile(path.join(OUT_DIR, job.file), audio);
    console.log("saved", job.file);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
