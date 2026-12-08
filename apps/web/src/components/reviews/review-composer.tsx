"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, PenLine } from "lucide-react";
import { ReviewForm } from "./review-form";
import { Stars } from "./stars";
import { initials } from "./types";

type Values = { rating: number; name: string; text: string };

const FACEBOOK_URL = `https://www.facebook.com/search/top?q=${encodeURIComponent("FlyBridge Education Group")}`;
const GOOGLE_URL = "https://maps.google.com/?q=757+Gladstone+Avenue+Toronto";

function reviewCopyText(values: Values) {
  const stars = values.rating > 0 ? `${"★".repeat(values.rating)}${"☆".repeat(5 - values.rating)}\n` : "";
  const name = values.name.trim() || "A FlyBridge learner";
  const url = typeof window === "undefined" ? "https://flybridgeedu.com/reviews" : window.location.href;

  return `${stars}${values.text.trim()}\n\n— ${name}\n${url}`;
}

export function ReviewComposer() {
  const [values, setValues] = useState<Values>({ rating: 0, name: "", text: "" });
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [manualText, setManualText] = useState("");
  const manualRef = useRef<HTMLTextAreaElement>(null);

  const handleChange = useCallback((next: Values) => {
    setValues((prev) =>
      prev.rating === next.rating && prev.name === next.name && prev.text === next.text ? prev : next
    );
    setCopied(false);
    setManualCopy(false);
  }, []);

  useEffect(() => {
    if (!manualCopy) return;
    manualRef.current?.focus();
    manualRef.current?.select();
  }, [manualCopy]);

  const hasText = values.text.trim().length > 0;
  const copyLabel = useMemo(() => (copied ? "Copied" : "Copy review"), [copied]);

  async function handleCopy() {
    if (!hasText) return;
    const text = reviewCopyText(values);

    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setManualCopy(false);
    } catch {
      setManualText(text);
      setCopied(false);
      setManualCopy(true);
    }
  }

  return (
    <section
      id="write-review"
      className="scroll-mt-20 border-t border-line px-[clamp(20px,4.5vw,56px)] py-14 sm:py-16"
      aria-labelledby="write-review-title"
    >
      <div className="mx-auto max-w-[1320px]">
        <div className="max-w-[660px]">
          <h2
            id="write-review-title"
            className="font-display text-[clamp(28px,4vw,44px)] font-semibold leading-[1.05] tracking-[-0.035em] text-ink"
          >
            Add your voice.
          </h2>
          <p className="mt-3 text-[14px] leading-[1.75] text-body">
            Rate the app and say what helped you. Your words show up in the preview as you write,
            exactly how they will read on the wall.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-start lg:gap-10">
          <div>
            <ReviewForm
              hideHeading
              shareUrl="/reviews/new"
              pageShareUrl="/reviews"
              submitLabel="Post to FlyBridge"
              onChange={handleChange}
            />
            <p className="mt-4 max-w-[520px] text-[11.5px] leading-relaxed text-body">
              “Post to FlyBridge” publishes your review on this wall. “Copy review” copies your text
              only. The link buttons share the blank form or this reviews page.
            </p>
          </div>

          <div className="lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] text-body">
                Live preview
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-body">
                <PenLine className="h-3 w-3" aria-hidden="true" />
                Updates as you type
              </span>
            </div>

            <div className="mt-3 overflow-hidden rounded-3xl bg-ink p-6 text-white sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <Stars value={values.rating} size={18} />
                <span className="font-display text-[34px] font-semibold leading-none tracking-[-0.04em] text-white/90">
                  {values.rating > 0 ? values.rating.toFixed(1) : "—"}
                </span>
              </div>

              <blockquote className="mt-5 min-h-[112px] text-[16px] leading-[1.7]">
                <span style={{ color: values.text ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.62)" }}>
                  {values.text.trim() ? `“${values.text.trim()}”` : "Your words will appear here as you write them…"}
                </span>
              </blockquote>

              <div className="mt-5 flex items-center gap-3 border-t border-white/15 pt-4">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-[12px] font-semibold text-white"
                  aria-hidden="true"
                >
                  {values.name.trim() ? initials(values.name) : "?"}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">
                    {values.name.trim() || "Your name"}
                  </span>
                  <span className="block font-mono text-[10px] text-white/55">
                    FlyBridge learner
                  </span>
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                disabled={!hasText}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copyLabel}
              </button>
            </div>

            {copied ? (
              <div className="mt-3 rounded-2xl border border-line bg-white p-4">
                <p className="text-[12.5px] font-semibold text-ink">Copied. Now paste it where it helps:</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={FACEBOOK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[12px] font-semibold text-ink hover:border-ink"
                  >
                    Facebook
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href={GOOGLE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[12px] font-semibold text-ink hover:border-ink"
                  >
                    Google Maps
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
                <p className="mt-2.5 text-[11.5px] leading-relaxed text-body">
                  Nothing has been posted from this page. Paste it yourself in the place you choose.
                </p>
              </div>
            ) : null}

            {manualCopy ? (
              <div className="mt-3 rounded-2xl border p-4" style={{ borderColor: "var(--line)" }}>
                <label htmlFor="manual-review-copy" className="text-[12.5px] font-semibold text-ink">
                  Copy didn’t work — the text is selected below. Press Ctrl/Cmd + C.
                </label>
                <textarea
                  ref={manualRef}
                  id="manual-review-copy"
                  readOnly
                  value={manualText}
                  rows={5}
                  className="mt-2 w-full resize-none rounded-xl border px-3 py-2.5 text-[12px] leading-relaxed outline-none"
                  style={{ borderColor: "var(--line)", color: "var(--ink)", background: "var(--bg)" }}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
