"use client";

import { useEffect, useMemo, useState } from "react";
import type { PublicLesson, PublicPrompt } from "@/lib/spoken-english/public";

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

  const percent = useMemo(() => {
    if (score.scored === 0) return 0;
    return Math.round((score.passed / score.scored) * 100);
  }, [score]);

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
    setIndex((i) => i + 1);
    setAttempt(0);
    setInput("");
    setResult(null);
  }

  if (loading) return <div className="p-6 text-sm text-slate-500">Loading lesson…</div>;
  if (error) return <div className="p-6 text-sm text-red-600">{error}</div>;
  if (!lesson || (!prompt && !done)) return <div className="p-6 text-sm text-slate-500">Lesson not found.</div>;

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
          <label className="block text-sm font-medium text-slate-700">
            {p.hasAnswer ? "Your answer (type it for now)" : "Ready?"}
          </label>
          {p.hasAnswer ? (
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (!submitting && !result?.moveOn) void submit(); } }}
              rows={3}
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              placeholder="Type what you would say..."
              disabled={submitting || !!result?.moveOn}
            />
          ) : (
            <p className="mt-2 text-sm text-slate-500">Press continue when you’re ready.</p>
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
                disabled={submitting || (p.hasAnswer && input.trim().length === 0)}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Checking..." : p.hasAnswer ? "Check" : "Continue"}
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
        M1 preview: typed input. Voice (Muse STT + Azure TTS) comes in M2.
      </p>
    </div>
  );
}
