# FlyBridge — Security & Operations Task List

**Date:** Saturday, 12 December 2026
**Repository:** `flybridge` @ `9a89acb` (`main`, clean working tree)
**Owner:** _[assign a name]_
**Proof folder:** `docs/proofs/2026-12-12/`
**Hard rule:** this file lists secret **names only**. Never paste a key, password, token, connection string, or a screenshot containing one into this file, a ticket, a chat, or a commit.

> **Status legend:** ✅ verified with evidence · 🟡 partly verified · ☐ not started · 🔴 blocker
>
> This is a working checklist, not a claim that the work is finished. Anything marked ☐ is still unverified.

---

## Today's board

| # | Task | Why it matters | Required proof | Status |
|---|---|---|---|---|
| 1 | One-page architecture diagram | Nobody can secure or restore a system they cannot describe | PDF/PNG of the diagram | ☐ |
| 2 | Outside-service inventory + 2FA | Every vendor account is a way in | Completed table + 2FA screenshots | ☐ |
| 3 | Secrets inventory + leak check | One leaked live key can drain payments or the database | Table (names only) + scan output | 🟡 repo scan done, production unverified |
| 4 | Deploy and undo runbook | A bad release must be reversible in minutes | Written steps + real Actions run + measured time | 🟡 pipeline identified, deploy script not audited |
| 5 | Backups + restore drill | Backups that were never restored are not backups | Dates + storage location + restore log | 🔴 no backup automation or restore date found |
| 6 | Free-enrolment test (red box) | Must grant access without payment — and must never give paid content away | Screen recording | ☐ |

**Two hard gates for today:** a restore must actually be performed and dated, and the free-enrolment recording must show access granted with **no** payment redirect. If either is missing, the list is not complete.

---

## What the repository review already established

Use these as starting evidence; do not redo the work.

1. **Deployment is not what the docs say.** `.github/workflows/deploy.yml` deploys on every push to `main` to a **Hostinger VPS** over SSH and runs `/home/deploy/deploy-flybridge.sh`. `docs/services-paid-free.md` and `system.md` still describe **Vercel** hosting. The VPS workflow was added on **12 Nov 2026** (`8178aeb`). Confirm which host actually answers `flybridgeedu.com` before finalising task 1.
2. **There is no CI/test workflow.** `.github/workflows/` contains only `deploy.yml`. Typecheck/build must be run manually before merge.
3. **`vercel.json` schedules two cron jobs** (`/api/cron/automations`, `/api/cron/payments`, daily at `00:00`). Vercel cron entries do nothing on a VPS. Unless the VPS has equivalent `crontab`/systemd timers, pending payments are never reconciled and automation emails never run. This is a live operations risk, not a cosmetic doc issue.
4. **Only `.env.example` is tracked.** `apps/web/.env` and `apps/web/.env.local` exist on disk but are untracked and ignored. `.env.example` contains placeholders only (`...placeholder...`), not live credentials.
5. **Automated secret scan of tracked files:** 0 high-entropy values matching `sk_live_…`, `sk_test_…`, `whsec_…`, `mongodb+srv://…`, or `re_…` (placeholder/code references excluded).
6. **One real credential set is hardcoded in source:** the **public EPS sandbox demo** username/password/hash key/merchant ID/store ID in `apps/web/src/lib/payments/eps.ts` (around lines 52–56). It is sandbox-only and documented as public, but it is still a credential in code and history. Move it to env and rotate the demo account if it is ever reused.
7. **Stripe and EPS live/test variables are separate** (`STRIPE_SECRET_KEY` vs `STRIPE_TEST_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` vs `_TEST`, `EPS_PRODUCTION_*` vs `EPS_SANDBOX_*`, scoped IPN secrets). The local `.env.local` contains a test Stripe key and a webhook secret; no live Stripe key was found locally.
8. **Stripe webhook hardening gap:** `/api/webhooks/stripe` tries both the live and test webhook secrets and does **not** check `event.livemode` or `order.gatewayMode`. A correctly signed event from the other mode can fulfil a pending order. Scope the secret by mode and compare `event.livemode` to the order.
9. **DB-stored secrets:** the Telegram bot token (`botConfig.channels.telegram.botToken`) and Google Form webhook keys (`GoogleFormIntegration.key`) are stored **plaintext in MongoDB**. Database access therefore includes those secrets.
10. **`.gitignore` gap:** it ignores `.env`, `.env.local`, `.env.*.local` — but **not** `.env.production`, `.env.development`, or `.env.staging`. A real production file could be committed by accident.
11. **No backup or restore automation exists in the repository.** No `mongodump`, snapshot, lifecycle, or restore script; no recorded restore date. Atlas tier is not recorded (M0 has no cloud backups).
12. **No health endpoint.** Verification after deploy/rollback must use the homepage, sign-in, a course page, and the admin/payment status pages.
13. **Any push to `main` deploys production — including a docs-only change.** The workflow has no `paths-ignore` filter. Do not push this checklist (or any documentation) until you intend to trigger a deploy, or add a path filter first.
14. **`.env.example` contradicts itself on Stripe.** `STRIPE_SECRET_KEY` is documented as the **live** key but the sample value is `sk_test_placeholder_replace_me`. A developer copying the file gets a test-prefixed value in the live slot. Make the sample `sk_live_placeholder…` or leave it blank.

---

## Task 1 — One-page architecture diagram

### What to produce

One landscape page covering, at minimum:

- website (public pages + dashboards)
- server / application runtime and reverse proxy
- database
- file and video storage
- payments (both gateways, live and test)
- email
- AI quiz / chat / speech
- analytics and ads tracking
- hosting and deployment path
- domain and DNS
- auth, plus scheduled jobs

### Diagram (Mermaid — renders on GitHub)

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 20, "rankSpacing": 32}}}%%
flowchart LR
  subgraph L["Access, domain and hosting"]
    U["Students / visitors / admins"] --> DNS["DNS<br/>flybridgeedu.com<br/>(registrar + DNS host)"]
    DNS --> VPS["Hostinger VPS<br/>Next.js 14 + reverse proxy"]
    GH["GitHub Actions<br/>push to main"] -->|SSH deploy| VPS
    VERCEL["Vercel<br/>legacy - confirm if still live"]
  end

  subgraph C["Website and server"]
    WEB["Website<br/>public pages, checkout, dashboards"]
    API["Server API<br/>orders, auth, uploads, webhooks, cron"]
    WEB --> API
  end

  subgraph R["Data, payments and integrations"]
    DB[("MongoDB Atlas<br/>primary database")]
    S3[("AWS S3<br/>video, PDFs, images")]
    CLD[("Cloudinary<br/>legacy media")]
    STR["Stripe<br/>USD - live + test"]
    EPS["EPS<br/>BDT - production + sandbox"]
    RES["Resend<br/>email"]
    AI["Groq / Gemini / x.ai<br/>AI quiz + chat"]
    VOICE["Meta Muse + Azure<br/>speech-to-text / TTS"]
    GA["GA4 + Meta Pixel<br/>analytics + ads"]
    AUTH["Firebase Auth<br/>Google sign-in"]
    PUSH["Web Push + Telegram<br/>notifications"]
  end

  VPS --> WEB
  API --> DB
  API --> S3
  API --> CLD
  API --> STR
  API --> EPS
  STR -->|signed webhook| API
  EPS -->|return + IPN| API
  API --> RES
  API --> AI
  API --> VOICE
  WEB --> GA
  WEB --> AUTH
  API --> PUSH
  VPS -->|scheduled cron + CRON_SECRET| API
  VERCEL -.->|may still serve| WEB
```

### Before exporting, confirm these five facts

| # | Fact | Where to check | Answer |
|---|---|---|---|
| 1 | Which host serves production: VPS, Vercel, or both? | DNS A/AAAA record, `curl -I https://flybridgeedu.com`, response headers | `[write answer]` |
| 2 | Reverse proxy and process manager on the VPS | `/home/deploy/deploy-flybridge.sh`, `systemctl` / `pm2 list`, nginx config | `[write answer]` |
| 3 | DNS provider and registrar | Registrar control panel, NS records | `[write answer]` |
| 4 | How the two cron routes are scheduled | VPS `crontab -l`, systemd timers, or Vercel dashboard | `[write answer]` |
| 5 | TLS certificate source and renewal | `openssl s_client`, certbot/nginx config, or proxy dashboard | `[write answer]` |

### Proof

1. Render the diagram (GitHub preview is enough).
2. Print/export to **PDF, landscape, one page**.
3. Save as `docs/proofs/2026-12-12/architecture-2026-12-12.pdf`.
4. Optional CLI export: `npx -y @mermaid-js/mermaid-cli -i diagram.mmd -o architecture.pdf -b white -w 1754`.

### Done when

- [ ] All ten required areas from the brief are visible on one page.
- [ ] Every arrow is labelled with its protocol/purpose (HTTPS, webhook, SSH, cron).
- [ ] Live vs test/sandbox is marked for both payment gateways.
- [ ] The Vercel-vs-VPS conflict is resolved and the diagram matches production.
- [ ] PDF is saved in the proof folder.

---

## Task 2 — Outside-service inventory and 2FA

### Instructions

For each service: open the provider's **Security / Members / Access** page, confirm who has access and whether 2FA is enforced, and take a screenshot with secrets redacted. A table without screenshots is only a claim; the screenshots are the evidence.

### Inventory

| # | Service | Purpose | Account owner | Who can log in | 2-step login? | Evidence file |
|---|---|---|---|---|---|---|
| 1 | GitHub — `flybridgeeducation/flybridge` | Source, Actions, deploy secrets | `[confirm]` | `[list org owners/repo admins]` | ☐ verify | `2fa-github.png` |
| 2 | GitHub — `Ratul-Raha/flybridge-backup` | Backup remote | `[confirm]` | `[list]` | ☐ verify | `2fa-github-backup.png` |
| 3 | Hostinger | VPS, possibly DNS | `[confirm]` | `[list panel users]` | ☐ verify | `2fa-hostinger.png` |
| 4 | Vercel | Legacy hosting/cron; confirm if still active | `[confirm]` | `[list team members]` | ☐ verify | `2fa-vercel.png` |
| 5 | MongoDB Atlas | Primary database | `[confirm]` | `[list org/project users]` | ☐ verify | `2fa-atlas.png` |
| 6 | AWS | S3 media storage (`eu-north-1`) | `[confirm]` | `[list IAM users/roles]` | ☐ verify (root MFA too) | `2fa-aws.png` |
| 7 | Cloudinary | Legacy media | `[confirm]` | `[list]` | ☐ verify | `2fa-cloudinary.png` |
| 8 | Stripe | Card payments | `[confirm]` | `[list team members]` | ☐ verify | `2fa-stripe.png` |
| 9 | EPS (`eps.com.bd`) | BDT payments | `[confirm]` | `[list merchant users]` | ☐ verify | `2fa-eps.png` |
| 10 | Resend | Transactional + automation email | `[confirm]` | `[list team members]` | ☐ verify | `2fa-resend.png` |
| 11 | Firebase / Google Cloud | Google sign-in, auth tokens | `[confirm]` | `[list project owners]` | ☐ verify | `2fa-firebase.png` |
| 12 | Google Workspace / mailbox | `support@`, `privacy@`, `hello@flybridgeedu.com` | `[confirm]` | `[list mailbox delegates]` | ☐ verify | `2fa-google-workspace.png` |
| 13 | Google Analytics 4 | Traffic + admin dashboard | `[confirm]` | `[list property users]` | ☐ verify | `2fa-ga4.png` |
| 14 | Meta Business Suite | Pixel + Conversions API | `[confirm]` | `[list business users]` | ☐ verify | `2fa-meta.png` |
| 15 | Groq | Default AI provider | `[confirm]` | `[list]` | ☐ verify | `2fa-groq.png` |
| 16 | Google AI Studio | Gemini fallback | `[confirm]` | `[list]` | ☐ verify | `2fa-google-ai.png` |
| 17 | x.ai | Grok placeholder | `[confirm]` | `[list]` | ☐ verify | `2fa-xai.png` |
| 18 | Azure | Speech / read-aloud | `[confirm]` | `[list]` | ☐ verify | `2fa-azure.png` |
| 19 | Meta Model API | Muse speech-to-text | `[confirm]` | `[list]` | ☐ verify | `2fa-meta-model.png` |
| 20 | Telegram / BotFather | Ops bot | `[confirm]` | `[list bot owners]` | ☐ verify | `2fa-telegram.png` |
| 21 | Domain registrar | `flybridgeedu.com` renewal + lock | `[confirm]` | `[list]` | ☐ verify + registrar lock | `2fa-registrar.png` |
| 22 | DNS provider | Records for site, email, verification | `[confirm]` | `[list]` | ☐ verify | `2fa-dns.png` |

### Rules

- Prefer **org/team accounts** over personal accounts; a personal Gmail owning production is a bus-factor risk.
- 2FA must be **enforced for every member**, not just available. Record passkeys/security keys where offered.
- Store recovery codes in the team password manager, not in a personal download folder.
- Remove former staff/contractors today; check GitHub, Hostinger, Atlas, Stripe, EPS, and the domain registrar first.

### Done when

- [ ] Every row has a named owner and at least one named login holder.
- [ ] Every row has a 2FA status backed by a screenshot.
- [ ] No shared logins; no departed members with access.
- [ ] Registrar lock and auto-renew are on.

---

## Task 3 — Secrets inventory and leak check

### Storage locations (where secrets live)

| Location | What is stored there | Who can read it | Notes |
|---|---|---|---|
| `apps/web/.env.local` (developer machine) | Local dev keys, including a Stripe **test** key and webhook secret | Whoever can read that machine/account | Untracked and gitignored; still a real credential store |
| Production `.env` on the VPS | Live Stripe/EPS, MongoDB, S3, Resend, AI, analytics, cron, VAPID | Deploy user, root/SSH holders, Hostinger support | Exact path must come from `/home/deploy/deploy-flybridge.sh`; set permissions `600`, owner `deploy` |
| GitHub Actions secrets | `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY_B64`, `VPS_KNOWN_HOSTS` | Repo/org admins; workflows on `main` | The SSH key is a production key; protect `main` and the Actions tab |
| Vercel project env (if still live) | Duplicate copies of app secrets | Vercel team members | Delete the project/envs if Vercel is no longer serving production |
| MongoDB Atlas | `botConfig.channels.telegram.botToken`, `GoogleFormIntegration.key` | Anyone with DB read access; admins via the app | Plaintext today — see remediation |
| Provider dashboards | Stripe/EPS/Resend/AWS/Cloudinary/Groq/Gemini/Meta/Azure keys | Each provider's account admins | Provider-side rotation is the source of truth |

### Secret inventory — payments

| Secret name | Purpose | Stored where | Who can read |
|---|---|---|---|
| `STRIPE_SECRET_KEY` | Stripe **live** secret key (`sk_live_…`) | VPS env | Deploy/root, Stripe admins |
| `STRIPE_TEST_SECRET_KEY` | Stripe **test** secret key (`sk_test_…`) | VPS env, local `.env.local` | Deploy/root, local developer |
| `STRIPE_WEBHOOK_SECRET` | Stripe **live** webhook signing secret | VPS env | Deploy/root, Stripe admins |
| `STRIPE_WEBHOOK_SECRET_TEST` | Stripe **test** webhook signing secret | VPS env | Deploy/root, Stripe admins |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Public Stripe key (not a secret) | Build env | Public by design |
| `EPS_PRODUCTION_USERNAME` | EPS live merchant username | VPS env | Deploy/root, EPS merchant admins |
| `EPS_PRODUCTION_PASSWORD` | EPS live merchant password | VPS env | Deploy/root, EPS merchant admins |
| `EPS_PRODUCTION_HASH_KEY` | EPS live request signing key | VPS env | Deploy/root, EPS merchant admins |
| `EPS_PRODUCTION_MERCHANT_ID` | EPS live merchant ID | VPS env | Deploy/root, EPS merchant admins |
| `EPS_PRODUCTION_STORE_ID` | EPS live store ID | VPS env | Deploy/root, EPS merchant admins |
| `EPS_SANDBOX_USERNAME` | EPS sandbox username | VPS env / built-in demo fallback | Deploy/root |
| `EPS_SANDBOX_PASSWORD` | EPS sandbox password | VPS env / built-in demo fallback | Deploy/root |
| `EPS_SANDBOX_HASH_KEY` | EPS sandbox signing key | VPS env / built-in demo fallback | Deploy/root |
| `EPS_SANDBOX_MERCHANT_ID` | EPS sandbox merchant ID | VPS env / built-in demo fallback | Deploy/root |
| `EPS_SANDBOX_STORE_ID` | EPS sandbox store ID | VPS env / built-in demo fallback | Deploy/root |
| `EPS_PRODUCTION_IPN_SECRET` | Decrypts live EPS IPN payloads | VPS env | Deploy/root |
| `EPS_SANDBOX_IPN_SECRET` | Decrypts sandbox EPS IPN payloads | VPS env | Deploy/root |
| `EPS_IPN_SECRET` | Single-environment fallback for EPS IPN | VPS env | Deploy/root |

> **Known code leak:** the EPS sandbox demo credentials are hardcoded in `apps/web/src/lib/payments/eps.ts`. They are sandbox-only, but move them to `EPS_SANDBOX_*` env values and remove the constants. Live EPS credentials are **not** in code.

### Secret inventory — database, auth, email, media

| Secret name | Purpose | Stored where | Who can read |
|---|---|---|---|
| `MONGODB_URI` | Atlas connection string, includes password | VPS env, local `.env.local` | Deploy/root, Atlas admins |
| `MONGODB_USERNAME` | Atlas user | VPS env, local `.env.local` | Deploy/root, Atlas admins |
| `MONGODB_PASSWORD` | Atlas password | VPS env, local `.env.local` | Deploy/root, Atlas admins |
| `MONGODB_DB` | Database name (config, not secret) | VPS env | Deploy/root |
| `AUTH_SECRET` | Signs session JWTs; rotation logs everyone out | VPS env | Deploy/root |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Google OAuth client secret | VPS env | Deploy/root, Google Cloud admins |
| `GOOGLE_OAUTH_REFRESH_TOKEN` | Long-lived Google OAuth refresh token | VPS env | Deploy/root, Google account owner |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Public OAuth client ID (not secret) | Build env | Public by design |
| `NEXT_PUBLIC_FIREBASE_*` (7 vars) | Firebase web config, including public API key | Build env | Public by design; do not treat as server auth |
| `RESEND_API_KEY` | Sends all transactional/automation email | VPS env | Deploy/root, Resend admins |
| `EMAIL_TRACKING_SECRET` | Signs open/click tracking links | VPS env | Deploy/root |
| `EMAIL_FROM` | Sender address (config, not secret) | VPS env | Deploy/root |
| `AWS_ACCESS_KEY_ID` | S3 access key | VPS env | Deploy/root, AWS admins |
| `AWS_SECRET_ACCESS_KEY` | S3 secret key | VPS env | Deploy/root, AWS admins |
| `S3_BUCKET` / `AWS_REGION` | Bucket and region (config) | VPS env | Deploy/root |
| `CLOUDINARY_CLOUD_NAME` | Cloud name (semi-public) | VPS env | Deploy/root |
| `CLOUDINARY_API_KEY` | Cloudinary API key | VPS env | Deploy/root, Cloudinary admins |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | VPS env | Deploy/root, Cloudinary admins |
| `CLOUDINARY_FOLDER` | Upload folder (config) | VPS env | Deploy/root |

### Secret inventory — AI, analytics, ads, push, cron, infra

| Secret name | Purpose | Stored where | Who can read |
|---|---|---|---|
| `GROQ_API_KEY` | Chat, quiz generation, grading, ops bot | VPS env | Deploy/root, Groq admins |
| `GEMINI_API_KEY` | Alternate AI provider | VPS env | Deploy/root, Google AI admins |
| `GROK_API_KEY` | x.ai placeholder provider | VPS env | Deploy/root, x.ai admins |
| `META_MODEL_API_KEY` | Muse speech-to-text | VPS env | Deploy/root, Meta admins |
| `AZURE_SPEECH_KEY` | Azure read-aloud TTS | VPS env | Deploy/root, Azure admins |
| `AZURE_SPEECH_REGION` | Azure region (config) | VPS env | Deploy/root |
| `AI_PROVIDER`, `AI_MODEL`, `AI_QUIZ_MODEL` | Provider/model selection (config) | VPS env + MongoDB `AiSettings` | Deploy/root, admins |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | GA4 read-only service account | VPS env | Deploy/root, Google Cloud admins |
| `GOOGLE_PRIVATE_KEY` | GA4 service account private key | VPS env | Deploy/root, Google Cloud admins |
| `GA4_SERVICE_ACCOUNT_JSON` / `GA4_OAUTH_JSON` | Alternate full JSON credentials | VPS env | Deploy/root, Google Cloud admins |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to a credentials file | VPS env | Deploy/root |
| `GA4_PROPERTY_ID` | Analytics property ID (not secret) | VPS env | Deploy/root |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Public GA4 measurement ID | Build env | Public by design |
| `META_CAPI_TOKEN` | Server-side Conversions API token | VPS env | Deploy/root, Meta admins |
| `NEXT_PUBLIC_META_PIXEL_ID` | Public pixel ID | Build env | Public by design |
| `VAPID_PRIVATE_KEY` | Signs web-push messages | VPS env | Deploy/root |
| `VAPID_PUBLIC_KEY` / `VAPID_SUBJECT` | Public key + contact (not secret) | VPS env | Deploy/root |
| `CRON_SECRET` | Guards `/api/cron/*` | VPS env + VPS crontab | Deploy/root |
| `VPS_HOST`, `VPS_USER` | Deploy target (infra config) | GitHub Actions secrets | Repo/org admins |
| `VPS_SSH_KEY_B64` | Base64 SSH private key for production | GitHub Actions secrets | Repo/org admins |
| `VPS_KNOWN_HOSTS` | Pinned host key for SSH | GitHub Actions secrets | Repo/org admins |
| Telegram bot token | Ops alerts | MongoDB `botConfig` (plaintext) | DB readers, admins |
| Google Form webhook key | Authenticates public form webhooks | MongoDB `GoogleFormIntegration.key` | DB readers, anyone with the webhook URL |

### Leak check — code, old commits, website files

| Check | How it was checked | Result |
|---|---|---|
| Tracked env files | `git ls-files` | Only `apps/web/.env.example` is tracked. `.env` and `.env.local` are untracked. |
| Values in `.env.example` | Inspected with values redacted | Placeholders only. No live key, no real connection string. |
| Tracked-file entropy scan | `git grep` for `sk_live_`, `sk_test_`, `whsec_`, `mongodb+srv://`, `re_` with length filters | 0 high-entropy values. |
| Old commits | `git log --all -S` for key markers; sampled diffs | Commits mention the strings in code/docs; no key-like value surfaced in the sampled commits. Run a full-history scanner to be certain. |
| Code scan | Search for credential-like string literals | **1 finding:** EPS sandbox demo credentials in `lib/payments/eps.ts`. No live Stripe/EPS/Mongo/Resend/AWS key in code. |
| Website/public files | `apps/web/public` scan | No env/secret files. `NEXT_PUBLIC_*` values are public by design. |
| Build output | Not committed / not scanned here | Run the same scan on any artifact uploaded outside the repo. |
| `.gitignore` | Manual review | **Gap:** `.env.production`, `.env.development`, `.env.staging` are not ignored. |

**Full-history scan to run today (no values printed):**

```bash
# From the repo root; install gitleaks first if needed.
gitleaks detect --source . --redact --no-banner
# Optional: scan the whole history, not just the working tree.
gitleaks detect --source . --log-opts="--all" --redact --no-banner
```

### Live/test separation check

| Gateway | Live variable | Test variable | Code behaviour | Result |
|---|---|---|---|---|
| Stripe | `STRIPE_SECRET_KEY` (`sk_live_…`) | `STRIPE_TEST_SECRET_KEY` (`sk_test_…`) | `keyForMode()` selects by admin mode; `keyMatchesMode()` rejects the wrong prefix | ☐ confirm on VPS that both exist, prefixes are correct, and values differ |
| Stripe webhooks | `STRIPE_WEBHOOK_SECRET` | `STRIPE_WEBHOOK_SECRET_TEST` | Handler tries **both** secrets, no `livemode`/`gatewayMode` check | 🔴 harden: accept only the secret for the order's mode |
| EPS | `EPS_PRODUCTION_*` | `EPS_SANDBOX_*` | Sandbox never reads generic `EPS_*`; production falls back to generic | ☐ confirm values exist and differ |
| EPS IPN | `EPS_PRODUCTION_IPN_SECRET` | `EPS_SANDBOX_IPN_SECRET` | Active mode first, generic fallback, opposite mode last | ☐ confirm both are set and distinct |

**Safe verification (prints booleans only, never values):**

```bash
node - <<'NODE'
const fs = require("fs");
const txt = fs.readFileSync("apps/web/.env.local", "utf8");
const env = {};
for (const line of txt.split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2];
}
const mode = (v) => !v ? "missing" : v.startsWith("sk_live_") ? "live" : v.startsWith("sk_test_") ? "test" : "other";
console.log("live key:", mode(env.STRIPE_SECRET_KEY));
console.log("test key:", mode(env.STRIPE_TEST_SECRET_KEY));
console.log("distinct:", env.STRIPE_SECRET_KEY && env.STRIPE_TEST_SECRET_KEY ? env.STRIPE_SECRET_KEY !== env.STRIPE_TEST_SECRET_KEY : "n/a");
NODE
```

Run the equivalent check against the production environment (via the VPS, without echoing values) and record ✅/❌ only.

### Remediation checklist

- [ ] Change `.gitignore` to `.env*` plus `!.env.example` (and any other intentionally tracked examples).
- [ ] Fix the `.env.example` contradiction: `STRIPE_SECRET_KEY` is labelled live but the sample is `sk_test_…`; make it `sk_live_placeholder…` or blank.
- [ ] Move EPS sandbox demo credentials out of `lib/payments/eps.ts` into env; delete the constants.
- [ ] Scope Stripe webhook verification to the order's mode and check `event.livemode`.
- [ ] Set `600` permissions and `deploy` ownership on the production env file.
- [ ] Encrypt or move the Telegram bot token and Google Form keys out of plaintext DB fields.
- [ ] Enable GitHub **secret scanning** and **push protection**; protect `main`.
- [ ] Run `gitleaks` over all history; if a live key is found, rotate it **today** (Stripe, EPS, Atlas, AWS, Resend, AI providers).
- [ ] Delete Vercel env copies if Vercel no longer serves production.
- [ ] Store recovery codes and production env values in the team password manager, not in chat.

### Done when

- [ ] The tables list every secret name used by the app, with storage location and readers.
- [ ] The leak check is completed against the working tree **and** full history.
- [ ] Live and test keys are confirmed separate (✅/❌ recorded, values never printed).
- [ ] Every remediation item has an owner and a date.

---

## Task 4 — Deploy and undo

### How a change goes live today

1. Create a branch and open a pull request to `main`.
2. Run the checks locally (there is no CI test job):
   ```bash
   pnpm install
   pnpm --filter @flybridge/web typecheck
   pnpm --filter @flybridge/web build
   ```
3. Merge to `main`. GitHub Actions workflow **“Deploy FlyBridge to VPS”** starts — even for a docs-only merge, because there is no `paths-ignore` filter.
4. The workflow authenticates with `VPS_SSH_KEY_B64`, pins the host key, and runs:
   ```bash
   ssh "$VPS_USER@$VPS_HOST" 'bash /home/deploy/deploy-flybridge.sh'
   ```
5. The deploy script (on the VPS, **not in this repo**) is responsible for pulling the commit, installing, building, restarting the app, and reloading the proxy. **Audit it and version it in the repo** (`ops/deploy-flybridge.sh`) so this runbook is real.
6. Verify: homepage loads, Google sign-in works, a course page loads, admin login works, and `/dashboard/admin/payments` (or the payment settings page) reports the expected mode. There is no health endpoint.

### Who can deploy / undo

| Action | Who |
|---|---|
| Merge to `main` (triggers deploy) | Anyone with write access to `flybridgeeducation/flybridge` |
| Change Actions secrets / re-run workflow | Repo/org admins |
| SSH to the VPS and run the deploy script | Holders of the deploy SSH key / Hostinger panel admins |
| Rotate provider keys | The named owner for each service in task 2 |

Record names here: `[owner]`, `[backup owner]`.

### How to undo the last update

**Preferred — revert commit (auditable, repeatable):**

```bash
git switch main
git pull --ff-only
git revert --no-edit <bad-commit-sha>
git push origin main
```

This triggers the same workflow and puts the previous code back. For multiple bad commits:

```bash
git revert --no-commit <oldest-bad>^..<newest-bad>
git commit -m "revert: roll back <reason>"
git push origin main
```

**Emergency — previous release on the VPS (only if the deploy script keeps releases):**

```bash
ssh deploy@$VPS_HOST
ls -1 /home/deploy/releases           # confirm layout first
ln -sfn /home/deploy/releases/<previous> /home/deploy/current
# restart with the mechanism the script actually uses, e.g.:
# pm2 reload flybridge
# or: sudo systemctl restart flybridge
```

Do **not** run the emergency commands until `/home/deploy/deploy-flybridge.sh` has been read and the real paths/process names are recorded. Template commands are not proof.

### Timing

| Step | Target | Measured today |
|---|---|---|
| GitHub Actions queue + deploy | < 10 min | `[record from Actions run]` |
| Revert + redeploy | < 15 min | `[record]` |
| Emergency symlink rollback + restart | < 3 min | `[record]` |

Measure from the Actions run timestamps (start → finish) and from the first rollback command to the first successful page load. Write the real numbers, not estimates.

### Gaps to fix

- [ ] Add the VPS deploy script to the repo and document every path/command it uses.
- [ ] Add a CI workflow (`typecheck` + `build`) that must pass before deploy.
- [ ] Add a rollback workflow (manual `workflow_dispatch` with a commit SHA) or document the release-directory rollback.
- [ ] Add a health endpoint (e.g. `/api/health`) that checks the app and DB, and call it after deploy.
- [ ] Confirm how `/api/cron/automations` and `/api/cron/payments` are scheduled on the VPS; add `crontab`/systemd timers if missing.
- [ ] Record the measured deploy and rollback times above.

### Proof

- [ ] Written steps (this section, with the placeholders replaced).
- [ ] Link/screenshot of a real Actions run with duration.
- [ ] `git log -1 --oneline` output from the VPS after deploy.
- [ ] One rollback rehearsal (staging or a harmless commit) with timings.

---

## Task 5 — Backups and restore drill

### Current status

| Asset | Current backup | Location | Last restore actually tested |
|---|---|---|---|
| MongoDB Atlas (orders, users, enrollments, leads) | 🔴 none configured in the repo; Atlas tier/backup policy unknown | Atlas (if cloud backup enabled) | **NEVER RECORDED** |
| S3 media (course video, PDFs, images) | ☐ versioning/lifecycle unknown | AWS `eu-north-1` | **NEVER RECORDED** |
| Cloudinary legacy media | ☐ unknown | Cloudinary | **NEVER RECORDED** |
| Code | GitHub `origin` + `backup` remote | GitHub | n/a (not a data restore) |
| Production env/secrets | ☐ unknown | VPS file / password manager | **NEVER RECORDED** |

> **Blocker:** there is no backup automation in this repository and no dated restore anywhere. Do not mark this task done because Atlas “probably” has backups. Open the Atlas console and record the tier and policy.

### Target

- **Database:** daily `mongodump` at **02:00 Asia/Dhaka** to a dedicated S3 bucket, encrypted, 30 daily + 12 monthly copies. If Atlas is M10+, enable **Cloud Backup** as the primary and keep the S3 dump as an off-account copy.
- **Media:** enable S3 versioning + lifecycle rules; keep a quarterly inventory/export for Cloudinary legacy assets.
- **Secrets:** encrypted backup of the production env in the team password manager (never in Git).
- **RPO:** 24 hours (tighten to 6 hours if payment/order loss is unacceptable).
- **RTO:** 2 hours for a full database restore into a working environment.
- **Restore drill:** monthly; record the date, duration, row counts, and who performed it.

### Commands (run from a trusted backup host, never in shell history with the URI inline)

```bash
# 1. Dump (reads the URI from the environment, not the command line)
mongodump --uri="$MONGODB_URI" --gzip --archive="flybridge-$(date +%F).archive.gz"

# 2. Upload, encrypted at rest
aws s3 cp "flybridge-$(date +%F).archive.gz" \
  "s3://flybridge-backups/mongodb/$(date +%F)/" \
  --sse AES256

# 3. Restore into a STAGING database (never straight over production)
aws s3 cp "s3://flybridge-backups/mongodb/2026-12-12/flybridge-2026-12-12.archive.gz" - \
  | mongorestore --uri="$STAGING_MONGODB_URI" --gzip --archive \
      --nsFrom="flybridge.*" --nsTo="flybridge_restore.*" --drop

# 4. Verify counts (expected values: record them)
mongosh "$STAGING_MONGODB_URI/flybridge_restore" --eval '
  print("users", db.users.countDocuments({}));
  print("orders", db.orders.countDocuments({}));
  print("enrollments", db.courseenrollments.countDocuments({}));
'
```

Rules: use a separate S3 bucket from media, enable versioning and a lifecycle policy, restrict the backup IAM user to that bucket, alert on failure, and test the restore key/permissions before you need them.

### Restore log (must be real)

| Date | Asset | Backup location | Restore target | Duration | Row counts matched? | Performed by |
|---|---|---|---|---|---|---|
| `[today]` | MongoDB | `s3://flybridge-backups/...` | staging | `[min]` | ☐ | `[name]` |
| | S3 sample file | `s3://...` | local | `[min]` | ☐ | `[name]` |

### Proof

- [ ] `aws s3 ls s3://flybridge-backups/mongodb/` output (redact account IDs if needed).
- [ ] Screenshot of the Atlas backup policy/tier.
- [ ] Completed restore log with today's date and matched counts.
- [ ] Screenshot/alert showing the backup job is scheduled and monitored.

### Done when

- [ ] A backup ran today and is visible in storage.
- [ ] A restore ran today into staging and the counts match.
- [ ] The restore date above is filled in (not “never”).
- [ ] The schedule, retention, encryption, and failure alert are documented.

---

## Task 6 — Free-enrolment test (red box)

> **Red-box test (verbatim):** _paste the exact text from the red box here before recording._
>
> The working definition below is the complete free-enrolment path found in the code. If the red box names only one case, make that the mandatory take and keep the rest as regression checks.

### What must be true

A free enrolment must:

1. grant course access immediately,
2. **never** send the user to Stripe or EPS,
3. create exactly one active enrollment,
4. not create a paid/duplicate order, and
5. not give paid content away when the price is not actually zero.

Two code paths matter:

- **Price 0 item:** `createOrder()` calls `fulfillFreeItem()` and creates **no Order document**.
- **100% coupon:** an Order is created, then `fulfillOrder()` runs when the resolved total is 0. This is the path that would fail if it accidentally called Stripe with a zero amount.

### Preconditions

- Use a test account you control; redact name/email/phone in the recording if needed.
- Set Stripe to **test** and EPS to **sandbox** in the admin payment settings before starting.
- Have admin access for the coupon and for the enrollment/order check.
- Have DB read access (or an admin screen) to confirm documents.
- Record the whole flow in one take; no cuts between “Enrol” and “access granted”.

### Test matrix

| ID | Scenario | Steps | Expected result | Pass |
|---|---|---|---|---|
| A | Free-price course | Open a course whose DB price is 0 → click **Enroll free** / **Start learning** → sign in if asked | Lands on `/dashboard/courses/<slug>/learn`; lesson plays; `CourseEnrollment` is `active`; **no Order** is created; no Stripe/EPS request | ☐ |
| B | 100%-off coupon on a paid course | Create a 100% coupon for the test account/course → checkout → apply → total ৳0 → submit | No payment redirect; Order is `completed` with `total: 0`; enrollment is active; `order.fulfilled` fires | ☐ |
| C | Negative control (paid, no coupon) | Same paid course, no coupon → submit | Redirected to Stripe/EPS; **no enrollment** while the order is `pending`; cancel → still no access | ☐ |
| D | Tampered price | Submit checkout with modified client fields (`total`, `price`, `amount`) or a fake coupon code | Server ignores client totals, re-prices from the DB, and still charges the real price | ☐ |
| E | Direct lesson URL | Signed out, call the lesson video endpoint directly | 401/403 unless that lesson is marked `freePreview`; no full-course access | ☐ |
| F | Duplicate enrolment | Enrol again / revisit checkout | No second order or charge; routes to the learn page; exactly one active enrollment | ☐ |
| G | Review gate (only if the course has `reviewGateEnabled: true`) | Open lesson `< reviewGateFreeLessons`, then the next one; post a platform review; retry | First N lessons open; N+1 shows the review-locked panel; after review it unlocks; paid/staff users are never locked | ☐ |
| H | Email / automation | Check the inbox and Resend logs | Price-0 path: no Order, so **no order-confirmation email is expected** — check the enrollment automation instead. 100%-coupon path: an order confirmation may fire. Broken links fail. | ☐ |
| I | Admin visibility | Open admin orders + enrollments | Enrollment visible for both paths; order visible only for the coupon path; amount 0 and status correct | ☐ |

### Screen-recording script (2–4 minutes, one take)

| Time | Show this |
|---|---|
| 0:00–0:10 | Browser URL bar (`https://flybridgeedu.com`), date/time, signed-out state |
| 0:10–0:35 | Open the free course page and click the enrol CTA |
| 0:35–1:00 | Google sign-in and return to the site |
| 1:00–1:25 | Learn page opens; play lesson 1 briefly |
| 1:25–1:50 | DevTools → Network, filter `stripe` then `eps` → **no requests**; show dashboard access |
| 1:50–2:30 | Repeat with the 100% coupon: checkout, total ৳0, submit, access granted, no gateway redirect |
| 2:30–3:00 | Admin: enrollment + completed order (`total: 0`) |
| 3:00–3:30 | Negative control: paid course redirects to Stripe/EPS; cancel; still no access |
| 3:30–4:00 | State PASS/FAIL per row; show the review gate if enabled |

### Verification queries

Run against the test account, not production data:

```javascript
const u = db.users.findOne({ email: "test-account@example.com" });
printjson(db.courseenrollments.find({ user: u._id }).toArray());
printjson(db.orders.find({ user: u._id }).toArray());
```

Check: exactly one active enrollment; no order for the price-0 path; one `completed` order with `total: 0` for the coupon path; no `paymentUrl`/gateway reference on either.

### Proof

- [ ] Recording saved as `docs/proofs/2026-12-12/free-enrolment-2026-12-12.mp4` (or a private/unlisted link recorded in the proof log).
- [ ] The recording shows the URL bar, the date/time, and the **no Stripe/EPS network requests** evidence.
- [ ] The matrix above is filled with PASS/FAIL.
- [ ] The exact red-box wording is pasted at the top of this section.

### Done when

- [ ] At least one free path passes end-to-end.
- [ ] The paid negative control still redirects to a gateway.
- [ ] Access is verified after login, not just a success toast.
- [ ] The recording is stored and linked in the proof log.

---

## Proof log

| # | Proof | File / link | Captured by | Date | Status |
|---|---|---|---|---|---|
| 1 | Architecture one-pager (PDF/PNG) | `docs/proofs/2026-12-12/architecture-2026-12-12.pdf` | `[name]` | | ☐ |
| 2 | Service + 2FA table with screenshots | `docs/proofs/2026-12-12/2fa-*.png` | `[name]` | | ☐ |
| 3 | Secrets table + scan output (no values) | `docs/proofs/2026-12-12/secrets-scan-2026-12-12.txt` | `[name]` | | ☐ |
| 4 | Deploy/undo runbook + Actions run | this file + Actions URL | `[name]` | | ☐ |
| 5 | Backup listing + restore log | `docs/proofs/2026-12-12/restore-log.md` | `[name]` | | ☐ |
| 6 | Free-enrolment recording | `docs/proofs/2026-12-12/free-enrolment-2026-12-12.mp4` | `[name]` | | ☐ |

Create the folder first:

```bash
mkdir -p docs/proofs/2026-12-12
```

---

## Still unverified without account/VPS access

These are the honest gaps in this document. Fill them before calling the audit complete:

- [ ] Which host actually serves `flybridgeedu.com` (VPS vs Vercel) and the real reverse-proxy/process-manager setup.
- [ ] Production env values and their storage path; only names are listed here.
- [ ] 2FA status and the full list of people with access to each provider.
- [ ] The contents and rollback behaviour of `/home/deploy/deploy-flybridge.sh`.
- [ ] Whether the two cron routes are scheduled on the VPS.
- [ ] Atlas tier/backup policy and the last real restore date.
- [ ] The exact red-box test wording.
- [ ] Measured deploy and rollback times.

---

## Sign-off

- **Security owner:** ____________________  Date: __________
- **Operations owner:** ____________________  Date: __________
- **Free-enrolment recording reviewed by:** ____________________  Date: __________
- **Restore drill witnessed by:** ____________________  Date: __________

> Today is complete only when tasks 5 and 6 have real evidence. A table without a restore date and a recording without access granted are both still open.
