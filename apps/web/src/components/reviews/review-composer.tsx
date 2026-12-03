"use client";

import { useCallback, useState } from "react";
import { PenLine, Sparkles } from "lucide-react";
import { ReviewForm } from "./review-form";
import { Stars } from "./stars";

type Values = { rating: number; name: string; text: string };

export function ReviewComposer() {
  const [values, setValues] = useState<Values>({ rating: 0, name: "", text: "" });

  const handleChange = useCallback((next: Values) => {
    setValues((prev) =>
      prev.rating === next.rating && prev.name === next.name && prev.text === next.text
        ? prev
        : next,
    );
  }, []);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--brand-2)" }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--brand)" }} />
              03 — Your turn
            </div>
            <h2 className="mt-3 font-display text-[clamp(28px,4vw,46px)] font-semibold leading-[1.02] tracking-[-0.035em]" style={{ color: "var(--ink)" }}>
              Leave your mark.
            </h2>
          </div>
          <p className="max-w-[300px] text-[13.5px] leading-relaxed" style={{ color: "var(--body)" }}>
            No account, no long forms. A rating and a sentence is enough to help the next learner.
          </p>
        </div>

        <ReviewForm hideHeading onChange={handleChange} />
      </div>

      <aside className="lg:sticky lg:top-24">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--body)" }}>
            Live preview
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--brand-2)" }}>
            <Sparkles className="h-3 w-3" />
            Updates as you type
          </span>
        </div>

        <div className="relative overflow-hidden rounded-3xl p-6 mission-cta">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-white/85">
              <PenLine className="h-3 w-3" />
              App review
            </span>
            <span className="font-display text-[40px] font-semibold leading-none tracking-[-0.04em] text-white/90">
              {values.rating > 0 ? values.rating.toFixed(1) : "—"}
            </span>
          </div>

          <div className="mt-5">
            <Stars value={values.rating} size={18} />
          </div>

          <p
            className="mt-4 min-h-[92px] text-[15px] leading-[1.7]"
            style={{ color: values.text ? "#fff" : "rgba(255,255,255,0.55)" }}
          >
            {values.text || "Your words will appear here as you write them…"}
          </p>

          <div className="mt-5 flex items-center gap-3 border-t border-white/15 pt-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-[13px] font-semibold text-white">
              {values.name.trim().charAt(0).toUpperCase() || "?"}
            </span>
            <div>
              <div className="text-[13px] font-semibold text-white">
                {values.name.trim() || "Your name"}
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/60">
                FlyBridge learner
              </div>
            </div>
          </div>
        </div>

        <p className="mt-3 text-[11.5px] leading-relaxed" style={{ color: "var(--body)" }}>
          This is exactly how your review will look on the wall once it is approved.
        </p>
      </aside>
    </div>
  );
}
