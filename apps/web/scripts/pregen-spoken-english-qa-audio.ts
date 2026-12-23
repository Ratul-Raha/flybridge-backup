/**
 * Pre-generate Azure TTS mp3s for every question and sample answer in the
 * Unit 1 speaking pack.
 *
 * Usage (from apps/web):
 *   node --experimental-strip-types --env-file=.env.local scripts/pregen-spoken-english-qa-audio.ts
 *   ... --dry-run        only count what is missing or stale
 *   ... --lesson 3       one lesson only
 *   ... --force          regenerate even when the recorded settings match
 *
 * Requires AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.
 * Voices: AZURE_SPEECH_VOICE (teacher, asks) and AZURE_SPEECH_VOICE_STUDENT
 * (sample answers). A manifest records the exact SSML/output settings used for
 * every file, so changing voice, style, pronunciation, or audio quality
 * automatically makes the old recording stale.
 */
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_TTS_OUTPUT_FORMAT,
  DEFAULT_TTS_STUDENT_STYLE,
  DEFAULT_TTS_STUDENT_VOICE,
  DEFAULT_TTS_STYLE,
  DEFAULT_TTS_VOICE,
  buildSsml,
  ttsHash,
} from "../src/lib/spoken-english/tts.ts";

const PACK_FILE = path.join(process.cwd(), "content", "spoken-english", "u1-qa.json");
const MANIFEST_FILE = path.join(
  process.cwd(),
  "content",
  "spoken-english",
  "u1-qa-audio-manifest.json",
);
const OUT_DIR = path.join(process.cwd(), "public", "spoken-english", "qa-audio");

type Item = {
  lesson: number;
  question: string;
  question_audio: string;
  answer_tts_text: string;
  answer_audio: string;
};

type Job = {
  file: string;
  text: string;
  voice: string;
  style: string;
  ssml: string;
  hash: string;
};

type Manifest = {
  version: 1;
  files: Record<string, string>;
};

async function exists(file: string): Promise<boolean> {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function readManifest(): Promise<Manifest> {
  try {
    const parsed = JSON.parse(await readFile(MANIFEST_FILE, "utf8")) as Manifest;
    if (parsed.version === 1 && parsed.files) return parsed;
  } catch {
    // A missing or invalid manifest means every existing file is stale.
  }
  return { version: 1, files: {} };
}

async function writeManifest(manifest: Manifest): Promise<void> {
  await writeFile(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
}

async function synthesize(ssml: string): Promise<Buffer> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error("Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION first.");

  const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": DEFAULT_TTS_OUTPUT_FORMAT,
      "User-Agent": "flybridge-spoken-english",
    },
    body: ssml,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Azure TTS failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function makeJob(file: string, text: string, voice: string, style: string): Job {
  const ssml = buildSsml({ text, voice, style });
  return {
    file,
    text,
    voice,
    style,
    ssml,
    hash: ttsHash(ssml, DEFAULT_TTS_OUTPUT_FORMAT),
  };
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const force = process.argv.includes("--force");
  const lessonArg = process.argv.indexOf("--lesson");
  const onlyLesson = lessonArg >= 0 ? Number(process.argv[lessonArg + 1]) : null;
  if (onlyLesson !== null && !Number.isInteger(onlyLesson)) {
    throw new Error("--lesson must be followed by a lesson number");
  }

  const pack = JSON.parse(await readFile(PACK_FILE, "utf8")) as { items: Item[] };
  const jobs: Job[] = [];
  for (const item of pack.items) {
    if (onlyLesson && item.lesson !== onlyLesson) continue;
    jobs.push(makeJob(item.question_audio, item.question, DEFAULT_TTS_VOICE, DEFAULT_TTS_STYLE));
    jobs.push(
      makeJob(
        item.answer_audio,
        item.answer_tts_text,
        DEFAULT_TTS_STUDENT_VOICE,
        DEFAULT_TTS_STUDENT_STYLE,
      ),
    );
  }

  await mkdir(OUT_DIR, { recursive: true });
  const manifest = await readManifest();
  const pending: Job[] = [];
  for (const job of jobs) {
    const current =
      !force &&
      manifest.files[job.file] === job.hash &&
      (await exists(path.join(OUT_DIR, job.file)));
    if (!current) pending.push(job);
  }

  console.log(
    `${pending.length} files to make (${pending.reduce((n, job) => n + job.text.length, 0)} characters)`,
  );
  if (dryRun || pending.length === 0) return;

  for (const job of pending) {
    const audio = await synthesize(job.ssml);
    await writeFile(path.join(OUT_DIR, job.file), audio);
    manifest.files[job.file] = job.hash;
    await writeManifest(manifest);
    console.log("saved", job.file);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
