import { Nav } from "@/components/nav";

function Block({ className, soft }: { className: string; soft?: boolean }) {
  return (
    <div
      className={className}
      style={{ background: soft ? "var(--bg-soft)" : "var(--line)" }}
      aria-hidden="true"
    />
  );
}

export default function ReviewsLoading() {
  return (
    <>
      <Nav />
      <main className="overflow-x-clip" aria-busy="true" aria-label="Loading reviews">
        <span className="sr-only" role="status">
          Loading reviews
        </span>

        <div className="pt-[75px] sm:pt-[78px]">
          <div className="h-[46px]" style={{ background: "var(--ink)" }} aria-hidden="true" />
        </div>

        <section className="px-[clamp(20px,4.5vw,56px)]">
          <div className="mx-auto grid max-w-[1320px] gap-10 py-12 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:gap-16 lg:py-16">
            <div>
              <Block className="h-[42px] w-[min(100%,520px)] rounded-xl sm:h-[58px] lg:h-[84px]" />
              <Block className="mt-3 h-[42px] w-[min(72%,360px)] rounded-xl sm:h-[58px] lg:h-[84px]" />
              <Block className="mt-7 h-4 w-[min(90%,420px)] rounded-full" />
              <Block className="mt-2.5 h-4 w-[min(70%,300px)] rounded-full" />
              <Block className="mt-7 h-11 w-[168px] rounded-full" />
            </div>
            <div className="border-t pt-7 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0" style={{ borderColor: "var(--line)" }}>
              <Block className="h-8 w-8 rounded-lg" soft />
              <Block className="mt-5 h-7 w-full rounded-lg" />
              <Block className="mt-3 h-7 w-[92%] rounded-lg" />
              <Block className="mt-3 h-7 w-[76%] rounded-lg" />
              <Block className="mt-6 h-4 w-[220px] rounded-full" />
            </div>
          </div>
        </section>

        <section className="px-[clamp(20px,4.5vw,56px)] py-14 sm:py-16">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex items-end justify-between gap-8">
              <div>
                <Block className="h-9 w-[230px] rounded-lg" />
                <Block className="mt-3 h-4 w-[300px] rounded-full" />
              </div>
              <div className="hidden items-center gap-3 sm:flex">
                <Block className="h-10 w-16 rounded-lg" />
                <Block className="h-4 w-24 rounded-full" />
              </div>
            </div>
            <div className="mt-7 flex gap-2 border-y py-6" style={{ borderColor: "var(--line)" }}>
              {Array.from({ length: 6 }).map((_, index) => (
                <Block key={index} className="h-8 w-[58px] rounded-full" />
              ))}
            </div>
            <Block className="mt-8 h-[220px] w-full rounded-3xl sm:h-[260px]" soft />
            <div className="mt-8 grid gap-7 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="border-t pt-5" style={{ borderColor: "var(--line)" }}>
                  <Block className="h-4 w-[92px] rounded-full" />
                  <Block className="mt-4 h-4 w-full rounded-full" />
                  <Block className="mt-2.5 h-4 w-full rounded-full" />
                  <Block className="mt-2.5 h-4 w-[78%] rounded-full" />
                  <Block className="mt-5 h-8 w-[130px] rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-[clamp(20px,4.5vw,56px)] py-14 sm:py-16" style={{ background: "var(--brand-soft)" }}>
          <div className="mx-auto max-w-[980px]">
            <Block className="h-9 w-[min(100%,420px)] rounded-lg" />
            <div className="mt-9 space-y-7">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex items-start gap-4">
                  <div className="h-10 w-10 shrink-0 rounded-full" style={{ background: "rgba(255,255,255,0.7)" }} />
                  <div className="w-full max-w-[620px]">
                    <Block className="h-4 w-[180px] rounded-full" soft />
                    <div className="mt-3 rounded-2xl bg-white p-5">
                      <Block className="h-4 w-full rounded-full" soft />
                      <Block className="mt-2.5 h-4 w-[86%] rounded-full" soft />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-[clamp(20px,4.5vw,56px)] py-14 sm:py-16">
          <div className="mx-auto max-w-[1320px]">
            <Block className="h-9 w-[240px] rounded-lg" />
            <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-10">
              <div className="rounded-[18px] border p-6 sm:p-8" style={{ borderColor: "var(--line)" }}>
                <Block className="h-10 w-[150px] rounded-full" />
                <Block className="mt-6 h-12 w-full rounded-xl" />
                <Block className="mt-4 h-12 w-full rounded-xl" />
                <Block className="mt-4 h-[132px] w-full rounded-xl" />
                <Block className="mt-5 h-11 w-full rounded-full" />
              </div>
              <div className="rounded-3xl p-6 sm:p-8" style={{ background: "var(--ink)" }}>
                <Block className="h-5 w-[120px] rounded-full" />
                <Block className="mt-6 h-7 w-full rounded-lg" />
                <Block className="mt-3 h-7 w-[88%] rounded-lg" />
                <Block className="mt-7 h-4 w-[160px] rounded-full" />
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
