"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Link2, Loader2, PenLine, Send } from "lucide-react";
import { useAuth } from "@/lib/auth/auth-context";
import { StarRatingInput } from "./stars";

const RATING_LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
const RATING_HINTS = [
  "",
  "Not enjoying it at all",
  "There is a lot of room to grow",
  "Solid, but could be better",
  "Really enjoying it",
  "I absolutely love FlyBridge",
];

const cardStyle = {
  borderRadius: 18,
  border: "1px solid var(--line)",
  background: "#fff",
  boxShadow: "0 1px 2px rgba(16,24,40,0.04), 0 10px 28px -16px rgba(16,24,40,0.12)",
};

const inputStyle = {
  borderColor: "var(--line)",
  color: "var(--ink)",
  background: "var(--bg)",
};

type ReviewFormProps = {
  onSuccess?: () => void;
  onChange?: (values: { rating: number; name: string; text: string }) => void;
  compact?: boolean;
  id?: string;
  shareUrl?: string;
  pageShareUrl?: string;
  hideHeading?: boolean;
  hideShareButton?: boolean;
  submitLabel?: string;
};

export function ReviewForm({
  onSuccess,
  onChange,
  compact,
  id,
  shareUrl,
  pageShareUrl,
  hideHeading,
  hideShareButton,
  submitLabel,
}: ReviewFormProps) {
  const { user } = useAuth();
  const router = useRouter();

  const [rating, setRating] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [text, setText] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState<"form" | "page" | null>(null);

  useEffect(() => {
    onChange?.({ rating, name, text });
  }, [rating, name, text, onChange]);


  useEffect(() => {
    if (!user) return;
    setName((current) => current || user.name || "");
    setEmail((current) => current || user.email || "");
    setPhone((current) => current || user.phone || "");
  }, [user]);

  const contactMissing = !email.trim() && !phone.trim();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (rating < 1 || rating > 5) {
      setError("Please select a star rating");
      return;
    }
    if (!name.trim()) {
      setError("Please enter your name");
      return;
    }
    if (contactMissing) {
      setError("Please add an email address or phone number");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, name, email, phone, text, website }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to submit your review");
      }

      setSubmitted(true);
      try {
        localStorage.setItem("flybridge.review.completed", "1");
      } catch {}
      onSuccess?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyShareLink(kind: "form" | "page") {
    const target =
      kind === "form"
        ? shareUrl
          ? new URL(shareUrl, window.location.origin).toString()
          : window.location.href
        : new URL(pageShareUrl ?? "/reviews", window.location.origin).toString();

    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(target);
      setCopied(kind);
      window.setTimeout(() => {
        setCopied((current) => (current === kind ? null : current));
      }, 2000);
    } catch {
      setCopied(null);
    }
  }

  if (submitted) {
    return (
      <div
        className={`${compact ? "p-7" : "p-8 sm:p-10"} text-center`}
        style={cardStyle}
      >
        <div
          className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center"
          style={{ background: "var(--brand-soft)", color: "var(--brand-2)" }}
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h3 className="text-[18px] font-semibold" style={{ color: "var(--ink)" }}>
          Thank you for your review!
        </h3>
        <p className="text-[13.5px] mt-2 leading-relaxed max-w-[340px] mx-auto" style={{ color: "var(--body)" }}>
          It is now live on the reviews wall, and it helps other learners know what to expect.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      id={id}
      className={compact ? "p-5 sm:p-6" : "p-6 sm:p-8"}
      style={cardStyle}
    >
      {!hideHeading && (
        <div className="flex items-center gap-3 mb-5">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "var(--brand-soft)", color: "var(--brand-2)" }}
          >
            <PenLine className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </span>
          <div>
            <h3 className="text-[16px] font-semibold leading-tight" style={{ color: "var(--ink)" }}>
              {compact ? "How much are you enjoying FlyBridge?" : "Share your FlyBridge experience"}
            </h3>
            <p className="text-[12.5px] mt-0.5" style={{ color: "var(--body)" }}>
              {compact
                ? "Rate us and tell us what you think. It takes a minute."
                : "It takes less than a minute. No account needed."}
            </p>
          </div>
        </div>
      )}

      <div className="mb-5">
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-[13px] font-medium" style={{ color: "var(--ink)" }}>
            Your rating
          </label>
          <span
            className="text-[12px] font-medium"
            style={{ color: rating ? "#B45309" : "var(--body)" }}
          >
            {rating ? RATING_LABELS[rating] : "Tap a star to rate"}
          </span>
        </div>
        <StarRatingInput value={rating} onChange={setRating} size={compact ? 30 : 34} />
        {rating > 0 && (
          <p className="text-[11.5px] mt-1.5" style={{ color: "var(--body)" }}>
            {RATING_HINTS[rating]}
          </p>
        )}
      </div>

      <div className="mb-4">
        <label htmlFor="review-name" className="text-[13px] font-medium" style={{ color: "var(--ink)" }}>
          Your name
        </label>
        <input
          id="review-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Ayesha Rahman"
          maxLength={120}
          autoComplete="name"
          className="mt-2 w-full rounded-xl border px-4 py-2.5 text-[13.5px] outline-none transition-colors focus:border-[#0FA968]"
          style={inputStyle}
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label htmlFor="review-email" className="text-[13px] font-medium" style={{ color: "var(--ink)" }}>
            Email
          </label>
          <input
            id="review-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@email.com"
            maxLength={200}
            autoComplete="email"
            className="mt-2 w-full rounded-xl border px-4 py-2.5 text-[13.5px] outline-none transition-colors focus:border-[#0FA968]"
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor="review-phone" className="text-[13px] font-medium" style={{ color: "var(--ink)" }}>
            Phone
          </label>
          <input
            id="review-phone"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+880 1XXX XXXXXX"
            maxLength={40}
            autoComplete="tel"
            className="mt-2 w-full rounded-xl border px-4 py-2.5 text-[13.5px] outline-none transition-colors focus:border-[#0FA968]"
            style={inputStyle}
          />
        </div>
      </div>
      <p className="text-[11px] -mt-2 mb-4" style={{ color: "var(--body)" }}>
        Add at least one — we keep your contact details private and never publish them.
      </p>

      <div className="mb-5">
        <label htmlFor="review-text" className="text-[13px] font-medium" style={{ color: "var(--ink)" }}>
          Your review{" "}
          <span className="font-normal" style={{ color: "var(--body)" }}>
            · optional
          </span>
        </label>
        <textarea
          id="review-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="What do you enjoy most? What could we improve?"
          maxLength={2000}
          rows={compact ? 3 : 4}
          className="mt-2 w-full rounded-xl border px-4 py-3 text-[13.5px] leading-[1.65] resize-none outline-none transition-colors focus:border-[#0FA968]"
          style={inputStyle}
        />
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[11.5px]" style={{ color: "var(--body)" }}>
            2000 characters max
          </span>
          <span
            className="text-[11.5px] tabular-nums font-medium"
            style={{ color: text.length > 1800 ? "#B45309" : "var(--body)" }}
          >
            {text.length}/2000
          </span>
        </div>
      </div>

      <div aria-hidden="true" className="absolute left-[-9999px] top-auto w-px h-px overflow-hidden">
        <label htmlFor="review-website">Website</label>
        <input
          id="review-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
      </div>

      {error && (
        <p className="text-[13px] mb-3" style={{ color: "#DC3545" }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || rating < 1 || !name.trim() || contactMissing}
        className="w-full inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white rounded-full px-6 py-3.5 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0"
        style={{
          background: "var(--brand-deep)",
          boxShadow: "0 12px 26px -14px rgba(15,169,104,0.7)",
        }}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" strokeWidth={1.9} />}
        {loading ? "Posting..." : submitLabel ?? "Submit review"}
      </button>

      {!hideShareButton ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleCopyShareLink("form")}
            aria-live="polite"
            className="w-full inline-flex items-center justify-center gap-2 text-[12.5px] font-semibold rounded-full px-4 py-2.5 transition-colors duration-200"
            style={{
              border: "1px solid var(--line)",
              color: copied === "form" ? "var(--brand-deep)" : "var(--body)",
            }}
          >
            {copied === "form" ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            {copied === "form" ? "Form link copied!" : "Copy review form link"}
          </button>
          <button
            type="button"
            onClick={() => handleCopyShareLink("page")}
            aria-live="polite"
            className="w-full inline-flex items-center justify-center gap-2 text-[12.5px] font-semibold rounded-full px-4 py-2.5 transition-colors duration-200"
            style={{
              border: "1px solid var(--line)",
              color: copied === "page" ? "var(--brand-deep)" : "var(--body)",
            }}
          >
            {copied === "page" ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            {copied === "page" ? "Page link copied!" : "Copy reviews page link"}
          </button>
        </div>
      ) : null}
    </form>
  );
}
