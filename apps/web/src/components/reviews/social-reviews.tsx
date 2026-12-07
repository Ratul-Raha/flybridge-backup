"use client";

import { ArrowUpRight } from "lucide-react";
import { initials, type WallReview } from "./types";

type SocialReviewsProps = {
  reviews: WallReview[];
  visibleCount: number;
  onShowMore: () => void;
  onOpenImage: (src: string, alt: string) => void;
};

const AVATAR_COLORS = ["#122043", "#0B5E46"];

function avatarColor(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function SocialReviews({ reviews, visibleCount, onShowMore, onOpenImage }: SocialReviewsProps) {
  const visible = reviews.slice(0, visibleCount);
  const remaining = Math.max(0, reviews.length - visible.length);

  return (
    <section
      id="community-reviews"
      className="scroll-mt-20 px-[clamp(20px,4.5vw,56px)] py-14 sm:py-16"
      style={{ background: "var(--brand-soft)" }}
      aria-labelledby="community-reviews-title"
    >
      <div className="mx-auto max-w-[980px]">
        <div className="max-w-[620px]">
          <h2
            id="community-reviews-title"
            className="font-display text-[clamp(28px,4vw,44px)] font-semibold leading-[1.05] tracking-[-0.035em] text-ink"
          >
            Where the conversation started.
          </h2>
          <p className="mt-3 text-[14px] leading-[1.75] text-body">
            Years of Facebook comments from learners who found us there — kept in their own words,
            in the order they arrived.
          </p>
        </div>

        {reviews.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed px-6 py-12 text-center text-[14px] text-body" style={{ borderColor: "var(--line)" }}>
            The community archive is empty right now.
          </p>
        ) : (
          <>
            <ol className="mt-9 space-y-6 sm:space-y-7">
              {visible.map((review) => (
                <li
                  key={review.id}
                  id={review.id}
                  className="scroll-mt-28 flex items-start gap-3 sm:gap-4"
                >
                  <span
                    className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                    style={{ background: avatarColor(review.name) }}
                    aria-hidden="true"
                  >
                    {initials(review.name)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-[13.5px] font-semibold text-ink">{review.name}</span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-body">
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold leading-none text-white"
                          style={{ background: "#1877F2", fontFamily: "Arial, sans-serif" }}
                          aria-hidden="true"
                        >
                          f
                        </span>
                        Facebook
                      </span>
                      <span className="h-1 w-1 rounded-full bg-line" aria-hidden="true" />
                      <time
                        dateTime={review.dateTime}
                        className="font-mono text-[10px] text-body"
                      >
                        {review.date}
                      </time>
                    </div>

                    <div
                      className="relative mt-2 max-w-[680px] rounded-2xl rounded-tl-md border bg-white px-4 py-3 sm:px-5 sm:py-4"
                      style={{ borderColor: "var(--line)" }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -left-[6px] top-3 h-3 w-3 rotate-45 border-b border-l bg-white"
                        style={{ borderColor: "var(--line)" }}
                      />
                      <p className="whitespace-pre-line text-[14px] leading-[1.75] text-body">
                        {review.text}
                      </p>

                      {review.image ? (
                        <button
                          type="button"
                          onClick={() => onOpenImage(review.image!, `Screenshot of the review from ${review.name}`)}
                          className="mt-3 block overflow-hidden rounded-xl border text-left"
                          style={{ borderColor: "var(--line)" }}
                          aria-label={`Open screenshot from ${review.name}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={review.image}
                            alt={`Screenshot of the review from ${review.name}`}
                            className="max-h-56 w-auto object-cover transition-transform duration-200 hover:scale-[1.01]"
                            loading="lazy"
                          />
                        </button>
                      ) : null}
                    </div>

                    {review.url ? (
                      <a
                        href={review.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--brand-deep)] hover:underline"
                      >
                        View original
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>

            {remaining > 0 ? (
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onShowMore}
                  className="inline-flex items-center gap-2 rounded-full border bg-white px-5 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:border-[#122043]"
                  style={{ borderColor: "var(--line)" }}
                >
                  Show more comments
                  <span className="font-mono text-[10.5px] font-medium text-body">+{Math.min(4, remaining)}</span>
                </button>
                <span className="font-mono text-[10px] text-body">
                  {visible.length} of {reviews.length} shown
                </span>
              </div>
            ) : (
              <p className="mt-8 font-mono text-[10px] text-body">
                {reviews.length} comment{reviews.length === 1 ? "" : "s"} · that’s the archive
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
