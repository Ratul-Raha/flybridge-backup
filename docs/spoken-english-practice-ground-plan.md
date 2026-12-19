# Easy & Smart Spoken English — Conversation Simulator (Practice Ground)

> **Superseded** by `docs/spoken-english-teacher-simulator-plan.md`, which covers the full
> teacher simulator from the root brief and keeps this content folder as its starting point.

Status: plan. Content folder and the first lesson JSON are in place.

## 1. Goal

Turn the Easy & Smart Spoken English course into a **speak-out-loud experience**:

- Every lesson has a short scripted conversation. The app plays a question
  (`q1.mp3`), the student answers **by speaking**, the app transcribes it, then
  plays the model answer (`a1.mp3`) for comparison — then moves to `q2`.
- The same simulator is reachable from the **lesson tab** and from the
  **Practice Ground**, so students can repeat a conversation any time.

## 2. What we already have (reuse, don't rebuild)

| Need | Existing piece |
|---|---|
| Recording → text | `useMuseRecorder` (`src/lib/audio/`) + `POST /api/transcribe` |
| Text → speech (fallback when no mp3) | Azure Speech SDK via `GET /api/speech-token` (used by `lesson-quiz.tsx`, `speaking-test-player.tsx`) |
| Lesson shell (tabs, lesson list, progress) | `src/components/programs/lesson-player.tsx` |
| Practice Ground shell (skill → type → set) | `src/components/programs/practice-ground.tsx` |
| Admin content tooling | Quiz Manager (`src/components/dashboard/quiz-manager.tsx`) + `PracticeSet` model |
| Per-lesson results → grade → certificate | `course-progress.quizScores`, `src/lib/grading.ts` |
| Analytics | `trackUsageEvent` (`src/lib/usage/client.ts`) |

The new piece is the **conversation simulator** itself plus its content type.

## 3. Content model

One JSON file per lesson, one mp3 pair per exchange.

```json
{
  "schemaVersion": 1,
  "courseSlug": "easy-smart-spoken-english",
  "unit": 1,
  "lesson": 1,
  "title": "Greetings",
  "subtitle": "Say hello and ask how someone is doing",
  "estimatedMinutes": 5,
  "turns": [
    { "id": "q1", "type": "prompt", "text": "Hello! How are you?", "audio": "audio/q1.mp3" },
    { "id": "a1", "type": "reply",  "text": "Hey, I am fine. How about you?",
      "audio": "audio/a1.mp3", "keywords": ["fine", "how about you"] }
  ]
}
```

Rules enforced by a validator script:

- ids pair up — `qN` must be followed by `aN`; no gaps, no duplicates
- every `audio` path exists on disk
- `prompt` and `reply` alternate; a lesson must end on a `reply`
- every turn has non-empty `text`

`keywords` are optional: they let feedback say "you didn't answer the question"
instead of only "your words differed".

**Where it lives (v1):** `apps/web/public/practice-ground/spoken-english/`
(`audio/` + `lessons/`), served as static files. Fast to author, versioned in git,
CDN-cached, no admin UI needed to add a lesson. **Later (v2):** a Quiz Manager
tab that uploads the same JSON + mp3s to S3 and publishes them, using the same
schema — the simulator reads from one loader either way.

## 4. The simulator

A single full-width "stage" that replaces the normal lesson body. One exchange at
a time, no scrolling list of questions.

### Screens / states per exchange

```
1. LISTEN      Question text on screen. q audio autoplays.
               Controls: play/pause · replay · speed 0.75×/1× · "Show text" toggle
               Primary button: "I'm ready to reply"

2. YOUR TURN   Subtitle: "Now your turn to reply…"  (+ the question stays visible, dimmed)
               Big mic button, live level meter, elapsed timer, "Tap to speak" → "Stop"
               Secondary: "Type instead" (mic-denied / noisy-place fallback)

3. CHECKING    "Listening to you…" → transcript appears word by word

4. FEEDBACK    What you said:  "Hey I am fine how about you"
               Sample answer:   text + a audio (play/replay)
               Verdict chip:    Great / Close / Try again   (+ which keywords were hit/missed)
               Buttons:         "Try again" · "Next question"

5. DONE        Lesson summary: turns completed, average score, time,
               "Replay conversation" · "Next lesson" · "Back to lessons"
```

### Global chrome

- Top: `Unit 1 · Lesson 1 — Greetings`, progress dots for each exchange
  (done / current / upcoming), close (X) with "leave anyway?" confirmation.
- Sticky bottom action bar on mobile so the primary button is always reachable.
- Persisted resume: reopening the lesson continues from the first unfinished
  exchange.

### Feel

Calm, spoken-language aesthetic (large type, one focal action, generous spacing),
not a form. Motion only where it communicates state: mic pulse while recording,
waveform bars from the real analyser, progress dot fill.

## 5. Scoring & feedback

**v1 — transcript similarity (ship first).** Normalise both strings (lowercase,
strip punctuation, expand contractions like `I'm` → `I am`), then:

- `coverage` — share of the sample answer's content words the student used
- `keywords` — did they hit the `keywords` for that reply
- verdict: **Great** (coverage ≥ 0.7 and keywords hit) · **Close** (≥ 0.4) · **Try again**

Score is per turn 0–100 and averaged per lesson. It is *coaching*, not an exam:
"Try again" is always allowed and the best attempt counts.

**v2 — Azure pronunciation assessment.** The Speech SDK and `/api/speech-token`
already exist, so we can add accuracy / fluency / completeness per turn
(the mock-test speaking path already stores this shape). Keep it behind a flag and
only show it after v1 feedback is in students' hands.

## 6. Progress, attempts, grading

New model `ConversationAttempt`:
`user, course, courseSlug, unit, lesson, turns[{ turnId, transcript, score, verdict, attempts }], score, completedAt`.

- The lesson tab shows a "Conversation" entry with completion state and best score.
- Practice Ground gets a **Speaking → Conversation** module listing units/lessons
  with progress, opening the same simulator.

**Open decision — does this count toward the grade/certificate?** Today
`grading.ts` builds the grade from `course-progress.quizScores`, and certificate
eligibility needs *every* quiz at ≥60%. Recommendation for v1: **keep the
simulator as practice** (own progress + streak, no effect on the certificate),
and decide separately whether it becomes part of the grade once content exists
for all 100 lessons. Otherwise an unfinished conversation would block certificates.

## 7. Entry points

1. **Lesson tab** in `lesson-player.tsx`: for lessons flagged with a conversation,
   add a tab "Speak" (or make it the default action after the video).
2. **Practice Ground**: new module card "Conversation" → unit/lesson list →
   simulator. Reuses the existing Practice Ground shell.
3. **Admin preview** (nice-to-have, cheap): a Quiz Manager-style "Preview
   conversation" that opens the simulator with the sample data — the same pattern
   we just built for certificates.

## 8. Technical design

**Content loading** — `src/lib/conversation/content.ts`
- `listConversations(courseSlug)` → manifest of lessons (id, title, counts)
- `getConversation(courseSlug, unit, lesson)` → parsed + validated JSON
- Manifest built by a small script (`scripts/build-conversation-manifest.ts`)
  that walks `lessons/*.json`, validates, and writes `manifest.json`; the loader
  reads the manifest so the student never fetches 100 files to list them.

**API** — `src/app/api/courses/[id]/conversation/attempts/route.ts`
- `POST` submit a finished (or partial) attempt → returns per-turn scores
- `GET` the user's attempts for a lesson (resume + best score)

Scoring happens **server-side** so the client can't fake a score; transcription
stays on the existing `/api/transcribe`.

**Client**
- `src/components/conversation/conversation-simulator.tsx` — state machine
  (`listen → turn → checking → feedback → done`)
- `src/hooks/use-conversation-audio.ts` — one `<audio>` element, play/pause/
  replay/speed, autoplay unlock, cleanup between turns
- `src/hooks/use-conversation-recorder.ts` — wraps `useMuseRecorder` + an
  `AnalyserNode` for the level meter
- `src/lib/conversation/score.ts` — shared normalise/compare (used by API + UI)

**Events** — `conversation_start`, `conversation_turn_recorded`,
`conversation_turn_retried`, `conversation_completed`.

## 9. Build phases

| Phase | Deliverable | Done when |
|---|---|---|
| **M0 — content** ✅ | folder, `q1`/`a1` audio, first lesson JSON, README | files in place |
| **M1 — content pipeline** | validator script, manifest builder, loader, sample lessons | `pnpm` script fails on a broken lesson and passes on good ones |
| **M2 — simulator v1** | stage UI, audio playback, record → transcript, feedback, next, summary; no server | a student can finish a lesson end-to-end on desktop + mobile |
| **M3 — persistence** | attempts API + model, resume, best score, Practice Ground module | progress survives reload; admin can see completion |
| **M4 — lesson integration** | "Speak" tab in the lesson player, progress badges | flows from video → conversation → next lesson |
| **M5 — polish** | level meter, speed control, keyboard shortcuts, mic-denied fallback, empty/error states, a11y pass | QA checklist signed off |
| **M6 — optional** | Azure pronunciation scores, Quiz Manager upload/publish, admin preview | behind flags |

## 10. Risks

- **Autoplay policies** — browsers block audio before a user gesture. The
  simulator starts with a "Start" tap, which unlocks playback for the whole session.
- **Transcription accuracy for learners** — Muse may mis-hear accented speech and
  unfairly mark a good answer wrong. Mitigate: keyword-based verdict, always allow
  "Try again", keep v1 scoring forgiving, and show the transcript so the student
  can see what was heard.
- **Mic permissions** — denied or unavailable must degrade to "Type instead",
  never a dead end.
- **Mobile Safari** — recording formats differ; `useMuseRecorder` already converts
  to WAV before upload, so reuse it as-is.
- **Content scale** — 100 lessons × ~5 exchanges × 2 mp3s ≈ 1000 files. Keep them
  small (mono, 64 kbps) and served from the CDN; consider moving to S3 in v2.
- **Scope creep into grading** — decide the certificate question (section 6)
  before M4, not after.

## 11. Open decisions for you

1. **Per-lesson mapping** — do `q1/a1, q2/a2 …` belong to one lesson, or do you
   want one long conversation per *unit* (10 files) that lessons share?
2. **Grading** — practice-only (recommended for v1) or part of the certificate grade?
3. **Sample answer timing** — play `a1` *after* the student replies (default,
   avoids copying) or also allow "hear the sample first" as a hint?
4. **Content ownership** — keep JSON+mp3 in the repo (v1) or go straight to Quiz
   Manager/S3 upload?
