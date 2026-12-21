import type { Lesson } from "../schema.ts";

export type PhaseId =
  | "intro"
  | "learn"
  | "trap"
  | "watch"
  | "roleplay"
  | "fillSpeak"
  | "situations"
  | "story"
  | "game"
  | "mission"
  | "fixTrap"
  | "fillGap"
  | "reading"
  | "form"
  | "speaking"
  | "canDo"
  | "challenge"
  | "done";

export type PromptKind =
  | "intro"
  | "learn"
  | "trap"
  | "watch"
  | "roleplay"
  | "fillSpeak"
  | "situation"
  | "storyGap"
  | "trueFalse"
  | "game"
  | "number"
  | "spell"
  | "mission"
  | "fixTrap"
  | "fillGap"
  | "formItem"
  | "speaking"
  | "canDo"
  | "challenge";

export type Prompt = {
  id: string;
  phase: PhaseId;
  kind: PromptKind;
  /** What the teacher shows/says. */
  promptEn: string;
  promptBn?: string;
  /** Acceptable answers (normalized matching). Empty means no grading (ack-only). */
  acceptable: string[];
  /** Model answer to reveal after max attempts / on skip. */
  modelAnswer: string;
  /** Optional trap id to check. */
  trapId?: string;
  /** Extra context for UI. */
  meta?: Record<string, unknown>;
};

export type EngineEvent =
  | { type: "START" }
  | { type: "SUBMIT"; text: string }
  | { type: "SKIP" }
  | { type: "CONTINUE" }; // after feedback/reveal, move on

export type TurnResult = {
  passed: boolean;
  matched?: string;
  trapId?: string;
  feedbackEn: string;
  feedbackBn?: string;
  reveal?: string;
  attempts: number;
  moveOn: boolean;
};

export type EngineState = {
  lesson: Lesson;
  prompts: Prompt[];
  index: number; // current prompt index
  attempt: number; // attempts on current prompt
  phase: PhaseId;
  lastResult: TurnResult | null;
  completed: boolean;
  // scoring
  scoredCount: number;
  passedCount: number;
};
