"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicLesson, PublicPrompt } from "@/lib/spoken-english/public";
import { useMuseRecorder } from "@/lib/audio/use-muse-recorder";
import { useTts } from "./use-tts";
import {
  assessPronunciation,
  PRONUNCIATION_ENABLED,
  pronunciationFeedback,
  type PronunciationAssessmentData,
} from "@/lib/spoken-english/pronunciation";

type EvalResult = {
  passed: boolean;
  feedbackEn: string;
  feedbackBn?: string;
  reveal?: string;
  attempts: number;
  moveOn: boolean;
  scored: boolean;
  trapId?: string;
  trapHits?: Array<{ trapId: string; right: string }>;
};

type ProgressSummary = {
  streak: number;
  completedToday: number;
  dailyGoal: number;
  goalMet: boolean;
  masteredUnits?: number[];
  reviewQueue: Array<{ trapId: string; lessonId: string; right: string; hits: number }>;
};

type TutorReply = {
  passed: boolean;
  praise: string;
  feedbackEn: string;
  feedbackBn: string | null;
  characterReply: string | null;
  nextHint: string | null;
  usedFallback?: boolean;
};

type HistoryTurn = { role: "learner" | "teacher"; text: string };

type BanglaHelp = "full" | "light" | "off";
const BANGLA_HELP_KEY = "spoken-english-bangla-help";

function readBanglaHelp(): BanglaHelp {
  if (typeof window === "undefined") return "full";
  try {
    const saved = window.localStorage.getItem(BANGLA_HELP_KEY);
    return saved === "light" || saved === "off" ? saved : "full";
  } catch {
    return "full";
  }
}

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
  const [tutor, setTutor] = useState<TutorReply | null>(null);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [pronunciation, setPronunciation] = useState<PronunciationAssessmentData | null>(null);
  const [pronunciationLoading, setPronunciationLoading] = useState(false);
  const [history, setHistory] = useState<HistoryTurn[]>([]);
  const [checkedCanDo, setCheckedCanDo] = useState<Set<string>>(new Set());
  const [unitMastered, setUnitMastered] = useState(false);
  const [progressSummary, setProgressSummary] = useState<ProgressSummary | null>(null);
  const [banglaHelp, setBanglaHelp] = useState<BanglaHelp>(readBanglaHelp);
  const [savingProgress, setSavingProgress] = useState(false);
  const trapHitsRef = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<Blob | null>(null);
  const progressSavedRef = useRef<string | null>(null);
  const lastSpokenPromptRef = useRef<string | null>(null);

  const keywords = useMemo(() => {
    // bias STT toward names/places used in the unit
    const base = ["Rafi", "Hasan", "Rangpur", "Dhaka", "Mirpur", "Sylhet", "Sara", "Mitu"];
    return base;
  }, []);
  const { recording, transcribing, error: micError, setError: setMicError, start, stop } = useMuseRecorder({
    keywords,
    mode: "PUSH_TO_TALK",
    onAudio: (blob) => {
      audioRef.current = blob;
    },
  });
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
          setTutor(null);
          setHistory([]);
          trapHitsRef.current = new Map();
          progressSavedRef.current = null;
          setCheckedCanDo(new Set());
          setUnitMastered(false);
          setPronunciation(null);
          audioRef.current = null;
          setStarted(false);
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

  async function refreshProgress() {
    try {
      const res = await fetch("/api/spoken-english/progress", { cache: "no-store" });
      if (res.ok) setProgressSummary((await res.json()) as ProgressSummary);
    } catch {
      // Progress is a badge only; never blocks the lesson.
    }
  }

  useEffect(() => {
    try {
      window.localStorage.setItem(BANGLA_HELP_KEY, banglaHelp);
    } catch {
      // A private browser can block storage; the setting still applies this session.
    }
  }, [banglaHelp]);

  useEffect(() => {
    void refreshProgress();
  }, [lessonId]);

  useEffect(() => {
    if (lesson && progressSummary?.masteredUnits) {
      setUnitMastered(progressSummary.masteredUnits.includes(lesson.unit));
    }
  }, [lesson, progressSummary]);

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
        const meta = (prompt?.meta ?? {}) as { pronunciation?: boolean; number?: string; spell?: string };
        if (PRONUNCIATION_ENABLED && meta.pronunciation && audioRef.current) {
          const blob = audioRef.current;
          audioRef.current = null;
          const reference = meta.number ?? meta.spell ?? text;
          setPronunciation(null);
          setPronunciationLoading(true);
          void assessPronunciation({ blob, referenceText: reference })
            .then(setPronunciation)
            .catch(() => setPronunciation(null))
            .finally(() => setPronunciationLoading(false));
        }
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
    const current = prompt;
    const answer = (text ?? input).trim();
    setSubmitting(true);
    setError(null);
    try {
      const nextAttempt = attempt + 1;
      const res = await fetch(`/api/spoken-english/lessons/${encodeURIComponent(lessonId)}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptId: current.id, text: answer || "(continue)", attempt: nextAttempt }),
      });
      const data = (await res.json()) as EvalResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to evaluate");
      setResult(data);
      setAttempt(nextAttempt);
      for (const hit of data.trapHits ?? []) {
        trapHitsRef.current.set(hit.trapId, hit.right);
      }
      if (data.moveOn && data.scored) {
        setScore((s) => ({ scored: s.scored + 1, passed: s.passed + (data.passed ? 1 : 0) }));
      }

      // The LLM only words open-ended turns and gently steers off-script
      // learners back to the step. Pass/fail stays deterministic.
      const wantsTutor = current.kind === "roleplay" || (data.scored && !data.passed && !data.moveOn);
      if (wantsTutor && answer) {
        setTutorLoading(true);
        setTutor(null);
        try {
          const tRes = await fetch("/api/spoken-english/tutor", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lessonId,
              promptId: current.id,
              text: answer,
              attempt: nextAttempt,
              character: (current.meta as { character?: string })?.character,
              history,
            }),
          });
          const tData = (await tRes.json()) as TutorReply & { error?: string };
          if (!tRes.ok) throw new Error(tData.error || "Tutor is unavailable");
          setTutor(tData);
          setHistory((h) => {
            const next: HistoryTurn[] = [
              ...h,
              { role: "learner", text: answer },
              { role: "teacher", text: tData.characterReply || tData.feedbackEn },
            ];
            return next.slice(-4);
          });
          if (tData.characterReply) void speak(tData.characterReply);
        } catch {
          // A tutor failure never blocks the lesson: deterministic feedback stands.
        } finally {
          setTutorLoading(false);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  async function saveProgress(finalScore: { scored: number; passed: number }) {
    if (!lesson || progressSavedRef.current === lesson.id) return;
    progressSavedRef.current = lesson.id;
    setSavingProgress(true);
    try {
      const res = await fetch("/api/spoken-english/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: lesson.id,
          unit: lesson.unit,
          number: lesson.number,
          totalPrompts: finalScore.scored,
          passedPrompts: finalScore.passed,
          trapHits: [...trapHitsRef.current].map(([trapId, right]) => ({ trapId, right })),
          mastered: lesson.type === "check" && checkedCanDo.size >= (lesson.canDo?.length ?? 0),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as ProgressSummary & { masteredUnits?: number[] };
        setProgressSummary(data);
        setUnitMastered((data.masteredUnits ?? []).includes(lesson.unit));
      }
    } catch {
      // Saving is best-effort; the learner still sees their result.
    } finally {
      setSavingProgress(false);
    }
  }

  async function reviewTrap(trapId: string, right: string) {
    void speak(right);
    try {
      const res = await fetch("/api/spoken-english/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trapId }),
      });
      if (res.ok) setProgressSummary((await res.json()) as ProgressSummary);
    } catch {
      // Review acknowledgement is best-effort.
    }
  }

  /** Full shows every Bangla line; Light keeps only key prompts and corrections. */
  function showBn(level: "full" | "light"): boolean {
    return banglaHelp === "full" || (banglaHelp === "light" && level === "light");
  }

  function metaBlock(p: PublicPrompt) {
    const meta = (p.meta ?? {}) as Record<string, unknown>;

    if (p.kind === "learn" && Array.isArray(meta.phrases)) {
      return (
        <div className="mt-4 flex flex-wrap gap-2">
          {(meta.phrases as string[]).map((phrase) => (
            <span key={phrase} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-800 ring-1 ring-emerald-200">{phrase}</span>
          ))}
        </div>
      );
    }

    if ((p.kind === "trap" || p.kind === "fixTrap") && meta.trap) {
      const t = meta.trap as { wrong: string; right: string; explanation?: { en?: string; bn?: string } };
      return (
        <div className="mt-4 space-y-2 rounded-xl bg-amber-50 p-4 text-sm">
          <p className="text-red-700"><span className="font-semibold">✗</span> {t.wrong}</p>
          <p className="text-emerald-700"><span className="font-semibold">✓</span> {t.right}</p>
          {showBn("light") && t.explanation?.bn && <p className="text-xs text-amber-800">{t.explanation.bn}</p>}
        </div>
      );
    }

    const dialogue = meta.dialogue as { turns?: Array<{ speaker: string; text: string; isMistake?: boolean }> } | undefined;
    if (dialogue?.turns) {
      return (
        <div className="mt-4 space-y-2">
          {dialogue.turns.map((t, i) => (
            <div key={i} className={`rounded-lg px-3 py-2 text-sm ${t.isMistake ? "bg-red-50 text-red-800 ring-1 ring-red-200" : "bg-slate-50 text-slate-800"}`}>
              <span className="font-semibold capitalize">{t.speaker.replace("_", " ")}: </span>
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      );
    }

    if (p.kind === "trueFalse") {
      return (
        <div className="mt-4 flex flex-wrap gap-2">
          {(["true", "false"] as const).map((answer) => (
            <button
              key={answer}
              type="button"
              disabled={submitting || !!result?.moveOn}
              onClick={() => void submit(answer)}
              className="rounded-lg border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
            >
              {answer === "true" ? "✔ True" : "✘ False"}
            </button>
          ))}
        </div>
      );
    }

    if (Array.isArray(meta.hints)) {
      return (
        <div className="mt-4 flex flex-wrap gap-2">
          {(meta.hints as Array<{ en: string }>).map((h, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setInput(h.en)}
              className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700 hover:bg-slate-200"
            >
              {h.en}
            </button>
          ))}
        </div>
      );
    }

    if (typeof meta.number === "string" || typeof meta.spell === "string") {
      return (
        <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold tracking-wide text-emerald-800">
          {typeof meta.number === "string" ? meta.number : String(meta.spell)}
        </p>
      );
    }

    if (Array.isArray(meta.lines)) {
      return (
        <ol className="mt-4 space-y-1 text-sm text-slate-700">
          {(meta.lines as Array<{ key: string; prompt: { en: string } }>).map((l, i) => (
            <li key={l.key}>{i + 1}. {l.prompt.en}</li>
          ))}
        </ol>
      );
    }

    if (meta.line) {
      const l = meta.line as { prompt: { en: string; bn?: string } };
      return <p className="mt-4 text-sm text-emerald-800">{l.prompt.en}</p>;
    }

    if (typeof meta.template === "string") {
      return <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{meta.template}</p>;
    }

    if (meta.mission) {
      const m = meta.mission as { title: { en: string } };
      return <p className="mt-4 text-sm font-medium text-emerald-800">{m.title.en}</p>;
    }

    if (meta.threeC) {
      const c = meta.threeC as { label: { en: string }; question: { en: string } };
      return <p className="mt-4 text-sm text-emerald-800">{c.label.en}: {c.question.en}</p>;
    }

    if (typeof meta.passage === "object" && meta.passage !== null) {
      const passage = meta.passage as { en: string; bn?: string };
      return (
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
          <p>{passage.en}</p>
          {showBn("full") && passage.bn && <p className="mt-2 text-xs text-slate-500">{passage.bn}</p>}
        </div>
      );
    }

    if (Array.isArray(meta.fields)) {
      return (
        <ul className="mt-4 space-y-1 text-sm text-slate-700">
          {(meta.fields as Array<{ label: { en: string } }>).map((f, i) => (
            <li key={i}>• {f.label.en}</li>
          ))}
        </ul>
      );
    }

    if (p.kind === "canDo") {
      const items = (meta.canDo ?? []) as Array<{ id: string; text: { en: string; bn?: string } }>;
      return (
        <div className="mt-4 space-y-2">
          {items.map((item) => (
            <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={checkedCanDo.has(item.id)}
                onChange={() => setCheckedCanDo((prev) => {
                  const next = new Set(prev);
                  if (next.has(item.id)) next.delete(item.id);
                  else next.add(item.id);
                  return next;
                })}
                className="mt-0.5 h-4 w-4 accent-emerald-700"
              />
              <span>
                <span className="text-slate-800">{item.text.en}</span>
                {showBn("light") && item.text.bn && <span className="mt-0.5 block text-xs text-slate-500">{item.text.bn}</span>}
              </span>
            </label>
          ))}
        </div>
      );
    }

    return null;
  }

  function reviewQueueBlock() {
    const queue = progressSummary?.reviewQueue ?? [];
    if (queue.length === 0) return null;
    return (
      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-amber-900">Quick review · traps to fix</p>
        <p className="mt-1 text-xs text-amber-800">You have hit these more than once. Say each fixed line aloud.</p>
        <ul className="mt-3 space-y-2">
          {queue.map((item) => (
            <li key={item.trapId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm">
              <span className="text-slate-800">{item.right}</span>
              <button
                type="button"
                onClick={() => void reviewTrap(item.trapId, item.right)}
                className="rounded-md bg-amber-700 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-800"
              >
                🔊 Practice
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  function next() {
    stopSpeak();
    if (index + 1 >= prompts.length) {
      void saveProgress(score);
    }
    setIndex((i) => i + 1);
    setAttempt(0);
    setInput("");
    setHeard("");
    setResult(null);
    setTutor(null);
    setPronunciation(null);
    audioRef.current = null;
    // Keep Can-Do ticks until the final prompt saves progress as "mastered".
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
          {showBn("full") && lesson.intro.bn && <p className="mt-1 text-slate-500">{lesson.intro.bn}</p>}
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
          {progressSummary && (
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-orange-50 px-3 py-1 font-medium text-orange-800">🔥 {progressSummary.streak} day streak</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                Today {progressSummary.completedToday}/{progressSummary.dailyGoal} · {progressSummary.goalMet ? "goal met" : "goal pending"}
              </span>
              {savingProgress && <span className="text-slate-500">Saving progress…</span>}
              {unitMastered && <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-800">✓ Unit {lesson?.unit} mastered</span>}
            </div>
          )}
          {lesson?.nowYouCan && (
            <div className="mt-6 rounded-xl bg-emerald-50 p-4">
              <p className="font-medium text-emerald-900">Now you can</p>
              <p className="mt-1 text-emerald-800">{lesson.nowYouCan.en}</p>
              {showBn("full") && lesson.nowYouCan.bn && <p className="mt-1 text-emerald-700">{lesson.nowYouCan.bn}</p>}
            </div>
          )}
          {reviewQueueBlock()}
          <button
            type="button"
            onClick={() => { setIndex(0); setAttempt(0); setInput(""); setResult(null); setScore({ scored: 0, passed: 0 }); setTutor(null); setHistory([]); trapHitsRef.current = new Map(); progressSavedRef.current = null; setCheckedCanDo(new Set()); setUnitMastered(false); setPronunciation(null); audioRef.current = null; }}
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
          <div className="mt-1 flex items-center justify-end gap-1 text-xs">
            <label htmlFor="bangla-help">Bangla</label>
            <select
              id="bangla-help"
              value={banglaHelp}
              onChange={(e) => setBanglaHelp(e.target.value as BanglaHelp)}
              className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-xs text-slate-700"
            >
              <option value="full">Full</option>
              <option value="light">Light</option>
              <option value="off">Off</option>
            </select>
          </div>
        </div>
      </div>

      {progressSummary && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-orange-50 px-3 py-1 font-medium text-orange-800">🔥 {progressSummary.streak} day streak</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
            Today {progressSummary.completedToday}/{progressSummary.dailyGoal} · {progressSummary.goalMet ? "goal met" : "goal pending"}
          </span>
          {savingProgress && <span className="text-slate-500">Saving progress…</span>}
        </div>
      )}

      <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${((progress) / prompts.length) * 100}%` }} />
      </div>

      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{p.phase}</p>
        <p className="mt-3 text-lg font-medium text-slate-900">{p.promptEn}</p>
        {showBn("light") && p.promptBn && <p className="mt-2 text-base text-slate-600">{p.promptBn}</p>}

        {metaBlock(p)}

        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={p.hasAnswer ? "spoken-answer" : undefined} className="block text-sm font-medium text-slate-700">
              {p.hasAnswer ? "Your answer" : p.kind === "canDo" ? "Tick all to finish" : "Ready?"}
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
                  id="spoken-answer"
                  aria-label="Your answer"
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
          <div
            aria-live="polite"
            className={`mt-4 rounded-xl p-4 ${result.passed ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}
          >
            {tutor?.praise && <p className="font-medium">{tutor.praise}</p>}
            <p className="font-medium">{tutor?.feedbackEn ?? result.feedbackEn}</p>
            {showBn("light") && (tutor?.feedbackBn ?? result.feedbackBn) && (
              <p className="mt-1 text-sm opacity-90">{tutor?.feedbackBn ?? result.feedbackBn}</p>
            )}
            {tutor?.characterReply && (
              <p className="mt-2 text-sm"><span className="font-semibold">Teacher:</span> {tutor.characterReply}</p>
            )}
            {tutor?.nextHint && attempt < 3 && !result.moveOn && (
              <p className="mt-2 text-sm">{tutor.nextHint}</p>
            )}
            {result.reveal && <p className="mt-2 text-sm"><span className="font-semibold">Model answer:</span> {result.reveal}</p>}
            {tutorLoading && <p className="mt-2 text-xs opacity-70">Teacher is thinking…</p>}
          </div>
        )}

        {(pronunciation || pronunciationLoading) && (
          <div aria-live="polite" className="mt-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-900">
            <p className="font-medium">Pronunciation (practice)</p>
            {pronunciationLoading ? (
              <p className="mt-1 text-xs opacity-80">Checking your sounds…</p>
            ) : pronunciation ? (
              <>
                <p className="mt-1">{pronunciationFeedback(pronunciation).message}</p>
                <p className="mt-1 text-xs opacity-80">
                  Score {pronunciation.pronunciationScore ?? "–"} · Accuracy {pronunciation.accuracyScore ?? "–"} · Fluency {pronunciation.fluencyScore ?? "–"}
                </p>
              </>
            ) : null}
            <p className="mt-1 text-xs opacity-70">This is advice only; your lesson score comes from the answer check.</p>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!result?.moveOn ? (
            <>
              <button
                type="button"
                onClick={() => void submit(p.hasAnswer ? undefined : "ok")}
                disabled={submitting || transcribing || recording || speaking || (p.hasAnswer && input.trim().length === 0) || (p.kind === "canDo" && checkedCanDo.size < ((p.meta as { canDo?: unknown[] })?.canDo?.length ?? 0))}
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
