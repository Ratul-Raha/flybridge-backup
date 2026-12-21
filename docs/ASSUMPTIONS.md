# Assumptions — Spoken English Teacher Simulator

The authoritative adaptation plan is `docs/spoken-english-teacher-simulator-plan.md`.
The original brief is `Coding Agent Prompt Spoken English Teacher Simulator.md` at the repo root.
This file records the assumptions made while implementing M3–M7.

## Content

1. **Only Lesson 1's full book text is present in this repository** (`content/spoken-english/unit-01/lesson-01.json`, from the brief). Lessons 2–10 were authored as JSON from the brief's own trap definitions (section 8 / section 14) and the Unit 01 themes. They use simple A1 English and natural Bangla hints, but they are **not claimed to be verbatim book pages**. When the book text is available, edit only the JSON files — no code changes are needed.
2. Bangla and English stay in separate fields (`{ en, bn }`) so the UI can choose how much Bangla to show.
3. Lesson ids are `u01-l01 … u01-l10`; `u01-lNN` maps to `(moduleIndex 0, lessonIndex NN-1)` in `course-progress.quizScores`.

## Stack (locked adaptations)

4. Speech-to-text uses the existing **Meta Muse** path (`useMuseRecorder` → `/api/transcribe` with `keywords` biasing), not Deepgram. There is no master STT key in the browser.
5. The tutor uses **`getProvider()`** (`src/lib/ai/provider.ts`, Groq/Gemini/Grok, admin-switchable) with `jsonMode: true`, not a separate Llama API key. JSON is validated by Zod with one retry, then a safe deterministic fallback.
6. **One Azure teacher voice** (`AZURE_SPEECH_VOICE`, default `en-US-JennyNeural`) speaks every line. Characters have personalities for roleplay, not separate voices.
7. Progress and trap hits live in **MongoDB + mongoose**, not Cosmos/Postgres. The existing `readSession()` supplies the user; no anonymous cookie was added.
8. **No audio recordings are stored.** Only transcripts, scores, attempts and trap hits are saved (no "Day 1 vs Today" playback).
9. The IELTS Practice Ground, Quiz Manager and `PracticeSet` are untouched.

## Grading

10. For the ten Unit 1 lessons the simulator **is** the quiz: completing a lesson overwrites that lesson's `quizScores` entry. An older AI-quiz score remains only until the student completes the simulator lesson.
11. A lesson score is the average of its spoken-prompt results (100 per passed prompt, 0 per failed/skipped prompt), computed server-side when progress is saved. The certificate gate (`calculateGrade`) is unchanged.
12. Deterministic evaluators always decide pass/fail. The LLM only words feedback and character replies; it never overrides a rule result.

## Milestone notes

13. M3: the LLM is called for roleplay turns and for open-ended failed attempts only. Identical `(lessonId, promptId, transcript)` turns are cached in memory per server instance.
14. M4: lessons 2–6 are content-only; the schema was not changed to add them.
15. M5: a repeated trap (hit two or more times) is resurfaced as a quick drill; the streak counts consecutive UTC days with a completed speaking lesson.
16. M6: lessons 7–10 add `story`, `game`, `challenge` and `check` lesson types. Answer keys are stripped server-side before content reaches the browser.
17. M7: Azure Pronunciation Assessment is behind `NEXT_PUBLIC_SPOKEN_PRONUNCIATION=1` and is off by default. When it is off, the deterministic number/spelling evaluators remain authoritative.
18. M7 polish: "Bangla help" is a learner setting (Full / Light / Off, saved in local storage). Full shows every Bangla line; Light keeps prompt lines, trap corrections and feedback; Off hides Bangla. It never changes grading. Pronunciation feedback is marked `aria-live="polite"` and is advice only.
