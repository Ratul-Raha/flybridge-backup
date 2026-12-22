"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Mic, Square, Volume2, Check, RotateCcw, ArrowRight } from "lucide-react";
import { useMuseRecorder } from "@/lib/audio/use-muse-recorder";
import type { PublicQaItem, PublicQaLesson } from "@/lib/spoken-english/qa/schema";
import { useQaAudio } from "./use-qa-audio";

const MAX_ATTEMPTS = 3;
const BANGLA_KEY = "spoken-english-bangla-help";

type GradeResponse = {
  passed: boolean;
  via: "rules" | "model" | "fallback";
  praise: string;
  feedbackEn: string;
  feedbackBn: string | null;
  corrected: string | null;
  trapId?: string;
  trapRight?: string;
  sampleAnswer: string;
  answerTtsText: string;
  answerAudio: string;
  attempts: number;
  moveOn: boolean;
};

type Props = {
  /** `u01-l01` style id, or the plain lesson number. */
  lessonId: string;
  backHref?: string;
};

function lessonNumberFrom(lessonId: string): number {
  const match = /(\d+)\s*$/.exec(lessonId);
  return match ? Number(match[1]) : 1;
}

function readBanglaHelp(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(BANGLA_KEY) !== "off";
  } catch {
    return true;
  }
}

export function SpokenEnglishQaSimulator({ lessonId, backHref }: Props) {
  const lessonNumber = lessonNumberFrom(lessonId);
  const [lesson, setLesson] = useState<PublicQaLesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(1);
  const [text, setText] = useState("");
  const [result, setResult] = useState<GradeResponse | null>(null);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [passedCount, setPassedCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [banglaHelp, setBanglaHelp] = useState(readBanglaHelp);

  const recorder = useMuseRecorder({ mode: "PUSH_TO_TALK", languageBias: ["en"] });
  const { speak, speaking } = useQaAudio();
  const trapHitsRef = useRef<Map<string, string>>(new Map());
  const autoPlayedRef = useRef<string | null>(null);

  const item: PublicQaItem | undefined = lesson?.items[index];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch("/api/spoken-english/qa", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          lessons?: PublicQaLesson[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || "Could not load the lesson");
        const found = (data.lessons ?? []).find((l) => l.lesson === lessonNumber);
        if (!found) throw new Error("This lesson is not available yet.");
        if (!cancelled) {
          setLesson(found);
          setLoadError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load the lesson");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lessonNumber]);

  // The teacher asks the question as soon as it appears.
  useEffect(() => {
    if (!item || finished) return;
    if (autoPlayedRef.current === item.id) return;
    autoPlayedRef.current = item.id;
    void speak({ file: item.questionAudio, text: item.question });
  }, [item, finished, speak]);

  const grade = useCallback(
    async (answer: string) => {
      if (!item || grading) return;
      const clean = answer.trim();
      if (!clean) {
        setGradeError("Say or type an answer first.");
        return;
      }
      setGrading(true);
      setGradeError(null);
      try {
        const res = await fetch("/api/spoken-english/qa/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: item.id, transcript: clean, attempt }),
        });
        const data = (await res.json().catch(() => ({}))) as GradeResponse & { error?: string };
        if (!res.ok) throw new Error(data.error || "Could not check that answer");
        setResult(data);
        if (data.passed) setPassedCount((n) => n + 1);
        if (data.trapId && data.trapRight) trapHitsRef.current.set(data.trapId, data.trapRight);
      } catch (err) {
        setGradeError(err instanceof Error ? err.message : "Could not check that answer");
      } finally {
        setGrading(false);
      }
    },
    [attempt, grading, item]
  );

  const toggleMic = useCallback(async () => {
    if (recorder.recording) {
      const transcript = await recorder.stop();
      if (transcript) {
        setText(transcript);
        await grade(transcript);
      }
      return;
    }
    await recorder.start();
  }, [grade, recorder]);

  const tryAgain = useCallback(() => {
    setResult(null);
    setGradeError(null);
    setAttempt((n) => Math.min(MAX_ATTEMPTS, n + 1));
  }, []);

  const next = useCallback(() => {
    if (!lesson) return;
    if (index + 1 >= lesson.items.length) {
      setFinished(true);
      const trapHits = [...trapHitsRef.current.entries()].map(([trapId, right]) => ({ trapId, right }));
      void fetch("/api/spoken-english/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: `u01-l${String(lessonNumber).padStart(2, "0")}`,
          unit: 1,
          number: lessonNumber,
          totalPrompts: lesson.items.length,
          passedPrompts: passedCount,
          trapHits,
          mastered: false,
        }),
      }).catch(() => {
        // Progress is a nice-to-have; the learner still sees their score.
      });
      return;
    }
    setIndex((n) => n + 1);
    setAttempt(1);
    setText("");
    setResult(null);
    setGradeError(null);
  }, [index, lesson, lessonNumber, passedCount]);

  const restart = useCallback(() => {
    setIndex(0);
    setAttempt(1);
    setText("");
    setResult(null);
    setGradeError(null);
    setPassedCount(0);
    setFinished(false);
    autoPlayedRef.current = null;
  }, []);

  const toggleBangla = useCallback(() => {
    setBanglaHelp((on) => {
      const nextOn = !on;
      try {
        window.localStorage.setItem(BANGLA_KEY, nextOn ? "on" : "off");
      } catch {
        // ignore storage errors
      }
      return nextOn;
    });
  }, []);

  if (loading) {
    return <p className="p-6 text-sm text-slate-500">Loading the lesson…</p>;
  }
  if (loadError || !lesson) {
    return <p className="p-6 text-sm text-rose-600">{loadError ?? "Lesson not found."}</p>;
  }

  if (finished) {
    return (
      <div className="mx-auto max-w-2xl p-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
          Lesson {lesson.lesson} complete
        </p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">{lesson.title}</h2>
        <p className="mt-3 text-lg text-slate-700">
          You answered <span className="font-semibold text-emerald-700">{passedCount}</span> of{" "}
          {lesson.items.length} questions well.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <RotateCcw className="h-4 w-4" /> Practice again
          </button>
          {backHref && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              All lessons
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (!item) return null;

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
          Lesson {lesson.lesson} · Question {index + 1} of {lesson.items.length}
        </p>
        <button
          type="button"
          onClick={toggleBangla}
          className="rounded-full border border-slate-300 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
        >
          Bangla help: {banglaHelp ? "On" : "Off"}
        </button>
      </div>

      <h2 className="mt-1 text-lg font-semibold text-slate-900">{lesson.title}</h2>

      <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
        <p className="text-xl font-semibold leading-snug text-slate-900">{item.question}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => speak({ file: item.questionAudio, text: item.question })}
            disabled={speaking}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            <Volume2 className="h-4 w-4" /> {speaking ? "Playing…" : "Listen"}
          </button>
          <button
            type="button"
            onClick={() => speak({ file: item.questionAudio, text: item.question, slow: true })}
            disabled={speaking}
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Slow
          </button>
        </div>
        {banglaHelp && item.hintBn && (
          <p className="mt-3 text-sm text-slate-600">{item.hintBn}</p>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5">
        <label htmlFor="qa-answer" className="block text-sm font-medium text-slate-700">
          Your answer
        </label>
        <textarea
          id="qa-answer"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="Tap the mic and speak, or type here."
          className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-base text-slate-900 focus:border-emerald-500 focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleMic}
            disabled={recorder.transcribing || grading || speaking}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white transition ${
              recorder.recording ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
            } disabled:opacity-50`}
          >
            {recorder.recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {recorder.recording
              ? "Stop"
              : recorder.transcribing
                ? "Listening…"
                : "Tap to speak"}
          </button>

          {!result && (
            <button
              type="button"
              onClick={() => grade(text)}
              disabled={grading || recorder.recording || recorder.transcribing}
              className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {grading ? "Checking…" : "Check answer"}
            </button>
          )}

          {!result && (
            <button
              type="button"
              onClick={next}
              className="ml-auto text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              Skip
            </button>
          )}
        </div>

        {(recorder.error || gradeError) && (
          <p className="mt-3 text-sm text-rose-600">{recorder.error || gradeError}</p>
        )}
      </div>

      {result && (
        <div
          className={`mt-4 rounded-2xl border p-5 ${
            result.passed ? "border-emerald-300 bg-emerald-50" : "border-amber-300 bg-amber-50"
          }`}
        >
          <p className="flex items-center gap-2 text-base font-semibold text-slate-900">
            {result.passed && <Check className="h-5 w-5 text-emerald-600" />}
            {result.praise}
          </p>
          <p className="mt-1 text-sm text-slate-800">{result.feedbackEn}</p>
          {banglaHelp && result.feedbackBn && (
            <p className="mt-1 text-sm text-slate-600">{result.feedbackBn}</p>
          )}

          <div className="mt-4 rounded-xl bg-white/80 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              Sample answer
            </p>
            <p className="mt-1 text-base text-slate-900">{result.sampleAnswer}</p>
            <button
              type="button"
              onClick={() => speak({ file: result.answerAudio, text: result.answerTtsText })}
              disabled={speaking}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-50"
            >
              <Volume2 className="h-4 w-4" /> Listen to the sample
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {result.moveOn ? (
              <button
                type="button"
                onClick={next}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {index + 1 >= lesson.items.length ? "Finish" : "Next question"}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={tryAgain}
                className="inline-flex items-center gap-2 rounded-full bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
              >
                <RotateCcw className="h-4 w-4" /> Try again ({attempt} of {MAX_ATTEMPTS})
              </button>
            )}
            {!result.moveOn && (
              <button
                type="button"
                onClick={next}
                className="text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                Skip
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
