"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Quote, Search } from "lucide-react";
import { Stars } from "./stars";

export type WallReview = {
  id: string;
  name: string;
  text: string;
  source: "app" | "facebook";
  rating: number | null;
  date: string;
  dateTime: string;
};

type Filter = "all" | "app" | "social";
type Sort = "recent" | "top";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All voices" },
  { key: "app", label: "App reviews" },
  { key: "social", label: "Social" },
];

const sourceStyles: Record<
  WallReview["source"],
  { label: string; bg: string; color: string }
> = {
  app: { label: "App", bg: "var(--brand-soft)", color: "var(--brand-2)" },
  facebook: { label: "Facebook", bg: "#E7F0FE", color: "#1877F2" },
};

function SourceBadge({ source }: { source: WallReview["source"] }) {
  const style = sourceStyles[source];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]"
      style={{ background: style.bg, color: style.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: style.color }} />
      {style.label}
    </span>
  );
}

function timeAgo(dateTime: string) {
  const then = new Date(dateTime).getTime();
  if (!Number.isFinite(then)) return "";
  const days = Math.floor((Date.now() - then) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mo ago`;
  const years = Math.floor(months / 12);
  return `${years} yr${years === 1 ? "" : "s"} ago`;
}

function FeaturedCard({ review, index }: { review: WallReview; index: number }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl p-7 sm:p-9 md:col-span-2 xl:col-span-2 mission-cta">
      <Quote
        className="absolute -right-4 -top-6 h-32 w-32 opacity-15"
        style={{ color: "#fff" }}
        strokeWidth={1}
      />
      <div className="relative flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] font-semibold tracking-[0.28em] text-white/55">
          {String(index + 1).padStart(2, "0")} / FEATURED
        </span>
        <SourceBadge source={review.source} />
      </div>
      <div className="relative mt-6 flex-1">
        <p className="text-balance font-display text-[clamp(22px,2.6vw,32px)] font-medium leading-[1.32] text-white">
          {review.text || "A five-star experience, in their own words."}
        </p>
      </div>
      <div className="relative mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-[13px] font-semibold text-white">
            {review.name.trim().charAt(0).toUpperCase() || "F"}
          </span>
          <div>
            <div className="text-[14px] font-semibold text-white">{review.name}</div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-white/60">
              {review.source === "app" ? "FlyBridge learner" : "Community review"}
            </div>
          </div>
        </div>
        {review.rating ? (
          <Stars value={review.rating} size={15} />
        ) : (
          <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-white/60">
            {review.date}
          </span>
        )}
      </div>
    </article>
  );
}

function WallCard({ review, index }: { review: WallReview; index: number }) {
  return (
    <article
      className="group flex flex-col rounded-3xl border p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(16,24,40,0.35)]"
      style={{ borderColor: "var(--line)", background: "#fff" }}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10.5px] font-semibold tracking-[0.22em]" style={{ color: "var(--body)" }}>
          {String(index + 1).padStart(2, "0")}
        </span>
        <SourceBadge source={review.source} />
      </div>

      {review.rating ? (
        <div className="mt-4">
          <Stars value={review.rating} size={14} />
        </div>
      ) : null}

      <p
        className="mt-3 line-clamp-6 flex-1 text-[14px] leading-[1.7]"
        style={{ color: review.source === "app" ? "var(--body)" : "#263448" }}
      >
        {review.text}
      </p>

      <div className="mt-5 flex items-center justify-between gap-3 border-t pt-4" style={{ borderColor: "var(--line)" }}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold"
            style={{ background: "var(--bg-soft)", color: "var(--ink)" }}
          >
            {review.name.trim().charAt(0).toUpperCase() || "F"}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold" style={{ color: "var(--ink)" }}>
              {review.name}
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.08em]" style={{ color: "var(--body)" }}>
              {timeAgo(review.dateTime)}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ReviewsWall({
  reviews,
  page,
  pages,
}: {
  reviews: WallReview[];
  page: number;
  pages: number;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = reviews.filter((review) => {
      if (filter === "app" && review.source !== "app") return false;
      if (filter === "social" && review.source !== "facebook") return false;
      if (!needle) return true;
      return (
        review.name.toLowerCase().includes(needle) ||
        review.text.toLowerCase().includes(needle)
      );
    });

    if (sort === "top") {
      list = [...list].sort((a, b) => (b.rating ?? 5) - (a.rating ?? 5));
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime(),
      );
    }
    return list;
  }, [reviews, filter, sort, query]);

  return (
    <div>
      <div className="flex flex-col gap-5 border-b pb-5 lg:flex-row lg:items-center lg:justify-between" style={{ borderColor: "var(--line)" }}>
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className="rounded-full px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors"
                style={{
                  background: active ? "var(--ink)" : "transparent",
                  color: active ? "#fff" : "var(--body)",
                  border: `1px solid ${active ? "var(--ink)" : "var(--line)"}`,
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: "var(--body)" }}
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search voices"
              className="w-full rounded-full border py-2 pl-9 pr-4 text-[12.5px] outline-none transition-colors focus:border-[#0FA968] sm:w-[210px]"
              style={{ borderColor: "var(--line)", color: "var(--ink)", background: "#fff" }}
            />
          </div>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            aria-label="Sort reviews"
            className="rounded-full border px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] outline-none focus:border-[#0FA968]"
            style={{ borderColor: "var(--line)", color: "var(--body)", background: "#fff" }}
          >
            <option value="recent">Newest</option>
            <option value="top">Top rated</option>
          </select>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((review, index) =>
            index === 0 ? (
              <FeaturedCard key={review.id} review={review} index={index} />
            ) : (
              <WallCard key={review.id} review={review} index={index} />
            ),
          )}
        </div>
      ) : (
        <div className="mt-6 rounded-3xl border border-dashed px-8 py-16 text-center" style={{ borderColor: "var(--line)" }}>
          <h3 className="font-display text-[20px] font-semibold" style={{ color: "var(--ink)" }}>
            Nothing matches that search
          </h3>
          <p className="mx-auto mt-2 max-w-[360px] text-[13.5px] leading-relaxed" style={{ color: "var(--body)" }}>
            Try a different name or keyword, or clear the filters to see every voice.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
            className="mt-5 rounded-full px-5 py-2.5 text-[12.5px] font-semibold text-white"
            style={{ background: "var(--brand)" }}
          >
            Reset filters
          </button>
        </div>
      )}

      {filter !== "social" && pages > 1 ? (
        <nav className="mt-8 flex items-center justify-center gap-3" aria-label="App reviews pages">
          <Link
            href={`/reviews?page=${Math.max(1, page - 1)}#reviews-wall`}
            aria-disabled={page <= 1}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] font-medium transition-colors ${
              page <= 1 ? "pointer-events-none opacity-40" : ""
            }`}
            style={{ borderColor: "var(--line)", color: "var(--ink)" }}
          >
            <ChevronLeft className="h-4 w-4" />
            Prev
          </Link>
          <span className="font-mono text-[11px] uppercase tracking-[0.14em]" style={{ color: "var(--body)" }}>
            Page {page} / {pages}
          </span>
          <Link
            href={`/reviews?page=${Math.min(pages, page + 1)}#reviews-wall`}
            aria-disabled={page >= pages}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] font-medium transition-colors ${
              page >= pages ? "pointer-events-none opacity-40" : ""
            }`}
            style={{ borderColor: "var(--line)", color: "var(--ink)" }}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
