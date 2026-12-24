# FlyBridge — System Diagram Generative Prompt

This file is **not** a feature list. It is a self-contained prompt you paste into a
diagram-capable tool (Claude / ChatGPT, Mermaid Live, Excalidraw, or an image
generator) to produce an **infrastructure / system-architecture diagram** of how
FlyBridge is built: what runs where, which engine handles which job, and how the
pieces talk to each other.

---

## How to use

1. Copy everything inside the **PROMPT** block below.
2. Paste it into your tool of choice and add one line at the end, e.g.:
   - `Output Mermaid flowchart code.` (best — editable, renders in GitHub)
   - `Output Excalidraw JSON.`
   - `Output a 16:9 PNG-style diagram description for an image model.`
3. If the tool invents services, re-paste the **Ground rules** section alone.

Appendix A is the verified inventory the prompt was written from (keep it in sync
when you add or drop a vendor). Appendix B is a ready-made Mermaid version you can
render today.

---

## PROMPT

> You are a principal systems architect. Draw ONE system-architecture diagram for
> the **FlyBridge** web platform. The diagram shows **how the system is built** —
> runtime topology, engines, and integrations. It must **not** show product
> features, pages, user journeys, or UI screens.
>
> ### Ground rules
> - Use **only** the components listed below. Do not invent services, queues,
>   caches, or vendors. If something is not listed, leave it out.
> - Never print secret values. Where a credential is required, label the edge
>   with the **env var name** only (e.g. `GROQ_API_KEY`).
> - Group nodes into the layers given. One box per system, not per feature.
> - Label every arrow with **what flows** and **how** (HTTPS, webhook, cron,
>   SDK, presigned URL, browser pixel, server-side API).
> - Distinguish direction: **inbound webhook** (vendor → app) vs **outbound API
>   call** (app → vendor) vs **browser-side** (visitor's browser → vendor).
> - Mark async/scheduled edges with a dashed line and a clock icon.
> - Add a small legend for: solid = synchronous request, dashed = scheduled/async,
>   dotted = browser-side, thick = primary data path.
> - Output must be readable at 1920×1080 without zooming; keep labels short.
>
> ### Layer 1 — Clients
> - **Visitor / learner browser** (desktop + mobile web; mobile dashboard is a
>   bottom-tab shell in the same app). Runs React 18, Tailwind CSS, ECharts
>   (admin charts), html2canvas + jsPDF + qrcode (certificate rendering).
> - **Admin / moderator browser** — same app, role-gated routes.
> - **External AI clients over MCP** — Claude Desktop / Claude Code / OpenCode
>   calling `POST /api/mcp` with per-actor bearer keys.
> - **Google Forms** — third-party form tool that POSTs submissions into the app.
>
> ### Layer 2 — Hosting & delivery
> - **GitHub** — source of truth; `main` branch.
> - **GitHub Actions** (`.github/workflows/deploy.yml`) — on push to `main`, SSH
>   into the server with a base64 key + pinned known_hosts and runs
>   `/home/deploy/deploy-flybridge.sh`. Secrets: `VPS_SSH_KEY_B64`,
>   `VPS_KNOWN_HOSTS`, `VPS_HOST`, `VPS_USER`. No test/build CI workflow exists.
> - **Hostinger VPS** — single Linux host running the Next.js app as a long-lived
>   Node process (`next start`, managed by pm2/systemd), behind nginx/TLS.
>   Domain `flybridgeedu.com`.
> - **Vercel config present but not the deploy target** — `vercel.json` declares
>   two cron schedules; treat crons as *declared here, executed wherever the app
>   is hosted* and flag it as "verify".
>
> ### Layer 3 — Application (the only backend)
> - **Monolith: Next.js 14 App Router, TypeScript, Node.js runtime.** One process
>   serves pages, API route handlers, webhooks, cron endpoints and the MCP
>   endpoint. There is **no separate backend service, no message queue, no Redis**.
> - **Monorepo**: pnpm workspaces + Turborepo — `apps/web` (the app),
>   `packages/ui` (shared React components), `packages/config` (shared tsconfig).
> - **Internal engines inside the monolith** (draw these as sub-boxes of the app):
>   - **Auth/session engine** — Firebase Auth on the client (`signInWithRedirect`,
>     Google), ID token verified server-side against Google's JWKS with `jose`,
>     then a signed JWT session cookie (`AUTH_SECRET`). Roles: user / moderator /
>     admin.
>   - **Event bus (in-process)** — `lib/events`: named domain events
>     (`user.registered`, `order.fulfilled`, `course.progress_updated`, …) logged
>     to MongoDB and dispatched to handlers.
>   - **Automation engine** — trigger → condition → action graph stored in
>     MongoDB; actions = send email / in-app notification / delay. Long delays
>     persist as pending runs resumed by cron.
>   - **Email engine** — Resend SDK; bulk + campaign + transactional send paths,
>     suppression/opt-out list, send ledger, HTML templates, and **click tracking**
>     via HMAC-signed `/e/{token}` redirects (`EMAIL_TRACKING_SECRET`).
>   - **AI engine** — one provider abstraction (`lib/ai/provider.ts`) with
>     streaming chat; active provider chosen by admin setting, then env, then
>     first key present. Consumers: site chat widget, SOP generator, quiz
>     generation + grading, IELTS judge, blog generator, scholarship parser,
>     readiness, admin ops-bot.
>   - **Ops bot** — admin-only AI assistant with tool-calling over business data,
>     confirmation + audit log, and Telegram as an outbound notification channel.
>   - **Speech engine** — server-minted Azure token for TTS; STT proxied to Meta
>     Muse; TTS output cached as MP3 (memory + `public/`).
>   - **Media/storage engine** — presigned uploads, signed reads, range
>     streaming for video, deletion of stored refs.
>   - **Payments engine** — order creation, gateway adapters, webhook
>     verification, reconciliation/sweep of abandoned orders.
>   - **Leads/CRM engine** — lead store, custom fields, lists, import, Google
>     Forms webhook ingest.
>   - **Affiliate engine** — referral links, clicks, conversions, payouts.
>   - **Rate limiting** — in-memory per-process buckets (no shared store).
>
> ### Layer 4 — Data
> - **MongoDB Atlas** via Mongoose — the only database. ~70 collections covering
>   users, courses, enrollments, orders, seminars, resources, leads, affiliates,
>   automations, email logs/clicks, bot config, push subscriptions, certificates.
>   (`MONGODB_URI`, `MONGODB_DB`)
> - **Amazon S3** — primary media/object storage (`AWS_REGION`, `S3_BUCKET`,
>   `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`); presigned PUT for uploads,
>   presigned GET for private playback, HTTP range for video.
> - **Cloudinary** — legacy media only; kept for deleting/reading old assets
>   (`CLOUDINARY_*`). Mark it "legacy / draining".
> - **Local disk** — pre-generated TTS MP3s and certificate templates under
>   `apps/web/public`.
>
> ### Layer 5 — Third-party engines (what handles what)
> | Job | Engine | Direction | Key env vars |
> | --- | --- | --- | --- |
> | Transactional + campaign email | **Resend** | app → API | `RESEND_API_KEY`, `EMAIL_FROM` |
> | LLM (default) | **Groq** (OpenAI-compatible) | app → API | `GROQ_API_KEY`, `GROQ_MODEL` |
> | LLM (alternative) | **Google Gemini** | app → API | `GEMINI_API_KEY`, `GEMINI_MODEL` |
> | LLM (placeholder) | **xAI Grok** | app → API | `GROK_API_KEY` |
> | Text-to-speech (read-aloud) | **Azure AI Speech** (Dragon HD voices, SSML) | app → token endpoint; browser → Azure | `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_SPEECH_VOICE*` |
> | Speech-to-text | **Meta Muse Voice Transcribe** (`api.meta.ai/v1/asr/transcribe`) | app → API | `META_MODEL_API_KEY`, `META_TRANSCRIBE_MODEL` |
> | Card payments | **Stripe Checkout** (hosted) | app → API; Stripe → webhook `/api/webhooks/stripe` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
> | BDT payments | **EPS (Easy Payment System, Bangladesh)** — hosted redirect + IPN | app → API; EPS → webhook `/api/webhooks/eps` (AES-256-CBC) | `EPS_*`, `EPS_*_IPN_SECRET` |
> | Google sign-in | **Firebase Auth / Google Identity** | browser → Google; app verifies via JWKS | `NEXT_PUBLIC_FIREBASE_*`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `AUTH_SECRET` |
> | Web analytics | **Google Analytics 4** — gtag in browser + **GA4 Data API** read back for the admin dashboard | browser → GA4; app → Data API | `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `GA4_PROPERTY_ID`, `GOOGLE_SERVICE_ACCOUNT_*` / `GOOGLE_OAUTH_*` |
> | Ad tracking | **Meta Pixel** (browser) + **Meta Conversions API** (server-side Purchase) | browser → Meta; app → Graph API | `NEXT_PUBLIC_META_PIXEL_ID`, `META_CAPI_TOKEN` |
> | Browser push notifications | **Web Push (VAPID)** — push services | app → push service → browser | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |
> | Admin notifications | **Telegram Bot API** | app → Telegram (outbound only) | bot token + chat ids stored in DB config |
> | Lead capture | **Google Forms** | Google → app webhook `/api/integrations/google-forms/[key]/webhook` | per-integration key in DB |
> | Video hosting for course content | **YouTube** (embeds/links only) | browser → YouTube | — |
> | AI tool access | **Model Context Protocol** — `@modelcontextprotocol/sdk` at `/api/mcp` | external AI client → app | `MCP_API_KEY*`, `MCP_ADMIN_WRITE_KEY*`, `MCP_ACTOR_EMAIL*` |
>
> ### Layer 6 — Scheduled / background
> - `/api/cron/automations` — resumes pending automation runs (daily in
>   `vercel.json`). Guarded by `CRON_SECRET`.
> - `/api/cron/payments` — reconciles pending orders (daily in `vercel.json`).
>   Guarded by `CRON_SECRET`.
> - Both are plain HTTP route handlers; no scheduler service, no queue.
>
> ### Required edges (do not omit)
> 1. GitHub → GitHub Actions → SSH → VPS → Next.js process (deploy path).
> 2. Browser → app pages/API (HTTPS, session cookie).
> 3. Browser → Firebase/Google sign-in; app → Google JWKS (token verify).
> 4. App → MongoDB Atlas (Mongoose) as the thick primary data path.
> 5. Browser → S3 presigned upload; app → S3 presigned/range read; app → Cloudinary (legacy deletes).
> 6. App → Resend; Resend → recipient inbox; recipient click → app `/e/{token}` → EmailClick in MongoDB.
> 7. App → Groq / Gemini / Grok (streaming).
> 8. App → Azure Speech (token + SSML TTS); browser → Azure with token; app → Meta Muse (STT).
> 9. App → Stripe Checkout (redirect); Stripe → `/api/webhooks/stripe`; app → EPS (redirect + status re-query); EPS → `/api/webhooks/eps`.
> 10. Browser → GA4 gtag and Meta Pixel; app → GA4 Data API and Meta Conversions API.
> 11. App → Web Push service → browser; app → Telegram.
> 12. Google Forms → app webhook → leads in MongoDB.
> 13. External AI client → `/api/mcp` → same route handlers the admin UI uses.
> 14. Cron → `/api/cron/*` → automation engine / payments reconciliation.
>
> ### Annotations to place on the diagram
> - "Single Next.js monolith — no separate backend, no queue, no Redis."
> - "MongoDB Atlas is the only database."
> - "S3 primary, Cloudinary legacy."
> - "Email = Resend (there is no SendGrid in this system)."
> - "STT = Meta Muse; Azure Speech is TTS only."
> - "All secrets live in server env files on the VPS; only `NEXT_PUBLIC_*` reaches the browser."
> - "Rate limiting is per-process in memory."

---

## Appendix A — Verified inventory (source of truth)

Read from the repo on 2026-12-24. Update this when a vendor changes.

| Area | Reality | Where to check |
| --- | --- | --- |
| Repo layout | pnpm workspace + Turborepo: `apps/web`, `packages/ui`, `packages/config` | `package.json`, `pnpm-workspace.yaml`, `turbo.json` |
| Framework | Next.js 14 App Router, React 18, TypeScript, Tailwind, ECharts | `apps/web/package.json` |
| Runtime deps of note | `mongoose`, `resend`, `stripe`, `firebase`, `jose`, `@aws-sdk/client-s3`, `cloudinary`, `@google-analytics/data`, `@modelcontextprotocol/sdk`, `microsoft-cognitiveservices-speech-sdk`, `web-push`, `jspdf`, `html2canvas`, `qrcode`, `zod` | `apps/web/package.json` |
| Database | MongoDB Atlas via Mongoose | `src/lib/db.ts`, `src/lib/models/*` |
| Auth | Firebase Auth (client) + `jose` JWKS verify + signed session cookie | `src/lib/firebase.ts`, `src/lib/auth/token.ts`, `src/lib/auth/session.ts` |
| Email | Resend + click tracking + suppression + bulk/campaign | `src/lib/email.ts`, `src/lib/email/*`, `src/lib/email-tracking.ts` |
| AI | Groq default, Gemini alt, Grok placeholder; admin-selectable | `src/lib/ai/provider.ts`, `src/lib/ai/*` |
| TTS | Azure Speech, token minted server-side, SSML, cached MP3 | `src/app/api/speech-token`, `src/app/api/tts`, `src/lib/spoken-english/tts.ts` |
| STT | Meta Muse Voice Transcribe | `src/app/api/transcribe`, `src/lib/speech/meta.ts` |
| Storage | S3 primary (presign, range), Cloudinary legacy | `src/lib/s3.ts`, `src/lib/s3-presign.ts`, `src/lib/storage.ts`, `src/lib/cloudinary.ts` |
| Payments | Stripe Checkout + EPS, webhook + reconciliation | `src/lib/payments/*`, `src/app/api/webhooks/*` |
| Analytics | GA4 gtag + GA4 Data API; Meta Pixel + Conversions API | `src/lib/analytics/*`, `src/lib/meta-capi.ts`, `src/lib/meta-events.ts` |
| Notifications | In-app (DB), Web Push (VAPID), Telegram (outbound) | `src/lib/notifications.ts`, `src/lib/push.ts`, `src/lib/notifications/telegram.ts` |
| Automation | In-process event bus + DB-stored graph + cron resume | `src/lib/events/*`, `src/lib/automation/*` |
| MCP | Stateless MCP server at `/api/mcp`, per-actor read/write keys, audit log | `src/lib/mcp/*`, `docs/claude-mcp-setup.md` |
| Leads | Lead CRM + Google Forms webhook ingest | `src/lib/models/lead*.ts`, `src/app/api/integrations/google-forms/*` |
| Deploy | GitHub Actions → SSH → Hostinger VPS script | `.github/workflows/deploy.yml` |
| Crons | Declared in `vercel.json`; app is deployed to a VPS — confirm the actual trigger | `vercel.json`, `src/app/api/cron/*` |
| Secrets | `apps/web/.env` and `apps/web/.env.local` on the server; `NEXT_PUBLIC_*` is browser-safe | `apps/web/.env.example` |

### Corrections to common assumptions
- **No SendGrid.** Email is Resend.
- **No OpenAI / Anthropic in the app.** LLMs are Groq, Gemini, Grok. Claude only appears as an external MCP *client*.
- **Azure is TTS only.** Speech-to-text moved to Meta Muse.
- **No separate API server.** Everything is Next.js route handlers in one process.
- **No queue or Redis.** Async work is MongoDB-persisted + cron-resumed.

---

## Appendix B — Reference Mermaid rendering

Renders on GitHub; paste into <https://mermaid.live> to edit.

```mermaid
flowchart TB
  %% ── Clients ─────────────────────────────────────────────
  subgraph clients["Clients"]
    browser["Visitor / learner / admin browser<br/>React 18 + Tailwind + ECharts"]
    mcpclient["External AI clients<br/>Claude Desktop / Claude Code / OpenCode"]
    gforms["Google Forms"]
  end

  %% ── Delivery ────────────────────────────────────────────
  subgraph delivery["Source & delivery"]
    gh["GitHub (main)"]
    gha["GitHub Actions<br/>deploy.yml"]
    vps["Hostinger VPS<br/>nginx + TLS + pm2/systemd"]
  end

  %% ── Application ─────────────────────────────────────────
  subgraph app["Next.js 14 App Router monolith (single Node process)"]
    pages["Pages + API route handlers"]
    auth["Auth/session<br/>jose JWT cookie"]
    events["Event bus (in-process)"]
    auto["Automation engine<br/>graph + pending runs"]
    emaileng["Email engine<br/>templates, bulk, suppression, click tracking"]
    aieng["AI engine<br/>provider abstraction, streaming"]
    opsbot["Ops bot<br/>tool-calling + audit"]
    speech["Speech engine<br/>TTS cache, STT proxy"]
    media["Media engine<br/>presign, signed read, range"]
    pay["Payments engine<br/>orders, webhooks, reconcile"]
    leads["Leads / CRM + affiliate"]
    mcp["MCP server /api/mcp"]
    cron["Cron routes<br/>/api/cron/automations<br/>/api/cron/payments"]
  end

  %% ── Data ────────────────────────────────────────────────
  subgraph data["Data"]
    mongo[("MongoDB Atlas<br/>Mongoose, ~70 collections")]
    s3[("Amazon S3<br/>primary media")]
    cloud[("Cloudinary<br/>legacy media")]
    disk["Local disk<br/>TTS mp3, cert templates"]
  end

  %% ── Third party ─────────────────────────────────────────
  subgraph vendors["Third-party engines"]
    resend["Resend<br/>email"]
    groq["Groq<br/>LLM default"]
    gemini["Google Gemini<br/>LLM alt"]
    grok["xAI Grok<br/>LLM placeholder"]
    azure["Azure AI Speech<br/>TTS only"]
    muse["Meta Muse<br/>speech-to-text"]
    stripe["Stripe Checkout"]
    eps["EPS Bangladesh"]
    firebase["Firebase Auth / Google"]
    ga4["GA4<br/>gtag + Data API"]
    meta["Meta Pixel + Conversions API"]
    push["Web Push (VAPID)"]
    tg["Telegram Bot API"]
    yt["YouTube embeds"]
  end

  %% deploy path
  gh --> gha -->|"SSH"| vps --> pages

  %% client edges
  browser -->|"HTTPS + session cookie"| pages
  browser -.->|"signInWithRedirect"| firebase
  auth -->|"JWKS verify"| firebase
  browser -.->|"presigned PUT"| s3
  browser -.->|"pixel / gtag"| meta
  browser -.->|"gtag"| ga4
  browser -.->|"embeds"| yt
  browser -.->|"TTS with token"| azure
  mcpclient -->|"HTTPS + bearer key"| mcp
  gforms -->|"webhook"| leads

  %% internal
  pages --- auth
  pages --- events
  events --> auto
  auto --> emaileng
  pages --- aieng
  pages --- opsbot
  opsbot --> aieng
  pages --- speech
  pages --- media
  pages --- pay
  pages --- leads
  mcp --> pages
  cron -.->|"scheduled"| auto
  cron -.->|"scheduled"| pay

  %% data
  app ==>|"primary data path"| mongo
  media --> s3
  media --> cloud
  speech --> disk

  %% vendor edges
  emaileng -->|"API"| resend
  resend -.->|"recipient click /e/{token}"| emaileng
  aieng -->|"stream"| groq
  aieng -->|"stream"| gemini
  aieng -->|"stream"| grok
  speech -->|"token + SSML"| azure
  speech -->|"audio"| muse
  pay -->|"checkout redirect"| stripe
  stripe -->|"webhook"| pay
  pay -->|"redirect + status"| eps
  eps -->|"IPN webhook"| pay
  app -->|"Data API read"| ga4
  pay -->|"server-side Purchase"| meta
  app -->|"VAPID"| push
  push -.-> browser
  events -->|"outbound"| tg
```

---

## Maintenance

When you add or remove a vendor:
1. Update the table in **Appendix A** and the matching row in the prompt's
   **Layer 5**.
2. Update `apps/web/.env.example` (it is the de-facto integration registry).
3. Re-render Appendix B, or re-run the prompt.
