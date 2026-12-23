/** Shared Azure TTS configuration and SSML builder. */
import { createHash } from "node:crypto";

export const DEFAULT_TTS_VOICE =
  process.env.AZURE_SPEECH_VOICE || "en-US-Ava:DragonHDOmniLatestNeural";
export const DEFAULT_TTS_STUDENT_VOICE =
  process.env.AZURE_SPEECH_VOICE_STUDENT || "en-US-Andrew:DragonHDOmniLatestNeural";
export const DEFAULT_TTS_STYLE = process.env.AZURE_SPEECH_STYLE ?? "encouraging";
export const DEFAULT_TTS_STUDENT_STYLE = process.env.AZURE_SPEECH_STUDENT_STYLE || "";
export const DEFAULT_TTS_OUTPUT_FORMAT =
  process.env.AZURE_SPEECH_OUTPUT_FORMAT || "audio-48khz-192kbitrate-mono-mp3";

function envFlag(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  return value === "true" || value === "1";
}

/** HD voices understand context and reject/ignore classic prosody controls. */
export const DEFAULT_TTS_ENHANCE_PRONUNCIATION = envFlag(
  "AZURE_SPEECH_ENHANCE_PRONUNCIATION",
  true,
);

export type TtsRequest = {
  text: string;
  voice: string;
  style?: string;
  slow?: boolean;
  enhancePronunciation?: boolean;
};

export function isHdVoice(voice: string): boolean {
  return /:DragonHD/i.test(voice);
}

export function isHdOmniVoice(voice: string): boolean {
  return /:DragonHDOmni/i.test(voice);
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeStyle(style: string | undefined): string {
  const value = (style ?? "").trim().toLowerCase();
  return /^[a-z][a-z_-]*$/.test(value) ? value : "";
}

/** Keep the classic rate control available for non-HD voices. */
export function ttsRate(slow: boolean): string {
  return slow ? "-10%" : "0%";
}

/**
 * Builds SSML for both current Dragon HD voices and older neural voices.
 * Dragon HD Omni supports express-as styles, while other HD voices accept the
 * same styles as inline tags. Classic neural voices keep prosody rate control.
 */
export function buildSsml({
  text,
  voice,
  style,
  slow = false,
  enhancePronunciation = DEFAULT_TTS_ENHANCE_PRONUNCIATION,
}: TtsRequest): string {
  const lang = voice.split("-").slice(0, 2).join("-") || "en-US";
  const hd = isHdVoice(voice);
  const omni = isHdOmniVoice(voice);
  const requestedStyle = normalizeStyle(style);
  const effectiveStyle = slow ? "slow" : requestedStyle;
  const parameters = hd && enhancePronunciation ? ` parameters="enhancePronunciation=true"` : "";
  let content = escapeXml(text);

  if (omni && effectiveStyle) {
    content = `<mstts:express-as style="${escapeXml(effectiveStyle)}">${content}</mstts:express-as>`;
  } else if (hd && effectiveStyle) {
    content = `[${effectiveStyle}] ${content}`;
  } else if (!hd) {
    const rate = ttsRate(slow);
    if (rate !== "0%") content = `<prosody rate="${rate}">${content}</prosody>`;
  }

  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" ` +
    `xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="${escapeXml(lang)}">` +
    `<voice name="${escapeXml(voice)}"${parameters}>${content}</voice>` +
    `</speak>`
  );
}

/** Hashes every setting that can change the generated audio. */
export function ttsHash(ssml: string, outputFormat: string): string {
  return createHash("sha1").update(`v2|${outputFormat}|${ssml}`).digest("hex");
}
