import type { ExpressLesson } from "./schema.ts";
import { buildExpressPrompts } from "./engine/express.ts";
import type { Prompt } from "./engine/types.ts";

export type PublicPrompt = Omit<Prompt, "acceptable" | "modelAnswer" | "trapId"> & {
  hasAnswer: boolean;
};

export type PublicLesson = {
  id: string;
  unit: number;
  number: number;
  type: "express";
  level: string;
  title: string;
  intro: ExpressLesson["intro"];
  steps: ExpressLesson["steps"];
  extraPhrases: ExpressLesson["extraPhrases"];
  trap: ExpressLesson["trap"];
  goldenDialogue: ExpressLesson["goldenDialogue"];
  yourTurn: ExpressLesson["yourTurn"];
  sayItAloud: Array<{ situation: ExpressLesson["sayItAloud"][number]["situation"] }>;
  challenge: ExpressLesson["challenge"];
  nowYouCan: ExpressLesson["nowYouCan"];
};

export function toPublicLesson(lesson: ExpressLesson): PublicLesson {
  return {
    id: lesson.id,
    unit: lesson.unit,
    number: lesson.number,
    type: lesson.type,
    level: lesson.level,
    title: lesson.title,
    intro: lesson.intro,
    steps: lesson.steps,
    extraPhrases: lesson.extraPhrases,
    trap: lesson.trap,
    goldenDialogue: lesson.goldenDialogue,
    yourTurn: lesson.yourTurn,
    sayItAloud: lesson.sayItAloud.map((s) => ({ situation: s.situation })),
    challenge: lesson.challenge,
    nowYouCan: lesson.nowYouCan,
  };
}

export function toPublicPrompts(lesson: ExpressLesson): PublicPrompt[] {
  return buildExpressPrompts(lesson).map(({ acceptable, modelAnswer, trapId, ...rest }) => ({
    ...rest,
    hasAnswer: acceptable.length > 0,
  }));
}
