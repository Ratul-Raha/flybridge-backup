"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Quote } from "lucide-react";
import type { PlatformReviewStats } from "@/lib/platform-reviews";
import { AppReviews } from "./app-reviews";
import { ReviewComposer } from "./review-composer";
import { ReviewLightbox, type LightboxImage } from "./review-lightbox";
import { ReviewsTicker } from "./reviews-ticker";
import { SocialReviews } from "./social-reviews";
import { Stars } from "./stars";
import { cleanText, type WallReview } from "./types";

type ReviewsExperienceProps = {
  appReviews: WallReview[];
  socialReviews: WallReview[];
  stats: PlatformReviewStats;
  page: number;
  pages: number;
  total: number;
  rating: number | null;
  error: boolean;
};

function Dot() {
  return <span aria-hidden="true" className="h-1 w-1 rounded-full bg-line" />;
}

function HeroQuote({
  review,
  index,
  total,
  onPrev,
  onNext,
  onOpen,
}: {
  review: WallReview;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="relative border-t pt-7 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0" style={{ borderColor: "var(--line)" }}>
      <Quote
        className="h-8 w-8"
        style={{ color: "var(--brand-2)" }}
        strokeWidth={1.4}
        aria-hidden="true"
      />

      <div aria-live="polite">
        <blockquote className="mt-4 line-clamp-6 text-balance font-display text-[clamp(22px,2.8vw,34px)] font-medium leading-[1.3] tracking-[-0.02em] text-ink">
          {cleanText(review.text)}
        </blockquote>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        {review.rating ? <Stars value={review.rating} size={14} /> : null}
        <span className="text-[13px] font-semibold text-ink">{review.name}</span>
        <span className="font-mono text-[10px] text-body">
          {review.source === "app" ? "App review" : "Facebook"}
          {review.date ? ` · ${review.date}` : ""}
        </span>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous featured review"
          className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:border-ink"
          style={{ borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="font-mono text-[10px] text-body">
          {index + 1} / {total}
        </span>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next featured review"
          className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:border-ink"
          style={{ borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onOpen(review.id)}
          className="ml-auto inline-flex items-center gap-1 rounded text-[12px] font-semibold text-[var(--brand-deep)] hover:underline"
        >
          Read the full review
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ReviewsExperience({
  appReviews,
  socialReviews,
  stats,
  page,
  pages,
  total,
  rating,
  error,
}: ReviewsExperienceProps) {
  const allReviews = useMemo(() => [...appReviews, ...socialReviews], [appReviews, socialReviews]);
  const featuredPool = useMemo(
    () => allReviews.filter((review) => cleanText(review.text).length > 0),
    [allReviews]
  );
  const tickerReviews = useMemo(
    () =>
      allReviews.filter((review) => {
        const text = cleanText(review.text);
        return text.length > 0;
      }),
    [allReviews]
  );

  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [socialVisible, setSocialVisible] = useState(4);
  const [highlight, setHighlight] = useState<{ id: string; key: number } | null>(null);
  const [lightbox, setLightbox] = useState<LightboxImage | null>(null);

  const featured = featuredPool.length > 0 ? featuredPool[featuredIndex % featuredPool.length] : null;

  const openReview = useCallback(
    (id: string) => {
      const socialIndex = socialReviews.findIndex((review) => review.id === id);
      if (socialIndex >= socialVisible) setSocialVisible(socialIndex + 1);
      setHighlight({ id, key: Date.now() });
    },
    [socialReviews, socialVisible]
  );

  useEffect(() => {
    if (!highlight) return;

    let element: HTMLElement | null = null;
    let removeTimer: number | undefined;
    const frame = window.requestAnimationFrame(() => {
      element = document.getElementById(highlight.id);
      if (!element) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      element.classList.add("review-flash");
      removeTimer = window.setTimeout(() => element?.classList.remove("review-flash"), 2200);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (removeTimer) window.clearTimeout(removeTimer);
      element?.classList.remove("review-flash");
    };
  }, [highlight]);

  const closeLightbox = useCallback(() => setLightbox(null), []);
  const openImage = useCallback((src: string, alt: string) => setLightbox({ src, alt }), []);

  return (
    <main className="overflow-x-clip">
      <div className="pt-[75px] sm:pt-[78px]">
        {tickerReviews.length > 0 ? (
          <ReviewsTicker reviews={tickerReviews} onOpen={openReview} />
        ) : null}
      </div>

      <section className="px-[clamp(20px,4.5vw,56px)]">
        <div className="mx-auto max-w-[1320px]">
          <div className="grid gap-10 py-12 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:gap-16 lg:py-16">
            <div>
              <h1 className="font-display text-[clamp(46px,8.5vw,104px)] font-semibold leading-[0.9] tracking-[-0.055em] text-ink">
                The wall of{" "}
                <br />
                <span style={{ color: "var(--brand-deep)" }}>voices.</span>
              </h1>

              <p className="mt-6 max-w-[420px] text-[15px] leading-[1.75] text-body">
                Real learners, in their own words — app ratings and years of Facebook comments
                from the community that started it all.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-body">
                {!error && stats.total > 0 ? (
                  <>
                    <Stars value={stats.average} size={13} />
                    <span className="font-semibold text-ink">{stats.average.toFixed(1)} average</span>
                    <Dot />
                  </>
                ) : null}
                <span>
                  {error
                    ? "App reviews unavailable"
                    : `${stats.total} app review${stats.total === 1 ? "" : "s"}`}
                </span>
                <Dot />
                <span>
                  {socialReviews.length} community voice{socialReviews.length === 1 ? "" : "s"}
                </span>
              </div>

              <Link
                href="#write-review"
                className="mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[13.5px] font-semibold text-white transition-transform duration-200 hover:-translate-y-0.5"
                style={{ background: "var(--brand-deep)" }}
              >
                Write a review
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {featured ? (
              <HeroQuote
                review={featured}
                index={featuredIndex % featuredPool.length}
                total={featuredPool.length}
                onPrev={() =>
                  setFeaturedIndex((current) => (current - 1 + featuredPool.length) % featuredPool.length)
                }
                onNext={() => setFeaturedIndex((current) => (current + 1) % featuredPool.length)}
                onOpen={openReview}
              />
            ) : (
              <div className="border-t pt-7 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0" style={{ borderColor: "var(--line)" }}>
                <Quote className="h-8 w-8" style={{ color: "var(--brand-2)" }} strokeWidth={1.4} aria-hidden="true" />
                <p className="mt-4 font-display text-[clamp(22px,2.8vw,32px)] font-medium leading-[1.35] text-ink">
                  Be the first voice on the wall.
                </p>
                <p className="mt-3 text-[13.5px] leading-relaxed text-body">
                  A rating and a sentence is enough to help the next learner.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <AppReviews
        reviews={appReviews}
        stats={stats}
        page={page}
        pages={pages}
        total={total}
        rating={rating}
        error={error}
      />

      <SocialReviews
        reviews={socialReviews}
        visibleCount={socialVisible}
        onShowMore={() => setSocialVisible((current) => Math.min(socialReviews.length, current + 4))}
        onOpenImage={openImage}
      />

      <ReviewComposer />

      <section className="px-[clamp(20px,4.5vw,56px)] pb-16">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-5 border-t pt-6" style={{ borderColor: "var(--line)" }}>
          <p className="max-w-[560px] text-[12.5px] leading-relaxed text-body">
            Reviews are moderated for spam and privacy only. Names are shown exactly as submitted,
            and contact details are never published.
          </p>
          <Link
            href="/reviews/new"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink hover:underline"
          >
            Open the shareable review form
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <ReviewLightbox image={lightbox} onClose={closeLightbox} />
    </main>
  );
}
