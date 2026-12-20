import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readSession } from "@/lib/auth/session";
import { DEFAULT_TTS_VOICE, ttsHash, ttsRate } from "@/lib/spoken-english/tts";

export const runtime = "nodejs";

const CACHE_CONTROL = "public, max-age=31536000, immutable";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildSsml(text: string, voice: string, rate: string): string {
  const lang = voice.split("-").slice(0, 2).join("-") || "en-US";
  const prosody = rate && rate !== "0%" && rate !== "default"
    ? `<prosody rate="${rate}">${escapeXml(text)}</prosody>`
    : escapeXml(text);
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${lang}">` +
    `<voice name="${escapeXml(voice)}">${prosody}</voice>` +
    `</speak>`
  );
}

type CacheEntry = { buffer: Buffer; contentType: string };

function getMemoryCache(): Map<string, CacheEntry> {
  const g = globalThis as unknown as { __ttsCache?: Map<string, CacheEntry> };
  if (!g.__ttsCache) g.__ttsCache = new Map<string, CacheEntry>();
  return g.__ttsCache;
}

async function readPregenerated(hash: string): Promise<Buffer | null> {
  try {
    const file = path.join(process.cwd(), "public", "spoken-english", "audio", `${hash}.mp3`);
    return await readFile(file);
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const session = await readSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    text?: string;
    slow?: boolean;
    voice?: string;
  };

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "Missing text" }, { status: 400 });
  }
  if (text.length > 1200) {
    return NextResponse.json({ error: "Text too long" }, { status: 400 });
  }

  // Only allow the configured teacher voice (no arbitrary voice injection).
  const voice = DEFAULT_TTS_VOICE;
  const rate = ttsRate(!!body.slow);
  const hash = ttsHash(voice, rate, text);

  const memory = getMemoryCache();
  const mem = memory.get(hash);
  if (mem) {
    return new NextResponse(new Uint8Array(mem.buffer) as unknown as BodyInit, {
      headers: {
        "Content-Type": mem.contentType,
        "Cache-Control": CACHE_CONTROL,
        "X-TTS-Cache": "memory",
      },
    });
  }

  const pregenerated = await readPregenerated(hash);
  if (pregenerated) {
    memory.set(hash, { buffer: pregenerated, contentType: "audio/mpeg" });
    const audio = new Uint8Array(pregenerated);
    return new NextResponse(audio as unknown as BodyInit, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": CACHE_CONTROL,
        "X-TTS-Cache": "file",
      },
    });
  }

  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    return NextResponse.json({ error: "Azure Speech is not configured" }, { status: 503 });
  }

  const ssml = buildSsml(text, voice, rate);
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
      body: ssml,
      cache: "no-store",
    }
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error(`TTS failed (${response.status}): ${detail}`);
    const message =
      response.status === 401 || response.status === 403
        ? "Azure Speech key/region is invalid"
        : `Could not synthesize speech (Azure ${response.status})`;
    return NextResponse.json({ error: message, detail: detail.slice(0, 200) }, { status: 502 });
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const contentType = response.headers.get("content-type") || "audio/mpeg";
  memory.set(hash, { buffer, contentType });

  const audio = new Uint8Array(buffer);
  return new NextResponse(audio as unknown as BodyInit, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": CACHE_CONTROL,
      "X-TTS-Cache": "miss",
    },
  });
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
