"use client";

export async function bizFetch<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export function fmtDate(value?: string | Date | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function isOverdue(dueDate?: string | Date | null): boolean {
  if (!dueDate) return false;
  return new Date(dueDate).getTime() < Date.now();
}

export function initials(name?: string | null): string {
  if (!name) return "FB";
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");
}

export function toneForStatus(status: string): string {
  if (["done", "achieved", "on_track", "completed", "active"].includes(status)) return "good";
  if (["in_progress", "review", "at_risk", "on_hold", "planning"].includes(status)) return "warn";
  if (["blocked", "off_track", "missed", "cancelled", "suspended"].includes(status)) return "bad";
  return "neutral";
}

export function labelForStatus(status: string): string {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
