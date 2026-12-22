"use client";

import { useState, useMemo, useEffect, type MouseEvent as ReactMouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  PlayCircle,
  CheckCircle2,
  HelpCircle,
  Award,
  BookOpen,
  Lock,
  PenLine,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { LessonQuiz } from "./lesson-quiz";
import { PracticeGround } from "./practice-ground";
import { ProtectedContent } from "./protected-content";
import { Watermark } from "./watermark";
import { BengaliText } from "../bengali-text";
import { trackUsageEvent } from "@/lib/usage/client";
import { SpokenEnglishQaSimulator } from "@/components/spoken-english/qa-simulator";
import { Mic } from "lucide-react";

const AVAILABLE_SPOKEN_LESSONS = new Set([
  "u01-l01",
  "u01-l02",
  "u01-l03",
  "u01-l04",
  "u01-l05",
  "u01-l06",
  "u01-l07",
  "u01-l08",
  "u01-l09",
  "u01-l10",
]);

function spokenLessonId(courseSlug: string, moduleIndex: number, lessonIndex: number): string | null {
  if (courseSlug !== "easy-smart-spoken-english") return null;
  if (moduleIndex !== 0) return null; // Unit 1 = module 0
  if (lessonIndex < 0 || lessonIndex > 9) return null;
  const id = `u01-l${String(lessonIndex + 1).padStart(2, "0")}`;
  return AVAILABLE_SPOKEN_LESSONS.has(id) ? id : null;
}

type Lesson = {
  title: string;
  duration: string;
  videoUrl: string;
  thumbnailUrl: string;
  pdfUrl: string;
  content: string;
  quiz: boolean;
  skill: string;
};

type Module = { title: string; lessons: Lesson[] };

type FlatLesson = {
  moduleTitle: string;
  title: string;
  duration: string;
  videoUrl: string;
  thumbnailUrl: string;
  pdfUrl: string;
  content: string;
  quiz: boolean;
  skill: string;
};

type GradeData = {
  percentage: number;
  grade: string;
  performance?: string;
  englishLevel: string;
  passed: boolean;
  totalQuizzes: number;
  completedQuizzes: number;
};

type QuizScoreEntry = {
  moduleIndex: number;
  lessonIndex: number;
  score: number;
  totalQuestions: number;
  correctCount: number;
  attempts: number;
};

function getYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/embed/")) return u.pathname.split("/embed/")[1]?.split("?")[0] || null;
      return u.searchParams.get("v") || null;
    }
  } catch {
    return null;
  }
  return null;
}

function VideoPlayer({
  url,
  poster,
  watermark,
}: {
  url: string;
  poster?: string;
  watermark?: string;
}) {
  const ytId = useMemo(() => getYouTubeId(url), [url]);

  const blockContext = (e: ReactMouseEvent) => {
    e.preventDefault();
  };

  if (ytId) {
    return (
      <div className="relative w-full aspect-video" onContextMenu={blockContext}>
        <iframe
          src={`https://www.youtube.com/embed/${ytId}?rel=0`}
          title="YouTube video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full"
          onLoad={() => undefined}
        />
        {watermark && <Watermark text={watermark} />}
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-video bg-black" onContextMenu={blockContext}>
      <video
        key={url}
        controls
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture
        disableRemotePlayback
        playsInline
        poster={poster || undefined}
        className="w-full h-full"
        onContextMenu={blockContext}
      >
        <source src={url} />
      </video>
      {watermark && <Watermark text={watermark} />}
    </div>
  );
}

function LockedLessonPanel({
  title,
  checkoutUrl,
}: {
  title: string;
  checkoutUrl?: string;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 py-24 px-6 text-center">
      <span
        className="w-16 h-16 rounded-2xl flex items-center justify-center"
        style={{ background: "var(--brand-soft, rgba(107,76,224,0.08))" }}
      >
        <Lock size={28} style={{ color: "var(--brand)" }} />
      </span>
      <p className="font-display text-[20px] font-semibold" style={{ color: "var(--ink)" }}>
        <BengaliText>{title}</BengaliText>
      </p>
      <p className="text-[14px] max-w-[420px]" style={{ color: "var(--body)" }}>
        This lesson is part of the full course. Complete your purchase to unlock every video,
        quiz and resource.
      </p>
      <a
        href={checkoutUrl ?? "#"}
        className="rounded-full text-white text-[14px] font-semibold px-6 py-[11px] hover:opacity-90 transition-opacity"
        style={{ background: "var(--brand)" }}
      >
        Unlock full access
      </a>
    </div>
  );
}

function ReviewLockedPanel({ freeLessons }: { freeLessons: number }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 py-24 px-6 text-center">
      <span
        className="w-16 h-16 rounded-2xl flex items-center justify-center"
        style={{ background: "var(--brand-soft, rgba(107,76,224,0.08))" }}
      >
        <PenLine size={28} style={{ color: "var(--brand)" }} />
      </span>
      <p className="font-display text-[20px] font-semibold" style={{ color: "var(--ink)" }}>
        Unlock the rest of the course
      </p>
      <p className="text-[14px] max-w-[460px]" style={{ color: "var(--body)" }}>
        You&apos;ve watched the first {freeLessons} lessons. Leave a quick review about
        FlyBridge to continue the remaining lessons for free.
      </p>
      <a
        href="/reviews#write-review"
        className="inline-flex items-center gap-2 rounded-full text-white text-[14px] font-semibold px-6 py-[11px] hover:opacity-90 transition-opacity"
        style={{ background: "var(--brand)" }}
      >
        <PenLine size={16} />
        Leave a review
      </a>
      <p className="text-[12px]" style={{ color: "var(--body)" }}>
        After submitting, come back here — the lessons unlock automatically.
      </p>
    </div>
  );
}

export function LessonPlayer({
  course,
  lessons,
  initialIndex,
  user,
  previewMode = false,
  freeLessonIndices = [],
  reviewGate,
  checkoutUrl,
}: {
  course: {
    id: string;
    slug: string;
    title: string;
    image: string | null;
    modules: Module[];
    books: { title: string; description: string; pdfUrl: string }[];
    certificateEnabled?: boolean;
    guidelinePdfUrl?: string | null;
  };
  lessons: FlatLesson[];
  initialIndex: number;
  user?: { name?: string; email?: string } | null;
  previewMode?: boolean;
  freeLessonIndices?: number[];
  reviewGate?: { active: boolean; freeLessons: number; hasReview: boolean };
  checkoutUrl?: string;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(initialIndex);
  const freeSet = useMemo(() => new Set(freeLessonIndices), [freeLessonIndices]);
  const isLocked = (i: number) => previewMode && !freeSet.has(i);
  const isReviewLocked = (i: number) =>
    Boolean(reviewGate?.active && !reviewGate.hasReview && i >= (reviewGate.freeLessons ?? 0));
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<"lesson" | "quiz" | "speak" | "guideline">("lesson");
  const [view, setView] = useState<"player" | "practice">("player");
  const [grade, setGrade] = useState<GradeData | null>(null);
  const [quizScores, setQuizScores] = useState<QuizScoreEntry[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const watermark = useMemo(() => {
    if (!user?.email && !user?.name) return undefined;
    const identity = [user.email, user.name].filter(Boolean).join(" · ");
    return identity ? `FlyBridge Education Group - ${identity}` : undefined;
  }, [user]);

  const current = lessons[index];
  const currentLocked = isLocked(index);
  const { moduleIndex, lessonIndex } = useMemo(() => {
    let remaining = index;
    for (let mi = 0; mi < course.modules.length; mi++) {
      const count = course.modules[mi].lessons.length;
      if (remaining < count) return { moduleIndex: mi, lessonIndex: remaining };
      remaining -= count;
    }
    return { moduleIndex: 0, lessonIndex: 0 };
  }, [index, course.modules]);
  const speakLessonId = spokenLessonId(course.slug, moduleIndex, lessonIndex);

  useEffect(() => {
    if (speakLessonId) setTab("speak");
    else setTab("lesson");
  }, [speakLessonId, index]);

  const completedLessons = useMemo(() => {
    const completed = new Set<number>();
    let offset = 0;
    for (let mi = 0; mi < course.modules.length; mi++) {
      const mod = course.modules[mi];
      for (let li = 0; li < mod.lessons.length; li++) {
        const entry = quizScores.find(
          (s) => s.moduleIndex === mi && s.lessonIndex === li
        );
        if (entry && entry.score >= 60) {
          completed.add(offset + li);
        }
      }
      offset += mod.lessons.length;
    }
    return completed;
  }, [quizScores, course.modules]);

  useEffect(() => {
    if (previewMode) return;
    trackUsageEvent({
      event: "lesson_view",
      path: `/dashboard/courses/${course.slug}/learn`,
      courseSlug: course.slug,
      moduleIndex,
      lessonIndex,
    });
  }, [course.slug, moduleIndex, lessonIndex, previewMode]);

  useEffect(() => {
    if (previewMode) return;
    fetch(`/api/courses/${course.id}/progress`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setGrade(data.grade ?? null);
          setQuizScores(data.quizScores ?? []);
        }
      })
      .catch(() => {});
  }, [course.id, previewMode]);

  const goTo = (i: number) => {
    if (i < 0 || i >= lessons.length) return;
    setIndex(i);
    setTab("lesson");
    setView("player");
    router.replace(`/dashboard/courses/${course.slug}/learn?lesson=${i}`);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleModule = (title: string) =>
    setOpenModules((prev) => ({ ...prev, [title]: !(prev[title] ?? true) }));

  const totalLessons = lessons.length;
  const completedCount = completedLessons.size;
  const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg)" }}>
      {/* Header */}
      <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur" style={{ borderColor: "var(--line)" }}>
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5 lg:hidden"
              style={{ color: "var(--ink)" }}
            >
              {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <Link href="/dashboard" className="shrink-0 font-medium transition-colors hover:opacity-70" style={{ color: "var(--body)" }}>
                Dashboard
              </Link>
              <ChevronRight size={12} style={{ color: "var(--body)" }} />
              <Link href="/dashboard/courses/mine" className="shrink-0 font-medium transition-colors hover:opacity-70" style={{ color: "var(--body)" }}>
                My Courses
              </Link>
              <ChevronRight size={12} style={{ color: "var(--body)" }} />
              <span className="font-semibold truncate" style={{ color: "var(--ink)" }}>
                <BengaliText>{course.title}</BengaliText>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setView("practice");
                if (typeof window !== "undefined" && window.innerWidth < 1024) {
                  setSidebarOpen(false);
                }
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium rounded-full border px-3 py-[5px] transition-colors hover:bg-black/5"
              style={{
                color: view === "practice" ? "var(--brand)" : "var(--ink)",
                borderColor: view === "practice" ? "var(--brand)" : "var(--line)",
                background: view === "practice" ? "var(--brand-soft, rgba(107,76,224,0.08))" : "transparent",
              }}
            >
              <BookOpen size={13} />
              <span className="hidden sm:inline">Practice Ground</span>
              <span className="sm:hidden">Practice</span>
            </button>
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-24 h-[5px] rounded-full overflow-hidden" style={{ background: "var(--brand-soft, rgba(107,76,224,0.1))" }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progressPct}%`,
                    background: grade?.passed
                      ? "linear-gradient(90deg, #2EE6A8, #34D399)"
                      : "linear-gradient(90deg, #6B4CE0, #A78BFA)",
                  }}
                />
              </div>
              <span className="font-mono text-[10px] font-semibold" style={{ color: "var(--body)" }}>{progressPct}%</span>
            </div>
            {!previewMode && course.certificateEnabled !== false && (
              <Link
                href={`/dashboard/courses/${course.slug}/certificate`}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium rounded-full border px-3 py-[5px] transition-colors hover:bg-black/5"
                style={{ color: grade?.passed ? "#16a34a" : "var(--ink)", borderColor: "var(--line)" }}
              >
                <Award size={13} />
                <span className="hidden sm:inline">Certificate</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row max-w-[1400px] w-full mx-auto">
        {/* Sidebar */}
        <aside
          className={`
            fixed lg:sticky top-14 left-0 z-30 lg:z-auto
            w-[300px] lg:w-[320px] lg:shrink-0
            h-[calc(100vh-56px)] lg:h-auto
            border-r bg-white overflow-y-auto
            transition-transform duration-200 ease-in-out
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          `}
          style={{ borderColor: "var(--line)" }}
        >
          {/* Progress summary */}
          <div className="px-4 py-4 border-b sticky top-0 bg-white z-10" style={{ borderColor: "var(--line)" }}>
            {previewMode ? (
              <>
                <span
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] rounded-full px-2.5 py-1"
                  style={{ background: "var(--brand-soft, rgba(107,76,224,0.08))", color: "var(--brand)" }}
                >
                  <Lock size={10} />
                  Free preview
                </span>
                <p className="text-[11px] mt-2 leading-relaxed" style={{ color: "var(--body)" }}>
                  Free lessons are unlocked. Purchase the course to open the rest.
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em]" style={{ color: "var(--body)" }}>
                    Course Progress
                  </span>
                  <span className="font-mono text-[12px] font-semibold" style={{ color: grade?.passed ? "#16a34a" : "var(--brand)" }}>
                    {progressPct}%
                  </span>
                </div>
                <div className="w-full h-[4px] rounded-full overflow-hidden" style={{ background: "var(--brand-soft, rgba(107,76,224,0.1))" }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${progressPct}%`,
                      background: grade?.passed
                        ? "linear-gradient(90deg, #2EE6A8, #34D399)"
                        : "linear-gradient(90deg, #6B4CE0, #A78BFA)",
                    }}
                  />
                </div>
                <p className="text-[11px] mt-1.5" style={{ color: "var(--body)" }}>
                  {completedCount}/{totalLessons} lessons completed
                  {grade && grade.completedQuizzes > 0 && (
                    <>
                      {" "}
                      · Avg: {grade.percentage}%
                      {grade.performance ? ` · ${grade.performance}` : ""}
                    </>
                  )}
                </p>
              </>
            )}
          </div>

          <div className="px-4 py-4 flex flex-col gap-1">
            {course.modules.map((m, mi) => {
              const open = openModules[m.title] ?? true;
              return (
                <div key={`${mi}-${m.title}`} className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => toggleModule(m.title)}
                    className="flex items-center gap-2 px-2 py-2.5 text-left rounded-lg hover:bg-black/5 transition-colors"
                  >
                    {open ? (
                      <ChevronDown size={14} style={{ color: "var(--body)" }} />
                    ) : (
                      <ChevronRight size={14} style={{ color: "var(--body)" }} />
                    )}
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em]" style={{ color: "var(--body)" }}>
                      Module {mi + 1}
                    </span>
                    <span className="text-[13px] font-medium truncate" style={{ color: "var(--ink)" }}><BengaliText>{m.title}</BengaliText></span>
                  </button>
                  {open && (
                    <div className="flex flex-col gap-0.5 ml-[22px]">
                      {m.lessons.map((l, li) => {
                        const globalIndex = course.modules
                          .slice(0, mi)
                          .reduce((n, x) => n + x.lessons.length, 0) + li;
                        const isCurrent = globalIndex === index;
                        const isCompleted = completedLessons.has(globalIndex);
                        const quizScore = quizScores.find(
                          (s) => s.moduleIndex === mi && s.lessonIndex === li
                        );
                        return (
                          <button
                            key={`${li}-${l.title}`}
                            type="button"
                            onClick={() => goTo(globalIndex)}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors"
                            style={
                              isCurrent
                                ? { background: "var(--brand-soft, rgba(107,76,224,0.06))" }
                                : { background: "transparent" }
                            }
                          >
                            {isLocked(globalIndex) || isReviewLocked(globalIndex) ? (
                              <Lock size={15} style={{ color: "var(--body)" }} />
                            ) : isCompleted ? (
                              <CheckCircle2 size={15} style={{ color: "#16a34a" }} />
                            ) : (
                              <PlayCircle
                                size={15}
                                style={{ color: isCurrent ? "var(--brand)" : "var(--body)" }}
                              />
                            )}
                            <span
                              className="text-[13px] leading-snug flex-1 min-w-0"
                              style={{
                                color: isCurrent ? "var(--ink)" : "var(--body)",
                                fontWeight: isCurrent ? 600 : 400,
                              }}
                            >
                              <BengaliText>{l.title}</BengaliText>
                            </span>
                            {quizScore && (
                              <span
                                className="font-mono text-[10px] font-semibold shrink-0 rounded-full px-2 py-0.5"
                                style={{
                                  background: quizScore.score >= 60
                                    ? "rgba(22,163,74,0.1)"
                                    : "rgba(239,68,68,0.1)",
                                  color: quizScore.score >= 60 ? "#16a34a" : "#dc2626",
                                }}
                              >
                                {quizScore.score}%
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            {course.modules.length === 0 && (
              <p className="text-[13px] px-2 py-4" style={{ color: "var(--body)" }}>
                No lessons published yet.
              </p>
            )}
          </div>

          {course.books.length > 0 && (
            <div className="px-4 py-4 border-t" style={{ borderColor: "var(--line)" }}>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] mb-2.5" style={{ color: "var(--body)" }}>
                Course Books
              </p>
              <div className="flex flex-col gap-1.5">
                {course.books.map((book, i) => (
                  <a
                    key={i}
                    href={book.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-black/5"
                  >
                    <FileText size={15} style={{ color: "var(--brand)" }} />
                    <span className="text-[13px] font-medium truncate flex-1 min-w-0" style={{ color: "var(--ink)" }}>
                      {book.title}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
          {course.guidelinePdfUrl && (
            <div className="px-4 py-4 border-t" style={{ borderColor: "var(--line)" }}>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] mb-2.5" style={{ color: "var(--body)" }}>
                Course Guideline
              </p>
              <button
                type="button"
                onClick={() => {
                  setView("player");
                  setTab("guideline");
                }}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left w-full transition-colors hover:bg-black/5"
                style={tab === "guideline" && view === "player" ? { background: "var(--brand-soft, rgba(107,76,224,0.06))" } : undefined}
              >
                <FileText size={15} style={{ color: "var(--brand)" }} />
                <span className="text-[13px] font-medium truncate flex-1 min-w-0" style={{ color: "var(--ink)" }}>
                  Read the guideline
                </span>
              </button>
            </div>
          )}
        </aside>

        {/* Overlay for mobile sidebar */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/20 z-20 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Player */}
        <main className="flex-1 min-w-0 flex flex-col">
          {view === "practice" ? (
            <div className="px-4 sm:px-8 py-6">
              <PracticeGround
                courseId={course.id}
                courseTitle={course.title}
                onExit={() => setView("player")}
              />
            </div>
          ) : current ? (
            currentLocked ? (
              <LockedLessonPanel title={current.title} checkoutUrl={checkoutUrl} />
            ) : isReviewLocked(index) ? (
              <ReviewLockedPanel freeLessons={reviewGate?.freeLessons ?? 5} />
            ) : (
            <div className="px-4 sm:px-8 py-6 flex flex-col">
              {/* Video player at top */}
              {tab === "lesson" && current.videoUrl && (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--line)", background: "#000" }}>
                  <VideoPlayer
                    url={current.videoUrl}
                    poster={current.thumbnailUrl || course.image || undefined}
                    watermark={watermark}
                  />
                </div>
              )}
              {tab === "lesson" && !current.videoUrl && current.pdfUrl && (
                <a
                  href={current.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border flex items-center gap-4 px-6 py-5 transition-colors hover:bg-black/[0.02]"
                  style={{ borderColor: "var(--line)" }}
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: "var(--brand-soft, rgba(107,76,224,0.08))" }}
                  >
                    <FileText size={22} style={{ color: "var(--brand)" }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold" style={{ color: "var(--ink)" }}>
                      Lesson Material
                    </p>
                    <p className="text-[12.5px] mt-0.5" style={{ color: "var(--body)" }}>
                      Open the PDF lesson notes in a new tab
                    </p>
                  </div>
                  <svg className="ml-auto shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--body)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 17L17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </a>
              )}
              {tab === "lesson" && !current.videoUrl && !current.pdfUrl && !current.content && (
                <div
                  className="rounded-xl border flex flex-col items-center justify-center gap-3 py-20 text-center px-6"
                  style={{ borderColor: "var(--line)", background: "var(--bg-soft, rgba(0,0,0,0.02))" }}
                >
                  <PlayCircle size={34} style={{ color: "var(--body)" }} />
                  <p className="text-[14px]" style={{ color: "var(--body)" }}>
                    No content uploaded for this lesson yet.
                  </p>
                </div>
              )}

              {/* Tabs */}
              <div className="flex gap-1 mt-5 p-1 rounded-xl w-fit" style={{ background: "var(--bg-soft, rgba(0,0,0,0.03))" }}>
                <button
                  type="button"
                  onClick={() => setTab("lesson")}
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors"
                  style={
                    tab === "lesson"
                      ? { background: "white", color: "var(--ink)", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }
                      : { color: "var(--body)" }
                  }
                >
                  <PlayCircle size={14} />
                  Lesson
                </button>
                {speakLessonId ? (
                  <button
                    type="button"
                    onClick={() => setTab("speak")}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors"
                    style={
                      tab === "speak"
                        ? { background: "rgba(16,185,129,0.10)", color: "#047857", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }
                        : { color: "var(--body)" }
                    }
                  >
                    <Mic size={14} />
                    Speak
                  </button>
                ) : current.quiz ? (
                  <button
                    type="button"
                    onClick={() => setTab("quiz")}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors"
                    style={
                      tab === "quiz"
                        ? { background: "var(--brand-soft, rgba(107,76,224,0.08))", color: "var(--brand)" }
                        : { color: "var(--body)" }
                    }
                  >
                    <HelpCircle size={14} />
                    Quiz
                  </button>
                ) : null}
                {course.guidelinePdfUrl && (
                  <button
                    type="button"
                    onClick={() => setTab("guideline")}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors"
                    style={
                      tab === "guideline"
                        ? { background: "white", color: "var(--ink)", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }
                        : { color: "var(--body)" }
                    }
                  >
                    <FileText size={14} />
                    Guideline
                  </button>
                )}
              </div>

              {/* Lesson title & meta */}
              {/* Lesson title & meta */}
              <div className="mt-5">
                {tab === "guideline" ? (
                  <>
                    <h1 className="font-display text-[19px] sm:text-[22px] font-semibold leading-snug" style={{ color: "var(--ink)" }}>
                      Course Guideline
                    </h1>
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] mt-1" style={{ color: "var(--body)" }}>
                      {course.title}
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="font-display text-[19px] sm:text-[22px] font-semibold leading-snug" style={{ color: "var(--ink)" }}>
                      <BengaliText>{current.title}</BengaliText>
                    </h1>
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] mt-1" style={{ color: "var(--body)" }}>
                      {current.moduleTitle}
                      {current.duration ? ` · ${current.duration}` : ""}
                    </p>
                  </>
                )}
              </div>

              {/* Content area */}
              {tab === "guideline" && course.guidelinePdfUrl ? (
                <div className="mt-5 flex flex-col gap-3">
                  <div
                    className="rounded-xl border overflow-hidden"
                    style={{ borderColor: "var(--line)", background: "white" }}
                  >
                    <iframe
                      src={course.guidelinePdfUrl}
                      title={`${course.title} — course guideline`}
                      className="w-full"
                      style={{ height: "78vh" }}
                    />
                  </div>
                  <a
                    href={course.guidelinePdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="self-start inline-flex items-center gap-2 rounded-full border px-5 py-[10px] text-[13px] font-medium transition-colors hover:bg-black/5"
                    style={{ color: "var(--ink)", borderColor: "var(--line)" }}
                  >
                    <FileText size={14} />
                    Open guideline in a new tab
                  </a>
                </div>
              ) : tab === "speak" && speakLessonId ? (
                <div className="mt-5">
                  <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "rgba(16,185,129,0.25)", background: "linear-gradient(180deg, #f3fffb 0%, #ffffff 100%)" }}>
                    <div className="border-b px-5 py-4" style={{ borderColor: "rgba(16,185,129,0.18)", background: "rgba(236,253,245,0.8)" }}>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.14em]" style={{ color: "#047857" }}>Speaking simulator</p>
                      <p className="mt-1 text-[14px]" style={{ color: "#065f46" }}>
                        Listen to the teacher, tap the mic to answer, and get instant feedback. You can also type if the mic is unavailable.
                      </p>
                    </div>
                    <SpokenEnglishQaSimulator lessonId={speakLessonId} />
                  </div>
                </div>
              ) : tab === "lesson" || (!current.quiz && !speakLessonId) ? (
                <>
                  {current.content && (
                    <div
                      className="mt-5 rounded-xl border p-5"
                      style={{ borderColor: "var(--line)", background: "var(--bg-soft, rgba(0,0,0,0.02))" }}
                    >
                      <p className="font-mono text-[11px] uppercase tracking-[0.14em] mb-3" style={{ color: "var(--body)" }}>
                        Lesson Text
                      </p>
                      <ProtectedContent
                        watermark={watermark}
                        className="text-[14px] leading-relaxed whitespace-pre-wrap"
                        style={{ color: "var(--ink)" }}
                      >
                        <BengaliText>{current.content}</BengaliText>
                      </ProtectedContent>
                    </div>
                  )}
                  {current.pdfUrl && current.videoUrl && (
                    <a
                      href={current.pdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 self-start inline-flex items-center gap-2 rounded-full border px-5 py-[10px] text-[13px] font-medium transition-colors hover:bg-black/5"
                      style={{ color: "var(--ink)", borderColor: "var(--line)" }}
                    >
                      <FileText size={14} />
                      Open lesson notes (PDF)
                    </a>
                  )}
                </>
              ) : (
                <div className="mt-5">
                  <LessonQuiz
                    courseId={course.id}
                    courseSlug={course.slug}
                    moduleIndex={moduleIndex}
                    lessonIndex={lessonIndex}
                    skill={current.skill}
                    onScoreUpdate={(entry) => {
                      setQuizScores((prev) => {
                        const idx = prev.findIndex(
                          (s) => s.moduleIndex === entry.moduleIndex && s.lessonIndex === entry.lessonIndex
                        );
                        if (idx >= 0) {
                          const next = [...prev];
                          next[idx] = { ...entry, attempts: (next[idx].attempts ?? 1) + 1 };
                          return next;
                        }
                        return [...prev, { ...entry, attempts: 1 }];
                      });
                    }}
                  />
                </div>
              )}
            </div>
            )
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 py-24 px-6 text-center">
              <p className="text-[15px]" style={{ color: "var(--body)" }}>
                No lessons in this course yet.
              </p>
              <Link
                href="/dashboard/courses"
                className="rounded-full text-white text-[13.5px] font-medium px-5 py-[10px] hover:opacity-90 transition-opacity"
                style={{ background: "var(--brand)" }}
              >
                Browse courses
              </Link>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
