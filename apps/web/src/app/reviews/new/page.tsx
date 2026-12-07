import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronLeft } from "lucide-react";
import { Nav } from "@/components/nav";
import { ReviewForm } from "@/components/reviews/review-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Write a Review | FlyBridge Education Group",
  description:
    "Tell us how much you are enjoying FlyBridge. Rate the platform and share what helped you most — no account needed.",
};

const points = [
  "No account needed — just your name and a rating.",
  "Takes about a minute from start to finish.",
  "Contact details are private and never published.",
];

export default function ShareableReviewPage() {
  return (
    <>
      <Nav />
      <main className="overflow-x-clip pt-[75px] sm:pt-[78px]">
        <section className="px-[clamp(20px,4.5vw,56px)]">
          <div className="mx-auto max-w-[1320px]">
            <div
              className="flex items-center justify-between border-b py-4 font-mono text-[10px] font-semibold uppercase tracking-[0.22em]"
              style={{ borderColor: "var(--line)", color: "var(--body)" }}
            >
              <span>Shareable review</span>
              <Link href="/reviews" className="inline-flex items-center gap-1.5 hover:opacity-70">
                Read the wall
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-10 py-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:py-16">
              <div className="lg:sticky lg:top-24">
                <h1
                  className="font-display font-semibold leading-[0.9] tracking-[-0.055em]"
                  style={{ fontSize: "clamp(44px,7vw,84px)", color: "var(--ink)" }}
                >
                  Say it in
                  <br />
                  <span style={{ color: "var(--brand-deep)" }}>your own words.</span>
                </h1>

                <p className="mt-6 max-w-[420px] text-[15px] leading-[1.75]" style={{ color: "var(--body)" }}>
                  Your rating helps another learner decide, and it tells us exactly what to build next.
                  Share as much or as little as you like.
                </p>

                <ul className="mt-8 space-y-3">
                  {points.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-[13.5px] leading-relaxed" style={{ color: "var(--ink)" }}>
                      <span
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                        style={{ background: "var(--brand-soft)", color: "var(--brand-2)" }}
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>

                <Link
                  href="/reviews"
                  className="mt-9 inline-flex items-center gap-1.5 text-[12.5px] font-semibold"
                  style={{ color: "var(--body)" }}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back to all reviews
                </Link>
              </div>

              <div>
                <ReviewForm />
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
