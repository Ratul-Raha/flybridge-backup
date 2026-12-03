import { Star } from "lucide-react";

const items = [
  "The courses are clear, practical and built for real life.",
  "Finally an English platform that does not feel like a textbook.",
  "Short videos, real progress, zero boredom.",
  "I stopped being scared of speaking English.",
  "Support that actually replies, and lessons that stick.",
  "From Sylhet to the world — this community shows up.",
];

export function ReviewsTicker() {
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
            {items.map((item) => (
              <span key={item} className="flex items-center gap-3 whitespace-nowrap">
                <span className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star
                      key={index}
                      className="h-3 w-3"
                      style={{ color: "#F5C451", fill: "#F5C451" }}
                      strokeWidth={0}
                    />
                  ))}
                </span>
                <span className="text-[12.5px] tracking-[0.01em] text-white/75">{item}</span>
                <span className="h-1 w-1 rounded-full bg-white/25" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
