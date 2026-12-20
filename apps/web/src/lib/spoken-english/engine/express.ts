import type { ExpressLesson } from "../schema.ts";
import type { Prompt } from "./types.ts";

function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? `{{${key}}}`);
}

/** Build the ordered prompt list for an `express` lesson. Pure. */
export function buildExpressPrompts(lesson: ExpressLesson): Prompt[] {
  const prompts: Prompt[] = [];

  prompts.push({
    id: "intro",
    phase: "intro",
    kind: "intro",
    promptEn: lesson.intro.en,
    promptBn: lesson.intro.bn,
    acceptable: [],
    modelAnswer: lesson.steps[0]?.phrases[0] ?? "",
    meta: { title: lesson.title, level: lesson.level },
  });

  for (const step of lesson.steps) {
    prompts.push({
      id: `learn-${step.n}`,
      phase: "learn",
      kind: "learn",
      promptEn: `Step ${step.n}: ${step.label}. Say one of these: ${step.phrases.join(" / ")}`,
      promptBn: step.hint.bn,
      acceptable: step.phrases,
      modelAnswer: step.phrases[0],
      meta: { step: step.n, label: step.label, phrases: step.phrases, hint: step.hint },
    });
  }

  prompts.push({
    id: "trap",
    phase: "trap",
    kind: "trap",
    promptEn: `This is a common mistake: "${lesson.trap.wrong}" — say it the right way.`,
    promptBn: lesson.trap.explanation.bn,
    acceptable: [lesson.trap.right],
    modelAnswer: lesson.trap.right,
    trapId: lesson.trap.id,
    meta: { trap: lesson.trap },
  });

  // Golden dialogue: learner watches (ack), but we still expose it as a prompt step.
  prompts.push({
    id: "watch",
    phase: "watch",
    kind: "watch",
    promptEn: `Listen to the dialogue: ${lesson.goldenDialogue.title}`,
    promptBn: "সংলাপটা শুনুন।",
    acceptable: [],
    modelAnswer: lesson.goldenDialogue.turns.map((t) => t.text).join(" "),
    meta: { dialogue: lesson.goldenDialogue },
  });

  // Roleplay: the learner plays Rafi and should be able to say the corrected intro line.
  // We keep it simple and grade against the core right-form phrases from the lesson.
  const roleplayAcceptable = [
    ...lesson.steps.flatMap((s) => s.phrases),
    lesson.trap.right,
    "Nice to meet you too.",
    "Nice to meet you.",
  ];
  prompts.push({
    id: "roleplay",
    phase: "roleplay",
    kind: "roleplay",
    promptEn: "Roleplay: say your introduction (greeting + name + work/study + where you are from).",
    promptBn: "ভূমিকা করুন: আপনার পরিচয়টা বলুন।",
    acceptable: roleplayAcceptable,
    modelAnswer: lesson.yourTurn.model,
    meta: { model: lesson.yourTurn.model, character: "sara" },
  });

  // Fill & speak: grade against the filled model paragraph (using the example values) and also accept
  // the template shape by checking key phrases. We accept the concrete model and the template skeleton.
  prompts.push({
    id: "fillSpeak",
    phase: "fillSpeak",
    kind: "fillSpeak",
    promptEn: "Say your full introduction.",
    promptBn: "আপনার পুরো পরিচয়টা বলুন।",
    acceptable: [lesson.yourTurn.model, lesson.yourTurn.template.replace(/\{\{(\w+)\}\}/g, "___")],
    modelAnswer: lesson.yourTurn.model,
    meta: { yourTurn: lesson.yourTurn },
  });

  lesson.sayItAloud.forEach((item, idx) => {
    prompts.push({
      id: `situation-${idx + 1}`,
      phase: "situations",
      kind: "situation",
      promptEn: item.situation.en,
      promptBn: item.situation.bn,
      acceptable: item.goodAnswers,
      modelAnswer: item.goodAnswers[0],
      meta: { situation: item.situation },
    });
  });

  prompts.push({
    id: "challenge",
    phase: "challenge",
    kind: "challenge",
    promptEn: lesson.challenge.en,
    promptBn: lesson.challenge.bn,
    acceptable: [],
    modelAnswer: lesson.nowYouCan.en,
    meta: { nowYouCan: lesson.nowYouCan },
  });

  return prompts;
}

export function fillSpeakTemplate(template: string, values: Record<string, string>): string {
  return fillTemplate(template, values);
}
