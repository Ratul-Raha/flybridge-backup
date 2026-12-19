"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/dashboard/avatar";
import { PageLoader } from "@/components/dashboard/page-loader";
import { ScreenError, ScreenLoading } from "@/components/dashboard/user/ui";
import { BulkEmailModal } from "@/components/dashboard/user/bulk-email-modal";
import { CertificateFace, type CertificateGrade } from "@/components/dashboard/certificate-face";
import { CertificateTemplateView } from "@/components/dashboard/certificate-template-view";
import { CertificatePreviewModal } from "@/components/dashboard/certificate-preview-modal";
import { useAuth } from "@/lib/auth/auth-context";
import { qrCodeDataUrl } from "@/lib/qr-code";
import {
  CERT_TEMPLATE_HEIGHT,
  CERT_TEMPLATE_WIDTH,
  buildCertificateTemplateData,
  getCertificateTemplate,
  type CertificateTemplateData,
} from "@/lib/certificate-templates";
import { csvFilename, downloadCsv } from "@/lib/csv";
import {
  CERT_CAPTURE_WIDTH,
  downloadCertificatePdf,
  downloadCertificateTemplatePdf,
} from "@/lib/download-certificate-pdf";

type Member = {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  subscription: string;
  status: "active" | "expired" | string;
  enrolledAt: string;
  lessonsCompleted: number;
  totalLessons: number;
  lessonProgress: number;
  quizAvg: number;
  passed: boolean;
  completedQuizzes: number;
  totalQuizzes: number;
  eligibleForCertificate: boolean;
  certificateIssued: boolean;
  certificateDownloadedAt: string | null;
  certificateDownloadCount: number;
  completed: boolean;
};

type CertificateGradeData = CertificateGrade & {
  passed?: boolean;
};

type CourseInfo = {
  id: string;
  title: string;
  slug: string;
  price: number;
  currency: string;
};

type Stats = {
  total: number;
  active: number;
  expired: number;
  completed: number;
  certificates: number;
  certificatesDownloaded: number;
  avgLessonProgress: number;
  avgQuizScore: number;
};

type MemberLesson = {
  title: string;
  duration: string;
  moduleIndex: number;
  lessonIndex: number;
  completed: boolean;
  attempted: boolean;
  score: number | null;
  totalQuestions: number;
  correctCount: number;
  attempts: number;
};

type MemberModuleDetail = {
  title: string;
  lessons: MemberLesson[];
};

type MemberDetail = {
  user: {
    id: string;
    name: string;
    email: string;
    avatar: string | null;
    phone: string | null;
    subscription: string;
  };
  course: {
    id: string;
    title: string;
    slug: string;
  };
  summary: {
    totalLessons: number;
    completedLessons: number;
    lessonProgress: number;
    quizAvg: number;
    passed: boolean;
    totalQuizzes: number;
    completedQuizzes: number;
  };
  modules: MemberModuleDetail[];
};

const selectClass =
  "text-[13px] rounded-xl border bg-white px-3 py-[10px] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-brand-2/30 cursor-pointer";

const GRID_COLS =
  "grid-cols-[44px_minmax(0,1fr)_200px_100px_150px_90px_90px_80px_100px_72px]";

const PAGE_SIZES = [10, 20, 50];

function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "…")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("…");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("…");
  pages.push(total);
  return pages;
}

function StatCard({
  label,
  value,
  icon: Icon,
  gradient,
  caption,
}: {
  label: string;
  value: string | number;
  icon: typeof Users;
  gradient: string;
  caption?: string;
}) {
  return (
    <div
      className="relative rounded-lg border bg-white p-5 overflow-hidden"
      style={{ borderColor: "var(--line)", boxShadow: "0 1px 2px rgba(16,24,40,0.04)" }}
    >
      <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full opacity-[0.08]" style={{ background: gradient }} />
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center text-white mb-3"
        style={{ background: gradient }}
      >
        <Icon size={17} strokeWidth={2.2} />
      </div>
      <p className="font-display text-[24px] font-semibold leading-none" style={{ color: "var(--ink)" }}>
        {value}
      </p>
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] mt-2" style={{ color: "var(--body)" }}>
        {label}
      </p>
      {caption && (
        <p className="text-[11.5px] mt-1.5 font-medium" style={{ color: "var(--body)" }}>
          {caption}
        </p>
      )}
    </div>
  );
}

function LessonRow({ lesson }: { lesson: MemberLesson }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex items-start gap-2.5 min-w-0">
        {lesson.completed ? (
          <CheckCircle2 size={15} className="mt-0.5 shrink-0" style={{ color: "#059669" }} />
        ) : (
          <span
            className="mt-0.5 shrink-0 w-[15px] h-[15px] rounded-full border"
            style={{ borderColor: "var(--line)" }}
          />
        )}
        <div className="min-w-0">
          <p className="text-[13px] font-medium truncate" style={{ color: "var(--ink)" }}>
            {lesson.title}
          </p>
          <p className="text-[11px]" style={{ color: "var(--body)" }}>
            {lesson.duration || "—"}
            {lesson.attempted
              ? ` · ${lesson.attempts} attempt${lesson.attempts === 1 ? "" : "s"}`
              : " · Not attempted"}
          </p>
        </div>
      </div>
      {lesson.attempted ? (
        <div className="shrink-0 text-right">
          <span
            className="font-mono text-[13px] font-semibold tabular-nums"
            style={{ color: lesson.score! >= 60 ? "#059669" : "#C0392B" }}
          >
            {lesson.score}%
          </span>
          <p className="text-[10.5px] tabular-nums" style={{ color: "var(--body)" }}>
            {lesson.correctCount}/{lesson.totalQuestions}
          </p>
        </div>
      ) : (
        <span
          className="shrink-0 text-[11px] font-medium"
          style={{ color: "var(--body)" }}
        >
          —
        </span>
      )}
    </div>
  );
}

function MemberDetailPanel({
  detail,
  loading,
  onClose,
}: {
  detail: MemberDetail | null;
  loading: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/30"
      style={{ background: "rgba(15,23,42,0.35)" }}
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label="Member progress"
        className="relative w-full max-w-[440px] h-full overflow-y-auto bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b bg-white"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--brand)" }}>
              Member progress
            </p>
            {detail && (
              <p className="text-[13px] font-medium truncate mt-0.5" style={{ color: "var(--body)" }}>
                {detail.course.title}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 hover:bg-[var(--bg-soft)]"
            style={{ borderColor: "var(--line)", color: "var(--ink)" }}
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {loading ? (
          <ScreenLoading label="Loading progress…" />
        ) : !detail ? (
          <div className="px-5 py-14 text-center" style={{ color: "var(--body)" }}>
            <p className="text-[13px]">Could not load member progress.</p>
          </div>
        ) : (
          <div className="px-5 py-5 flex flex-col gap-6">
            {/* Member card */}
            <div className="flex items-center gap-3">
              <Avatar name={detail.user.name} src={detail.user.avatar} size={44} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold truncate" style={{ color: "var(--ink)" }}>
                  {detail.user.name}
                </p>
                <p className="text-[12.5px] truncate" style={{ color: "var(--body)" }}>
                  {detail.user.email}
                </p>
                {detail.user.subscription === "paid" && (
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em]" style={{ color: "#B7791F" }}>
                    Paid member
                  </span>
                )}
              </div>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border p-3" style={{ borderColor: "var(--line)" }}>
                <p className="font-display text-[20px] font-semibold leading-none" style={{ color: "var(--ink)" }}>
                  {detail.summary.completedLessons}/{detail.summary.totalLessons}
                </p>
                <p className="text-[10.5px] mt-1.5 font-medium" style={{ color: "var(--body)" }}>
                  Lessons done
                </p>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: "var(--line)" }}>
                <p className="font-display text-[20px] font-semibold leading-none" style={{ color: detail.summary.quizAvg >= 60 ? "#059669" : "#C0392B" }}>
                  {detail.summary.quizAvg}%
                </p>
                <p className="text-[10.5px] mt-1.5 font-medium" style={{ color: "var(--body)" }}>
                  Quiz avg
                </p>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: "var(--line)" }}>
                <p className="font-display text-[20px] font-semibold leading-none" style={{ color: "var(--ink)" }}>
                  {detail.summary.completedQuizzes}/{detail.summary.totalQuizzes}
                </p>
                <p className="text-[10.5px] mt-1.5 font-medium" style={{ color: "var(--body)" }}>
                  Quizzes passed
                </p>
              </div>
            </div>

            {/* Lessons */}
            <div className="flex flex-col gap-5">
              {detail.modules.map((mod, mi) => (
                <div key={mi}>
                  <p
                    className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1"
                    style={{ color: "var(--brand)" }}
                  >
                    {mod.title}
                  </p>
                  <div className="divide-y rounded-lg border px-4"
                    style={{ borderColor: "var(--line)" }}
                  >
                    {mod.lessons.map((lesson) => (
                      <LessonRow key={`${lesson.moduleIndex}:${lesson.lessonIndex}`} lesson={lesson} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

export function CourseEnrollments({ courseSlug }: { courseSlug: string }) {
  const { user: me } = useAuth();
  const isAdmin = me?.accountType === "admin";

  const [course, setCourse] = useState<CourseInfo | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const [certCapture, setCertCapture] = useState<{
    userName: string;
    courseTitle: string;
    certId: string;
    dateLabel: string;
    grade: CertificateGradeData;
    qrSrc: string;
    templateData: CertificateTemplateData | null;
  } | null>(null);
  const [certBusy, setCertBusy] = useState(false);
  const [certError, setCertError] = useState("");
  const [certPreviewOpen, setCertPreviewOpen] = useState(false);
  const [removingMember, setRemovingMember] = useState<string | null>(null);
  const [emailRecipients, setEmailRecipients] = useState<
    { id: string; name: string; email: string }[] | null
  >(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [removingBulk, setRemovingBulk] = useState(false);
  const headerCheckRef = useRef<HTMLInputElement | null>(null);

  const certCaptureRef = useRef<HTMLDivElement>(null);
  const template = getCertificateTemplate(courseSlug);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/courses/${encodeURIComponent(courseSlug)}/enrollments`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load members");
      setCourse(data.course ?? null);
      setStats(data.stats ?? null);
      setMembers(data.members ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load members");
    } finally {
      setLoading(false);
    }
  }, [courseSlug]);

  const openMember = useCallback(
    async (userId: string) => {
      setDetailOpen(true);
      setDetailLoading(true);
      setDetail(null);
      try {
        const res = await fetch(
          `/api/courses/${encodeURIComponent(courseSlug)}/members/${userId}/progress`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to load progress");
        setDetail(data);
      } catch (e) {
        setDetail(null);
        setError(e instanceof Error ? e.message : "Failed to load progress");
      } finally {
        setDetailLoading(false);
      }
    },
    [courseSlug]
  );

  const downloadMemberCertificate = useCallback(
    async (m: Member) => {
      if (!m.userId || certBusy) return;
      setCertError("");
      setCertBusy(true);
      setCertCapture(null);
      try {
        const key = encodeURIComponent(courseSlug);
        const res = await fetch(
          `/api/courses/${key}/members/${m.userId}/certificate`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok || !data.eligible) {
          setCertError(
            (data.message as string) ??
              `${m.name} has not completed all quizzes at 60% or higher yet.`
          );
          return;
        }

        const verifyUrl = `${window.location.origin}/verify/${data.certId}`;
        const qrSrc = await qrCodeDataUrl(verifyUrl);
        const dateLabel = new Date(
          data.issuedAt ?? Date.now()
        ).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });

        flushSync(() => {
          setCertCapture({
            userName: data.userName ?? m.name,
            courseTitle: data.courseTitle ?? course?.title ?? "Course",
            certId: data.certId,
            dateLabel,
            grade: data.grade,
            qrSrc,
            templateData: template
              ? buildCertificateTemplateData({
                  template,
                  certId: data.certId,
                  studentName: data.userName ?? m.name,
                  issuedAt: data.issuedAt ?? null,
                  grade: data.grade ?? null,
                  origin: window.location.origin,
                  qrImage: qrSrc,
                })
              : null,
          });
        });

        if (document.fonts?.ready) await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

        const captureEl = certCaptureRef.current;
        if (!captureEl) return;

        const firstName = (data.userName ?? m.name).trim().split(/\s+/)[0];
        if (template) {
          await downloadCertificateTemplatePdf(
            captureEl,
            `FlyBridge-Certificate-${firstName}.pdf`,
            { widthPx: CERT_TEMPLATE_WIDTH, heightPx: CERT_TEMPLATE_HEIGHT }
          );
        } else {
          await downloadCertificatePdf(
            captureEl,
            `FlyBridge-Certificate-${firstName}.pdf`
          );
        }

        fetch(
          `/api/courses/${key}/members/${m.userId}/certificate`,
          { method: "POST", cache: "no-store" }
        ).catch(() => {});
      } catch {
        setCertError(
          "Could not generate a certificate for this member. Please try again."
        );
      } finally {
        setCertBusy(false);
        setCertCapture(null);
      }
    },
    [courseSlug, course?.title, certBusy, template]
  );

  const removeMember = useCallback(
    async (m: Member) => {
      if (!isAdmin || !course) return;
      const confirmed = window.confirm(
        `Remove ${m.name} from this course?\n\nThis revokes their enrollment and deletes their progress and certificate for "${course.title}". This cannot be undone.`
      );
      if (!confirmed) return;
      setRemovingMember(m.userId);
      try {
        const res = await fetch(
          `/api/admin/users/${m.userId}/enrollments/${course.id}`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Failed to remove member");
        }
        setMembers((prev) => prev.filter((x) => x.userId !== m.userId));
      } catch (e) {
        alert(e instanceof Error ? e.message : "Failed to remove member");
      } finally {
        setRemovingMember(null);
      }
    },
    [isAdmin, course]
  );

  const openEmailFor = useCallback((m: Member) => {
    setEmailRecipients([{ id: m.userId, name: m.name, email: m.email }]);
  }, []);

  const emailAll = useCallback(() => {
    if (members.length === 0) {
      alert("No members to email.");
      return;
    }
    const confirmed = window.confirm(
      `Email all ${members.length} member${members.length === 1 ? "" : "s"} of this course?`
    );
    if (!confirmed) return;
    setEmailRecipients(
      members.map((m) => ({ id: m.userId, name: m.name, email: m.email }))
    );
  }, [members]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [query, sort, statusFilter, perPage]);

  useEffect(() => {
    setSelected(new Set());
  }, [query, sort, statusFilter]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const arr = members.filter((m) => {
      if (statusFilter !== "all") {
        if (statusFilter === "completed" && !m.completed) return false;
        if ((statusFilter === "active" || statusFilter === "expired") && m.status !== statusFilter)
          return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.phone ?? "").toLowerCase().includes(q)
      );
    });
    switch (sort) {
      case "oldest":
        arr.sort((a, b) => +new Date(a.enrolledAt) - +new Date(b.enrolledAt));
        break;
      case "name-asc":
        arr.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "name-desc":
        arr.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case "lessons":
        arr.sort((a, b) => b.lessonProgress - a.lessonProgress);
        break;
      case "quiz":
        arr.sort((a, b) => b.quizAvg - a.quizAvg);
        break;
      default:
        arr.sort((a, b) => +new Date(b.enrolledAt) - +new Date(a.enrolledAt));
    }
    return arr;
  }, [members, query, sort, statusFilter]);

  const allVisibleSelected =
    visible.length > 0 && visible.every((m) => selected.has(m.userId));
  const someVisibleSelected = visible.some((m) => selected.has(m.userId));

  useEffect(() => {
    if (headerCheckRef.current) {
      headerCheckRef.current.indeterminate =
        someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected]);

  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const toggleSelectAll = useCallback(() => {
    if (allVisibleSelected) {
      clearSelection();
    } else {
      setSelected(new Set(visible.map((m) => m.userId)));
    }
  }, [allVisibleSelected, visible, clearSelection]);

  const emailSelected = useCallback(() => {
    const recips = visible
      .filter((m) => selected.has(m.userId))
      .map((m) => ({ id: m.userId, name: m.name, email: m.email }));
    if (recips.length === 0) {
      alert("Select one or more members first.");
      return;
    }
    setEmailRecipients(recips);
  }, [visible, selected]);

  const removeSelected = useCallback(async () => {
    if (!isAdmin) return;
    const ids = [...selected].filter((id) =>
      visible.some((m) => m.userId === id)
    );
    if (ids.length === 0) {
      alert("Select one or more members first.");
      return;
    }
    const confirmed = window.confirm(
      `Remove ${ids.length} selected member${ids.length === 1 ? "" : "s"} from this course?\n\nThis revokes their enrollment and deletes their progress and certificates. This cannot be undone.`
    );
    if (!confirmed) return;
    setRemovingBulk(true);
    try {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseSlug)}/enrollments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userIds: ids }),
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to remove members");
      }
      clearSelection();
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to remove members");
    } finally {
      setRemovingBulk(false);
    }
  }, [isAdmin, selected, visible, courseSlug, clearSelection, load]);

  const totalPages = Math.max(1, Math.ceil(visible.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paged = visible.slice((safePage - 1) * perPage, safePage * perPage);
  const from = visible.length === 0 ? 0 : (safePage - 1) * perPage + 1;
  const to = Math.min(safePage * perPage, visible.length);

  const exportCsv = () => {
    if (visible.length === 0) return;
    downloadCsv(
      csvFilename(`course-${course?.slug ?? "members"}`),
      [
        "Name",
        "Email",
        "Phone",
        "Plan",
        "Status",
        "Enrolled",
        "Lessons completed",
        "Total lessons",
        "Lesson progress %",
        "Quizzes passed",
        "Total quizzes",
        "Quiz avg %",
        "Course completed",
        "Certificate issued",
        "Certificate downloads",
      ],
      visible.map((m) => [
        m.name,
        m.email,
        m.phone ?? "",
        m.subscription,
        m.status,
        m.enrolledAt.slice(0, 10),
        m.lessonsCompleted,
        m.totalLessons,
        m.lessonProgress,
        m.completedQuizzes,
        m.totalQuizzes,
        m.quizAvg,
        m.completed ? "yes" : "no",
        m.certificateIssued ? "yes" : "no",
        m.certificateDownloadCount,
      ])
    );
  };

  if (loading) return <PageLoader label="Loading members…" />;
  if (error) return <ScreenError message={error} />;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          href="/dashboard/courses"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors duration-200 hover:text-brand-2"
          style={{ color: "var(--brand)" }}
        >
          <ChevronLeft size={14} /> Back to courses
        </Link>

        <div className="flex items-end justify-between gap-4 mt-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--brand)" }}>
              Registered members
            </p>
            <h1
              className="font-display text-[clamp(20px,2.6vw,26px)] font-semibold tracking-[-0.02em] mt-1.5 truncate"
              style={{ color: "var(--ink)" }}
            >
              {course?.title ?? "Course"}
            </h1>
            {course && (
              <p className="text-[13px] mt-1 font-mono" style={{ color: "var(--body)" }}>
                /{course.slug}
                {course.price > 0 ? ` · ${course.currency} ${course.price}` : " · Free"}
              </p>
            )}
          </div>
          <span
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-[7px] text-[12px] font-semibold"
            style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
          >
            <Users size={13} />
            {members.length} registered
          </span>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard
            label="Total members"
            value={stats.total}
            icon={Users}
            gradient="linear-gradient(135deg,#6E4CFF,#8B5CF6)"
            caption={`${stats.active} active`}
          />
          <StatCard
            label="Completed"
            value={stats.completed}
            icon={CheckCircle2}
            gradient="linear-gradient(135deg,#10B981,#34D399)"
            caption={stats.total > 0 ? `${Math.round((stats.completed / stats.total) * 100)}% completion rate` : undefined}
          />
          <StatCard
            label="Avg lessons completed"
            value={`${stats.avgLessonProgress}%`}
            icon={BookOpen}
            gradient="linear-gradient(135deg,#0EA5E9,#38BDF8)"
            caption="Course usage"
          />
          <StatCard
            label="Avg quiz score"
            value={`${stats.avgQuizScore}%`}
            icon={GraduationCap}
            gradient="linear-gradient(135deg,#6E4CFF,#8B5CF6)"
            caption="Performance"
          />
          <StatCard
            label="Certificates issued"
            value={stats.certificates}
            icon={Award}
            gradient="linear-gradient(135deg,#F59E0B,#F97316)"
            caption={stats.certificates > 0 && stats.certificatesDownloaded > 0 ? `${Math.round((stats.certificatesDownloaded / stats.certificates) * 100)}% downloaded` : undefined}
          />
          <StatCard
            label="Certificates downloaded"
            value={stats.certificatesDownloaded}
            icon={Download}
            gradient="linear-gradient(135deg,#0EA5E9,#0284C7)"
            caption="Downloaded / printed"
          />
        </div>
      )}

      {/* Toolbar */}
      <div
        className="rounded-lg border bg-white p-3 flex flex-col md:flex-row gap-3"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="relative flex-1">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: "var(--body)" }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email or phone…"
            className="w-full text-[13.5px] rounded-xl border bg-white pl-10 pr-4 py-[10px] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-brand-2/30"
            style={{ borderColor: "var(--line)", color: "var(--ink)" }}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={selectClass}
          style={{ borderColor: "var(--line)", color: "var(--ink)" }}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="completed">Completed</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className={selectClass}
          style={{ borderColor: "var(--line)", color: "var(--ink)" }}
          aria-label="Sort members"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name-asc">Name (A–Z)</option>
          <option value="name-desc">Name (Z–A)</option>
          <option value="lessons">Lessons completed (high → low)</option>
          <option value="quiz">Quiz avg (high → low)</option>
        </select>
        <button
          type="button"
          onClick={emailAll}
          disabled={members.length === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-[10px] text-[12.5px] font-semibold transition-colors duration-150 hover:bg-[var(--bg-soft)] disabled:opacity-50 disabled:pointer-events-none"
          style={{ borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <Mail size={14} />
          Email all
        </button>
        <button
          type="button"
          onClick={() => setCertPreviewOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-[10px] text-[12.5px] font-semibold transition-colors duration-150 hover:bg-[var(--bg-soft)]"
          style={{ borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <Award size={14} />
          Preview certificate
        </button>
        <button
          type="button"
          onClick={exportCsv}
          disabled={visible.length === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-[10px] text-[12.5px] font-semibold transition-colors duration-150 hover:bg-[var(--bg-soft)] disabled:opacity-50 disabled:pointer-events-none"
          style={{ borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <FileDown size={14} />
          Export
        </button>
      </div>

      {certError && (
        <div
          className="rounded-lg p-4 text-[13px] font-medium"
          style={{ background: "#FEF3F2", border: "1px solid #FECACA", color: "#B42318" }}
        >
          {certError}
        </div>
      )}

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div
          className="rounded-lg border px-4 py-3 flex flex-col sm:flex-row flex-wrap items-center gap-2.5"
          style={{ borderColor: "rgba(47,95,224,0.35)", background: "rgba(47,95,224,0.05)" }}
        >
          <div className="inline-flex items-center gap-2 shrink-0">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
              style={{ background: "var(--brand)" }}
            >
              <CheckCircle2 size={15} />
            </span>
            <span className="text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>
              {selected.size.toLocaleString()} selected
            </span>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold transition-colors duration-150 hover:bg-[rgba(47,95,224,0.1)]"
              style={{ color: "var(--body)" }}
            >
              <X size={12} />
              Clear
            </button>
          </div>

          <span className="hidden sm:block flex-1" />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={emailSelected}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-[9px] text-[12.5px] font-semibold text-white transition-all duration-200 hover:opacity-90"
              style={{ background: "var(--brand)" }}
            >
              <Mail size={14} />
              Email selected
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={removeSelected}
                disabled={removingBulk}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-[9px] text-[12.5px] font-semibold text-white transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:pointer-events-none"
                style={{ background: "#C0392B" }}
              >
                {removingBulk ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Remove access
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div
        className="rounded-lg border bg-white overflow-hidden"
        style={{ borderColor: "var(--line)" }}
      >
        <div
          className={`hidden md:grid gap-3 px-5 py-2.5 border-b bg-[var(--bg-soft)] ${GRID_COLS}`}
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex items-center">
            <input
              ref={headerCheckRef}
              type="checkbox"
              checked={allVisibleSelected}
              disabled={visible.length === 0}
              onChange={toggleSelectAll}
              aria-label="Select all members"
              className="h-4 w-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
              style={{ accentColor: "var(--brand)" }}
            />
          </div>
          {["Member", "Email", "Enrolled", "Course progress", "Quizzes", "Quiz avg", "Cert", "Status", "Actions"].map((c) => (
            <span key={c} className="text-[11px] font-semibold uppercase tracking-[0.08em]" style={{ color: "var(--body)" }}>
              {c}
            </span>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="px-5 py-14 text-center" style={{ color: "var(--body)" }}>
            <p className="font-display text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
              {members.length === 0 ? "No members yet" : "No matches"}
            </p>
            <p className="text-[13px] mt-1">
              {members.length === 0
                ? "Nobody has enrolled in this course yet."
                : "Try a different search or filter."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {paged.map((m, idx) => {
              return (
                <div
                  key={m.id}
                  onClick={() => openMember(m.userId)}
                  className={`flex flex-col md:grid gap-1.5 md:gap-3 md:items-center px-5 py-3 transition-colors duration-150 hover:bg-[var(--bg-soft)] cursor-pointer ${
                    idx > 0 ? "border-t" : ""
                  } ${GRID_COLS}`}
                  style={{ borderColor: "var(--line)" }}
                  title={`View ${m.name}'s progress`}
                >
                  <div
                    className="hidden md:flex items-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(m.userId)}
                      onChange={() => toggleSelect(m.userId)}
                      aria-label={`Select ${m.name}`}
                      className="h-4 w-4 cursor-pointer"
                      style={{ accentColor: "var(--brand)" }}
                    />
                  </div>

                  {/* Name */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="md:hidden flex items-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(m.userId)}
                        onChange={() => toggleSelect(m.userId)}
                        aria-label={`Select ${m.name}`}
                        className="h-4 w-4 cursor-pointer"
                        style={{ accentColor: "var(--brand)" }}
                      />
                    </span>
                    <Avatar name={m.name} src={m.avatar} size={32} />
                    <div className="min-w-0">
                      <span className="text-[14px] font-semibold truncate block" style={{ color: "var(--ink)" }}>
                        {m.name}
                      </span>
                      {m.subscription === "paid" && (
                        <span
                          className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em]"
                          style={{ color: "#B7791F" }}
                        >
                          Paid member
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="hidden md:block text-[12.5px] truncate" style={{ color: "var(--body)" }}>
                    {m.email}
                  </span>
                  <span className="hidden md:block text-[12.5px]" style={{ color: "var(--body)" }}>
                    {new Date(m.enrolledAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>

                  {/* Course progress (lessons) */}
                  <div className="hidden md:flex items-center gap-2">
                    <div className="flex-1 h-[6px] rounded-full overflow-hidden" style={{ background: "var(--line)" }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(0, m.lessonProgress))}%`,
                          background: m.lessonProgress >= 100
                            ? "linear-gradient(90deg,#10B981,#34D399)"
                            : "linear-gradient(90deg,#6E4CFF,#8B5CF6)",
                        }}
                      />
                    </div>
                    <span className="font-mono text-[11.5px] tabular-nums shrink-0" style={{ color: "var(--body)" }}>
                      {m.lessonsCompleted}/{m.totalLessons}
                    </span>
                  </div>

                  {/* Quizzes completed */}
                  <span className="hidden md:block font-mono text-[12px] tabular-nums" style={{ color: "var(--body)" }}>
                    {m.quizAvg || m.completedQuizzes || m.totalQuizzes ? (
                      <span style={{ color: m.eligibleForCertificate ? "#059669" : "var(--body)" }}>
                        {m.completedQuizzes}/{m.totalQuizzes}
                      </span>
                    ) : (
                      "—"
                    )}
                  </span>

                  {/* Quiz avg */}
                  <span className="hidden md:block font-mono text-[12px] tabular-nums" style={{ color: "var(--body)" }}>
                    {m.quizAvg}%
                  </span>

                  {/* Cert download */}
                  <div className="hidden md:flex items-center">
                    <button
                      type="button"
                      disabled={certBusy || !m.eligibleForCertificate}
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadMemberCertificate(m);
                      }}
                      title={
                        m.eligibleForCertificate
                          ? `Download ${m.name}'s certificate as PDF`
                          : `Certificate locked — ${m.name} has not completed all quizzes at 60%+`
                      }
                      className="inline-flex h-8 items-center justify-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
                      style={
                        m.eligibleForCertificate
                          ? { background: "var(--brand)", color: "#fff", borderColor: "transparent", boxShadow: "0 1px 2px rgba(15,169,104,0.25)" }
                          : { background: "var(--bg-soft)", color: "var(--body)", borderColor: "var(--line)" }
                      }
                    >
                      {m.eligibleForCertificate ? (
                        certBusy ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Download size={13} />
                        )
                      ) : (
                        <Lock size={13} />
                      )}
                      <span>{m.eligibleForCertificate ? "PDF" : "Locked"}</span>
                    </button>
                  </div>

                  {/* Status */}
                  <div className="hidden md:flex items-center gap-1.5">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-[4px] text-[10.5px] font-semibold"
                      style={
                        m.status === "active"
                          ? { background: "rgba(16,185,129,0.12)", color: "#059669" }
                          : { background: "#FDF1F0", color: "#C0392B" }
                      }
                    >
                      {m.status === "active" ? "Active" : "Expired"}
                    </span>
                    {m.completed && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-[4px] text-[10.5px] font-semibold"
                        style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
                        title="Course completed"
                      >
                        <CheckCircle2 size={11} />
                        Done
                      </span>
                    )}
                    {m.certificateIssued && (
                      <span title="Certificate issued">
                        <Award size={13} style={{ color: "#F59E0B" }} />
                      </span>
                    )}
                    {m.certificateDownloadCount > 0 && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-[4px] text-[10.5px] font-semibold"
                        style={{ background: "rgba(2,132,199,0.12)", color: "#0284C7" }}
                        title={
                          m.certificateDownloadedAt
                            ? `Downloaded ${new Date(m.certificateDownloadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${m.certificateDownloadCount} time${m.certificateDownloadCount === 1 ? "" : "s"}`
                            : undefined
                        }
                      >
                        <Download size={10} />
                        {m.certificateDownloadCount}
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div
                    className="hidden md:flex items-center justify-end gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEmailFor(m)}
                      aria-label={`Email ${m.name}`}
                      title="Send email"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors duration-150 hover:text-[var(--brand)]"
                      style={{ borderColor: "var(--line)", color: "var(--body)" }}
                    >
                      <Mail size={14} />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => removeMember(m)}
                        disabled={removingMember !== null}
                        aria-label={`Remove ${m.name}`}
                        title="Remove access"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors duration-150 hover:text-[#C0392B] hover:border-[#C0392B] disabled:opacity-50 disabled:pointer-events-none"
                        style={{ borderColor: "var(--line)", color: "var(--body)" }}
                      >
                        {removingMember === m.userId ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Mobile meta */}
                  <div className="md:hidden flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[11.5px] truncate" style={{ color: "var(--body)" }}>
                      {m.email}
                    </span>
                    <span className="text-[11.5px]" style={{ color: "var(--body)" }}>
                      Enrolled {new Date(m.enrolledAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                    <span className="text-[11.5px]" style={{ color: "var(--body)" }}>
                      {m.lessonsCompleted}/{m.totalLessons} lessons
                    </span>
                    <span className="text-[11.5px]" style={{ color: "var(--body)" }}>
                      {m.completedQuizzes}/{m.totalQuizzes} quizzes
                    </span>
                    <span className="text-[11.5px]" style={{ color: "var(--body)" }}>
                      Quiz avg {m.quizAvg}%
                    </span>
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-[3px] text-[10px] font-semibold"
                      style={
                        m.status === "active"
                          ? { background: "rgba(16,185,129,0.12)", color: "#059669" }
                          : { background: "#FDF1F0", color: "#C0392B" }
                      }
                    >
                      {m.status === "active" ? "Active" : "Expired"}
                    </span>
                    <button
                      type="button"
                      disabled={certBusy || !m.eligibleForCertificate}
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadMemberCertificate(m);
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[10px] font-semibold transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
                      style={
                        m.eligibleForCertificate
                          ? { background: "var(--brand)", color: "#fff" }
                          : { background: "var(--bg-soft)", color: "var(--body)" }
                      }
                    >
                      {m.eligibleForCertificate ? (
                        certBusy ? (
                          <Loader2 size={10} className="animate-spin" />
                        ) : (
                          <Download size={10} />
                        )
                      ) : (
                        <Lock size={10} />
                      )}
                      {m.eligibleForCertificate ? "Cert PDF" : "Cert locked"}
                    </button>
                    {m.completed && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[10px] font-semibold"
                        style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
                      >
                        <CheckCircle2 size={10} />
                        Completed
                      </span>
                    )}
                    <span className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEmailFor(m)}
                        aria-label={`Email ${m.name}`}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[10px] font-semibold"
                        style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
                      >
                        <Mail size={10} />
                        Email
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => removeMember(m)}
                          disabled={removingMember !== null}
                          aria-label={`Remove ${m.name}`}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[10px] font-semibold disabled:opacity-50"
                          style={{ background: "#FDF1F0", color: "#C0392B" }}
                        >
                          {removingMember === m.userId ? (
                            <Loader2 size={10} className="animate-spin" />
                          ) : (
                            <Trash2 size={10} />
                          )}
                          Remove
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {visible.length > 0 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <p className="text-[12.5px]" style={{ color: "var(--body)" }}>
              Showing {from}–{to} of {visible.length}
            </p>
            <select
              value={perPage}
              onChange={(e) => setPerPage(Number(e.target.value))}
              className={selectClass + " !py-[6px] text-[12px]"}
              style={{ borderColor: "var(--line)", color: "var(--ink)" }}
              aria-label="Rows per page"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(safePage - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors duration-150 hover:bg-[var(--bg-soft)] disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ borderColor: "var(--line)", color: "var(--ink)" }}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>

            {pageNumbers(safePage, totalPages).map((p, i) =>
              p === "…" ? (
                <span key={`gap-${i}`} className="px-1 text-[12px]" style={{ color: "var(--body)" }}>
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className="h-8 min-w-[32px] px-1.5 rounded-lg text-[12.5px] font-semibold transition-colors duration-150"
                  style={
                    p === safePage
                      ? { background: "var(--brand)", color: "#fff" }
                      : { color: "var(--body)" }
                  }
                >
                  {p}
                </button>
              )
            )}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(safePage + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors duration-150 hover:bg-[var(--bg-soft)] disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ borderColor: "var(--line)", color: "var(--ink)" }}
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {detailOpen && (
        <MemberDetailPanel
          detail={detail}
          loading={detailLoading}
          onClose={() => setDetailOpen(false)}
        />
      )}

      {emailRecipients && (
        <BulkEmailModal
          recipients={emailRecipients}
          onClose={() => setEmailRecipients(null)}
          onSent={() => setEmailRecipients(null)}
        />
      )}

      <CertificatePreviewModal
        open={certPreviewOpen}
        onClose={() => setCertPreviewOpen(false)}
        template={template}
        courseTitle={course?.title ?? courseSlug}
      />

      {/* Off-screen fixed-width certificate used only for PDF capture when an
          admin/moderator downloads a member's certificate. */}
      {certCapture && (
        <div
          ref={certCaptureRef}
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            left: -9999,
            top: 0,
            width: template ? CERT_TEMPLATE_WIDTH : CERT_CAPTURE_WIDTH,
          }}
        >
          {template && certCapture.templateData ? (
            <CertificateTemplateView
              template={template}
              data={certCapture.templateData}
              fit={false}
            />
          ) : (
            <CertificateFace
              unlocked
              issuedCertId={certCapture.certId}
              name={certCapture.userName}
              courseTitle={certCapture.courseTitle}
              dateLabel={certCapture.dateLabel}
              qrSrc={certCapture.qrSrc}
              grade={certCapture.grade}
            />
          )}
        </div>
      )}
    </div>
  );
}
