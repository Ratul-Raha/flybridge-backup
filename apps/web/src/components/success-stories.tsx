"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { countryByCode } from "@/lib/countries";

type StoryDto = {
  id: string;
  name: string;
  origin: string;
  originCode: string;
  destination: string;
  destinationCode: string;
  visaType: "student" | "work";
  universityName: string;
  cityName: string;
  story: string;
  imageUrl: string;
  active: boolean;
  createdAt: string;
};

type Story = {
  src: string;
  alt: string;
  name: string;
  program: string;
  country: string;
  flagCode: string;
  quote: string;
  badge: string;
};

function mapStory(s: StoryDto): Story {
  const country = countryByCode(s.destinationCode);
  const program = s.visaType === "student" ? s.universityName : s.cityName;
  return {
    src: s.imageUrl,
    alt: `${s.name} in ${s.destination || "their destination"}`,
    name: s.name,
    program,
    country: s.destination,
    flagCode: country?.code ?? "",
    quote: s.story,
    badge: s.visaType === "student" ? "Visa Approved" : "Work Permit Approved",
  };
}

function ChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {dir === "left" ? <path d="M19 12H5M5 12L11 6M5 12L11 18" /> : <path d="M5 12H19M19 12L13 6M19 12L13 18" />}
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9.5 12l1.8 1.8L14.5 10" />
    </svg>
  );
}

export function SuccessStories({ userCount = 10000 }: { userCount?: number }) {
  const VISIBLE = 4; // cards visible per "page" on large screens
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [start, setStart] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  const loadStories = useCallback(async () => {
    try {
      const res = await fetch("/api/success-stories", { cache: "no-store" });
      const data = await res.json();
      const list: StoryDto[] = Array.isArray(data.stories) ? data.stories : [];
      setStories(list.map(mapStory));
    } catch {
      setStories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  useEffect(() => {
    setStart(0);
  }, [stories.length]);

  const maxStart = Math.max(0, stories.length - VISIBLE);
  const goTo = (i: number) => setStart(Math.min(Math.max(i, 0), maxStart));
  const next = () => goTo(start + 1 > maxStart ? 0 : start + 1);
  const prev = () => goTo(start === 0 ? maxStart : start - 1);

  // Auto-advance, pausing on hover
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || stories.length <= VISIBLE) return;
    const t = setInterval(() => setStart((s) => (s + 1 > maxStart ? 0 : s + 1)), 4500);
    return () => clearInterval(t);
  }, [paused, maxStart, stories.length, VISIBLE]);

  const dots = useMemo(() => Array.from({ length: maxStart + 1 }, (_, i) => i), [maxStart]);
  const avatarPreview = stories.slice(0, 5);

  if (loading) {
    return (
      <section className="py-24 px-[clamp(20px,4.5vw,56px)]" style={{ background: "var(--bg-soft)" }}>
        <div className="max-w-[1320px] mx-auto text-[13.5px]" style={{ color: "var(--body)" }}>
          Loading stories…
        </div>
      </section>
    );
  }

  if (stories.length === 0) {
    return (
      <section className="py-24 px-[clamp(20px,4.5vw,56px)]" style={{ background: "var(--bg-soft)" }}>
        <div className="max-w-[1320px] mx-auto text-[13.5px]" style={{ color: "var(--body)" }}>
          No success stories yet.
        </div>
      </section>
    );
  }

  return (
    <section className="py-24 px-[clamp(20px,4.5vw,56px)] overflow-hidden" style={{ background: "var(--bg-soft)" }}>
      <div className="max-w-[1320px] mx-auto">

        {/* Header */}
        <div className="mb-12">
          <div className="flex items-end justify-between flex-wrap gap-4">
            <div className="max-w-[640px]">
              <h2 className="text-balance">
                <span
                  className="block font-display font-medium tracking-[-0.02em] leading-[1.1]"
                  style={{ fontSize: "clamp(26px,3vw,38px)", color: "var(--ink)" }}
                >
                  Real results, <span style={{ color: "var(--brand-2)" }}>real learners</span>
                </span>
              </h2>
              <p className="text-[14.5px] mt-[10px] max-w-[520px]" style={{ color: "var(--body)" }}>
                Discover how FlyBridge learners achieved their study abroad dreams and built brighter futures.
              </p>
            </div>
            <Link
              href="/success-stories"
              className="group inline-flex items-center gap-1.5 text-[14px] font-semibold transition-all duration-300 hover:gap-2.5"
              style={{ color: "var(--brand-2)" }}
            >
              View all stories
              <ChevronIcon dir="right" />
            </Link>
          </div>

          {/* Trust cluster */}
          <div className="mt-8 flex items-center gap-5">
            <div className="flex -space-x-3">
              {avatarPreview.map((s) => (
                <Image
                  key={s.src}
                  src={s.src}
                  alt=""
                  width={80}
                  height={80}
                  sizes="40px"
                  className="w-10 h-10 rounded-full object-cover border-2 border-white"
                  style={{ boxShadow: "0 2px 6px -2px rgba(18,32,67,0.3)" }}
                />
              ))}
              <div
                className="w-10 h-10 rounded-full border-2 border-white flex items-center justify-center font-mono text-[10px] font-semibold"
                style={{ background: "var(--brand)", color: "#fff" }}
              >
                {userCount >= 1000 ? `${(userCount / 1000).toFixed(userCount % 1000 === 0 ? 0 : 1)}k` : userCount}
              </div>
            </div>
            <span className="w-px h-9 shrink-0" style={{ background: "var(--line)" }} />
            <div>
              <div className="flex items-center gap-[3px]">
                {[0, 1, 2, 3, 4].map((i) => (
                  <svg key={i} className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#F59E0B" }}>
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                ))}
                <span className="text-[13px] font-bold ml-1.5" style={{ color: "var(--ink)" }}>4.8/5</span>
              </div>
              <p className="text-[12px] mt-1" style={{ color: "var(--body)" }}>
                Trusted by <span className="font-semibold" style={{ color: "var(--ink)" }}>{userCount.toLocaleString()}+</span> learners worldwide
              </p>
            </div>
          </div>
        </div>

        {/* Story carousel */}
        <div
          className="relative"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <button
            type="button"
            aria-label="Previous stories"
            onClick={prev}
            className="hidden lg:flex absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white items-center justify-center transition-all duration-200 hover:shadow-md"
            style={{ border: "1px solid var(--line)", color: "var(--ink)" }}
          >
            <ChevronIcon dir="left" />
          </button>

          <div className="overflow-x-auto lg:overflow-hidden -mx-1 px-1 no-scrollbar">
            <div
              ref={trackRef}
              className="flex gap-5 transition-transform duration-500 ease-out"
              style={{ transform: `translateX(calc(-${start} * (100% / ${VISIBLE} + 20px / ${VISIBLE})))` }}
            >
              {stories.map((s) => (
                <div
                  key={s.src}
                  className="w-[240px] sm:w-[260px] lg:w-[calc((100%-60px)/4)] shrink-0 aspect-[4/5] rounded-lg overflow-hidden bg-white flex flex-col"
                  style={{ border: "1px solid var(--line)" }}
                >
                  <div className="relative flex-1 overflow-hidden">
                    <Image
                      src={s.src}
                      alt={s.alt}
                      fill
                      sizes="(max-width: 640px) 260px, (max-width: 1024px) 33vw, 25vw"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 h-24 w-28 rounded-tr-3xl select-none pointer-events-none"
                      style={{
                        background:
                          "linear-gradient(135deg, rgba(255,255,255,0.85), rgba(255,255,255,0) 70%)",
                      }}
                    />
                    <Image
                      src="/stamp.png"
                      alt=""
                      aria-hidden="true"
                      width={344}
                      height={355}
                      className="absolute left-3 top-2.5 w-[15%] h-auto -rotate-12 select-none pointer-events-none"
                    />
                  </div>
                  <div className="px-4 pb-4 pt-3 flex flex-col" style={{ borderTop: "1px solid var(--line)" }}>
                    <div className="font-display font-semibold text-[15px] leading-tight tracking-[-0.01em] truncate" style={{ color: "var(--ink)" }}>
                      {s.name}
                    </div>
                    {s.program && (
                      <div className="text-[12px] mt-0.5 truncate" style={{ color: "var(--body)" }}>{s.program}</div>
                    )}
                    <div className="flex items-center gap-1.5 text-[12.5px] font-medium mt-1.5" style={{ color: "var(--brand-2)" }}>
                      <span className={`fi fi-${s.flagCode.toLowerCase()}`} />
                      <span>{s.country}</span>
                    </div>
                    {s.quote && (
                      <p className="text-[12.5px] leading-relaxed mt-2 line-clamp-2" style={{ color: "var(--ink)" }}>
                        &ldquo;{s.quote}&rdquo;
                      </p>
                    )}
                    <div
                      className="inline-flex items-center gap-1.5 mt-auto pt-3 px-2.5 py-1 rounded-full font-mono text-[9px] font-medium tracking-[0.3px] uppercase"
                      style={{ background: "var(--brand-soft)", color: "var(--brand-2)", alignSelf: "flex-start" }}
                    >
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                      </svg>
                      {s.badge}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            aria-label="Next stories"
            onClick={next}
            className="hidden lg:flex absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white items-center justify-center transition-all duration-200 hover:shadow-md"
            style={{ border: "1px solid var(--line)", color: "var(--ink)" }}
          >
            <ChevronIcon dir="right" />
          </button>
        </div>

        {/* Dots */}
        <div className="hidden lg:flex items-center justify-center gap-2 mt-8">
          {dots.map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              onClick={() => goTo(i)}
              className="rounded-full transition-all duration-300"
              style={{
                width: i === start ? 20 : 7,
                height: 7,
                background: i === start ? "var(--brand)" : "var(--line)",
              }}
            />
          ))}
        </div>

        {/* Bottom CTA banner */}
        <div className="mission-cta relative mt-14 overflow-hidden rounded-2xl px-6 py-7 sm:px-9 sm:py-9">
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-inset ring-white/20">
                <ShieldIcon />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-[24px] font-bold leading-[1.2] tracking-[-0.02em] text-white text-balance sm:text-[30px]">
                  Your success is our mission.
                </h3>
                <p className="mt-3 max-w-[540px] text-pretty text-[14.5px] leading-[1.7] text-white/80">
                  We&apos;re more than consultants — we&apos;re your partners in building a global future.
                </p>
              </div>
            </div>

            <Link
              href="/contact"
              className="group relative inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-[14px] font-semibold text-[#0B5E46] shadow-[0_12px_24px_-12px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:-translate-y-0.5 sm:w-auto"
            >
              Start your journey today
              <span className="transition-transform duration-200 group-hover:translate-x-0.5">
                <ChevronIcon dir="right" />
              </span>
            </Link>
          </div>

          <div className="relative mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-white/15 pt-6 sm:grid-cols-4 sm:gap-x-8">
            {[
              { value: "40+", label: "University partners" },
              { value: "1000+", label: "Application opportunities" },
              { value: "12+", label: "Years of experience" },
              { value: "24/7", label: "Learner support" },
            ].map((s, i) => (
              <div key={s.label} className={i > 0 ? "sm:border-l sm:border-white/15 sm:pl-6" : undefined}>
                <div className="font-display text-[22px] font-bold leading-none text-white">{s.value}</div>
                <div className="mt-2 max-w-[150px] text-pretty text-[11.5px] leading-[1.5] text-white/70">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}
