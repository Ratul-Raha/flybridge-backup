# FlyBridge Business Dashboard — Roadmap

**Status:** Planning (no implementation started)  
**Requested path:** `https://flybridgeedu.com/business/` (no subdomain)  
**Scope:** A completely separate executive/business operations dashboard inside the same repo, with separate auth, separate UI/theme, separate data model, and MCP-exposed APIs for Claude-driven admin operations.

---

## 1. Brief (Confirmed Requirements)

- Separate business dashboard from the main student/admin dashboard.
- URL: `flybridgeedu.com/business/` (same domain, no subdomain).
- Separate login page (**no signup page**). Login with **email + password** (not Firebase).
- First seeded account: `dev@flybridgeedu.com`, name `Goutom Dash`, password `123456` (initial/dev only), role **Super Admin**.
- Business auth is completely separate from current Firebase/Google/JWT student auth.
- Super Admin can control and do anything to any project.
- Admin creates **Projects** (businesses). For each project, admin assigns users with positions (Owner, CTO, Marketer, etc.). Positions can be created on-the-go and reused from dropdown.
- Two role layers:
  1. **Global role:** Super Admin (platform-wide control).
  2. **Project role/position:** Owner/CTO/Marketer/custom positions per project.
- Inside projects: tasks for roles, KPI setting and measurement, task manager (progress %, comments, priority, description, deadline, status).
- Position holders can update their KPIs and complete/update their tasks.
- Main admin dashboard: overall analytics and reports across all businesses/projects.
- Project drill-down: per-project analytics and reports.
- Quarterly goals + KPI standards.
- Notifications (mentions, comments, task assignment/updates, deadlines).
- All business APIs exposed to MCP for Claude so admin can analyze data and assign tasks from Claude.
- No business data shown in current admin dashboard (`/dashboard/admin`).
- UI must be completely different: serious executive dashboard, different theme/colors.
- Design direction: apply **Basedash** design language from getdesign.md (BI/executive dashboard feel).

---

## 2. Current-State Constraints (from codebase audit)

| Area | Current reality | Impact on business dashboard |
|---|---|---|
| App structure | Single Next.js 14 App Router app: `apps/web` | `/business/` must live inside `apps/web` unless a reverse proxy is added (not requested). |
| Root layout | `apps/web/src/app/layout.tsx` wraps *all* routes with student `AuthProvider`, footer, PWA, GA4, Meta Pixel, readiness FAB, affiliate/marketing capture | Cannot inherit this for business UI. Requires route-group/root-layout isolation refactor. |
| Auth | Google/Firebase only (`/api/auth/google`), JWT cookie `flybridge_session`, `AUTH_SECRET`, no password model | Business needs a parallel auth system (cookie, secret, models, middleware, APIs). Must not touch existing auth. |
| Roles | `user | moderator | admin` in `User.accountType` | Business roles must be separate (`BusinessUser` model), not added to `User`. |
| DB | MongoDB/Mongoose, shared DB `flybridge` (`MONGODB_URI`, `MONGODB_DB`) | Reuse same DB connection/config, but use new `business_*` collections/models only. |
| Middleware | `apps/web/src/middleware.ts` only enforces phone requirement for existing session cookie | Needs business-route-aware protection for `/business/*` and `/api/business/*` without breaking student behavior. |
| Admin/MCP | Existing admin MCP bridge (`/api/mcp`, `lib/mcp/*`) is built around current admin session + admin routes | Business MCP should be a separate namespace/server surface (or separate route) scoped to business data/actions. |
| Deployment | Same domain `flybridgeedu.com`; root `vercel.json` has student crons | No subdomain/DNS change needed. Cron config must not affect business routes. |

**Key architectural decision (required because of `/business/` path):** isolate layouts with App Router route groups.

- Move existing public/student routes into a `(site)` (or equivalent) route group that keeps the current root layout/providers.
- Create `app/business/` as a separate route-group area with its own root layout (`<html>/<body>`), own providers, own theme, no student footer/PWA/GA/Meta/AuthProvider.
- Keep `app/api/*` at top level; add `app/api/business/*` for business APIs.
- This is the only safe way to get a "completely different UI/theme" under the same Next app without leaking student chrome.

> Risk note: moving existing routes into a route group is structural but mechanically safe if done as a pure move with no logic changes and verified by build/smoke tests. No student feature logic should change.

---

## 3. Goals / Non-Goals

### Goals
- Executive control center to operate multiple FlyBridge businesses/projects.
- Clear accountability: who owns what, what is due, what is blocked, what KPI moved.
- Fast admin workflow: create project -> define positions -> assign people -> set goals/KPIs/tasks -> track -> review.
- Claude-operable via MCP (read analytics, create/assign tasks, update statuses, post comments, generate reports).
- Secure, auditable, role-aware access.

### Non-Goals (v1)
- Public business signup / self-serve onboarding.
- Replacing existing student platform/admin.
- Subdomain or separate Vercel project (explicitly not needed now).
- Firebase/Google login for business users.
- Payroll, invoicing, bank integrations, or legal/compliance automation (future).

---

## 4. Recommended Product Shape (Executive Dashboard)

### 4.1 Navigation (Business UI)
- **Overview** (executive home)
- **Projects** (all businesses/projects)
- **Tasks** (cross-project task manager / my tasks)
- **Goals & KPIs** (quarterly goals, KPI standards, scorecards)
- **People & Positions** (users, positions library, assignments)
- **Reports** (weekly/monthly/quarterly, export)
- **Notifications**
- **Settings** (profile, password)
- **Audit Log** (Super Admin)

### 4.2 Core user experiences

**Super Admin (global)**
- Sees all projects and cross-project health.
- Creates projects, users, positions, goals, KPI templates, task templates.
- Assigns project members/positions.
- Reviews analytics/reports and drills into any project.
- Uses Claude MCP to query/act across all projects.

**Project member (Owner/CTO/Marketer/custom)**
- Sees assigned projects and personal/project tasks.
- Updates task progress/status/comments.
- Updates KPI actuals/evidence for owned metrics.
- Receives notifications and mentions.
- Sees project goals and their contribution.

---

## 5. Design Direction (Basedash-inspired, adapted)

> **getdesign.md status:** MCP server `getdesign` (`https://getdesign.md/api/mcp`) was added to opencode global config. Browser OAuth sign-in is still required to use the MCP tools (`search_designs`, `get_design`). Run `opencode mcp auth getdesign` and complete browser sign-in, then ask: “Apply the Basedash design from getdesign.md to the FlyBridge business dashboard.”  
> The visual direction below is based on the public Basedash design summary from getdesign.md and should be replaced/refined with the exact Basedash DESIGN.md tokens once MCP auth is completed.

### Basedash cues to apply
- Dark, serious BI aesthetic (near-black canvas, white primary text).
- Clean data-first layout with strong hierarchy and generous spacing.
- Headline typography: geometric/wide display feel (Basedash uses Alpha Lyrae); body/UI: Inter.
- Monospace accents for KPI labels/meta where useful.
- Dashboard cards/widgets, chart surfaces, crisp tabs, subtle borders, high-contrast CTAs.

### Proposed FlyBridge Business theme (distinct from student site)

Implement as business-scoped tokens (e.g. `apps/web/src/app/business/business-theme.css` or a business-only Tailwind config). **No student brand green/marketing palette.**

| Token | Proposed value | Usage |
|---|---|---|
| `--biz-bg` | `#0A0A0A` | Page canvas |
| `--biz-bg-elevated` | `#141518` | Sidebar/topbar |
| `--biz-surface` | `#1A1C20` | Cards/panels |
| `--biz-surface-2` | `#202328` | Hover/secondary surface |
| `--biz-border` | `#2B2F36` | Dividers/borders |
| `--biz-text` | `#F5F7FA` | Primary text |
| `--biz-muted` | `#9AA3AE` | Secondary text |
| `--biz-primary` | `#FFFFFF` | Primary CTA (Basedash-like) |
| `--biz-primary-fg` | `#0A0A0A` | CTA text |
| `--biz-accent` | `#7C6CFF` / `#A3FF6B` | Chart/accent (pick one; finalize from Basedash tokens) |
| `--biz-success` | `#3CCB7F` | On track / done |
| `--biz-warning` | `#F5B452` | At risk / due soon |
| `--biz-danger` | `#F06A6A` | Off track / overdue / blocked |
| `--biz-info` | `#6EA8FF` | Neutral info |

**Typography**
- Display/headings: geometric wide sans (Alpha Lyrae per Basedash; fallback `Space Grotesk`/`DM Sans` if not licensed).
- Body/UI: `Inter`.
- Metrics/meta: `JetBrains Mono` for compact KPI numbers/labels where appropriate.

**UI rules**
- No student nav/footer/green marketing gradients.
- No Firebase/Google button.
- Use clear status chips (On track / At risk / Off track / Blocked / Done).
- Every KPI and task row shows owner, due date, last updated, and source.
- Desktop-first; responsive mobile for task/KPI updates.
- Minimal motion (150–200ms), no playful marketing animations.

---

## 6. Information Architecture & Routes

### 6.1 Business pages (App Router)

```text
apps/web/src/app/business/
  layout.tsx                          # business root layout (separate theme/providers)
  (auth)/
    login/page.tsx
    change-password/page.tsx          # recommended (forced on first login)
    forgot-password/page.tsx          # phase 2
    reset-password/page.tsx           # phase 2
  (app)/
    layout.tsx                        # authenticated business shell + sidebar/topbar
    page.tsx                          # executive overview
    projects/page.tsx
    projects/new/page.tsx
    projects/[projectId]/page.tsx                 # project overview
    projects/[projectId]/tasks/page.tsx
    projects/[projectId]/kpis/page.tsx
    projects/[projectId]/goals/page.tsx
    projects/[projectId]/members/page.tsx
    projects/[projectId]/reports/page.tsx
    projects/[projectId]/settings/page.tsx
    tasks/page.tsx                     # my tasks / all tasks
    goals/page.tsx                     # quarterly goals & KPI standards
    people/page.tsx                    # users + positions library
    reports/page.tsx
    notifications/page.tsx
    audit-log/page.tsx
    settings/profile/page.tsx
```

### 6.2 API routes

```text
apps/web/src/app/api/business/
  auth/login/route.ts
  auth/logout/route.ts
  auth/session/route.ts
  auth/change-password/route.ts
  auth/password-reset/request/route.ts
  auth/password-reset/confirm/route.ts

  me/route.ts
  me/notifications/route.ts

  users/route.ts
  users/[id]/route.ts
  users/[id]/reset-password/route.ts      # super admin action

  positions/route.ts
  positions/[id]/route.ts

  projects/route.ts
  projects/[id]/route.ts
  projects/[id]/members/route.ts
  projects/[id]/members/[memberId]/route.ts

  tasks/route.ts
  tasks/[id]/route.ts
  tasks/[id]/comments/route.ts
  tasks/[id]/activity/route.ts

  goals/route.ts
  goals/[id]/route.ts

  kpis/route.ts                            # KPI definitions/templates
  kpis/[id]/route.ts
  kpi-entries/route.ts                     # actual updates / check-ins
  kpi-entries/[id]/route.ts

  reports/overview/route.ts
  reports/projects/[id]/route.ts

  notifications/route.ts
  notifications/[id]/read/route.ts

  audit-logs/route.ts
  mcp/route.ts                             # business MCP endpoint (Claude)
```

---

## 7. Data Model (New MongoDB collections only)

Use same MongoDB DB. Do **not** modify existing `User`, `Session`, `Notification`, etc.

### 7.1 Identity & access

**`business_users`**
- `name`, `email` (lowercase unique), `passwordHash` (scrypt, encoded params)
- `globalRole`: `super_admin | member`
- `status`: `active | suspended`
- `mustChangePassword` (default true for admin-created/bootstrap accounts)
- `avatarUrl?`, `title?`
- `lastLoginAt?`, `passwordChangedAt?`, `createdBy`, timestamps

**`business_sessions`**
- `userId`, `sessionId` (UUID), `expiresAt`, `lastSeenAt`, `ip`, `userAgent`, `deviceName`
- unique `{ userId, sessionId }`, TTL/cleanup by `expiresAt`

**`business_password_reset_tokens`** (phase 2)
- `userId`, `tokenHash`, `expiresAt`, `usedAt`, `createdBy`

**`business_audit_logs`**
- `actorUserId`, `actorName`, `actorEmail`
- `action` (`project.created`, `task.assigned`, `kpi.updated`, etc.)
- `entityType`, `entityId`, `projectId?`
- `before?`, `after?`, `meta?`, `ip`, `userAgent`, `createdAt`

### 7.2 Organization/project structure

**`business_projects`**
- `name`, `slug`, `code`, `description`
- `status`: `planning | active | on_hold | completed | archived`
- `priority`: `low | medium | high | critical`
- `ownerMemberId?`, `startDate?`, `dueDate?`, `tags[]`, `createdBy`, timestamps

**`business_positions`**
- `name` (Owner, CTO, Marketer, PM...), `slug` (unique normalized)
- `description?`, `isSystem`, `createdBy`, timestamps

**`business_project_members`**
- `projectId`, `userId`, `positionId`
- `projectRole`: `project_owner | project_lead | contributor | viewer`
- `isPrimaryOwner`, `joinedAt`, `removedAt?`
- unique `{ projectId, userId }` (v1 recommended: one primary membership/position per project; can extend later)

### 7.3 Execution: tasks, comments, goals, KPIs

**`business_tasks`**
- `projectId`, `title`, `description`
- `status`: `todo | in_progress | blocked | review | done | cancelled`
- `priority`: `low | medium | high | urgent`
- `progressPercent` (0-100)
- `assigneeUserId?`, `assigneePositionId?`, `createdBy`
- `watcherUserIds[]`
- `startDate?`, `dueDate?`, `completedAt?`
- `quarter?`, `goalId?`, `kpiId?`, `labels[]`
- `checklist[]` (optional `{title, done, doneAt}`)
- `lastCommentAt`, timestamps

**`business_task_comments`**
- `taskId`, `projectId`, `authorUserId`, `body`
- `mentionsUserIds[]`, `attachments[]?`, `isSystem`, timestamps

**`business_task_activity`**
- `taskId`, `projectId`, `actorUserId`, `type`, `meta` (from/to), `createdAt`

**`business_goals`** (quarterly goals)
- `projectId?` (null = company/global goal), `title`, `description`
- `quarter` (`2026-Q1`..), `year`, `quarterNumber`
- `ownerUserId?`, `status`: `draft | active | completed | missed | cancelled`
- `progressPercent`, `startDate`, `endDate`, `createdBy`, timestamps

**`business_kpi_definitions`**
- `projectId?` (null = global standard/template), `title`, `description`
- `category` (`sales`, `marketing`, `ops`, `product`, `finance`, `people`, custom)
- `unit` (`%`, `count`, `BDT`, `USD`, `hours`, `ratio`, custom)
- `direction`: `higher_is_better | lower_is_better | target_exact`
- `targetValue`, `baselineValue?`
- `cadence`: `daily | weekly | monthly | quarterly`
- `quarter?`, `year?`, `ownerUserId?`, `ownerPositionId?`
- `formula?`, `weight?`, `status`: `active | archived`, timestamps

**`business_kpi_entries`** (check-ins / actuals)
- `kpiId`, `projectId?`, `periodStart`, `periodEnd`, `periodLabel`
- `actualValue`, `targetValueSnapshot`, `progressPercent`
- `status`: `on_track | at_risk | off_track | achieved`
- `note/comment`, `evidenceUrl?`, `updatedBy`, `createdAt`

**`business_notifications`**
- `userId`, `type`, `title`, `body`
- `entityType`, `entityId`, `projectId?`
- `isRead`, `readAt`, `createdAt`

---

## 8. Auth & Security Design (Separate System)

### 8.1 Auth model
- Email + password only. No Google/Firebase, no public registration.
- Cookie: `flybridge_business_session` (`HttpOnly`, `Secure` in prod, `SameSite=Lax`, `Path=/`).
- JWT/session token signed with `BUSINESS_AUTH_SECRET` (separate from `AUTH_SECRET`).
- JWT claims: `sub` (business user id), `email`, `globalRole`, `sessionId`, `aud: "flybridge-business"`.
- Server-side session record in `business_sessions` (revocable; max sessions policy).

### 8.2 Password handling
- Hash with Node `crypto.scrypt` (no new dependency required). Store algorithm params.
- Initial password `123456` is **dev/bootstrap only**; force `mustChangePassword=true` and require change on first login.
- Password policy (v1): min 8 chars; later add complexity + breach/common-password checks.
- Rate limit login/reset endpoints; lockout or exponential delay after repeated failures.

### 8.3 Authorization
- `requireBusinessSession()` for all `/business/(app)` pages and `/api/business/*` (except auth login/reset).
- `requireSuperAdmin()` for user/project-global admin actions.
- Project-level guard: `requireProjectAccess(projectId, permission)`.
- Permission matrix (v1):

| Action | Super Admin | Project Owner/Lead | Contributor | Viewer |
|---|---:|---:|---:|---:|
| Manage users/positions globally | ✅ | ❌ | ❌ | ❌ |
| Create/edit/archive project | ✅ | ✅ (own project, limited) | ❌ | ❌ |
| Assign members/positions | ✅ | ✅ | ❌ | ❌ |
| Create/assign tasks | ✅ | ✅ | limited (if allowed) | ❌ |
| Update own task progress/comment | ✅ | ✅ | ✅ | ❌ |
| Update KPI actuals (owned) | ✅ | ✅ | ✅ | ❌ |
| Define KPI standards/goals | ✅ | ✅ (project scope) | ❌ | ❌ |
| View project reports | ✅ | ✅ | ✅ | ✅ |
| View audit logs | ✅ | limited | ❌ | ❌ |

### 8.4 Route protection
- `middleware.ts` must:
  - ignore normal student/public behavior unchanged;
  - protect `/business` pages (except `/business/login`, forgot/reset) by checking business cookie;
  - protect `/api/business/*` (except auth endpoints) with 401 JSON.
- Business layout/server components also verify session (defense in depth).

---

## 9. KPI & Analytics System

### 9.1 KPI model
- **KPI Definition** = what to measure (target, unit, cadence, direction, owner).
- **KPI Entry/Check-in** = actual value for a period (week/month/quarter).
- **Status** auto-calculated:
  - `on_track`: >= 90% of target (higher-is-better)
  - `at_risk`: 70-89%
  - `off_track`: < 70%
  - inverse logic for `lower_is_better`; exact-match logic for `target_exact`.

### 9.2 Scorecards
- Project KPI score = weighted average of KPI progress.
- Executive overview score = weighted rollup across projects.
- Quarterly goal progress = average (or weighted) of linked KPI/task progress.

### 9.3 Dashboards

**Executive Overview (`/business`)**
- Total projects (active/on hold/blocked/completed).
- Tasks due today / overdue / completed this week.
- KPI health: on-track/at-risk/off-track counts.
- Goal completion by quarter.
- Project health table (score, overdue tasks, next milestone, owner).
- Recent activity feed + mentions.

**Project dashboard (`/business/projects/[id]`)**
- Project health score, milestone/due date.
- Task status distribution + progress.
- KPI scorecard for project.
- Quarterly goals linked to project.
- Team workload by member/position.
- Recent comments/updates.

**Reports (`/business/reports`)**
- Cross-project comparison (quarterly).
- KPI trend lines by period.
- Task completion velocity.
- Overdue aging report.
- Member performance summary (tasks completed, overdue rate, KPI updates on time) — transparent, fair metrics only.
- Export CSV (v1/v2), PDF (later).

---

## 10. Task Manager (v1 feature set)

- Create task with: title, description, project, assignee (person/position), priority, status, start/due date, quarter/goal, KPI link, labels.
- Progress update by percentage (0-100) + status.
- Comments with @mentions.
- Activity log (who changed what, when).
- Filters: project, assignee, position, status, priority, due date, quarter, overdue, "my tasks".
- Views: table (default), Kanban (phase 2), calendar (phase 2).
- Quick actions: mark done, reassign, change due date, post comment.
- Overdue/due-soon highlighting.
- Task templates (phase 2) for recurring operating routines.

---

## 11. Notifications (v1)

In-app `business_notifications` (bell + notifications page).

Trigger on:
- Task assigned / reassigned.
- Mentioned in task comment.
- Comment on watched/owned task.
- Task due soon (24h / 48h) and overdue.
- Task status changed to blocked/done.
- KPI check-in submitted / KPI marked off-track.
- Goal marked at risk/completed.

Delivery phases:
- **v1:** in-app notifications.
- **v2:** email notifications via Resend (separate business templates).
- **v3:** push/Telegram/Slack (optional).

---

## 12. MCP / Claude Integration (Required)

### 12.1 Strategy
Add a **separate business MCP endpoint**: `POST/GET /api/business/mcp`, authenticated with a business MCP key/bearer token mapped to a Super Admin/business actor. Do **not** mix with existing student/admin MCP tool registry.

### 12.2 MCP tools to expose (v1)

**Read/analytics**
- `business_list_projects`
- `business_get_project`
- `business_project_report`
- `business_overview_report`
- `business_list_tasks` (filters)
- `business_get_task`
- `business_list_goals`
- `business_list_kpis`
- `business_get_kpi_scorecard`
- `business_list_users`
- `business_list_positions`
- `business_notifications_summary` (optional)

**Write/actions**
- `business_create_project`
- `business_update_project`
- `business_create_position`
- `business_create_user` (super admin only)
- `business_assign_project_member`
- `business_create_task`
- `business_update_task`
- `business_assign_task`
- `business_comment_task`
- `business_create_goal`
- `business_create_kpi`
- `business_record_kpi_entry`
- `business_mark_notification_read` (optional)

### 12.3 MCP safety rules
- Business MCP key stored hashed server-side.
- Scope-based permissions (`business.read`, `business.write`, `business.admin`).
- All MCP mutations write `business_audit_logs`.
- Destructive actions require explicit IDs; no bulk destructive action without filters + confirmation pattern.
- Rate limit MCP endpoint.

### 12.4 Claude use cases
- "Show all projects at risk this quarter and why."
- "Create tasks for FlyBridge SEO project for marketer role with deadlines this week."
- "Summarize KPI misses for 2026-Q2."
- "Assign overdue tasks to project owners and notify them."
- "Draft weekly executive report."

---

## 13. Implementation Roadmap

### Phase 0 — Structural prep (same app, no behavior change)
1. Complete getdesign MCP auth (manual): `opencode mcp auth getdesign` + browser sign-in.
2. Pull Basedash DESIGN.md tokens via getdesign MCP and finalize theme tokens.
3. Plan route-group layout isolation:
   - move existing routes under `app/(site)/...` preserving URLs.
   - keep `app/api` untouched.
   - make business route group with its own root layout.
4. Add business theme tokens and UI primitives.
5. Add env vars: `BUSINESS_AUTH_SECRET`, `BUSINESS_MCP_KEY`, bootstrap creds for dev.

**Exit criteria:** existing site builds and behaves identically; `/business/login` renders with separate layout.

### Phase 1 — Foundation (auth + shell)
1. Create business models: `business_users`, `business_sessions`, `business_audit_logs`.
2. Implement password hashing + session JWT/cookie utilities.
3. Seed script/bootstrap for first Super Admin (`dev@flybridgeedu.com` / `Goutom Dash` / `123456`, `mustChangePassword=true`).
4. APIs: login/logout/session/me/change-password.
5. Middleware + server guards for `/business/*` and `/api/business/*`.
6. Business login page + authenticated shell (sidebar/topbar/profile/logout).

**Exit criteria:** Super Admin can log in, is forced to change password, can log out; student auth unaffected.

### Phase 2 — Projects, positions, members
1. Models: `business_projects`, `business_positions`, `business_project_members`.
2. CRUD APIs + pages for projects.
3. Position library with create-on-the-go + dropdown reuse.
4. Project member assignment (user + position + project role).
5. Project overview page.

**Exit criteria:** Super Admin creates project, creates/selects positions, assigns users.

### Phase 3 — Task manager
1. Models: `business_tasks`, `business_task_comments`, `business_task_activity`.
2. Task CRUD + assignment + progress + comments + mentions parsing.
3. My Tasks / All Tasks views with filters.
4. Project tasks tab.
5. Activity timeline.

**Exit criteria:** position holders can update progress/comments; admin can track completion.

### Phase 4 — Goals, KPIs, measurement
1. Models: `business_goals`, `business_kpi_definitions`, `business_kpi_entries`.
2. Quarterly goal CRUD.
3. KPI definition CRUD (global/project, owner, target, cadence, unit).
4. KPI check-in entry flow + auto status calculation.
5. Project KPI scorecard + executive KPI rollup.

**Exit criteria:** admin can set quarterly goals/KPIs; members update actuals; dashboard shows health.

### Phase 5 — Reports, notifications, audit
1. Models: `business_notifications` (+ use audit log everywhere).
2. Notification triggers + bell/page/read state.
3. Executive overview analytics/report APIs.
4. Project report APIs.
5. Audit log UI (Super Admin).
6. CSV export (tasks/KPIs/reports).

**Exit criteria:** admin gets actionable alerts and cross-project/project-level reports.

### Phase 6 — MCP for Claude
1. Business MCP auth (hashed key, scopes, actor binding).
2. MCP tool registry for business read/write tools.
3. Business-only MCP namespace/route.
4. Audit every MCP mutation.
5. Claude playbook prompts/templates for weekly review, task assignment, KPI analysis.

**Exit criteria:** Claude can list projects, analyze KPI/task health, create/assign tasks, and post comments safely.

### Phase 7 — Hardening & polish
1. Rate limits, lockout, session revocation, password reset flow.
2. Tests (unit for KPI/status calc, API auth guards, e2e smoke for login/task/KPI).
3. Performance indexes and pagination.
4. Empty/loading/error states, responsive QA.
5. Security review (no student-auth leakage, no IDOR across projects).

---

## 14. Suggested Milestone Order (Practical)

1. **M1 (Foundation):** layout isolation + login + super admin + shell.
2. **M2 (Core ops):** projects + positions + members.
3. **M3 (Execution):** tasks + comments + progress.
4. **M4 (Measurement):** quarterly goals + KPIs + scorecards.
5. **M5 (Visibility):** overview/reports/notifications/audit.
6. **M6 (AI ops):** MCP tools + Claude workflows.

---

## 15. Useful Features to Add (Beyond Brief)

- **My Focus Today:** personal block (due today, overdue, mentions, KPI updates due).
- **Project health score:** computed from overdue tasks + KPI status + goal progress.
- **Blockers board:** tasks marked blocked + blocker reason.
- **Owner accountability:** every project/KPI/goal has a single DRI (directly responsible individual).
- **Decision log:** record key project decisions (who/when/why).
- **Meeting notes / weekly check-in:** structured updates per project.
- **Risk register:** risk, impact, mitigation, owner, status.
- **Task templates / SOP checklists:** reusable for recurring operations.
- **KPI update reminders:** due based on cadence (weekly/monthly/quarterly).
- **Evidence links on KPI check-ins:** URL/file reference for reported numbers.
- **Comment mentions + watchers:** keeps stakeholders in loop.
- **Activity/audit timeline:** trust and traceability.
- **Saved filters/views:** “Overdue marketing tasks”, “Q2 off-track KPIs”, etc.
- **CSV export:** tasks, KPI entries, project reports.
- **Global search (Cmd+K):** projects/tasks/people/goals.
- **Project archive** (not delete) to preserve history.

---

## 16. API/MCP Design Conventions

- All business APIs return consistent `{ data, error }` (or existing project convention, but consistent within business namespace).
- Zod validation on every input.
- Pagination + sorting for list endpoints (`page`, `limit`, `q`, filters).
- Soft-delete/archive where history matters.
- Every mutation records audit log + task activity where relevant.
- Use server-side computed fields for KPI status/progress (never trust client).
- Date/time stored as ISO UTC; quarter helpers standardized (`YYYY-QN`).

---

## 17. Env / Config (Planned)

```env
# Business auth
BUSINESS_AUTH_SECRET=replace_with_long_random_secret
BUSINESS_SESSION_COOKIE=flybridge_business_session

# Bootstrap (dev/staging only; remove/disable after first login)
BUSINESS_BOOTSTRAP_SUPER_ADMIN_EMAIL=dev@flybridgeedu.com
BUSINESS_BOOTSTRAP_SUPER_ADMIN_NAME=Goutom Dash
BUSINESS_BOOTSTRAP_SUPER_ADMIN_PASSWORD=123456

# Business MCP
BUSINESS_MCP_KEY=replace_with_random_key
BUSINESS_MCP_ENABLED=true
```

---

## 18. Acceptance Criteria (v1)

- `/business/login` works with email/password; no signup UI.
- `dev@flybridgeedu.com` can be bootstrapped as Super Admin and log in.
- Business session is isolated from student session/cookies/auth.
- Super Admin can create projects, positions, users, assignments.
- Tasks support assignee, priority, description, deadline, progress %, comments, mentions.
- KPIs support target, actual check-ins, status, owner, cadence, quarterly period.
- Executive overview shows cross-project metrics; project page shows project metrics.
- Notifications are generated for mentions/assignments/due/overdue/KPI events.
- Business MCP endpoints/tools can read data and create/assign/update tasks.
- Existing student pages, student login, admin dashboard, and APIs remain unaffected.

---

## 19. Open Decisions (confirm before build)

1. **Initial bootstrap method:** one-time seed script vs. protected bootstrap API route (seed script preferred).
2. **Password policy:** keep `123456` only for local/dev bootstrap and force change immediately (recommended).
3. **Project member model:** one primary position per user per project, or multiple positions?
4. **KPI ownership:** owner by person, by position, or both?
5. **Task assignment:** assign to person only, or also allow “assign to position”.
6. **Visibility:** can contributors see all projects or only assigned projects? (recommended: assigned only; Super Admin sees all)
7. **MCP auth:** static MCP key (simple) vs business-user-issued API keys (better later).
8. **Design font:** confirm Alpha Lyrae availability/license; choose fallback if not available.

---

## 20. Immediate Next Step

Start **Phase 0 + Phase 1** only:
- route-group/layout isolation for `/business/*`,
- Basedash-inspired business theme shell,
- business auth models + login/logout/session + seeded Super Admin,
- no student code behavior changes.

This delivers a safe foundation before projects/tasks/KPIs/MCP.
