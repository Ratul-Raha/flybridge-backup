"use client";

import { useState } from "react";
import { Star } from "lucide-react";

export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const filled = Math.round(value);

  return (
    <span className="inline-flex items-center gap-[2px]" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          style={{
            width: size,
            height: size,
            color: index < filled ? "#F59E0B" : "#E2E6EF",
            fill: index < filled ? "#F59E0B" : "transparent",
          }}
          strokeWidth={1.75}
        />
      ))}
    </span>
  );
}

export function StarRatingInput({
  value,
  onChange,
  size = 34,
}: {
  value: number;
  onChange: (value: number) => void;
  size?: number;
}) {
  const [hovered, setHovered] = useState(0);
  const active = hovered || value;

  return (
    <div className="flex items-center gap-1" role="group" aria-label="Your rating">
      {Array.from({ length: 5 }).map((_, index) => {
        const rating = index + 1;
        const filled = rating <= active;
        return (
          <button
            key={rating}
            type="button"
            onClick={() => onChange(rating)}
            onMouseEnter={() => setHovered(rating)}
            onMouseLeave={() => setHovered(0)}
            onFocus={() => setHovered(rating)}
            onBlur={() => setHovered(0)}
            aria-label={`Rate ${rating} of 5`}
            aria-pressed={value === rating}
            className="p-1 rounded-lg transition-transform duration-150 active:scale-90"
            style={{ transform: hovered === rating ? "scale(1.12)" : "scale(1)" }}
          >
            <Star
              strokeWidth={1.5}
              style={{
                width: size,
                height: size,
                color: filled ? "#F59E0B" : "#DFE3EC",
                fill: filled ? "#F59E0B" : "transparent",
                filter: filled ? "drop-shadow(0 3px 8px rgba(245,158,11,0.35))" : "none",
              }}
            />
          </button>
        );
      })}
    </div>
  );
}
