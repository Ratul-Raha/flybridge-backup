import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Quote, Star } from "lucide-react";
import { Nav } from "@/components/nav";
import { ReviewComposer } from "@/components/reviews/review-composer";
import { ReviewsTicker } from "@/components/reviews/reviews-ticker";
import { ReviewsWall, type WallReview } from "@/components/reviews/reviews-wall";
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
    "An unfiltered archive of learner voices — FlyBridge app ratings and community reviews, in their own words.",
};

const PAGE_SIZE = 9;

const EMPTY_STATS: PlatformReviewStats = {
  average: 0,
  total: 0,
  distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function Distribution({ stats }: { stats: PlatformReviewStats }) {
  return (
    <div className="space-y-2.5">
      {[5, 4, 3, 2, 1].map((rating) => {
        const count = stats.distribution[rating] ?? 0;
        const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
        return (
          <div key={rating} className="flex items-center gap-3">
            <span
              className="flex w-8 items-center gap-1 font-mono text-[10.5px] font-semibold"
              style={{ color: "var(--body)" }}
            >
              {rating}
              <Star className="h-2.5 w-2.5" style={{ color: "#F59E0B", fill: "#F59E0B" }} strokeWidth={0} />
            </span>
            <span className="relative h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--bg-soft)" }}>
              <span
                className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, background: "var(--brand)" }}
              />
            </span>
            <span className="w-8 text-right font-mono text-[10px] tabular-nums" style={{ color: "var(--body)" }}>
              {pct}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StatCell({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="p-6 sm:p-7">
      <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--body)" }}>
        {label}
      </div>
      <div className="mt-3 flex items-end gap-1.5">
        <span
          className="font-display text-[clamp(34px,4vw,50px)] font-semibold leading-none tracking-[-0.045em]"
          style={{ color: "var(--ink)" }}
        >
          {value}
        </span>
        {sub ? (
          <span className="mb-1 font-mono text-[11px]" style={{ color: "var(--body)" }}>
            {sub}
          </span>
        ) : null}
      </div>
    </div>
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

  const appWall: WallReview[] = reviews.map((review) => ({
    id: `app-${review.id}`,
    name: review.name,
    text: review.text,
    source: "app",
    rating: review.rating,
    date: formatDate(review.createdAt),
    dateTime: review.createdAt,
  }));

  const socialWall: WallReview[] = socialMediaReviews.map((review) => ({
    id: `social-${review.id}`,
    name: review.name,
    text: review.text,
    source: "facebook",
    rating: null,
    date: review.date,
    dateTime: review.dateTime,
  }));

  const wallReviews = [...appWall, ...socialWall];
  const fiveStarPct =
    stats.total > 0 ? Math.round(((stats.distribution[5] ?? 0) / stats.total) * 100) : 0;
  const archiveQuotes = [...socialMediaReviews]
    .sort((a, b) => b.text.length - a.text.length)
    .slice(0, 3);
  const tickerReviews = wallReviews.map((review) => ({
    id: review.id,
    text: review.text,
    name: review.name,
    source: review.source,
    rating: review.rating,
  }));

  return (
    <>
      <Nav />
      <main className="overflow-x-clip">
        <div className="pt-[70px]">
          <ReviewsTicker reviews={tickerReviews} />
        </div>

        <section className="px-[clamp(20px,4.5vw,56px)]">
          <div className="mx-auto max-w-[1320px]">
            <div
              className="flex items-center justify-between border-b py-4 font-mono text-[10px] font-semibold uppercase tracking-[0.22em]"
              style={{ borderColor: "var(--line)", color: "var(--body)" }}
            >
              <span>Community archive</span>
              <span className="hidden sm:inline">Rated by learners, not algorithms</span>
              <span>Est. 2021</span>
            </div>

            <div
              className="grid gap-10 border-b py-12 lg:grid-cols-[1.5fr_0.5fr] lg:items-end lg:py-16"
              style={{ borderColor: "var(--line)" }}
            >
              <h1
                className="font-display font-semibold leading-[0.84] tracking-[-0.06em]"
                style={{ fontSize: "clamp(52px,10vw,132px)", color: "var(--ink)" }}
              >
                Unfiltered.
                <br />
                <span style={{ color: "var(--brand-2)" }}>In their words.</span>
              </h1>

              <div className="lg:pb-2 lg:text-right">
                <div className="flex items-end gap-2 lg:justify-end">
                  <span
                    className="font-display font-semibold leading-[0.8] tracking-[-0.05em]"
                    style={{ fontSize: "clamp(64px,9vw,120px)", color: "var(--ink)" }}
                  >
                    {stats.average > 0 ? stats.average.toFixed(1) : "New"}
                  </span>
                  {stats.average > 0 ? (
                    <span className="mb-2 font-mono text-[13px]" style={{ color: "var(--body)" }}>
                      / 5
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 flex items-center gap-2 lg:justify-end">
                  <span className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((index) => {
                      const filled = index <= Math.round(stats.average);
                      return (
                        <Star
                          key={index}
                          className="h-3.5 w-3.5"
                          style={{
                            color: filled ? "#F59E0B" : "#E2E6EF",
                            fill: filled ? "#F59E0B" : "transparent",
                          }}
                          strokeWidth={1.5}
                        />
                      );
                    })}
                  </span>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.14em]" style={{ color: "var(--body)" }}>
                    {stats.total} app review{stats.total === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b lg:grid-cols-4" style={{ borderColor: "var(--line)" }}>
              <div className="border-b border-r lg:border-b-0" style={{ borderColor: "var(--line)" }}>
                <StatCell label="Average rating" value={stats.average > 0 ? stats.average.toFixed(1) : "—"} sub="/ 5" />
              </div>
              <div className="border-b lg:border-r lg:border-b-0" style={{ borderColor: "var(--line)" }}>
                <StatCell label="App reviews" value={String(stats.total)} />
              </div>
              <div className="border-r" style={{ borderColor: "var(--line)" }}>
                <StatCell label="Community voices" value={String(socialMediaReviews.length)} />
              </div>
              <div>
                <StatCell label="5-star share" value={stats.total > 0 ? `${fiveStarPct}%` : "—"} />
              </div>
            </div>

            <div
              className="grid gap-8 border-b py-9 lg:grid-cols-[1.1fr_0.9fr] lg:items-start"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="max-w-[560px]">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--brand-2)" }}>
                  01 — Why this exists
                </div>
                <p className="mt-3 text-[15px] leading-[1.75]" style={{ color: "var(--body)" }}>
                  We publish what learners actually write — direct app ratings alongside years of
                  Facebook comments from the community that started it all. No cherry-picking, no
                  paid placements. Just the honest record.
                </p>
              </div>
              <div className="max-w-[440px] lg:justify-self-end lg:w-full">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--body)" }}>
                  Rating spread
                </div>
                <div className="mt-4">
                  <Distribution stats={stats} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="reviews-wall" className="scroll-mt-20 px-[clamp(20px,4.5vw,56px)] py-12">
          <div className="mx-auto max-w-[1320px]">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--brand-2)" }}>
                  02 — The wall
                </div>
                <h2
                  className="mt-2 font-display font-semibold leading-[1.02] tracking-[-0.035em]"
                  style={{ fontSize: "clamp(26px,3.6vw,42px)", color: "var(--ink)" }}
                >
                  Every voice, one place.
                </h2>
              </div>
              <p className="max-w-[320px] text-[13.5px] leading-relaxed" style={{ color: "var(--body)" }}>
                Filter by source, search for a name, or sort by the highest ratings. New app reviews
                appear here after a quick check.
              </p>
            </div>

            <ReviewsWall reviews={wallReviews} page={page} pages={pages} />
          </div>
        </section>

        <section
          id="write-review"
          className="scroll-mt-20 border-y px-[clamp(20px,4.5vw,56px)] py-14"
          style={{ background: "var(--bg-soft)", borderColor: "var(--line)" }}
        >
          <div className="mx-auto max-w-[1320px]">
            <ReviewComposer />
          </div>
        </section>

        <section className="px-[clamp(20px,4.5vw,56px)] py-14">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--brand-2)" }}>
                  04 — Archive, 2021
                </div>
                <h2
                  className="mt-2 font-display font-semibold leading-[1.02] tracking-[-0.035em]"
                  style={{ fontSize: "clamp(26px,3.6vw,42px)", color: "var(--ink)" }}
                >
                  Where it started.
                </h2>
              </div>
              <Link
                href="#reviews-wall"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: "var(--ink)" }}
              >
                See all voices
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {archiveQuotes.map((review) => (
                <figure
                  key={review.id}
                  className="flex flex-col rounded-3xl border p-6 transition-shadow duration-200 hover:shadow-[0_24px_50px_-30px_rgba(16,24,40,0.3)]"
                  style={{ borderColor: "var(--line)", background: "#fff" }}
                >
                  <Quote className="h-6 w-6" style={{ color: "var(--brand-2)" }} strokeWidth={1.5} />
                  <blockquote className="mt-4 line-clamp-6 flex-1 text-[15px] leading-[1.7]" style={{ color: "#263448" }}>
                    {review.text}
                  </blockquote>
                  <figcaption
                    className="mt-5 flex items-center justify-between gap-3 border-t pt-4 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]"
                    style={{ borderColor: "var(--line)", color: "var(--body)" }}
                  >
                    <span className="truncate">{review.name}</span>
                    <span style={{ color: "#1877F2" }}>Facebook</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="px-[clamp(20px,4.5vw,56px)] pb-16">
          <div
            className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-6 border-t pt-8"
            style={{ borderColor: "var(--line)" }}
          >
            <p className="max-w-[520px] text-[13px] leading-relaxed" style={{ color: "var(--body)" }}>
              Reviews are moderated for spam and privacy only. Names are shown exactly as submitted,
              and contact details are never published.
            </p>
            <Link
              href="/reviews/new"
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white transition-transform duration-200 hover:-translate-y-0.5"
              style={{ background: "var(--ink)" }}
            >
              Open the shareable form
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
