"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useAuth } from "@/lib/auth/auth-context";
import { ReviewForm } from "./review-form";

const COMPLETED_KEY = "flybridge.review.completed";
const PROMPT_DATE_KEY = "flybridge.review.promptDate";
const HIDE_AFTER_MS = 6000;

function todayKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// The review prompt is only shown on the general user's dashboard home.
function isDashboardHome(pathname: string) {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return normalized === "/dashboard";
}

export function ReviewPrompt() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !isDashboardHome(pathname)) return;
    if (user?.accountType !== "user") return;
    if (localStorage.getItem(COMPLETED_KEY) === "1") return;
    if (localStorage.getItem(PROMPT_DATE_KEY) === todayKey()) return;

    const timer = window.setTimeout(() => {
      if (localStorage.getItem(COMPLETED_KEY) === "1") return;
      if (localStorage.getItem(PROMPT_DATE_KEY) === todayKey()) return;
      try {
        localStorage.setItem(PROMPT_DATE_KEY, todayKey());
      } catch {
        return;
      }
      setOpen(true);
    }, HIDE_AFTER_MS);

    return () => window.clearTimeout(timer);
  }, [pathname, user?.accountType]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open || !isDashboardHome(pathname) || user?.accountType !== "user") return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-3 sm:p-6"
      style={{ background: "rgba(18,32,67,0.48)", backdropFilter: "blur(3px)" }}
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-prompt-title"
        className="fb-pop-up w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white relative"
        style={{ boxShadow: "0 32px 80px -32px rgba(18,32,67,0.5)" }}
        onClick={(event) => event.stopPropagation()}
      >
        <span id="review-prompt-title" className="sr-only">
          How much are you enjoying FlyBridge?
        </span>

        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close review prompt"
          className="absolute right-3 top-3 z-10 w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-black/5"
          style={{ color: "var(--body)" }}
        >
          <X className="w-[18px] h-[18px]" />
        </button>

        <ReviewForm
          compact
          onSuccess={() => {
            setSubmitted(true);
            try {
              localStorage.setItem(COMPLETED_KEY, "1");
            } catch {}
          }}
        />

        {!submitted && (
          <div className="px-5 pb-5 -mt-1 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[13px] font-medium px-2 py-1 rounded-lg transition-colors hover:bg-black/5"
              style={{ color: "var(--body)" }}
            >
              Maybe later
            </button>
            <span className="text-[11.5px] text-right" style={{ color: "var(--body)" }}>
              We&apos;ll ask again tomorrow.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
