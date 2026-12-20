"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type SpeakOptions = { slow?: boolean };

export function useTts() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.src = "";
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  useEffect(() => stop, [stop]);

  const speak = useCallback(
    async (text: string, options: SpeakOptions = {}) => {
      const clean = text.trim();
      if (!clean) return;
      stop();
      setError(null);
      setSpeaking(true);

      // Prefer Azure TTS (consistent teacher voice). Fall back to browser speechSynthesis.
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean, slow: !!options.slow }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
          const msg = data.error || "Could not play audio";
          throw new Error(data.detail ? `${msg}: ${data.detail}` : msg);
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error("Audio playback failed"));
          void audio.play().catch(reject);
        });
        return;
      } catch (azureErr) {
        const fallback = typeof window !== "undefined" ? window.speechSynthesis : undefined;
        if (fallback && typeof SpeechSynthesisUtterance !== "undefined") {
          try {
            fallback.cancel();
            await new Promise<void>((resolve, reject) => {
              const utter = new SpeechSynthesisUtterance(clean);
              utter.lang = "en-US";
              utter.rate = options.slow ? 0.85 : 1;
              utter.onend = () => resolve();
              utter.onerror = () => reject(new Error("Browser speech failed"));
              fallback.speak(utter);
            });
            setError(null);
            return;
          } catch {
            // fall through
          }
        }
        const message = azureErr instanceof Error ? azureErr.message : "Could not play audio";
        setError(message);
      } finally {
        if (urlRef.current) {
          URL.revokeObjectURL(urlRef.current);
          urlRef.current = null;
        }
        audioRef.current = null;
        setSpeaking(false);
      }
    },
    [stop]
  );

  return { speak, stop, speaking, error };
}
