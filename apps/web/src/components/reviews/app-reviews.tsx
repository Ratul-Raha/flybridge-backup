"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import type { PlatformReviewStats } from "@/lib/platform-reviews";
import { Stars } from "./stars";
import { initials, type WallReview } from "./types";

type AppReviewsProps = {
  reviews: WallReview[];
  stats: PlatformReviewStats;
  page: number;
  pages: number;
  total: number;
  rating: number | null;
  error: boolean;
};

type FilterRating = 1 | 2 | 3 | 4 | 5 | null;

const RATINGS: Array<1 | 2 | 3 | 4 | 5> = [5, 4, 3, 2, 1];

function reviewsHref(page: number, rating: number | null) {
  const params = new URLSearchParams();
  if (rating) params.set("rating", String(rating));
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/reviews${query ? `?${query}` : ""}#app-reviews`;
}

function Distribution({
  stats,
  active,
}: {
  stats: PlatformReviewStats;
  active: FilterRating;
}) {
  return (
    <div className="space-y-2">
      {RATINGS.map((rating) => {
        const count = stats.distribution[rating] ?? 0;
        const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
        return (
          <Link
            key={rating}
            href={active === rating ? reviewsHref(1, null) : reviewsHref(1, rating)}
            className="group flex w-full items-center gap-3 rounded-lg text-left"
            aria-label={`${rating} star${rating === 1 ? "" : "s"}: ${count} review${count === 1 ? "" : "s"}`}
            aria-current={active === rating ? "page" : undefined}
          >
            <span className="flex w-7 items-center gap-0.5 font-mono text-[10.5px] font-medium tabular-nums text-body">
              {rating}
              <Star className="h-2.5 w-2.5" style={{ color: "#F59E0B", fill: "#F59E0B" }} strokeWidth={0} aria-hidden="true" />
            </span>
            <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-line">
              <span
                className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300"
                style={{ width: `${pct}%`, background: "var(--brand)" }}
              />
            </span>
            <span className="w-9 text-right font-mono text-[10px] tabular-nums text-body group-hover:text-ink">
              {count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function ReviewQuote({ review, featured = false }: { review: WallReview; featured?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const text = review.text.trim();
  const clampAt = featured ? 420 : 260;
  const needsClamp = text.length > clampAt;
  const clampClass = !expanded && needsClamp ? (featured ? "line-clamp-[8]" : "line-clamp-6") : "";

  return (
    <article
      id={review.id}
      className={
        featured
          ? "scroll-mt-28 rounded-3xl bg-bg-soft p-6 sm:p-9"
          : "mb-7 break-inside-avoid border-t border-line pt-5"
      }
    >
      <div className="flex items-center justify-between gap-4">
        {review.rating ? <Stars value={review.rating} size={featured ? 16 : 13} /> : <span />}
        <span className="font-mono text-[10.5px] text-body">
          {review.date || "App review"}
        </span>
      </div>

      <blockquote
        className={`mt-4 ${clampClass} ${
          featured
            ? "text-balance font-display text-[clamp(22px,2.6vw,32px)] font-medium leading-[1.35] text-ink"
            : "text-[14.5px] leading-[1.7] text-body"
        }`}
      >
        “{text}”
      </blockquote>

      {needsClamp ? (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
          className="mt-2 inline-flex items-center gap-1 rounded text-[12px] font-semibold"
          style={{ color: "var(--brand-deep)" }}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      ) : null}

      <footer className="mt-5 flex items-center gap-3">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
          style={{ background: "var(--brand-soft)", color: "var(--brand-deep)" }}
          aria-hidden="true"
        >
          {initials(review.name)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold text-ink">{review.name}</span>
          <span className="block font-mono text-[10px] text-body">
            {review.rating ? `${review.rating} out of 5 · ` : ""}App review
          </span>
        </span>
      </footer>
    </article>
  );
}

export function AppReviews({ reviews, stats, page, pages, total, rating, error }: AppReviewsProps) {
  const activeRating: FilterRating = rating && rating >= 1 && rating <= 5 ? (rating as 1 | 2 | 3 | 4 | 5) : null;
  const featured = reviews[0];
  const rest = reviews.slice(1);
  const start = total > 0 ? (page - 1) * 9 + 1 : 0;
  const end = total > 0 ? start + reviews.length - 1 : 0;

  return (
    <section
      id="app-reviews"
      className="scroll-mt-20 px-[clamp(20px,4.5vw,56px)] py-14 sm:py-16"
      aria-labelledby="app-reviews-title"
    >
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h2
              id="app-reviews-title"
              className="font-display text-[clamp(28px,4vw,44px)] font-semibold leading-[1.05] tracking-[-0.035em] text-ink"
            >
              The app, reviewed.
            </h2>
            <p className="mt-2 max-w-[420px] text-[13.5px] leading-relaxed text-body">
              Every rating comes from a learner in the FlyBridge app. Filter by stars to read a
              particular kind of experience.
            </p>
          </div>

          <div className="flex items-center gap-3 sm:justify-end">
            <span className="font-display text-[clamp(36px,4.5vw,52px)] font-semibold leading-none tracking-[-0.04em] text-ink">
              {!error && stats.total > 0 ? stats.average.toFixed(1) : "—"}
            </span>
            <span>
              {!error && stats.total > 0 ? <Stars value={stats.average} size={16} /> : null}
              <span className="mt-1 block font-mono text-[10.5px] text-body">
                {error
                  ? "App reviews unavailable"
                  : `${stats.total} app review${stats.total === 1 ? "" : "s"}`}
              </span>
            </span>
          </div>
        </div>

        {!error ? (
          <div className="mt-7 grid gap-6 border-y border-line py-6 md:grid-cols-[minmax(0,1fr)_minmax(240px,380px)] md:items-center md:gap-12">
            <div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter app reviews by stars">
              <Link
                href={reviewsHref(1, null)}
                aria-current={activeRating === null ? "page" : undefined}
                className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors"
                style={{
                  borderColor: activeRating === null ? "var(--ink)" : "var(--line)",
                  background: activeRating === null ? "var(--ink)" : "#fff",
                  color: activeRating === null ? "#fff" : "var(--body)",
                }}
              >
                All
                <span className={activeRating === null ? "text-white/60" : "text-body"}>{stats.total}</span>
              </Link>

              {RATINGS.map((value) => {
                const active = activeRating === value;
                const count = stats.distribution[value] ?? 0;
                return (
                  <Link
                    key={value}
                    href={reviewsHref(1, value)}
                    aria-current={active ? "page" : undefined}
                    aria-label={`Show ${value}-star reviews (${count})`}
                    className="inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors"
                    style={{
                      borderColor: active ? "var(--ink)" : "var(--line)",
                      background: active ? "var(--ink)" : "#fff",
                      color: active ? "#fff" : "var(--body)",
                    }}
                  >
                    {value}
                    <Star
                      className="h-3 w-3"
                      style={{ color: "#F59E0B", fill: "#F59E0B" }}
                      strokeWidth={0}
                      aria-hidden="true"
                    />
                    <span className={active ? "text-white/60" : "text-body"}>{count}</span>
                  </Link>
                );
              })}
            </div>

              <p className="mt-3 text-[12px] leading-relaxed text-body" aria-live="polite">
                {total > 0
                  ? `Showing ${start}–${end} of ${total}${activeRating ? ` ${activeRating}-star` : ""} review${total === 1 ? "" : "s"}.`
                  : activeRating
                    ? `No ${activeRating}-star reviews yet.`
                    : "No app reviews yet."}
              </p>
            </div>

            <Distribution stats={stats} active={activeRating} />
          </div>
        ) : null}

        {error ? (
          <div className="mt-10 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
            <p className="text-[15px] font-semibold text-ink">The app reviews didn’t load.</p>
            <p className="mx-auto mt-2 max-w-[380px] text-[13.5px] leading-relaxed text-body">
              The rest of the page still works. Try reloading, or share your own experience below.
            </p>
            <Link
              href="/reviews#app-reviews"
              className="mt-5 inline-flex rounded-full px-5 py-2.5 text-[12.5px] font-semibold text-white"
              style={{ background: "var(--ink)" }}
            >
              Try again
            </Link>
          </div>
        ) : total === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-line px-6 py-14 text-center">
            <p className="text-[16px] font-semibold text-ink">
              {activeRating ? `No ${activeRating}-star reviews yet.` : "No app reviews yet."}
            </p>
            <p className="mx-auto mt-2 max-w-[380px] text-[13.5px] leading-relaxed text-body">
              {activeRating
                ? "Try another star filter — or add the review this wall is missing."
                : "Be the first learner to put a rating on the wall."}
            </p>
            <Link
              href={activeRating ? "/reviews#app-reviews" : "#write-review"}
              className="mt-5 inline-flex rounded-full px-5 py-2.5 text-[12.5px] font-semibold text-white"
              style={{ background: "var(--brand-deep)" }}
            >
              {activeRating ? "Show all reviews" : "Write a review"}
            </Link>
          </div>
        ) : (
          <>
            {featured ? <div className="mt-8">{<ReviewQuote review={featured} featured />}</div> : null}

            {rest.length > 0 ? (
              <div className="mt-8 md:columns-2 md:gap-10 xl:columns-3">
                {rest.map((review) => (
                  <ReviewQuote key={review.id} review={review} />
                ))}
              </div>
            ) : null}
          </>
        )}

        {pages > 1 ? (
          <nav className="mt-10 flex items-center justify-between border-t border-line pt-5" aria-label="App review pages">
            {page > 1 ? (
              <Link
                href={reviewsHref(page - 1, activeRating)}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] font-medium"
                style={{ borderColor: "var(--line)", color: "var(--ink)" }}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] font-medium opacity-40"
                style={{ borderColor: "var(--line)", color: "var(--ink)" }}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </span>
            )}
            <span className="font-mono text-[10.5px] text-body">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link
                href={reviewsHref(page + 1, activeRating)}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] font-medium"
                style={{ borderColor: "var(--line)", color: "var(--ink)" }}
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] font-medium opacity-40"
                style={{ borderColor: "var(--line)", color: "var(--ink)" }}
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </nav>
        ) : null}
      </div>
    </section>
  );
}
