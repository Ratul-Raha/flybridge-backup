# Claude MCP Setup (flybridge-admin)

How to connect Claude to the FlyBridge admin MCP endpoint at `https://your-domain.com/api/mcp`.

## Step 1 — Generate the keys (on your PC)

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Each admin actor gets its own **read/write pair**, so run it four times:

| Actor | Read key (read-only tools) | Write key (read + write tools) |
| --- | --- | --- |
| rasel@flybridgeedu.com | `MCP_API_KEY` | `MCP_ADMIN_WRITE_KEY` |
| dev@flybridgeedu.com | `MCP_API_KEY_DEV` | `MCP_ADMIN_WRITE_KEY_DEV` |

Every actor can both read and write — the key you connect with decides the scope, and the pair decides who the call is attributed to.

## Step 2 — Add the env vars on the VPS.

SSH into the VPS and open the env file your app already uses (`apps/web/.env.local`, or whatever `deploy-flybridge.sh` loads):

```env
# Actor 1 — rasel@flybridgeedu.com
MCP_API_KEY=<rasel READ key>
MCP_ADMIN_WRITE_KEY=<rasel WRITE key>
MCP_ACTOR_EMAIL=rasel@flybridgeedu.com

# Actor 2 — dev@flybridgeedu.com
MCP_API_KEY_DEV=<dev READ key>
MCP_ADMIN_WRITE_KEY_DEV=<dev WRITE key>
MCP_ACTOR_EMAIL_DEV=dev@flybridgeedu.com
```

Both actor emails must belong to accounts with `accountType: "admin"` — that's who the call gets logged as in the audit log, `createdBy`, and event actor. An actor whose three vars aren't all set is ignored; if neither actor is configured the endpoint answers 503.

## Step 3 — Restart the app

Env vars are read at request time but the process must be restarted:

```bash
# however you run it, e.g.
pm2 restart flybridge
# or
systemctl restart flybridge
```

If you deploy via GitHub Actions, pushing is enough only if the env file on the server already has the vars (Step 2).

## Step 4 — Verify the server before touching Claude

From your PC (replace domain + key):

```bash
curl -s -X POST https://your-domain.com/api/mcp \
  -H "Authorization: Bearer <READ key>" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
```

Expected: a JSON-RPC result with `"serverInfo":{"name":"flybridge-admin",...}`.

Then list the tools:

```bash
curl -s -X POST https://your-domain.com/api/mcp \
  -H "Authorization: Bearer <READ key>" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | head -c 500
```

Expected: `"tools":[…]` with 31 entries.

| What you see | Meaning | Fix |
| --- | --- | --- |
| `503 MCP is not configured` | no actor has an email + key in env / app not restarted | Step 2 + 3 |
| `503 MCP_ACTOR_EMAIL …` / `MCP_ACTOR_EMAIL_DEV …` | that actor's email is missing, or not an admin | Step 2 (check the email for the key you used) |
| `401 Missing bearer key` / `Invalid bearer key` | header not sent, or wrong key | check the `Authorization: Bearer …` header |
| `403 … needs the MCP write key` | you used a READ key for a write tool | use that actor's WRITE key |

Repeat the `initialize` check for each of the four keys — all four should succeed, and `tools/list` should return the same 31 tools (write tools are registered for both scopes but refused with 403 on a read key).

## Step 5 — Connect Claude

### Option A — Claude Code (easiest)

One entry per key you actually want to use. Example for the rasel pair:

```bash
claude mcp add --transport http flybridge-admin https://your-domain.com/api/mcp \
  --header "Authorization: Bearer <rasel READ key>"

claude mcp add --transport http flybridge-admin-write https://your-domain.com/api/mcp \
  --header "Authorization: Bearer <rasel WRITE key>"
```

…or the dev pair:

```bash
claude mcp add --transport http flybridge-dev https://your-domain.com/api/mcp \
  --header "Authorization: Bearer <dev READ key>"

claude mcp add --transport http flybridge-dev-write https://your-domain.com/api/mcp \
  --header "Authorization: Bearer <dev WRITE key>"
```

Check it: `claude mcp list` → each entry should show `✔ connected`.

> `claude mcp add` prints the header back to the terminal, so run it in a private terminal and don't paste that output anywhere.

Add the write entry only when you want Claude to actually change things; the read entry is safe for reporting and lookups.

### Option B — Claude Desktop

1. Open **Settings → Connectors → Add custom connector**.
2. URL: `https://your-domain.com/api/mcp`
3. Authentication: choose API key / static header if offered, header `Authorization`, value `Bearer <READ key>`.
4. Save, then Connect.
5. Repeat for each key you want (one connector per actor/scope).

If your Desktop version only offers OAuth (no static header), use the standard local shim instead — edit `%APPDATA%\Claude\claude_desktop_config.json`, one entry per key:

```json
{
  "mcpServers": {
    "flybridge-admin": {
      "command": "npx",
      "args": [
        "-y", "mcp-remote",
        "https://your-domain.com/api/mcp",
        "--header", "Authorization:${FB_MCP_KEY}",
        "--transport", "http-only"
      ],
      "env": { "FB_MCP_KEY": "Bearer <rasel READ key>" }
    },
    "flybridge-admin-write": {
      "command": "npx",
      "args": [
        "-y", "mcp-remote",
        "https://your-domain.com/api/mcp",
        "--header", "Authorization:${FB_MCP_KEY}",
        "--transport", "http-only"
      ],
      "env": { "FB_MCP_KEY": "Bearer <rasel WRITE key>" }
    }
  }
}
```

Restart Claude Desktop after saving.

### Option C — OpenCode

```json
{
  "mcp": {
    "flybridge-admin": {
      "type": "remote",
      "url": "https://your-domain.com/api/mcp",
      "headers": { "Authorization": "Bearer <rasel READ key>" },
      "enabled": true
    },
    "flybridge-admin-write": {
      "type": "remote",
      "url": "https://your-domain.com/api/mcp",
      "headers": { "Authorization": "Bearer <rasel WRITE key>" },
      "enabled": true
    }
  }
}
```

Swap in the `_DEV` keys (and a different name) to connect as `dev@flybridgeedu.com`.

## Step 6 — First test prompts

With a **READ** key (either actor):

- "Use flybridge-admin: get the dashboard summary, then the revenue report for the last 30 days."
- "Search leads with status \"new\" and tell me which ones have overdue follow-ups."

With that actor's **WRITE** key (course flow):

- "Draft a French A1 course: 3 modules, 12 lessons, with lesson text. Show me the outline first — don't create anything yet."

Then, once you've reviewed the outline:

- "Create it at 4000 BDT, unpublished."
- "Show me the course detail so I can check price and lessons."
- "Publish the course, confirm true."

Claude will ask you to approve each tool call — that's your review gate. Check the admin bot audit page afterwards: the entry should show `mcp:<key fingerprint>` and the actor's name/email, so you can tell rasel's calls from dev's.

## Creating and publishing a resource

The downloadable resources (guides, checklists, templates, videos) have their own tools — `list_resources`, `get_resource`, `create_resource`, `update_resource`, `publish_resource`. Like courses, a resource is **always created unpublished** and publishing is a separate, explicit step.

With that actor's **WRITE** key:

1. "Create an upload URL for `study-visa-checklist.pdf`, scope resources." → Claude calls `create_upload_url`, then PUTs the file to the returned URL.
2. "Create a resource titled *Study Visa Checklist 2026*, category Study Visa, using that ref, unpublished."
3. "Show me the resource detail so I can check the file and category."
4. "Publish the resource, confirm true." → every user gets the "New resource available" notification.

Categories are fixed: Study Visa, Study Abroad, Scholarships, Career & Jobs, Interviews, English Skills, IELTS, Documents & Templates, Other. `access: "members"` is the only way to charge for one; public resources are always free. Replacing the file or thumbnail deletes the old one from storage.

## Sending email

Email has its own tools. Reads work with a READ key; every send and every template write needs that actor's **WRITE** key, a `confirm: true` argument, and is capped well below the admin UI limits (the admin UI is still the place for a 5000-recipient blast).

| Tool | Scope | What it does |
| --- | --- | --- |
| `list_email_templates` | read | Built-in templates (with saved overrides) + custom templates; bodies only with `includeBody` |
| `get_email_template` | read | Subject + full HTML of one template |
| `get_email_sends` | read | Sends, recipients, clicks, click rate, per-campaign breakdown, recent operations (`7d` / `30d` / `month` / `last-month`) |
| `send_email` | write | One email to explicit addresses (max 50) |
| `send_email_to_users` | write | One email to user ids (max 500) |
| `send_email_to_leads` | write | One email to `leadIds`, a `listId`, or a lead `status` (max 500) |
| `send_email_campaign` | write | Audience `all` / `role` / `emails` (max 1000) |
| `create_email_template` | write | New reusable custom template |
| `update_email_template` | write | Replace subject + body (custom template, or an override of a built-in one) |
| `reset_email_template` | write | Drop a built-in template's override, restoring the default |
| `delete_email_template` | write | Delete a custom template (`confirm: true`) |

Content comes either from `subject` + `html` or from a `templateId` (built-in or `custom_…`), which fills both in server-side. `<script>`/`<style>` are rejected, same as the admin composer. Bodies may use the same placeholders the admin composer supports — `{{user.name}}`, `{{user.email}}`, and for lead sends `{{lead.name}}` / `{{lead.email}}` — but a personalized send is capped at 200 recipients because it renders and sends one email per person.

Every send is logged as an `EmailSend` row with `triggeredBy` set to the MCP actor, and the tool call itself lands in the bot audit log like any other MCP call.

Example with a **WRITE** key:

1. "List the email templates." → Claude calls `list_email_templates`.
2. "Show me the seminar-announcement template." → `get_email_template`.
3. "Email the 12 leads in status \"contacted\" using that template, subject *Webinar this Thursday*. Show me the recipients and content first." → Claude previews, then calls `send_email_to_leads` with `confirm: true`.

## The raw admin APIs (`api_*` tools)

On top of the purpose-built tools, every admin HTTP route is exposed as an `api_*` tool — 150 of them. They are not re-implementations: the tool builds the same request the browser would send and runs the **existing route handler** as the admin actor that owns the key, so validation, caps, audit rows and side effects are exactly the admin UI's.

Naming is mechanical: `api_<method>_<path>`, with `[param]` segments rendered as `by_<param>`.

| Example tool | Route |
| --- | --- |
| `api_get_admin_affiliates` | `GET /api/admin/affiliates` |
| `api_patch_admin_affiliates_by_id` | `PATCH /api/admin/affiliates/[id]` |
| `api_post_admin_leads_bulk` | `POST /api/admin/leads/bulk` |
| `api_delete_admin_users_by_id` | `DELETE /api/admin/users/[id]` |
| `api_get_courses_by_id_members_by_user_id_progress` | `GET /api/courses/[id]/members/[userId]/progress` |

Inputs: path parameters by name (`id`, `userId`, …), `query` for query-string parameters, and `body` for the JSON body. Each tool's description lists the fields its route reads; the route itself validates them and returns its own 400s.

Covered: affiliates, AI settings, ops-bot config/rules/tools/audit, analytics & reports, automations, discounts, email + templates, events, Google Forms integrations, leads/lists/fields, users, payments/orders/refunds, courses, resources, seminars, scholarships, blogs, success stories, mock tests and practice sets.

Rules:

- Reads (`api_get_*`) work with a READ key.
- Writes need that actor's **WRITE** key.
- Deletes and money/user-impacting actions (refunds, order status, user role/subscription changes, bulk actions, payment settings, AI/bot config, event emits, access grants, certificate issues, token-spending AI calls) additionally require `confirm: true`.
- Each call is audited like any other MCP tool, and anything the route records itself (e.g. `triggeredBy`) is attributed to the key's actor.

For the everyday paths, prefer the purpose-built tools (`search_leads`, `update_lead`, `create_course`, `send_email_to_users`, …): they have friendlier schemas and, for sends, lower caps. The `api_*` tools are the escape hatch for everything else.

## Seminars and the announcement automation

Seminars have **no `published` flag** — a seminar is announced the moment it is created. `POST /api/seminars`, the ops bot's `create_seminar` and the MCP `create_seminar` tool all emit `seminar.created`, which is what the "Seminar announcement" automation triggers on (it emails every user, plus the in-app notification and push handlers). There is no separate publish step; if you do not want an announcement, create the seminar through the admin UI with the automation switched off, or deactivate the automation first.

`create_seminar` therefore emails the whole user base as a side effect. Treat it as a broadcast, not a draft.

## Resources (read-only snapshots)

Besides the tools, the server publishes read-only **resources** — snapshots a client can list and attach without spending a tool call. They need only a read key, are refreshed on every read, and each read is audited as `resource:<name>`.

| URI | What it is |
| --- | --- |
| `flybridge://dashboard/summary` | Business overview: users, revenue, enrollments, orders, seminars, courses |
| `flybridge://courses` | Every course, including unpublished and upcoming, with module/lesson counts |
| `flybridge://courses/{slug}` | One course in full: pricing, modules, lessons, media, enrolment count |
| `flybridge://leads/new` | CRM leads still in `new` status (max 100) |
| `flybridge://reports/{name}` | One admin report: `overview`, `growth`, `top-courses`, `recent-signups`, `recent-orders`, `platform-activity` (14-day window) |
| `flybridge://docs/claude-mcp-setup` | This guide, as markdown |

Check them with curl:

```bash
curl -s -X POST https://your-domain.com/api/mcp \
  -H "Authorization: Bearer <READ key>" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":5,"method":"resources/list"}'

curl -s -X POST https://your-domain.com/api/mcp \
  -H "Authorization: Bearer <READ key>" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":6,"method":"resources/read","params":{"uri":"flybridge://dashboard/summary"}}'
```

Not every client surfaces resources. OpenCode exposes them through `list_mcp_resources` / `read_mcp_resource`; Claude shows them under the connector if the version supports it. Tools always work regardless.

## Troubleshooting

- **Tool list is empty / "server not found"** — the URL must be `https://…/api/mcp`, no trailing slash, and the site must be reachable over HTTPS from your machine.
- **Works in curl but not in Claude** — Claude Code sometimes fails its connectivity preflight on header-authenticated servers. Workaround: add the server by editing `.mcp.json` in the project (or `~/.claude.json`) directly with the same `type`/`url`/`headers` fields.
- **Changes not visible in the admin UI** — the course cache revalidates on write; a hard refresh usually settles it.
- **Nothing in the audit log** — check the app logs; audit writes go to `BotAuditLog` and are viewable in the admin bot audit page.
