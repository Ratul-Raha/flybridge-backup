"use client";

/**
 * Optional Azure Pronunciation Assessment for number/stress/read-aloud drills.
 * Off by default: set NEXT_PUBLIC_SPOKEN_PRONUNCIATION=1 to enable. When off,
 * the deterministic number/spelling evaluators remain authoritative.
 */
import { toMuseWav } from "../audio/wav.ts";
import type { PronunciationAssessmentData } from "../mock-test-ui.ts";

export type { PronunciationAssessmentData };

export const PRONUNCIATION_ENABLED =
  process.env.NEXT_PUBLIC_SPOKEN_PRONUNCIATION === "1";

type TokenResponse = {
  token?: string;
  region?: string;
  locale?: string;
  error?: string;
};

type AzureAssessment = {
  AccuracyScore?: number;
  FluencyScore?: number;
  CompletenessScore?: number;
  PronScore?: number;
  ProsodyScore?: number;
  Words?: Array<{
    Word?: string;
    AccuracyScore?: number;
    ErrorType?: string;
  }>;
};

/** Map Azure's PascalCase payload to the app's existing camelCase shape. */
export function toPronunciationData(raw: AzureAssessment): PronunciationAssessmentData {
  return {
    accuracyScore: raw.AccuracyScore,
    fluencyScore: raw.FluencyScore,
    completenessScore: raw.CompletenessScore,
    pronunciationScore: raw.PronScore,
    prosodyScore: raw.ProsodyScore,
    words: (raw.Words ?? []).map((w) => ({
      word: w.Word,
      accuracyScore: w.AccuracyScore,
      errorType: w.ErrorType,
    })),
  };
}

/** Short, A1 feedback. Pronunciation is advice only — never changes pass/fail. */
export function pronunciationFeedback(
  data: PronunciationAssessmentData
): { level: "great" | "ok" | "retry"; message: string } {
  const score = data.pronunciationScore;
  if (typeof score !== "number") {
    return { level: "ok", message: "Listen once more and try again." };
  }
  const weak = (data.words ?? [])
    .filter((w) => w.errorType && w.errorType.toLowerCase() !== "none")
    .sort((a, b) => (a.accuracyScore ?? 100) - (b.accuracyScore ?? 100))[0];
  const hint = weak?.word ? ` Watch "${weak.word}".` : "";
  if (score >= 80) return { level: "great", message: `Clear pronunciation!${hint}` };
  if (score >= 60) return { level: "ok", message: `Good try. Say it once more slowly.${hint}` };
  return { level: "retry", message: `Listen to the teacher, then say it again.${hint}` };
}

export async function assessPronunciation(args: {
  blob: Blob;
  referenceText: string;
}): Promise<PronunciationAssessmentData> {
  const tokenRes = await fetch("/api/speech-token", { cache: "no-store" });
  const tokenData = (await tokenRes.json().catch(() => ({}))) as TokenResponse;
  if (!tokenRes.ok || !tokenData.token || !tokenData.region) {
    throw new Error(tokenData.error || "Speech assessment is not available");
  }

  const sdk = await import("microsoft-cognitiveservices-speech-sdk");
  const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(
    tokenData.token,
    tokenData.region
  );
  speechConfig.speechRecognitionLanguage = tokenData.locale || "en-US";

  const wav = await toMuseWav(args.blob);
  const audioConfig = sdk.AudioConfig.fromWavFileInput(
    new File([await wav.arrayBuffer()], "answer.wav", { type: "audio/wav" })
  );
  const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
  const config = new sdk.PronunciationAssessmentConfig(
    args.referenceText,
    sdk.PronunciationAssessmentGradingSystem.HundredMark,
    sdk.PronunciationAssessmentGranularity.Word,
    true
  );
  config.enableProsodyAssessment = true;
  config.applyTo(recognizer);

  try {
    return await new Promise<PronunciationAssessmentData>((resolve, reject) => {
      recognizer.recognizeOnceAsync(
        (result) => {
          try {
            const jsonRaw = result.properties?.getProperty(
              sdk.PropertyId.SpeechServiceResponse_JsonResult
            );
            if (!jsonRaw) throw new Error("Azure returned no assessment result");
            const parsed = JSON.parse(jsonRaw) as {
              NBest?: Array<{ PronunciationAssessment?: AzureAssessment }>;
            };
            const raw = parsed.NBest?.[0]?.PronunciationAssessment;
            if (!raw) throw new Error("Azure returned no pronunciation scores");
            resolve(toPronunciationData(raw));
          } catch (err) {
            reject(err instanceof Error ? err : new Error("Could not read assessment"));
          }
        },
        (err: string) => reject(new Error(err || "Speech assessment failed"))
      );
    });
  } finally {
    recognizer.close();
    speechConfig.close();
  }
}
