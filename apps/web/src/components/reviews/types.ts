export type ReviewSource = "app" | "facebook";

export type WallReview = {
  id: string;
  name: string;
  text: string;
  source: ReviewSource;
  /** Real rating only. Social comments carry no invented star value. */
  rating: number | null;
  date: string;
  dateTime: string;
  url?: string;
  image?: string;
};

export function cleanText(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}
