"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Star } from "lucide-react";
import { cleanText, type WallReview } from "./types";

type TickerProps = {
  reviews: WallReview[];
  onOpen: (id: string) => void;
};

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

function SourceMark({ source }: { source: WallReview["source"] }) {
  if (source === "facebook") {
    return (
      <span
        className="flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full text-[11px] font-bold leading-none text-white"
        style={{ background: "#1877F2", fontFamily: "Arial, sans-serif" }}
        aria-hidden="true"
      >
        f
      </span>
    );
  }

  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-medium"
      style={{ color: "rgba(255,255,255,0.5)" }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--brand-2)" }} />
      App
    </span>
  );
}

function TickerItem({
  review,
  copyIndex,
  keyboardFocusable,
  onOpen,
}: {
  review: WallReview;
  copyIndex: number;
  keyboardFocusable: boolean;
  onOpen: (id: string) => void;
}) {
  const text = cleanText(review.text);
  if (!text) return null;

  return (
    <button
      type="button"
      onClick={() => onOpen(review.id)}
      tabIndex={keyboardFocusable ? undefined : -1}
      className="group flex max-w-[85vw] shrink-0 items-center gap-3 text-left sm:max-w-[520px]"
      aria-label={`Read the full review from ${review.name}`}
    >
      <SourceMark source={review.source} />

      {review.rating ? (
        <span className="flex shrink-0 items-center gap-[1px]" aria-label={`${review.rating} out of 5 stars`}>
          {Array.from({ length: 5 }).map((_, index) => (
            <Star
              key={`${copyIndex}-${index}`}
              className="h-[11px] w-[11px]"
              style={{
                color: index < review.rating! ? "#F5C451" : "rgba(255,255,255,0.2)",
                fill: index < review.rating! ? "#F5C451" : "transparent",
              }}
              strokeWidth={index < review.rating! ? 0 : 1.5}
              aria-hidden="true"
            />
          ))}
        </span>
      ) : null}

      <span className="truncate text-[12.5px] leading-none text-white/75 transition-colors group-hover:text-white">
        “{text}”
      </span>

      <span className="shrink-0 font-mono text-[10px] text-white/60">
        {review.name}
      </span>

      <span className="mr-8 h-1 w-1 shrink-0 rounded-full bg-white/20" aria-hidden="true" />
    </button>
  );
}

export function ReviewsTicker({ reviews, onOpen }: TickerProps) {
  const items = reviews.filter((review) => cleanText(review.text).length > 0);
  const reducedMotion = usePrefersReducedMotion();
  const [manualPaused, setManualPaused] = useState(false);
  const [softPaused, setSoftPaused] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const paused = manualPaused || softPaused || touchPaused;

  if (items.length === 0) return null;

  if (reducedMotion) {
    return (
      <div
        className="reviews-ticker border-y"
        style={{ borderColor: "rgba(255,255,255,0.08)", background: "var(--ink)" }}
        role="region"
        aria-label="Review highlights. Scroll horizontally to read more."
      >
        <div className="no-scrollbar flex snap-x items-center gap-7 overflow-x-auto px-[clamp(20px,4.5vw,56px)] py-3">
          {items.map((review) => (
            <div key={review.id} className="snap-start">
              <TickerItem review={review} copyIndex={0} keyboardFocusable onOpen={onOpen} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="reviews-ticker relative flex items-center border-y"
      style={{ borderColor: "rgba(255,255,255,0.08)", background: "var(--ink)" }}
      role="region"
      aria-label="Review highlights. This ticker pauses when hovered, focused or touched."
      data-paused={paused ? "true" : "false"}
      onMouseEnter={() => setSoftPaused(true)}
      onMouseLeave={() => setSoftPaused(false)}
      onFocus={() => setSoftPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setSoftPaused(false);
        }
      }}
      onTouchStart={() => setTouchPaused(true)}
      onTouchEnd={() => setTouchPaused(false)}
      onTouchCancel={() => setTouchPaused(false)}
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <div className="reviews-ticker-track flex w-max items-center py-3">
          {[0, 1].map((copy) => (
            <div
              key={copy}
              className="flex items-center gap-7 pr-7"
              aria-hidden={copy === 1 ? true : undefined}
            >
              {items.map((review) => (
                <TickerItem
                  key={`${copy}-${review.id}`}
                  review={review}
                  copyIndex={copy}
                  keyboardFocusable={copy === 0}
                  onOpen={onOpen}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setManualPaused((current) => !current)}
        aria-pressed={manualPaused}
        aria-label={manualPaused ? "Play review ticker" : "Pause review ticker"}
        className="relative z-10 flex h-full min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 border-l px-3 py-3.5 font-mono text-[10px] font-medium text-white/60 transition-colors hover:text-white sm:px-4"
        style={{ borderColor: "rgba(255,255,255,0.12)", background: "var(--ink)" }}
      >
        {manualPaused ? <Play className="h-3 w-3" aria-hidden="true" /> : <Pause className="h-3 w-3" aria-hidden="true" />}
        <span className="hidden sm:inline">{manualPaused ? "Play" : "Pause"}</span>
      </button>
    </div>
  );
}
