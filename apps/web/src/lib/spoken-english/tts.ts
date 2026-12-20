/** Shared TTS key logic (keep in sync with the pre-generation script). */
import { createHash } from "node:crypto";

export const DEFAULT_TTS_VOICE = process.env.AZURE_SPEECH_VOICE || "en-US-JennyNeural";

export function ttsHash(voice: string, rate: string, text: string): string {
  return createHash("sha1").update(`${voice}|${rate}|${text}`).digest("hex");
}

export function ttsRate(slow: boolean): string {
  return slow ? "-10%" : "0%";
}
