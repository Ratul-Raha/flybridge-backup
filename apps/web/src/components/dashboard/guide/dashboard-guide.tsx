import Link from "next/link";
import type { ReactNode } from "react";

type Role = "admin" | "moderator";

type Audience = "admin" | "both";

type Section = {
  id: string;
  title: string;
  audience: Audience;
  body: ReactNode;
};

function Badge({ audience }: { audience: Audience }) {
  const admin = audience === "admin";
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold"
      style={{
        background: admin ? "rgba(111,76,224,0.12)" : "rgba(28,142,106,0.12)",
        color: admin ? "#6B4CE0" : "#1C8E6A",
      }}
    >
      {admin ? "Admin only" : "Admin & Moderator"}
    </span>
  );
}

function Callout({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warn";
  title: string;
  children: ReactNode;
}) {
  const warn = tone === "warn";
  return (
    <div
      className="mt-4 rounded-2xl border px-4 py-3 text-[13px] leading-6"
      style={{
        borderColor: warn ? "rgba(214,122,58,0.35)" : "var(--line)",
        background: warn ? "rgba(214,122,58,0.08)" : "var(--bg-soft)",
        color: "var(--ink-soft)",
      }}
    >
      <p className="font-semibold" style={{ color: warn ? "#B85C1E" : "var(--ink)" }}>
        {title}
      </p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="mt-3 list-decimal space-y-2 pl-5 text-[13.5px] leading-7" style={{ color: "var(--ink-soft)" }}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ol>
  );
}

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-[13.5px] leading-7" style={{ color: "var(--ink-soft)" }}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="mt-3 text-[13.5px] leading-7" style={{ color: "var(--ink-soft)" }}>
      <span className="font-semibold" style={{ color: "var(--ink)" }}>{label}:</span> {children}
    </p>
  );
}

function A({ href, children }: { href: string; children: ReactNode }) {
  const external = href.startsWith("http");
  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className="underline underline-offset-2"
      style={{ color: "var(--brand)" }}
    >
      {children}
    </Link>
  );
}

function K({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-md px-1.5 py-0.5 text-[12px]" style={{ background: "var(--bg-soft)", color: "var(--ink)" }}>
      {children}
    </code>
  );
}

function SectionCard({ section }: { section: Section }) {
  return (
    <section
      id={section.id}
      className="scroll-mt-24 rounded-2xl border p-6 md:p-7"
      style={{ borderColor: "var(--line)", background: "var(--bg-card)" }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[20px] font-semibold tracking-tight" style={{ color: "var(--ink)" }}>
          {section.title}
        </h2>
        <Badge audience={section.audience} />
      </div>
      <div className="mt-4">{section.body}</div>
    </section>
  );
}

export function DashboardGuide({ role }: { role: Role }) {
  const sections: Section[] = [
    {
      id: "getting-started",
      title: "Getting started & roles",
      audience: "both",
      body: (
        <>
          <p className="text-[13.5px] leading-7" style={{ color: "var(--ink-soft)" }}>
            This panel runs the FlyBridge platform. What you see depends on your role. You are signed in as{" "}
            <span className="font-semibold" style={{ color: "var(--ink)" }}>{role}</span>.
          </p>
          <Bullets
            items={[
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Admin</span> — full access: people, sales, automations, analytics, AI/bots, settings, and content.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Moderator</span> — content workspace (seminars, courses, resources, mock tests, quizzes, blogs, success stories, scholarships) plus own account/settings. No access to Administration sections (users, orders, CRM, automations, analytics, bots, roles).</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>User</span> — learner dashboard only (no admin panel).</>,
            ]}
          />
          <Field label="How access is granted">A person signs in with Google first, then an admin promotes them from <A href="/dashboard/admin/users">Administration → Users</A> (or via the CLI <K>pnpm --filter @flybridge/web promote &lt;email&gt; admin|moderator|user</K>).</Field>
          <Field label="How it works">Sign-in uses Google (Firebase). The server verifies the Google ID token and issues a signed session cookie; every admin/moderator page checks that session and role on the server. Moderators are redirected away from admin-only pages.</Field>
        </>
      ),
    },
    {
      id: "dashboard-monitoring",
      title: "Dashboard & monitoring",
      audience: "admin",
      body: (
        <>
          <Field label="Where"> <A href="/dashboard/admin">Administration → Dashboard</A>, <A href="/dashboard/admin/usage">Usage Analytics</A>, <A href="/dashboard/admin/traffic-analytics">Traffic Analytics</A>, <A href="/dashboard/admin/events">Event Log</A>.</Field>
          <Bullets
            items={[
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Dashboard</span> — daily snapshot of the business (recent activity/orders/signups). Start here to spot anything unusual.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Usage Analytics</span> — how people use the product (feature usage over a period).</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Traffic Analytics</span> — live site traffic (active users, page views, sources, devices, countries, peak/avg concurrency, today’s hourly shape). Auto-refreshes.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Event Log</span> — the audit trail of system events (registrations, orders, content changes). Use it to answer “what happened, and when?”.</>,
            ]}
          />
          <Callout title="How it works">
            Traffic is read back from the Google Analytics 4 Data API (the on-site GA4 tag only <em>sends</em> data). It needs <K>GA4_PROPERTY_ID</K> and a Google credential (<K>GOOGLE_SERVICE_ACCOUNT_*</K> or <K>GOOGLE_OAUTH_*</K>) with Viewer access to the GA4 property. If those are missing the page shows setup instructions instead of numbers. Events are recorded by the app’s in-process event bus into MongoDB.
          </Callout>
        </>
      ),
    },
    {
      id: "people-crm",
      title: "People & CRM",
      audience: "admin",
      body: (
        <>
          <Field label="Where"> <A href="/dashboard/admin/users">Users</A>, <A href="/dashboard/admin/roles">Roles &amp; Permissions</A>, <A href="/dashboard/admin/crm/leads">CRM → Leads</A> (plus Lists, Forms, Integrations).</Field>
          <p className="mt-3 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Users</p>
          <Bullets
            items={[
              "Search and filter users; open a user to review profile, enrollments and download history.",
              "Change a user’s role or subscription/plan. Grant or revoke access when needed (e.g. manual enrollment support).",
            ]}
          />
          <p className="mt-4 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>CRM (leads)</p>
          <Bullets
            items={[
              "Create/import leads; track status, source, priority, owner, and follow-up dates.",
              "Open a lead for the full timeline: notes, linked orders, wishlists, seminar registrations.",
              "Use Lists/Fields to organize and extend lead data; use Forms/Integrations to capture leads automatically.",
            ]}
          />
          <Callout title="How it works (Google Forms capture)">
            Each Google Forms integration gets a secret webhook key. The form posts to <K>/api/integrations/google-forms/[key]/webhook</K>; the integration maps form question titles to lead fields (one question anchors the lead’s email). Submissions become/update leads in the CRM. The key is per-integration (stored in the database) — treat it like a secret.
          </Callout>
        </>
      ),
    },
    {
      id: "sales",
      title: "Sales, payments & affiliates",
      audience: "admin",
      body: (
        <>
          <Field label="Where"> <A href="/dashboard/admin/orders">Orders</A>, <A href="/dashboard/admin/discounts">Coupons</A>, <A href="/dashboard/admin/refunds">Refunds</A>, <A href="/dashboard/admin/affiliates">Affiliates</A>, <A href="/dashboard/admin/analytics">Growth &amp; Sales</A>, and <A href="/dashboard/settings/payments">Settings → Payments</A>.</Field>
          <p className="mt-3 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Orders &amp; payments</p>
          <Steps
            items={[
              "Find the order (by buyer/item/status). Open it to see its status, gateway, and attribution.",
              "If a buyer paid but access is missing, confirm the gateway status, then use the order’s grant/reconcile action (only when payment is confirmed).",
              "For refunds, record/handle via Refunds and the gateway as appropriate.",
            ]}
          />
          <Callout title="How it works">
            A paid checkout creates a <em>pending</em> order and redirects to the gateway. <span className="font-medium" style={{ color: "var(--ink)" }}>Stripe</span>: fulfilment happens on the <K>checkout.session.completed</K> webhook (<K>/api/webhooks/stripe</K>); success page also reconciles. <span className="font-medium" style={{ color: "var(--ink)" }}>EPS (BDT)</span>: the browser return and the IPN (<K>/api/webhooks/eps</K>, AES-256-CBC verified) both trigger a server-side status+amount re-check before fulfilment (a hand-edited URL cannot grant access). Abandoned pending orders are reconciled by <K>/api/cron/payments</K> (guarded by <K>CRON_SECRET</K>). Gateway mode/keys are set in Payment Settings; test vs live uses the matching key set.
          </Callout>
          <p className="mt-4 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Coupons, affiliates, growth</p>
          <Bullets
            items={[
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Coupons/Discounts</span> — create and manage discount rules; confirm the discount applies to the intended product/price.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Affiliates</span> — create an affiliate (gets a tracked link/code), review clicks/conversions/commission, and record payouts against conversions.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Growth &amp; Sales</span> — marketing/revenue summary by period and currency (orders, conversion, channel/source). Use it with Email sends and Traffic to judge a campaign.</>,
            ]}
          />
        </>
      ),
    },
    {
      id: "email-automation",
      title: "Email, automations & operations",
      audience: "admin",
      body: (
        <>
          <Field label="Where"> <A href="/dashboard/admin/email-templates">Email Templates</A>, <A href="/dashboard/admin/emails">Emails</A>, <A href="/dashboard/admin/email-clicks">Email Clicks</A>, <A href="/dashboard/admin/automations">Automations</A>, <A href="/dashboard/admin/readiness">Readiness</A>.</Field>
          <p className="mt-3 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Email</p>
          <Bullets
            items={[
              "Build/reuse templates (built-in or custom). Templates support variables/placeholders (e.g. user fields).",
              "Send a campaign from Emails: pick an audience, set subject/content (or a template), review, then send. Large blasts are capped; confirm before sending.",
              "Review delivery and engagement in Emails/Email Clicks (sends, clicks, per-campaign breakdown, recent failures).",
            ]}
          />
          <Callout title="How it works">
            Email is sent via <span className="font-medium" style={{ color: "var(--ink)" }}>Resend</span> (<K>RESEND_API_KEY</K>, <K>EMAIL_FROM</K>). Same-site links in outgoing mail are rewritten to signed <K>/e/&#123;token&#125;</K> redirects that log a click and add <K>utm_source/medium/campaign</K> before forwarding (tracking needs <K>EMAIL_TRACKING_SECRET</K> or falls back to <K>AUTH_SECRET</K>). Suppressed/opted-out addresses are skipped. MCP email tools require the write key + <K>confirm: true</K> and lower recipient caps than the UI.
          </Callout>
          <p className="mt-4 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Automations</p>
          <Steps
            items={[
              "Create an automation: choose a trigger (an event such as registration, enrolment, progress), add conditions, then actions (send email, in-app notification, delay).",
              "Enable it and monitor Runs history for per-step status/timing.",
              "For long delays, the run is parked and resumed later by the cron endpoint.",
            ]}
          />
          <Callout tone="warn" title="Depends on cron (important)">
            Delayed/pending automations resume via <K>GET/POST /api/cron/automations</K>, and payment reconciliation via <K>/api/cron/payments</K> — both guarded by <K>CRON_SECRET</K>. The schedules are declared in <K>vercel.json</K>, but production deploys to a VPS (GitHub Actions → SSH). Make sure these cron endpoints are actually triggered on the VPS (system cron/curl) or the jobs will not run.
          </Callout>
        </>
      ),
    },
    {
      id: "content",
      title: "Content management",
      audience: "both",
      body: (
        <>
          <Field label="Where"> Workspace menu: <A href="/dashboard/seminars">Seminars</A>, <A href="/dashboard/courses">Courses</A>, <A href="/dashboard/resources">Resources</A>, <A href="/dashboard/mock-tests">Mock Tests</A>, <A href="/dashboard/quiz-manager">Quiz Manager</A>, <A href="/dashboard/blogs">Blogs</A>, <A href="/dashboard/success-stories">Success Stories</A>, <A href="/dashboard/scholarships">Scholarships</A>. (Admins/moderators manage here; regular users see their own views.)</Field>
          <Bullets
            items={[
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Seminars</span> — create/edit sessions (date, type free/paid, price, join link, image), view registrations. Registration can auto-create an account.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Courses</span> — build modules/lessons (video/PDF/notes), set pricing/discount/guideline PDF, manage enrollments. Publishing is an explicit action; a course can exist unpublished.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Resources</span> — upload/link files (category, access free/paid, thumbnail). Paid resources require sign-in to download.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Mock tests / quizzes / blogs / success stories / scholarships</span> — manage the learning content and public proof content shown on the site.</>,
            ]}
          />
          <Callout title="How it works">
            Content lives in MongoDB. Media uploads go to S3 (primary); legacy Cloudinary assets are still served/deletable. Paid access is granted through orders/enrollments (and members-only gating), so price/publish state and the order flow must agree. Course/lesson video supports stored media and embeds (e.g. YouTube).
          </Callout>
        </>
      ),
    },
    {
      id: "ai-bots",
      title: "AI & bots",
      audience: "admin",
      body: (
        <>
          <Field label="Where"> <A href="/dashboard/admin/ops-bot">Ops Bot</A>, <A href="/dashboard/admin/bot-config">Bot Config</A>, plus AI Settings (admin settings area).</Field>
          <Bullets
            items={[
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Ops Bot</span> — chat assistant for admins that can read business data and run tools (with confirmation for sensitive actions). Conversations and tool calls are audited.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Bot Config</span> — manage bot rules/knowledge, enable/disable tools, and configure channels. Telegram is used for outbound admin notifications (test channel from here).</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>AI Settings</span> — choose the active AI provider/model used by in-app AI features.</>,
            ]}
          />
          <Callout title="How it works">
            LLMs run through one provider layer (Groq default, Gemini alternative, Grok placeholder). The admin setting overrides the env default. Speech is split: <span className="font-medium" style={{ color: "var(--ink)" }}>Azure Speech = text-to-speech</span> (read-aloud) and <span className="font-medium" style={{ color: "var(--ink)" }}>Meta Muse = speech-to-text</span> (transcription). Telegram is outbound-only (no inbound webhook). Tool output (notes/emails/content) is treated as data, not instructions.
          </Callout>
        </>
      ),
    },
    {
      id: "mcp-advanced",
      title: "Advanced: Claude / MCP access",
      audience: "admin",
      body: (
        <>
          <p className="text-[13.5px] leading-7" style={{ color: "var(--ink-soft)" }}>
            FlyBridge exposes an MCP endpoint so an external AI client (Claude Desktop / Claude Code / OpenCode) can operate admin tools.
          </p>
          <Bullets
            items={[
              <>Endpoint: <K>POST /api/mcp</K> (stateless). Setup and key generation: see <K>docs/claude-mcp-setup.md</K> in the repo.</>,
              <>Each admin actor gets a read key and a write key (<K>MCP_API_KEY*</K> / <K>MCP_ADMIN_WRITE_KEY*</K>) and an actor email (<K>MCP_ACTOR_EMAIL*</K>) that must belong to an admin user — actions are attributed to that actor.</>,
              <>Read tools work with the read key; write tools need the write key. Email sends and destructive/money-impacting actions require <K>confirm: true</K> and are capped below the UI.</>,
              <>The <K>api_*</K> tools mirror the admin HTTP APIs (same handlers as the UI), so Claude can do most admin operations — including marketing reads (analytics/reports/email stats) and actions (campaigns, discounts, automations) — within those safety gates.</>,
            ]}
          />
          <Callout tone="warn" title="Safety">
            Treat write keys as full admin power. Keep read/write keys separate per actor, rotate by regenerating keys, and never expose them in the browser (server env only). Review recipients/content before confirming any send.
          </Callout>
        </>
      ),
    },
    {
      id: "workflows",
      title: "Common workflows",
      audience: "both",
      body: (
        <>
          <p className="mt-1 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Run a marketing campaign (admin)</p>
          <Steps
            items={[
              "Segment: pick leads/users (CRM filters or a role/audience).",
              "Prepare: choose/write an Email Template and the offer (coupon/landing page).",
              "Send: launch from Emails (or an automation for ongoing nurture). Confirm recipients and content.",
              "Verify: check Email sends/clicks, then Growth & Sales and Traffic Analytics for the same period/campaign.",
            ]}
          />
          <p className="mt-5 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Launch a paid course (admin/moderator for content, admin for pricing/sales)</p>
          <Steps
            items={[
              "Build the course (modules/lessons, media, guideline PDF) and set price/discount.",
              "Publish explicitly when ready, then announce (email/automation).",
              "Watch Orders/Enrollments and Growth & Sales; confirm fulfilment grants access.",
            ]}
          />
          <p className="mt-5 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Handle a stuck payment / refund (admin)</p>
          <Steps
            items={[
              "Open the order and confirm gateway status (Stripe/EPS) — never grant access on an unconfirmed payment.",
              "If paid but not fulfilled, use reconcile/grant-access; if abandoned, the cron reconciler may resolve it.",
              "For refunds, process per Refunds/gateway policy and record the outcome.",
            ]}
          />
        </>
      ),
    },
    {
      id: "troubleshooting",
      title: "Troubleshooting & glossary",
      audience: "both",
      body: (
        <>
          <Bullets
            items={[
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Can’t access an admin page</span> — you’re likely a moderator/user; an admin must grant the role. Confirm you’re signed in with the right Google account.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Traffic Analytics empty</span> — GA4 is not configured (needs <K>GA4_PROPERTY_ID</K> + credential with Viewer on the property). The GA tag alone does not populate this dashboard.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Automation didn’t run</span> — check the trigger event fired (Event Log) and the automation is enabled. Delayed steps only resume when <K>/api/cron/automations</K> runs with <K>CRON_SECRET</K> (VPS cron must call it).</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Payment stuck pending</span> — webhook may not have arrived; confirm in Stripe/EPS, then reconcile/grant access. <K>/api/cron/payments</K> sweeps abandoned orders (needs cron).</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Email not delivered / no clicks</span> — verify <K>RESEND_API_KEY</K>/<K>EMAIL_FROM</K>, check Emails for failures and suppression; click tracking needs a configured tracking/auth secret and rewrites same-site links only.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>MCP/Claude can’t connect</span> — endpoint is <K>/api/mcp</K>; read vs write key must match the tool; actor email must be an admin user; env vars set and app restarted.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Telegram test fails</span> — bot token/chat id wrong or the bot wasn’t started / not in the group (group ids often start with <K>-100</K>).</>,
            ]}
          />
          <p className="mt-5 text-[13.5px] font-semibold" style={{ color: "var(--ink)" }}>Glossary (quick)</p>
          <Bullets
            items={[
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Order</span> — a purchase record; becomes fulfilled when payment is confirmed and access is granted.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Event</span> — a named system action (e.g. <K>user.registered</K>, <K>order.fulfilled</K>, <K>course.progress_updated</K>) that can trigger automations and is written to the log.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>Lead</span> — a CRM contact with status/source/priority/owner and a timeline.</>,
              <><span className="font-medium" style={{ color: "var(--ink)" }}>MCP</span> — the tool interface Claude uses to call FlyBridge admin operations.</>,
            ]}
          />
          <Field label="Config reference">Env var names and integration wiring live in <K>apps/web/.env.example</K>. Architecture overview: <K>system.md</K> and <K>system-diagram-prompt.md</K>. Never put secrets in docs or chat.</Field>
        </>
      ),
    },
  ];

  const visible = sections.filter((s) => role === "admin" || s.audience === "both");

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border p-6 md:p-7" style={{ borderColor: "var(--line)", background: "var(--bg-card)" }}>
        <p className="text-[12px] font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--brand)" }}>
          Help
        </p>
        <h1 className="mt-2 text-[28px] font-semibold tracking-tight" style={{ color: "var(--ink)" }}>
          Admin &amp; moderator guide
        </h1>
        <p className="mt-2 max-w-3xl text-[14px] leading-7" style={{ color: "var(--ink-soft)" }}>
          How to run FlyBridge from the dashboard — what each area does, the steps to do common tasks, and the
          behind-the-scenes dependencies (payments, email, automations, analytics) you should know about.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge audience="both" />
          {role === "admin" ? <Badge audience="admin" /> : null}
          <span className="text-[12px] leading-6" style={{ color: "var(--ink-muted)" }}>
            {role === "admin"
              ? "You’re viewing the full guide (admin + moderator sections)."
              : "You’re viewing the moderator guide. Admin-only sections are hidden."}
          </span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)]">
        <nav
          className="h-fit rounded-2xl border p-4 xl:sticky xl:top-24"
          style={{ borderColor: "var(--line)", background: "var(--bg-card)" }}
        >
          <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "var(--ink-muted)" }}>
            On this page
          </p>
          <ul className="mt-3 space-y-1">
            {visible.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-[13px] transition-colors hover:bg-[var(--bg-soft)]"
                  style={{ color: "var(--ink-soft)" }}
                >
                  <span>{s.title}</span>
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: s.audience === "admin" ? "#6B4CE0" : "#1C8E6A" }}
                  />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-col gap-5">
          {visible.map((s) => (
            <SectionCard key={s.id} section={s} />
          ))}
        </div>
      </div>
    </div>
  );
}
