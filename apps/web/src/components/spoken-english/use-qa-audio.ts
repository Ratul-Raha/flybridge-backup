"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const AUDIO_DIR = "/spoken-english/qa-audio";

export type SpeakInput = {
  /** Pre-generated file name from the pack, e.g. `u1-l1-q1.mp3`. */
  file?: string;
  /** Fallback text, synthesized live by `/api/tts` when the file is missing. */
  text?: string;
  slow?: boolean;
};

/**
 * Plays pack audio: the pre-generated mp3 first, live TTS as a fallback.
 */
export function useQaAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanup = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }, []);

  const stop = useCallback(() => {
    cleanup();
    setSpeaking(false);
  }, [cleanup]);

  useEffect(() => stop, [stop]);

  const play = useCallback((src: string) => {
    return new Promise<void>((resolve, reject) => {
      const audio = new Audio(src);
      audioRef.current = audio;
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error("Audio playback failed"));
      void audio.play().catch(reject);
    });
  }, []);

  const speak = useCallback(
    async ({ file, text, slow }: SpeakInput) => {
      stop();
      setError(null);
      setSpeaking(true);
      try {
        if (file) {
          try {
            await play(`${AUDIO_DIR}/${file}`);
            return;
          } catch {
            // The mp3 is missing or blocked: fall back to live TTS below.
          }
        }

        const clean = (text ?? "").trim();
        if (!clean) throw new Error("Audio is not available for this line");

        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean, slow: !!slow }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || "Could not play audio");
        }
        const url = URL.createObjectURL(await res.blob());
        urlRef.current = url;
        await play(url);
      } catch (err) {
        // Last resort: the device's own voice, so the lesson still works
        // when the pre-generated file is missing and Azure TTS is down.
        if (text && typeof window !== "undefined" && window.speechSynthesis) {
          try {
            await new Promise<void>((resolve, reject) => {
              const utter = new SpeechSynthesisUtterance(text);
              utter.lang = "en-US";
              utter.rate = slow ? 0.85 : 1;
              utter.onend = () => resolve();
              utter.onerror = () => reject(new Error("Browser speech failed"));
              window.speechSynthesis.cancel();
              window.speechSynthesis.speak(utter);
            });
            return;
          } catch {
            // fall through to the error below
          }
        }
        setError(err instanceof Error ? err.message : "Could not play audio");
      } finally {
        cleanup();
        setSpeaking(false);
      }
    },
    [cleanup, play, stop]
  );

  return { speak, stop, speaking, error };
}
