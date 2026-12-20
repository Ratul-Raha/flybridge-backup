"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicLesson, PublicPrompt } from "@/lib/spoken-english/public";
import { useMuseRecorder } from "@/lib/audio/use-muse-recorder";
import { useTts } from "./use-tts";

type EvalResult = {
  passed: boolean;
  feedbackEn: string;
  feedbackBn?: string;
  reveal?: string;
  attempts: number;
  moveOn: boolean;
  scored: boolean;
  trapId?: string;
};

type Props = {
  lessonId: string;
};

export function SpokenEnglishSimulator({ lessonId }: Props) {
  const [lesson, setLesson] = useState<PublicLesson | null>(null);
  const [prompts, setPrompts] = useState<PublicPrompt[]>([]);
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<EvalResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState({ scored: 0, passed: 0 });
  const [heard, setHeard] = useState("");
  const [started, setStarted] = useState(false);
  const lastSpokenPromptRef = useRef<string | null>(null);

  const keywords = useMemo(() => {
    // bias STT toward names/places used in the unit
    const base = ["Rafi", "Hasan", "Rangpur", "Dhaka", "Mirpur", "Sylhet", "Sara", "Mitu"];
    return base;
  }, []);
  const { recording, transcribing, error: micError, setError: setMicError, start, stop } = useMuseRecorder({ keywords, mode: "PUSH_TO_TALK" });
  const { speak, stop: stopSpeak, speaking, error: ttsError } = useTts();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/spoken-english/lessons/${encodeURIComponent(lessonId)}`, { cache: "no-store" });
        const data = (await res.json()) as { lesson?: PublicLesson; prompts?: PublicPrompt[]; error?: string };
        if (!res.ok) throw new Error(data.error || "Failed to load lesson");
        if (!cancelled) {
          setLesson(data.lesson ?? null);
          setPrompts(data.prompts ?? []);
          setIndex(0);
          setAttempt(0);
          setResult(null);
          setScore({ scored: 0, passed: 0 });
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load lesson");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  const prompt = prompts[index] ?? null;
  const done = !loading && !error && prompts.length > 0 && index >= prompts.length;
  const progress = prompts.length > 0 ? Math.min(index, prompts.length) : 0;

  useEffect(() => {
    if (!started || !prompt) return;
    if (lastSpokenPromptRef.current === prompt.id) return;
    lastSpokenPromptRef.current = prompt.id;
    const toSpeak = prompt.kind === "learn"
      ? `${prompt.promptEn}. ${(prompt.meta as { phrases?: string[] })?.phrases?.[0] ?? ""}`
      : prompt.kind === "watch"
        ? "Listen to the dialogue, then continue."
        : prompt.promptEn;
    void speak(toSpeak);
  }, [prompt, speak, started]);

  const percent = useMemo(() => {
    if (score.scored === 0) return 0;
    return Math.round((score.passed / score.scored) * 100);
  }, [score]);

  async function handleMic() {
    if (recording) {
      const text = await stop();
      if (text) {
        setHeard(text);
        setInput(text);
        await submit(text);
      }
      return;
    }
    stopSpeak();
    setMicError("");
    setHeard("");
    await start();
  }

  async function submit(text?: string) {
    if (!prompt) return;
    const answer = (text ?? input).trim();
    setSubmitting(true);
    setError(null);
    try {
      const nextAttempt = attempt + 1;
      const res = await fetch(`/api/spoken-english/lessons/${encodeURIComponent(lessonId)}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptId: prompt.id, text: answer || "(continue)", attempt: nextAttempt }),
      });
      const data = (await res.json()) as EvalResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to evaluate");
      setResult(data);
      setAttempt(nextAttempt);
      if (data.moveOn && data.scored) {
        setScore((s) => ({ scored: s.scored + 1, passed: s.passed + (data.passed ? 1 : 0) }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  function next() {
    stopSpeak();
    setIndex((i) => i + 1);
    setAttempt(0);
    setInput("");
    setHeard("");
    setResult(null);
  }

  if (loading) return <div className="p-6 text-sm text-slate-500">Loading lesson…</div>;
  if (error) return <div className="p-6 text-sm text-red-600">{error}</div>;
  if (!lesson || (!prompt && !done)) return <div className="p-6 text-sm text-slate-500">Lesson not found.</div>;

  if (!started) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <div className="rounded-2xl border bg-white p-8 shadow-sm text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Speaking Simulator</p>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">{lesson.title}</h1>
          <p className="mt-2 text-slate-600">{lesson.intro.en}</p>
          {lesson.intro.bn && <p className="mt-1 text-slate-500">{lesson.intro.bn}</p>}
          <div className="mt-6 grid gap-3 text-left text-sm text-slate-700 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3"><div className="font-semibold text-slate-900">1. Listen</div><div className="mt-1 text-slate-600">The teacher speaks the line.</div></div>
            <div className="rounded-xl bg-slate-50 p-3"><div className="font-semibold text-slate-900">2. Speak</div><div className="mt-1 text-slate-600">Tap the mic and answer out loud.</div></div>
            <div className="rounded-xl bg-slate-50 p-3"><div className="font-semibold text-slate-900">3. Improve</div><div className="mt-1 text-slate-600">Get feedback and try again.</div></div>
          </div>
          <button
            type="button"
            onClick={() => {
              setStarted(true);
              const first = prompts[0];
              if (first) {
                lastSpokenPromptRef.current = first.id;
                const toSpeak = first.kind === "learn"
                  ? `${first.promptEn}. ${(first.meta as { phrases?: string[] })?.phrases?.[0] ?? ""}`
                  : first.promptEn;
                void speak(toSpeak);
              }
            }}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <span>🎤</span> Start speaking
          </button>
          <p className="mt-3 text-xs text-slate-500">Mic permission will be asked when you record. You can always type instead.</p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <div className="rounded-2xl border bg-white p-8 shadow-sm">
          <p className="text-sm font-medium text-emerald-700">Lesson complete</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{lesson?.title}</h1>
          <p className="mt-4 text-4xl font-extrabold text-slate-900">{percent}%</p>
          <p className="mt-1 text-sm text-slate-600">
            {score.passed} of {score.scored} prompts passed.
          </p>
          {lesson?.nowYouCan && (
            <div className="mt-6 rounded-xl bg-emerald-50 p-4">
              <p className="font-medium text-emerald-900">Now you can</p>
              <p className="mt-1 text-emerald-800">{lesson.nowYouCan.en}</p>
              {lesson.nowYouCan.bn && <p className="mt-1 text-emerald-700">{lesson.nowYouCan.bn}</p>}
            </div>
          )}
          <button
            type="button"
            onClick={() => { setIndex(0); setAttempt(0); setInput(""); setResult(null); setScore({ scored: 0, passed: 0 }); }}
            className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Practice again
          </button>
        </div>
      </div>
    );
  }

  const p = prompt!;

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Unit {lesson!.unit} · Lesson {lesson!.number}
          </p>
          <h1 className="text-xl font-bold text-slate-900">{lesson!.title}</h1>
        </div>
        <div className="text-right text-sm text-slate-500">
          <div>{progress + 1} / {prompts.length}</div>
          <div className="text-xs">{percent}% score</div>
        </div>
      </div>

      <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${((progress) / prompts.length) * 100}%` }} />
      </div>

      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{p.phase}</p>
        <p className="mt-3 text-lg font-medium text-slate-900">{p.promptEn}</p>
        {p.promptBn && <p className="mt-2 text-base text-slate-600">{p.promptBn}</p>}

        {p.kind === "learn" && Array.isArray((p.meta as { phrases?: unknown })?.phrases) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {((p.meta as { phrases: string[] }).phrases).map((phrase) => (
              <span key={phrase} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-800 ring-1 ring-emerald-200">
                {phrase}
              </span>
            ))}
          </div>
        )}

        {p.kind === "trap" && (p.meta as { trap?: { wrong: string; right: string } })?.trap && (
          <div className="mt-4 space-y-2 rounded-xl bg-amber-50 p-4 text-sm">
            <p className="text-red-700"><span className="font-semibold">✗</span> {(p.meta as { trap: { wrong: string } }).trap.wrong}</p>
            <p className="text-emerald-700"><span className="font-semibold">✓</span> {(p.meta as { trap: { right: string } }).trap.right}</p>
          </div>
        )}

        {p.kind === "watch" && Array.isArray((p.meta as { dialogue?: { turns?: unknown[] } })?.dialogue?.turns) && (
          <div className="mt-4 space-y-2">
            {((p.meta as { dialogue: { turns: Array<{ speaker: string; text: string; isMistake?: boolean }> } }).dialogue.turns).map((t, i) => (
              <div key={i} className={`rounded-lg px-3 py-2 text-sm ${t.isMistake ? "bg-red-50 text-red-800 ring-1 ring-red-200" : "bg-slate-50 text-slate-800"}`}>
                <span className="font-semibold capitalize">{t.speaker.replace("_", " ")}: </span>
                <span>{t.text}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <label className="block text-sm font-medium text-slate-700">
              {p.hasAnswer ? "Your answer" : "Ready?"}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void speak(p.promptEn, { slow: false })}
                disabled={speaking}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {speaking ? "Speaking..." : "🔊 Listen"}
              </button>
              <button
                type="button"
                onClick={() => void speak(p.promptEn, { slow: true })}
                disabled={speaking}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Slow
              </button>
            </div>
          </div>

          {p.hasAnswer ? (
            <>
              <div className="mt-3 flex flex-col items-center gap-3 rounded-xl bg-slate-50 p-4">
                <button
                  type="button"
                  onClick={() => void handleMic()}
                  disabled={submitting || transcribing || speaking || !!result?.moveOn}
                  className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-sm transition-all disabled:opacity-50 ${recording ? "bg-red-500 ring-4 ring-red-100 scale-105" : "bg-emerald-700 hover:bg-emerald-800"}`}
                  aria-label={recording ? "Stop recording" : "Start recording"}
                >
                  {transcribing ? (
                    <span className="text-xs font-semibold">...</span>
                  ) : recording ? (
                    <span className="text-lg">■</span>
                  ) : (
                    <span className="text-2xl">🎤</span>
                  )}
                </button>
                <p className="text-sm text-slate-600">
                  {speaking ? "Teacher is speaking..." : recording ? "Listening... tap to stop" : transcribing ? "Transcribing..." : "Tap to speak"}
                </p>
                {heard && (
                  <p className="w-full rounded-lg bg-white px-3 py-2 text-sm text-slate-800 ring-1 ring-slate-200">
                    <span className="font-medium text-slate-500">Heard: </span>{heard}
                  </p>
                )}
                {(micError || ttsError) && (
                  <p className="text-xs text-amber-700">{micError || ttsError}</p>
                )}
              </div>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-slate-500 hover:text-slate-700">Type instead</summary>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (!submitting && !result?.moveOn) void submit(); } }}
                  rows={3}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  placeholder="Type what you would say..."
                  disabled={submitting || !!result?.moveOn}
                />
              </details>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Press continue when you’re ready.</p>
          )}
        </div>

        {result && (
          <div className={`mt-4 rounded-xl p-4 ${result.passed ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
            <p className="font-medium">{result.feedbackEn}</p>
            {result.feedbackBn && <p className="mt-1 text-sm opacity-90">{result.feedbackBn}</p>}
            {result.reveal && <p className="mt-2 text-sm"><span className="font-semibold">Model answer:</span> {result.reveal}</p>}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!result?.moveOn ? (
            <>
              <button
                type="button"
                onClick={() => void submit(p.hasAnswer ? undefined : "ok")}
                disabled={submitting || transcribing || recording || speaking || (p.hasAnswer && input.trim().length === 0)}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Checking..." : p.hasAnswer ? "Check typed answer" : "Continue"}
              </button>
              {p.hasAnswer && (
                <button
                  type="button"
                  onClick={() => { setResult({ passed: false, feedbackEn: "Skipped.", feedbackBn: "এডিয়ে যাওয়া হলো।", reveal: undefined, attempts: attempt, moveOn: true, scored: true }); setScore((s) => ({ scored: s.scored + 1, passed: s.passed })); }}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Skip
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={next}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              {index + 1 >= prompts.length ? "Finish" : "Next"}
            </button>
          )}
          {p.hasAnswer && attempt > 0 && !result?.moveOn && (
            <span className="text-xs text-slate-500">Attempt {attempt} of 3</span>
          )}
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-slate-500">
        Speak your answer (mic) or type it. The teacher plays each line with Azure voice; your speech is transcribed by Meta Muse.
      </p>
    </div>
  );
}
