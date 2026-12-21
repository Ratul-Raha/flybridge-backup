import type {
  Bi,
  ChallengeLesson,
  CheckLesson,
  ExpressLesson,
  Lesson,
  StoryLesson,
  Speaker,
} from "./schema.ts";
import { buildLessonPrompts } from "./engine/modes.ts";
import type { Prompt } from "./engine/types.ts";

export type PublicPrompt = Omit<Prompt, "acceptable" | "modelAnswer" | "trapId"> & {
  hasAnswer: boolean;
};

/**
 * The browser never receives grading keys (`acceptable`, `modelAnswer`,
 * `trapId`, T/F answers, game answers, fill-gap answers). Only lines the
 * teacher is supposed to show — including the TrapFix wrong/right pair — are
 * projected here.
 */
export type PublicLesson = {
  id: string;
  unit: number;
  number: number;
  type: Lesson["type"];
  level: string;
  title: string;
  intro: Bi;
  nowYouCan: Bi;
  challenge: Bi;
  // express
  steps?: ExpressLesson["steps"];
  extraPhrases?: ExpressLesson["extraPhrases"];
  trap?: ExpressLesson["trap"];
  goldenDialogue?: ExpressLesson["goldenDialogue"];
  sayItAloud?: Array<{ situation: Bi }>;
  // story
  scenes?: Array<{
    n: number;
    title: Bi;
    turns: Array<{
      speaker: Speaker;
      text?: string;
      gap?: boolean;
      instructionBn?: string;
    }>;
    mistake?: StoryLesson["scenes"][number]["mistake"];
  }>;
  trueFalse?: Array<{ id: string; statement: Bi; explanation: Bi }>;
  // game — every answer key is removed; only the question/hint text remains
  games?: Array<
    | { kind: "whoAmI"; id: string; title: Bi; instruction: Bi; answers: Array<{ name: string }> }
    | { kind: "race30"; id: string; title: Bi; instruction: Bi; questions: Array<{ prompt: Bi }> }
    | { kind: "finishIt"; id: string; title: Bi; instruction: Bi; starters: Array<{ starter: string }> }
    | { kind: "numberPingPong"; id: string; title: Bi; instruction: Bi; pairs: Array<{ prompt: Bi }> }
    | { kind: "spellItFast"; id: string; title: Bi; instruction: Bi; names: Array<{ name: string }> }
  >;
  // challenge
  template?: { title: Bi; lines: Array<{ key: string; prompt: Bi }> };
  threeC?: ChallengeLesson["threeC"];
  missions?: Array<{ id: string; title: Bi; instruction: Bi }>;
  // check — trapId is a server-side grading key and is not sent
  fixTraps?: Array<{
    id: string;
    wrong: string;
    right: string;
    explanation: Bi;
  }>;
  fillGaps?: Array<{ id: string; prompt: Bi; template: string }>;
  reading?: { title: Bi; text: Bi; items: Array<{ id: string; statement: Bi; explanation: Bi }> };
  form?: { title: Bi; fields: Array<{ key: string; label: Bi }> };
  speakingTask?: { prompt: Bi };
  canDo?: CheckLesson["canDo"];
};

/** Meta keys the UI renders. Everything else (answer keys) is dropped. */
const SAFE_META_KEYS = new Set([
  "title",
  "level",
  "step",
  "label",
  "phrases",
  "hint",
  "trap",
  "dialogue",
  "character",
  "situation",
  "nowYouCan",
  "game",
  "hints",
  "race",
  "countdown",
  "number",
  "spell",
  "lines",
  "threeC",
  "mission",
  "template",
  "passage",
  "fields",
  "canDo",
  "explanation",
]);

function publicMeta(meta: Prompt["meta"]): Prompt["meta"] {
  if (!meta) return undefined;
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SAFE_META_KEYS.has(key)) safe[key] = value;
  }
  return Object.keys(safe).length > 0 ? safe : undefined;
}

export function toPublicLesson(lesson: Lesson): PublicLesson {
  const base: PublicLesson = {
    id: lesson.id,
    unit: lesson.unit,
    number: lesson.number,
    type: lesson.type,
    level: lesson.level,
    title: lesson.title,
    intro: lesson.intro,
    challenge: lesson.challenge,
    nowYouCan: lesson.nowYouCan,
  };

  switch (lesson.type) {
    case "express":
      return {
        ...base,
        steps: lesson.steps,
        extraPhrases: lesson.extraPhrases,
        trap: lesson.trap,
        goldenDialogue: lesson.goldenDialogue,
        sayItAloud: lesson.sayItAloud.map((s) => ({ situation: s.situation })),
      };
    case "story":
      return {
        ...base,
        scenes: lesson.scenes.map((scene) => ({
          n: scene.n,
          title: scene.title,
          turns: scene.turns.map(({ speaker, text, gap, instructionBn }) => ({
            speaker,
            text,
            gap,
            instructionBn,
          })),
          mistake: scene.mistake,
        })),
        trueFalse: lesson.trueFalse.map(({ id, statement, explanation }) => ({
          id,
          statement,
          explanation,
        })),
      };
    case "game":
      return {
        ...base,
        games: lesson.games.map((game) => {
          switch (game.kind) {
            case "whoAmI":
              return { ...game, answers: game.answers.map((a) => ({ name: a.name })) };
            case "race30":
              return { ...game, questions: game.questions.map((q) => ({ prompt: q.prompt })) };
            case "finishIt":
              return { ...game, starters: game.starters.map((s) => ({ starter: s.starter })) };
            case "numberPingPong":
              return { ...game, pairs: game.pairs.map((p) => ({ prompt: p.prompt })) };
            case "spellItFast":
              return { ...game, names: game.names.map((n) => ({ name: n.name })) };
          }
        }),
      };
    case "challenge":
      return {
        ...base,
        template: {
          title: lesson.template.title,
          lines: lesson.template.lines.map(({ key, prompt }) => ({ key, prompt })),
        },
        threeC: lesson.threeC,
        missions: lesson.missions.map(({ id, title, instruction }) => ({ id, title, instruction })),
      };
    case "check":
      return {
        ...base,
        fixTraps: lesson.fixTraps.map(({ id, wrong, right, explanation }) => ({
          id,
          wrong,
          right,
          explanation,
        })),
        fillGaps: lesson.fillGaps.map(({ id, prompt, template }) => ({ id, prompt, template })),
        reading: {
          title: lesson.reading.title,
          text: lesson.reading.text,
          items: lesson.reading.items.map(({ id, statement, explanation }) => ({
            id,
            statement,
            explanation,
          })),
        },
        form: {
          title: lesson.form.title,
          fields: lesson.form.fields.map(({ key, label }) => ({ key, label })),
        },
        speakingTask: { prompt: lesson.speakingTask.prompt },
        canDo: lesson.canDo,
      };
  }
}

export function toPublicPrompts(lesson: Lesson): PublicPrompt[] {
  return buildLessonPrompts(lesson).map(
    ({ acceptable, modelAnswer, trapId, meta, ...rest }) => ({
      ...rest,
      meta: publicMeta(meta),
      hasAnswer: acceptable.length > 0,
    })
  );
}

// Re-exported for UI typing without importing server schemas.
export type { Bi, Speaker };
