import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, MessageSquareQuote, Quote, ThumbsUp } from "lucide-react";
import { Nav } from "@/components/nav";
import { ReviewForm } from "@/components/reviews/review-form";
import { Stars } from "@/components/reviews/stars";
import { socialMediaReviews } from "@/lib/social-reviews";
import {
  getPlatformReviewStats,
  getPlatformReviews,
  type PlatformReviewItem,
  type PlatformReviewStats,
} from "@/lib/platform-reviews";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reviews | FlyBridge Education Group",
  description:
    "Read what learners say about FlyBridge — app reviews plus social media feedback from our community. Share your own experience in under a minute.",
};

const PAGE_SIZE = 9;

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,#10B981,#067A4F)",
  "linear-gradient(135deg,#2563EB,#1E40AF)",
  "linear-gradient(135deg,#8B6BF0,#5B3FD6)",
  "linear-gradient(135deg,#F59E0B,#D97706)",
  "linear-gradient(135deg,#EF6C7D,#D9415C)",
  "linear-gradient(135deg,#0EA5E9,#0369A1)",
];

const EMPTY_STATS: PlatformReviewStats = {
  average: 0,
  total: 0,
  distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

function initialsOf(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((word) => word[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "FB"
  );
}

function gradientFor(name: string) {
  const index =
    [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0) % AVATAR_GRADIENTS.length;
  return AVATAR_GRADIENTS[index];
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function RatingSummary({ stats }: { stats: PlatformReviewStats }) {
  return (
    <div
      className="rounded-2xl p-6 sm:p-7"
      style={{
        border: "1px solid var(--line)",
        background: "linear-gradient(180deg,#fff 0%,#FBFDFC 100%)",
        boxShadow: "0 1px 2px rgba(16,24,40,0.04), 0 10px 28px -16px rgba(16,24,40,0.12)",
      }}
    >
      <div className="flex items-end gap-2">
        <span
          className="font-display font-semibold tracking-[-0.02em] leading-none text-[48px]"
          style={{ color: "var(--ink)" }}
        >
          {stats.average.toFixed(1)}
        </span>
        <span className="text-[13px] font-medium pb-1.5" style={{ color: "var(--body)" }}>
          out of 5
        </span>
      </div>
      <div className="mt-3">
        <Stars value={stats.average} size={17} />
      </div>
      <p className="text-[12.5px] mt-2" style={{ color: "var(--body)" }}>
        Based on {stats.total} app review{stats.total === 1 ? "" : "s"}
      </p>

      <div className="my-6 h-px" style={{ background: "var(--line)" }} />

      <div className="space-y-2.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = stats.distribution[star] ?? 0;
          const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
          return (
            <div key={star} className="flex items-center gap-2.5">
              <span
                className="text-[12px] font-semibold w-4 text-right tabular-nums"
                style={{ color: "var(--ink)" }}
              >
                {star}
              </span>
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="#F59E0B">
                <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.7 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9L12 2.5z" />
              </svg>
              <div className="flex-1 h-[7px] rounded-full overflow-hidden" style={{ background: "#EEF1F6" }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    background: "linear-gradient(90deg,#FBBF24,#F59E0B)",
                  }}
                />
              </div>
              <span className="text-[12px] w-5 text-right tabular-nums" style={{ color: "var(--body)" }}>
                {count}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PlatformReviewCard({ review }: { review: PlatformReviewItem }) {
  const initials = initialsOf(review.name);

  return (
    <article
      className="rounded-2xl p-5 sm:p-6 transition-shadow duration-200 hover:shadow-[0_18px_40px_-22px_rgba(16,24,40,0.22)]"
      style={{
        border: "1px solid var(--line)",
        background: "#fff",
        boxShadow: "0 1px 2px rgba(16,24,40,0.04), 0 10px 28px -16px rgba(16,24,40,0.12)",
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="w-[44px] h-[44px] rounded-full flex items-center justify-center text-[14px] font-semibold text-white shrink-0"
          style={{
            background: gradientFor(review.name),
            boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.25)",
          }}
        >
          {initials}
        </span>
        <div className="flex-1 min-w-0 pt-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14.5px] font-semibold leading-tight" style={{ color: "var(--ink)" }}>
              {review.name}
            </span>
            <span
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-[3px] rounded-full"
              style={{ background: "var(--brand-soft)", color: "var(--brand-2)" }}
            >
              App review
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <Stars value={review.rating} size={13} />
            <span className="text-[11.5px]" style={{ color: "var(--body)" }}>
              {formatDate(review.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {review.text ? (
        <p className="mt-4 text-[14px] leading-[1.7] whitespace-pre-line" style={{ color: "var(--body)" }}>
          {review.text}
        </p>
      ) : null}
    </article>
  );
}

function SocialReviewCard({ review }: { review: (typeof socialMediaReviews)[number] }) {
  return (
    <article
      className="inline-block w-full break-inside-avoid mb-4 rounded-2xl p-5 transition-shadow duration-200 hover:shadow-[0_18px_40px_-22px_rgba(16,24,40,0.22)]"
      style={{
        border: "1px solid var(--line)",
        background: "#fff",
        boxShadow: "0 1px 2px rgba(16,24,40,0.04), 0 10px 28px -16px rgba(16,24,40,0.12)",
      }}
    >
      <header className="flex items-start gap-3">
        <span
          className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-[15px] font-semibold shrink-0"
          style={{ background: "#E3EDF9", color: "#254F86" }}
        >
          {Array.from(review.name.trim())[0] || "F"}
        </span>
        <div className="flex-1 min-w-0">
          <strong className="block text-[13px] font-bold leading-tight" style={{ color: "var(--ink)" }}>
            {review.name}
          </strong>
          <span className="block text-[10.5px] mt-0.5" style={{ color: "var(--body)" }}>
            Facebook page / book feedback
          </span>
          <time className="block text-[10px] mt-1" style={{ color: "var(--body)" }} dateTime={review.dateTime}>
            {review.date} · Facebook
          </time>
        </div>
        <span
          className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[16px] font-bold shrink-0"
          style={{ background: "#1877F2", fontFamily: "Arial, sans-serif" }}
          aria-label="Facebook"
        >
          f
        </span>
      </header>

      <p className="mt-4 text-[13px] leading-[1.75] whitespace-pre-line" style={{ color: "#263448" }}>
        {review.text}
      </p>

      <footer
        className="mt-4 pt-3 flex items-center justify-between gap-2 text-[10px]"
        style={{ borderTop: "1px solid #EDF0F3", color: "var(--body)" }}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: "#466181" }}>
          <ThumbsUp className="w-3.5 h-3.5" style={{ color: "#1877F2" }} />
          Facebook comment
        </span>
        <span>Page / book</span>
      </footer>
    </article>
  );
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const parsedPage = Number.parseInt(searchParams?.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  let stats = EMPTY_STATS;
  let reviews: PlatformReviewItem[] = [];
  let pages = 1;

  try {
    const [statsResult, list] = await Promise.all([
      getPlatformReviewStats(),
      getPlatformReviews(page, PAGE_SIZE),
    ]);
    stats = statsResult;
    reviews = list.reviews;
    pages = Math.max(1, list.pages);
  } catch (error) {
    console.error("reviews page load error", error);
  }

  return (
    <>
      <Nav />
      <main>
        <section
          className="pt-[150px] pb-[70px] px-[clamp(20px,4.5vw,56px)] relative overflow-hidden"
          style={{
            backgroundImage:
              "radial-gradient(720px 440px at 90% 6%, rgba(15,169,104,0.09), transparent 62%), radial-gradient(620px 400px at 4% 92%, rgba(47,95,224,0.06), transparent 62%), radial-gradient(rgba(18,32,67,0.05) 1px, transparent 1px)",
            backgroundSize: "auto, auto, 22px 22px",
          }}
        >
          <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-[50px] items-center">
            <div className="max-w-[640px]">
              <div
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full font-mono text-[11.5px] font-medium tracking-[0.4px] mb-6"
                style={{ background: "var(--brand-soft)", color: "var(--brand-2)" }}
              >
                <span className="w-[6px] h-[6px] rounded-full shrink-0" style={{ background: "var(--brand-2)" }} />
                REVIEWS
              </div>

              <h1
                className="font-display text-display-lg font-semibold leading-[1.08] tracking-[-0.02em] text-balance"
                style={{ color: "var(--ink)" }}
              >
                Loved by learners.{" "}
                <span style={{ color: "var(--brand-2)" }}>Built on your feedback.</span>
              </h1>

              <p className="mt-[22px] max-w-[520px] text-[16.5px] leading-[1.65]" style={{ color: "var(--body)" }}>
                Real words from real learners across our app and our social community. Share your
                experience and help someone take their next step with confidence.
              </p>

              <div className="flex items-center gap-4 mt-[34px] flex-wrap">
                <a
                  href="#write-review"
                  className="inline-flex items-center gap-[9px] font-medium text-[15px] text-white rounded-full px-[26px] py-[15px] transition-all duration-250 hover:translate-y-[-1px]"
                  style={{ background: "var(--brand)", boxShadow: "0 16px 28px -14px rgba(15,169,104,0.5)" }}
                >
                  Write a review
                  <svg className="w-[15px] h-[15px]" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M5 12H19M19 12L13 6M19 12L13 18"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
                <a
                  href="#social-reviews"
                  className="inline-flex items-center gap-2 font-medium text-[15px]"
                  style={{ color: "var(--ink)" }}
                >
                  Browse social reviews
                  <ChevronRight className="w-[14px] h-[14px]" />
                </a>
              </div>

              <div className="flex items-center gap-6 mt-[38px] flex-wrap">
                <div>
                  <div className="font-display font-semibold text-[26px] leading-none tracking-[-0.02em]" style={{ color: "var(--ink)" }}>
                    {stats.average > 0 ? `${stats.average.toFixed(1)}/5` : "New"}
                  </div>
                  <div className="font-mono text-[10.5px] font-medium tracking-[0.4px] uppercase mt-[6px]" style={{ color: "var(--body)" }}>
                    App rating
                  </div>
                </div>
                <span className="w-[1px] h-[38px]" style={{ background: "var(--line)" }} />
                <div>
                  <div className="font-display font-semibold text-[26px] leading-none tracking-[-0.02em]" style={{ color: "var(--ink)" }}>
                    {stats.total}
                  </div>
                  <div className="font-mono text-[10.5px] font-medium tracking-[0.4px] uppercase mt-[6px]" style={{ color: "var(--body)" }}>
                    App reviews
                  </div>
                </div>
                <span className="w-[1px] h-[38px]" style={{ background: "var(--line)" }} />
                <div>
                  <div className="font-display font-semibold text-[26px] leading-none tracking-[-0.02em]" style={{ color: "var(--ink)" }}>
                    {socialMediaReviews.length}
                  </div>
                  <div className="font-mono text-[10.5px] font-medium tracking-[0.4px] uppercase mt-[6px]" style={{ color: "var(--body)" }}>
                    Social reviews
                  </div>
                </div>
              </div>
            </div>

            <div
              className="rounded-2xl p-7 sm:p-8"
              style={{
                border: "1px solid var(--line)",
                background: "rgba(255,255,255,0.85)",
                backdropFilter: "blur(8px)",
                boxShadow: "0 24px 60px -32px rgba(18,32,67,0.28)",
              }}
            >
              <div className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.35em] mb-5" style={{ color: "var(--brand-2)" }}>
                <Quote className="w-4 h-4" />
                WHAT LEARNERS SAY
              </div>
              <div className="flex items-center gap-3">
                <span
                  className="font-display font-semibold text-[52px] leading-none tracking-[-0.02em]"
                  style={{ color: "var(--ink)" }}
                >
                  {stats.average > 0 ? stats.average.toFixed(1) : "—"}
                </span>
                <div>
                  <Stars value={stats.average} size={18} />
                  <p className="text-[12px] mt-1.5" style={{ color: "var(--body)" }}>
                    {stats.total > 0
                      ? `From ${stats.total} FlyBridge app review${stats.total === 1 ? "" : "s"}`
                      : "Be the first to review FlyBridge"}
                  </p>
                </div>
              </div>
              <p className="mt-5 text-[14px] leading-[1.7]" style={{ color: "var(--body)" }}>
                “The courses are clear, practical and built for real life. Every piece of feedback helps
                us make FlyBridge better for the next learner.”
              </p>
              <div className="mt-5 pt-4 flex items-center gap-2 text-[12px] font-medium" style={{ borderTop: "1px solid var(--line)", color: "var(--brand-2)" }}>
                <MessageSquareQuote className="w-4 h-4" />
                Your voice shapes what we build next.
              </div>
            </div>
          </div>
        </section>

        <section id="app-reviews" className="px-[clamp(20px,4.5vw,56px)] pb-[90px]">
          <div className="max-w-[1320px] mx-auto">
            <div className="flex items-end justify-between flex-wrap gap-4 mb-8">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11.5px] font-medium tracking-[0.4px] mb-4" style={{ color: "var(--brand-2)" }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--brand)" }} />
                  FLYBRIDGE APP REVIEWS
                </div>
                <h2 className="font-display font-semibold tracking-[-0.01em]" style={{ fontSize: "clamp(28px,3.4vw,38px)", color: "var(--ink)" }}>
                  What learners say about us
                </h2>
              </div>
              <p className="text-[15px] max-w-[380px] leading-relaxed" style={{ color: "var(--body)" }}>
                Reviews submitted directly on FlyBridge. No account is needed to share your experience.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
              <aside className="space-y-6 lg:sticky lg:top-24">
                <RatingSummary stats={stats} />
                <div id="write-review" className="scroll-mt-24">
                  <ReviewForm />
                </div>
              </aside>

              <div className="space-y-4">
                {reviews.length > 0 ? (
                  reviews.map((review) => <PlatformReviewCard key={review.id} review={review} />)
                ) : (
                  <div
                    className="rounded-2xl p-10 sm:p-14 text-center border border-dashed"
                    style={{ borderColor: "var(--line)", background: "rgba(250,250,248,0.6)" }}
                  >
                    <div
                      className="w-12 h-12 rounded-2xl mx-auto mb-4 flex items-center justify-center"
                      style={{ background: "var(--brand-soft)", color: "var(--brand-2)" }}
                    >
                      <MessageSquareQuote className="w-6 h-6" strokeWidth={1.75} />
                    </div>
                    <h3 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
                      No app reviews yet
                    </h3>
                    <p className="text-[13.5px] mt-1.5 max-w-[360px] mx-auto leading-relaxed" style={{ color: "var(--body)" }}>
                      Be the first to share your experience and help other learners know what to expect.
                    </p>
                  </div>
                )}

                {pages > 1 && (
                  <nav className="flex items-center justify-center gap-3 pt-4" aria-label="App reviews pages">
                    <Link
                      href={`/reviews?page=${Math.max(1, page - 1)}#app-reviews`}
                      aria-disabled={page <= 1}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors ${
                        page <= 1 ? "pointer-events-none opacity-40" : "hover:border-brand-2"
                      }`}
                      style={{ borderColor: "var(--line)", color: "var(--ink)" }}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Prev
                    </Link>
                    <span className="text-[12.5px] tabular-nums" style={{ color: "var(--body)" }}>
                      Page {page} of {pages}
                    </span>
                    <Link
                      href={`/reviews?page=${Math.min(pages, page + 1)}#app-reviews`}
                      aria-disabled={page >= pages}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors ${
                        page >= pages ? "pointer-events-none opacity-40" : "hover:border-brand-2"
                      }`}
                      style={{ borderColor: "var(--line)", color: "var(--ink)" }}
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </nav>
                )}
              </div>
            </div>
          </div>
        </section>

        <section
          id="social-reviews"
          className="px-[clamp(20px,4.5vw,56px)] pb-[100px]"
        >
          <div className="max-w-[1320px] mx-auto rounded-2xl px-[clamp(20px,4.5vw,56px)] py-[60px]" style={{ background: "var(--bg-soft)" }}>
            <div className="flex items-end justify-between flex-wrap gap-4 mb-10">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11.5px] font-medium tracking-[0.4px] mb-4" style={{ color: "var(--brand-2)" }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--brand)" }} />
                  SOCIAL MEDIA REVIEWS
                </div>
                <h2 className="font-display font-semibold tracking-[-0.01em]" style={{ fontSize: "clamp(28px,3.4vw,38px)", color: "var(--ink)" }}>
                  From our community
                </h2>
              </div>
              <p className="text-[15px] max-w-[420px] leading-relaxed" style={{ color: "var(--body)" }}>
                Feedback shared on our Facebook page and book over the years — the words that started
                it all.
              </p>
            </div>

            <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
              {socialMediaReviews.map((review) => (
                <SocialReviewCard key={review.id} review={review} />
              ))}
            </div>
          </div>
        </section>

        <section className="px-[clamp(20px,4.5vw,56px)] pb-[100px]">
          <div className="max-w-[1320px] mx-auto">
            <div
              className="rounded-2xl p-10 md:p-16 text-center relative overflow-hidden"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(135deg, #0B5E46, #0E7A55 55%, #14B57E)",
                backgroundSize: "36px 36px, 36px 36px, auto",
              }}
            >
              <div className="relative">
                <div className="font-mono text-[11px] font-medium tracking-[0.2em] uppercase mb-5" style={{ color: "rgba(255,255,255,0.75)" }}>
                  Your turn
                </div>
                <h2 className="font-display text-[clamp(28px,3.4vw,40px)] font-semibold leading-[1.15] tracking-[-0.02em] text-white text-balance mx-auto max-w-[640px]">
                  How much are you enjoying FlyBridge?
                </h2>
                <p className="text-[16.5px] leading-[1.65] mx-auto max-w-[540px] mt-4 mb-9" style={{ color: "rgba(255,255,255,0.85)" }}>
                  Share a rating and a few words. It takes less than a minute, and it helps another
                  learner take their next step.
                </p>
                <a
                  href="#write-review"
                  className="inline-flex items-center gap-[9px] font-medium text-[15px] rounded-full px-[28px] py-[14px] transition-all duration-250 hover:translate-y-[-1px]"
                  style={{ background: "#ffffff", color: "#0B5E46", boxShadow: "0 16px 28px -14px rgba(0,0,0,0.4)" }}
                >
                  Write a review
                  <svg className="w-[15px] h-[15px]" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M5 12H19M19 12L13 6M19 12L13 18"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
