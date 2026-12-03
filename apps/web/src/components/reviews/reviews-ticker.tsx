import { Star } from "lucide-react";

export type TickerReview = {
  id: string;
  text: string;
  name: string;
  source: "app" | "facebook";
  rating: number | null;
};

function cleanText(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

export function ReviewsTicker({ reviews }: { reviews: TickerReview[] }) {
  const items = reviews.filter((review) => cleanText(review.text).length > 0);
  if (items.length === 0) return null;

  return (
    <div
      className="reviews-ticker overflow-hidden border-y"
      style={{ borderColor: "rgba(255,255,255,0.08)", background: "var(--ink)" }}
      aria-label="What learners are saying"
    >
      <div className="reviews-ticker-track flex w-max items-center">
        {[0, 1].map((copy) => (
          <div
            key={copy}
            className="flex items-center gap-8 py-3 pr-8"
            aria-hidden={copy === 1 ? true : undefined}
          >
            {items.map((review) => (
              <span key={`${copy}-${review.id}`} className="flex items-center gap-3 whitespace-nowrap">
                {review.source === "app" ? (
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, index) => {
                      const filled = index < Math.round(review.rating ?? 0);
                      return (
                        <Star
                          key={index}
                          className="h-3 w-3"
                          style={{
                            color: filled ? "#F5C451" : "rgba(255,255,255,0.22)",
                            fill: filled ? "#F5C451" : "transparent",
                          }}
                          strokeWidth={filled ? 0 : 1.5}
                        />
                      );
                    })}
                  </span>
                ) : (
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ background: "#1877F2", fontFamily: "Arial, sans-serif" }}
                    aria-label="Facebook"
                  >
                    f
                  </span>
                )}

                <span className="inline-block max-w-[240px] truncate align-middle text-[12.5px] text-white/75 sm:max-w-[400px]">
                  {cleanText(review.text)}
                </span>

                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">
                  {review.name}
                </span>
                <span className="h-1 w-1 rounded-full bg-white/25" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
