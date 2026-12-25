export const BUSINESS_SESSION_COOKIE = "flybridge_business_session";
export const BUSINESS_SESSION_MAX_AGE = 60 * 60 * 24 * 14; // 14 days
export const BUSINESS_THEME_STORAGE_KEY = "flybridge_biz_theme";

export type BusinessGlobalRole = "super_admin" | "member";
export type ProjectRole = "project_owner" | "project_lead" | "contributor" | "viewer";
export type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "archived";
export type TaskStatus = "todo" | "in_progress" | "blocked" | "review" | "done" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type GoalStatus = "draft" | "active" | "completed" | "missed" | "cancelled";
export type KpiStatus = "on_track" | "at_risk" | "off_track" | "achieved";

export const GLOBAL_ROLES: BusinessGlobalRole[] = ["super_admin", "member"];
export const PROJECT_ROLES: ProjectRole[] = ["project_owner", "project_lead", "contributor", "viewer"];
export const PROJECT_STATUSES: ProjectStatus[] = ["planning", "active", "on_hold", "completed", "archived"];
export const TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "blocked", "review", "done", "cancelled"];
export const TASK_PRIORITIES: TaskPriority[] = ["low", "medium", "high", "urgent"];
export const GOAL_STATUSES: GoalStatus[] = ["draft", "active", "completed", "missed", "cancelled"];
export const KPI_STATUSES: KpiStatus[] = ["on_track", "at_risk", "off_track", "achieved"];

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: BUSINESS_SESSION_MAX_AGE,
  };
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function currentQuarter(date = new Date()): string {
  const y = date.getUTCFullYear();
  const q = Math.floor(date.getUTCMonth() / 3) + 1;
  return `${y}-Q${q}`;
}
