# FlyBridge Admin & Moderator Guide

How to run FlyBridge from the dashboard. Each section notes **who** can use it, the **steps**, and a brief **how it works** (dependencies that matter). Never store secrets in docs — env names below refer to `apps/web/.env.example`.

**Audience:** Admin & Moderator (sections marked **Admin only** are not available to moderators in the product).

---

## 1) Getting started & roles

**Who:** Admin & Moderator

- **Admin** — full access: people, sales, automations, analytics, AI/bots, settings, and content.
- **Moderator** — content workspace (seminars, courses, resources, mock tests, quizzes, blogs, success stories, scholarships) plus own account/settings. No access to Administration sections.
- **User** — learner dashboard only.

**How access is granted**
1. The person signs in with Google at least once.
2. An admin promotes them in **Administration → Users** (`/dashboard/admin/users`), or via CLI:
   - `pnpm --filter @flybridge/web promote <email> admin|moderator|user`

**How it works:** Sign-in uses Google (Firebase). The server verifies the Google ID token and issues a signed session cookie; every admin/moderator page checks that session and role server-side. Moderators are redirected away from admin-only pages.

---

## 2) Dashboard & monitoring

**Who:** Admin only  
**Where:** Dashboard (`/dashboard/admin`), Usage Analytics (`/dashboard/admin/usage`), Traffic Analytics (`/dashboard/admin/traffic-analytics`), Event Log (`/dashboard/admin/events`).

- **Dashboard** — daily snapshot (recent activity/orders/signups). Start here.
- **Usage Analytics** — feature usage over a period.
- **Traffic Analytics** — live traffic (active users, page views, sources, devices, countries, peak/avg concurrency, today’s hourly shape). Auto-refreshes.
- **Event Log** — audit trail of system events (registrations, orders, content changes).

**How it works:** Traffic is read from the Google Analytics 4 Data API (the on-site GA4 tag only *sends* data). Needs `GA4_PROPERTY_ID` and a Google credential (`GOOGLE_SERVICE_ACCOUNT_*` or `GOOGLE_OAUTH_*`) with Viewer access to the GA4 property; if missing, the page shows setup instructions. Events are recorded by the in-process event bus into MongoDB.

---

## 3) People & CRM

**Who:** Admin only  
**Where:** Users (`/dashboard/admin/users`), Roles & Permissions (`/dashboard/admin/roles`), CRM (`/dashboard/admin/crm/leads`, plus Lists/Forms/Integrations).

**Users**
- Search/filter users; open a user to review profile, enrollments, and download history.
- Change role or subscription/plan; grant/revoke access when needed (manual support).

**CRM (leads)**
- Create/import leads; track status, source, priority, owner, and follow-up dates.
- Open a lead for the full timeline: notes, linked orders, wishlists, seminar registrations.
- Use Lists/Fields to organize/extend data; Forms/Integrations to capture leads automatically.

**How it works (Google Forms capture):** Each integration gets a secret webhook key. The form posts to `/api/integrations/google-forms/[key]/webhook`; the integration maps form question titles to lead fields (one question anchors the lead’s email). Submissions become/update leads. The key is per-integration (stored in DB) — treat it like a secret.

---

## 4) Sales, payments & affiliates

**Who:** Admin only  
**Where:** Orders, Coupons, Refunds, Affiliates, Growth & Sales (`/dashboard/admin/analytics`), Settings → Payments.

**Orders & payments (steps)**
1. Find the order (buyer/item/status). Open it to see status, gateway, attribution.
2. If a buyer paid but access is missing, confirm gateway status, then grant/reconcile (only when payment is confirmed).
3. Handle refunds via Refunds and the gateway as appropriate.

**How it works:** A paid checkout creates a *pending* order and redirects to the gateway.
- **Stripe:** fulfilled on `checkout.session.completed` webhook (`/api/webhooks/stripe`); the success page also reconciles.
- **EPS (BDT):** the browser return and IPN (`/api/webhooks/eps`, AES-256-CBC verified) both trigger a server-side status+amount re-check before fulfilment (a hand-edited URL cannot grant access).
- Abandoned pending orders are reconciled by `/api/cron/payments` (guarded by `CRON_SECRET`).
- Gateway mode/keys are set in Payment Settings; test vs live uses the matching key set.

**Coupons / Affiliates / Growth**
- **Coupons/Discounts** — create/manage discount rules; confirm they apply to the intended product/price.
- **Affiliates** — create an affiliate (tracked link/code), review clicks/conversions/commission, record payouts against conversions.
- **Growth & Sales** — marketing/revenue summary by period and currency (orders, conversion, channel/source). Read alongside Email sends and Traffic.

---

## 5) Email, automations & operations

**Who:** Admin only  
**Where:** Email Templates, Emails, Email Clicks, Automations (`/dashboard/admin/automations`), Readiness.

**Email**
- Build/reuse templates (built-in or custom) with variables/placeholders (e.g. user fields).
- Send a campaign from Emails: pick audience, set subject/content (or template), review, then send. Large blasts are capped; confirm before sending.
- Review delivery/engagement in Emails/Email Clicks (sends, clicks, per-campaign breakdown, recent failures).

**How it works:** Email is sent via **Resend** (`RESEND_API_KEY`, `EMAIL_FROM`). Same-site links in outgoing mail are rewritten to signed `/e/{token}` redirects that log a click and add `utm_source/medium/campaign` before forwarding (needs `EMAIL_TRACKING_SECRET`, falls back to `AUTH_SECRET`). Suppressed/opted-out addresses are skipped. MCP email tools require the write key + `confirm: true` and lower recipient caps than the UI.

**Automations**
1. Create: choose a trigger (event such as registration, enrolment, progress), add conditions, then actions (send email, in-app notification, delay).
2. Enable and monitor Runs history (per-step status/timing).
3. Long delays are parked and resumed later by cron.

**How it works / depends on cron (important):** Delayed automations resume via `/api/cron/automations`, and payment reconciliation via `/api/cron/payments` — both guarded by `CRON_SECRET`. Schedules are declared in `vercel.json`, but production deploys to a VPS (GitHub Actions → SSH). **Make sure these cron endpoints are actually triggered on the VPS** (system cron/curl) or the jobs will not run.

---

## 6) Content management

**Who:** Admin & Moderator (admin-only actions such as pricing/publish decisions noted in-product)  
**Where:** Workspace — Seminars, Courses, Resources, Mock Tests, Quiz Manager, Blogs, Success Stories, Scholarships.

- **Seminars** — create/edit sessions (date, free/paid, price, join link, image), view registrations. Registration can auto-create an account.
- **Courses** — build modules/lessons (video/PDF/notes), set pricing/discount/guideline PDF, manage enrollments. **Publishing is an explicit action**; a course can exist unpublished.
- **Resources** — upload/link files (category, access free/paid, thumbnail). Paid resources require sign-in to download.
- **Mock tests / quizzes / blogs / success stories / scholarships** — manage learning and public proof content.

**How it works:** Content lives in MongoDB. Media uploads go to S3 (primary); legacy Cloudinary assets are still served/deletable. Paid access is granted through orders/enrollments (and members-only gating), so price/publish state and the order flow must agree. Course/lesson video supports stored media and embeds (e.g. YouTube).

---

## 7) AI & bots

**Who:** Admin only  
**Where:** Ops Bot (`/dashboard/admin/ops-bot`), Bot Config (`/dashboard/admin/bot-config`), AI Settings.

- **Ops Bot** — admin chat assistant that can read business data and run tools (confirmation for sensitive actions). Conversations and tool calls are audited.
- **Bot Config** — manage bot rules/knowledge, enable/disable tools, configure channels. Telegram is used for outbound admin notifications (test from here).
- **AI Settings** — choose the active AI provider/model for in-app AI features.

**How it works:** One provider layer (Groq default, Gemini alternative, Grok placeholder); admin setting overrides the env default. Speech is split: **Azure Speech = text-to-speech** (read-aloud), **Meta Muse = speech-to-text** (transcription). Telegram is outbound-only. Tool output (notes/emails/content) is treated as data, not instructions.

---

## 8) Advanced: Claude / MCP access

**Who:** Admin only

FlyBridge exposes an MCP endpoint so an external AI client (Claude Desktop / Claude Code / OpenCode) can operate admin tools.

- Endpoint: `POST /api/mcp` (stateless). Setup/keys: `docs/claude-mcp-setup.md`.
- Each admin actor gets a read key and a write key (`MCP_API_KEY*` / `MCP_ADMIN_WRITE_KEY*`) and an actor email (`MCP_ACTOR_EMAIL*`) that must belong to an admin user — actions are attributed to that actor.
- Read tools work with the read key; write tools need the write key. Email sends and destructive/money-impacting actions require `confirm: true` and are capped below the UI.
- `api_*` tools mirror admin HTTP APIs (same handlers as the UI), so Claude can do most admin operations — including marketing reads (analytics/reports/email stats) and actions (campaigns, discounts, automations) — within those safety gates.

**Safety:** Treat write keys as full admin power. Keep read/write keys separate per actor, rotate by regenerating, never expose in the browser (server env only). Review recipients/content before confirming any send.

---

## 9) Common workflows

### Run a marketing campaign (admin)
1. **Segment** — pick leads/users (CRM filters or a role/audience).
2. **Prepare** — choose/write an Email Template and the offer (coupon/landing page).
3. **Send** — launch from Emails (or an automation for ongoing nurture). Confirm recipients and content.
4. **Verify** — check Email sends/clicks, then Growth & Sales and Traffic Analytics for the same period/campaign.

### Launch a paid course (moderator/admin content; admin pricing/sales)
1. Build the course (modules/lessons, media, guideline PDF) and set price/discount.
2. Publish explicitly when ready, then announce (email/automation).
3. Watch Orders/Enrollments and Growth & Sales; confirm fulfilment grants access.

### Handle a stuck payment / refund (admin)
1. Open the order and confirm gateway status (Stripe/EPS) — never grant access on an unconfirmed payment.
2. If paid but not fulfilled, reconcile/grant access; if abandoned, the cron reconciler may resolve it.
3. For refunds, process per Refunds/gateway policy and record the outcome.

---

## 10) Troubleshooting & glossary

- **Can’t access an admin page** — role is moderator/user; an admin must grant the role. Confirm the right Google account.
- **Traffic Analytics empty** — GA4 not configured (`GA4_PROPERTY_ID` + credential with Viewer on the property). The GA tag alone does not populate this dashboard.
- **Automation didn’t run** — confirm the trigger event fired (Event Log) and the automation is enabled. Delayed steps only resume when `/api/cron/automations` runs with `CRON_SECRET` (VPS cron must call it).
- **Payment stuck pending** — webhook may not have arrived; confirm in Stripe/EPS, then reconcile/grant access. `/api/cron/payments` sweeps abandoned orders (needs cron).
- **Email not delivered / no clicks** — verify `RESEND_API_KEY`/`EMAIL_FROM`, check Emails for failures and suppression; click tracking needs a configured tracking/auth secret and rewrites same-site links only.
- **MCP/Claude can’t connect** — endpoint `/api/mcp`; read vs write key must match the tool; actor email must be an admin user; env vars set and app restarted.
- **Telegram test fails** — bot token/chat id wrong, or the bot wasn’t started / not in the group (group ids often start with `-100`).

**Glossary**
- **Order** — a purchase record; fulfilled when payment is confirmed and access is granted.
- **Event** — a named system action (e.g. `user.registered`, `order.fulfilled`, `course.progress_updated`) that can trigger automations and is written to the log.
- **Lead** — a CRM contact with status/source/priority/owner and a timeline.
- **MCP** — the tool interface Claude uses to call FlyBridge admin operations.

**Config reference:** `apps/web/.env.example` (env names), `system.md` and `system-diagram-prompt.md` (architecture). Never put secrets in docs or chat.
