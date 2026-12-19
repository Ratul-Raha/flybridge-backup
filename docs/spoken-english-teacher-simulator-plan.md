# Spoken English Teacher Simulator — plan (adapted to this app)

Status: plan. Source brief: `Coding Agent Prompt Spoken English Teacher Simulator.md` (root).
Earlier `docs/spoken-english-practice-ground-plan.md` is superseded by this document.

The brief assumes a greenfield app with Deepgram + Meta Llama + Cosmos. We already have
equivalent, working infrastructure, so the plan keeps the **product** and replaces the
**plumbing** with ours.

## 1. What changes from the brief

| Brief | We use | Why |
|---|---|---|
| Deepgram streaming STT | **Meta Muse** via existing `POST /api/transcribe` (`src/lib/speech/meta.ts`, `useMuseRecorder`) | already wired, supports `keywords` biasing (same job as Deepgram `keyterm`), WAV conversion done |
| Meta Llama API | **`getProvider()`** from `src/lib/ai/provider.ts` (Groq / Gemini, admin-switchable, `jsonMode` supported) | no new key, admin control, one code path for all AI features |
| Azure TTS via new route | Azure Speech **already authenticated** by `GET /api/speech-token`; add a small cached `POST /api/tts` + a pre-generation script | lesson lines are fixed, so cache/pre-generate instead of synthesizing per view |
| Azure Pronunciation Assessment | same Azure resource, phase 2 | key already present |
| Cosmos DB / Postgres | **MongoDB + mongoose** (`src/lib/models/*`) | our DB |
| Anonymous cookie auth | **existing session** (`readSession`) | students are already logged in |
| `app/`, `lib/`, `components/` at repo root | `apps/web/src/app`, `src/lib`, `src/components`, `@/` alias | our convention |
| Content in `content/` read by the client | `apps/web/content/spoken-english/**` served by an **API route that strips answer keys** | the JSON holds `acceptableAnswers`; students must not be able to fetch it (same pattern as `PublicPracticeSetContent`) |
| Zod + unit tests | Zod + `node --test` (`pnpm test` already runs `src/lib/*.test.ts`) | our test runner |

Nothing new to buy: `GROQ_API_KEY`, `GEMINI_API_KEY`, `META_MODEL_API_KEY`, `AZURE_SPEECH_KEY/REGION` are all set.

## 2. Where it lives in our app

```
apps/web/
  content/spoken-english/            # the only place lesson text exists
    unit-01/lesson-01.json … lesson-10.json
    manifest.json                    # generated: id, title, type, counts
  public/spoken-english/audio/       # pre-generated TTS mp3s (cache)
  src/
    app/dashboard/courses/[slug]/speak/page.tsx            # unit/lesson picker
    app/dashboard/courses/[slug]/speak/[lessonId]/page.tsx # the simulator
    app/api/spoken-english/lessons/route.ts                # list (manifest)
    app/api/spoken-english/lessons/[lessonId]/route.ts     # one lesson, answers stripped
    app/api/spoken-english/tutor/route.ts                  # LLM turn (evaluate / roleplay)
    app/api/spoken-english/progress/route.ts               # save + read progress
    app/api/tts/route.ts                                   # cached Azure TTS
    components/spoken-english/                             # simulator UI + modes
    lib/spoken-english/
      schema.ts            # Zod: lesson types + tutor output
      content.ts           # load + validate JSON (server)
      engine/              # pure state machine, no UI/network
      evaluators/          # normalize, traps, phrases, numbers, spelling
      prompts/             # buildTutorPrompt from lesson JSON
      voices.ts            # character -> Azure voice map (config, not code)
    lib/models/spoken-english-progress.ts                  # mongoose
    scripts/pregen-spoken-english-audio.ts                 # TTS cache builder
```

Entry points: a **"Speak" tab** in `lesson-player.tsx` (replacing the AI quiz for those lessons)
and the direct route above, linked from the course dashboard.

**Out of scope — do not touch:** the IELTS **Practice Ground** (`src/components/programs/practice-ground.tsx`),
`src/lib/practice/schema.ts`, the Quiz Manager JSON upload flow and the `PracticeSet` model stay
exactly as they are today. The simulator is a separate track with its own content, API and
components; nothing in the Band Score Machine path changes.

**Mapping assumption:** the book "Unit 01: Hello, Me" (10 lessons) = course Unit 1, Day 1–10.
Simulator lesson ids are `u01-l01 … u01-l10`; the route can later take any unit.

## 3. Content = JSON only (you edit JSON, nothing else)

One file per lesson, validated by Zod **on load** with a clear error naming the file and field
(and by a `pnpm` script in CI). Lesson `type` decides which mode renders it.

Types in v1: **`express`** (book lessons 1–6). `story`, `game`, `challenge`, `check` (lessons 7–10)
get their own schemas in M6 — the engine dispatches on `type`, so adding a type never touches
existing lessons.

`express` lesson (the brief's schema, kept — it is good):

```jsonc
{
  "id": "u01-l01", "unit": 1, "number": 1, "type": "express", "level": "A1",
  "title": "How to introduce yourself",
  "intro": { "en": "…", "bn": "…" },
  "steps": [ { "n": 1, "label": "Greeting", "phrases": ["…"], "hint": { "en": "…", "bn": "…" } } ],   // exactly 4
  "extraPhrases": [ { "when": { "en": "…", "bn": "…" }, "say": "Nice to meet you." } ],
  "trap": { "id": "myself-intro", "wrong": "Myself Rafi.", "right": "I'm Rafi.",
            "banglaMeaning": "আমি রাফি", "explanation": { "en": "…", "bn": "…" } },
  "goldenDialogue": { "title": "…", "turns": [ { "speaker": "rafi", "text": "…", "isMistake": true } ] },
  "yourTurn": { "model": "…", "template": "… {{name}} …", "blanks": [ { "key": "name", "prompt": { "en": "…", "bn": "…" } } ] },
  "sayItAloud": [ { "situation": { "en": "…", "bn": "…" }, "goodAnswers": ["…"] } ],   // exactly 3
  "challenge": { "en": "…", "bn": "…" },
  "nowYouCan": { "en": "…", "bn": "…" }
}
```

**Audio is generated, never authored.** Every spoken line is synthesized from the JSON `text`
and cached by `sha1(voice + rate + text)`, so adding a lesson never requires producing mp3s.
The `public/practice-ground/spoken-english/` mp3 pair from the earlier idea is parked and unused.

## 4. Engine (pure TypeScript, unit tested)

`src/lib/spoken-english/engine/` — no React, no fetch. A lesson becomes an ordered list of
**phases**, each a small machine:

```
intro → prompt → listen → evaluate → feedback → (retry | next)
```

Phases for `express`: `learn (1..4)` → `trap` → `watch (golden dialogue)` → `roleplay` →
`fillSpeak` → `situations (1..3)` → `challenge`.

Rules: **max 3 attempts** per prompt, then the teacher says the model answer, the learner
repeats it, and the engine moves on. The engine emits events (`SPEAK`, `LISTEN`, `FEEDBACK`,
`PHASE_DONE`, `LESSON_DONE`) and the UI only renders them. State is a reducer; every rule is
covered by `*.test.ts`.

## 5. Evaluators (deterministic, before any LLM call)

- `normalize.ts` — lowercase, strip fillers (um/uh), expand contractions so `I'm` ≡ `I am`.
- `traps.ts` — the finite list of Bangla traps from the book (`myself-intro`, `how-is-place`,
  `my-age-is`, `name-spelling`, `cousin-brother`, `four-brothers`, `do-job`), fired by regex
  against the normalized transcript. A fired trap is passed to the LLM **as a fact**; the LLM
  only words the reply.
- `phrases.ts` — target-phrase match by normalized token overlap / small edit distance.
- `numbers.ts` — words ↔ digits (`thirteen` ≠ `thirty`, "double seven" = 77, phone numbers in 3 groups).
- `spelling.ts` — "r a f i", "R-A-F-I", "h a double s a n" → `RAFI` / `HASSAN`.

Tests come straight from the brief's table (section 14) plus the book answer key.

## 6. Tutor layer (our LLM)

`POST /api/spoken-english/tutor` → `getProvider()` → `streamChat({ jsonMode: true, maxTokens: ~200, temperature: 0.3 })`
→ parse → **Zod validate** (`TutorTurn` from the brief) → on failure retry **once** with the
validation error appended → on second failure return a safe deterministic fallback (never a crash).

Called **only** for open turns: free answers, roleplay character replies, off-script learners.
Prompt is built from the lesson JSON (`buildTutorPrompt`) — no lesson text in code.

Cost control: short context (lesson + current step + last 4 turns), capped tokens, and results
cached per `(lessonId, stepId, normalized transcript)` in memory so repeats are free.

## 7. Voice

**In (Muse, existing):** `useMuseRecorder` records → WAV → `POST /api/transcribe` with
`mode=PUSH_TO_TALK` and `keywords` biasing (Rafi, Hasan, Rangpur, Mirpur, Sylhet, Mitu, Sara).
Push-to-talk by default; mic disabled while the teacher speaks; **typing fallback** and **Skip**
always available.

**Out (Azure, new but small):** `POST /api/tts { text, slow }` → SSML with **one teacher voice**
(`AZURE_SPEECH_VOICE`, default `en-US-JennyNeural`) and `<prosody rate="-10%">` for the slow
replay → returns mp3, cached by hash. No per-character voices: every line in the book is spoken
by the same teacher. `scripts/pregen-spoken-english-audio.ts` walks all lesson JSON and
pre-generates every fixed line, so the first student doesn't wait and runtime cost is ~zero.

**Pronunciation Assessment (phase 2):** Azure via the same token route — used only for the
number/stress drills and read-aloud, behind a flag.

## 8. UI

Mobile-first, one focal action per screen, large text, Bangla line under the English.
Modes: `Learn`, `TrapFix`, `Watch`, `Roleplay`, `FillSpeak`, `Situations`, `Challenge`
(+ `Story`, `Game`, `UnitCheck` in M6). Setting **Bangla help: Full / Light / Off**.
Bengali renders with the Hind Siliguri face we already ship.

## 9. Progress, grading & data (Mongo)

### Grading — the simulator **is** the quiz for its lessons

Today: `course-progress.quizScores` holds one entry per `(moduleIndex, lessonIndex)`, and
`calculateGrade()` (`src/lib/grading.ts`) requires **every** lesson to have a score with an
average ≥ 60 for the certificate. `POST /api/courses/[id]/quiz/submit` writes that entry.

So, for the course lessons that have simulator content (unit 1, lessons 1–10), **the simulator
replaces the AI lesson quiz** and writes the same `quizScores` entry:

1. Extract the progress write from `quiz/submit/route.ts` into
   `src/lib/courses/record-quiz-score.ts` (same replace-on-retake, `attempts++`, recomputed
   `overallPercentage` / `passed`) and call it from **both** the AI quiz route and the simulator.
2. Simulator score = average of the lesson's spoken-prompt scores (0–100), computed server-side.
3. `lesson-player.tsx`: when simulator content exists for the current lesson, the quiz tab
   becomes **"Speak"** and the AI quiz is hidden for that lesson. Other 90 lessons are untouched.
4. `calculateGrade` and the certificate gate need **no changes** — 100 lessons still need 100
   scores, ten of which now come from the simulator.

Open point: students who already passed lessons 1–10 with the AI quiz. Recommended rule:
**latest attempt wins** (what the app already does), so doing the simulator replaces the older
AI score — consistent, but it means a student can lower their average by retrying.

### Data

`SpokenEnglishProgress`: `user, courseSlug, lessonId, status, attempts, bestScore, phases[], completedAt`
— transcripts only, **no audio is stored** (no Day 1 vs Today feature).
`SpokenEnglishTrapHit`: `user, trapId, count, lastSeenAt` → feeds a **review queue** that brings
repeated traps back as quick drills.

## 10. Milestones

| # | Deliverable | Done when |
|---|---|---|
| **M1** | Content + engine, no AI/voice: Zod schemas, `lesson-01.json`, engine, evaluators, tests; UI modes render with **typed** input | a learner completes Lesson 1 by typing; `Myself Rafi` is caught; `pnpm test` green |
| **M2** | Voice: Muse STT, cached Azure TTS + pre-generation script, mic/player UI, typing fallback | Lesson 1 can be completed **entirely by speaking**; every teacher line is spoken; no key reaches the browser |
| **M3** | Tutor: provider call, prompt builder, Zod + retry, roleplay turns, fallback | the brief's sample exchange returns a valid `TutorTurn`; an off-script reply is steered back |
| **M4** | Lessons 2–6 as JSON only | no code change needed to add them; a bad JSON fails with a named field error |
| **M5** | Progress, trap review queue, streak | progress survives reload; a repeated trap resurfaces |
| **M6** | Lessons 7–10 (`story`, `game`, `challenge`, `check`) schemas + modes | unit check passes and unlocks the "Now you can" list |
| **M7** | Pronunciation Assessment for number/stress drills, polish, a11y | behind a flag, off by default |

Ship M1–M3 first: that is the "simulator works" bar. After that you only edit JSON.

## 11. Risks

- **STT on accented A1 speech** — Muse may mis-hear; keep evaluators forgiving, never blame the
  learner, always allow retry, show the transcript so they see what was heard.
- **LLM latency on every turn** — cache by transcript, cap tokens, and let the deterministic
  evaluators answer first; the LLM only words the reply.
- **TTS cost/volume** — pre-generate + cache; fixed lines mean each is synthesized once.
- **Mic/autoplay on mobile** — start each lesson with a tap (unlocks audio), degrade to typing.
- **Content drift** — the brief says use the book's exact wording; the JSON is the single source,
  so review happens in the content files, not in code.
- **Scope** — lessons 7–10 introduce five more modes. They are deliberately last.

## 12. Decisions (locked)

1. **Mapping** — book Unit 01 lessons 1–10 = course unit 1, lessons 1–10 (`u01-l01` → moduleIndex 0, lessonIndex 0).
2. **Grading** — yes: for those lessons the simulator **is** the quiz and writes `course-progress.quizScores` (section 9).
3. **No mp3 content** — audio is synthesized from JSON text and cached; the earlier `q1`/`a1` files are parked.
4. **One teacher voice** for every line (`AZURE_SPEECH_VOICE`), with a slow-replay rate.
5. **No student recordings** — only transcripts are stored.
6. **IELTS Practice Ground untouched** — its JSON quiz upload, schema and UI stay as they are.

Still open: **retake policy** for the ten lessons that already have AI-quiz scores
(latest attempt wins — the app's current behaviour — or keep the better score?).

**Locked:** only the **new (simulator) score** is tracked for those lessons. When a simulator
lesson is completed it **overwrites** the `quizScores` entry — no averaging with, and no
keeping the maximum of, an earlier AI-quiz score. The AI quiz is hidden for those lessons, so
no new AI scores can be created for them. An old AI score simply stays until the student
completes the simulator lesson, at which point it is replaced.

