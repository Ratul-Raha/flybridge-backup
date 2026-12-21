/**
 * Prompt builders for lessons 7-10. Same `Prompt` shape as express lessons,
 * so the reducer, grader and evaluation route work unchanged.
 * Answer keys live only in `acceptable` / `modelAnswer`, which the public API
 * strips before content reaches the browser.
 */
import type {
  ChallengeLesson,
  CheckLesson,
  GameLesson,
  Lesson,
  StoryLesson,
} from "../schema.ts";
import type { PhaseId, Prompt, PromptKind } from "./types.ts";
import { buildExpressPrompts } from "./express.ts";

function prompt(
  id: string,
  phase: PhaseId,
  kind: PromptKind,
  promptEn: string,
  options: Partial<Prompt> = {}
): Prompt {
  return {
    id,
    phase,
    kind,
    promptEn,
    acceptable: [],
    modelAnswer: "",
    ...options,
  };
}

const intro = (lesson: Lesson): Prompt =>
  prompt("intro", "intro", "intro", `${lesson.title}. ${lesson.intro.en}`, {
    promptBn: lesson.intro.bn,
    meta: { title: lesson.title, level: lesson.level },
  });

const ending = (lesson: Lesson): Prompt =>
  prompt("challenge", "challenge", "challenge", lesson.challenge.en, {
    promptBn: lesson.challenge.bn,
    meta: { nowYouCan: lesson.nowYouCan },
  });

/** Lesson 7 — Help Rafi: watch each scene, fill Rafi's gaps, check the story. */
export function buildStoryPrompts(lesson: StoryLesson): Prompt[] {
  const out: Prompt[] = [intro(lesson)];

  for (const scene of lesson.scenes) {
    out.push(
      prompt(`scene-${scene.n}`, "story", "watch", `Scene ${scene.n}: ${scene.title.en}.`, {
        promptBn: scene.title.bn,
        meta: {
          dialogue: {
            turns: scene.turns.map((t) => ({
              speaker: t.speaker,
              text: t.gap ? `______ (${t.instructionBn ?? "your line"})` : t.text ?? "",
              isMistake: t.gap,
            })),
          },
        },
      })
    );

    scene.turns
      .filter((t) => t.gap && t.acceptableAnswers?.length)
      .forEach((turn, i) => {
        out.push(
          prompt(`scene-${scene.n}-gap-${i + 1}`, "story", "storyGap", `Say Rafi's line: ${turn.instructionBn ?? turn.text ?? ""}`, {
            promptBn: turn.instructionBn,
            acceptable: turn.acceptableAnswers ?? [],
            modelAnswer: turn.acceptableAnswers?.[0] ?? "",
            meta: { character: "rafi" },
          })
        );
      });

    if (scene.mistake) {
      out.push(
        prompt(`scene-${scene.n}-trap`, "trap", "trap", "Say it the right way.", {
          acceptable: [scene.mistake.right],
          modelAnswer: scene.mistake.right,
          promptBn: scene.mistake.explanation.bn,
          meta: { trap: scene.mistake },
        })
      );
    }
  }

  for (const item of lesson.trueFalse) {
    const answer = item.answer ? "true" : "false";
    out.push(
      prompt(`tf-${item.id}`, "reading", "trueFalse", `${item.statement.en} True or false?`, {
        promptBn: item.statement.bn,
        acceptable: [answer],
        modelAnswer: answer,
        meta: { explanation: item.explanation },
      })
    );
  }

  out.push(ending(lesson));
  return out;
}

/** Lesson 8 — five games, each with its own scored drill prompts. */
export function buildGamePrompts(lesson: GameLesson): Prompt[] {
  const out: Prompt[] = [intro(lesson)];

  for (const game of lesson.games) {
    out.push(
      prompt(`game-${game.id}`, "game", "game", `${game.title.en}. ${game.instruction.en}`, {
        promptBn: game.instruction.bn,
        meta: { game: { kind: game.kind, title: game.title, instruction: game.instruction } },
      })
    );

    switch (game.kind) {
      case "whoAmI":
        game.answers.forEach((answer, i) => {
          out.push(
            prompt(`who-${game.id}-${i + 1}`, "game", "game", `Ask me a yes/no question. I am thinking of ${answer.name}.`, {
              acceptable: answer.hints.map((h) => h.en),
              modelAnswer: answer.hints[0]?.en ?? "",
              promptBn: answer.hints[0]?.bn,
              meta: { hints: answer.hints, character: "sara" },
            })
          );
        });
        break;
      case "race30":
        game.questions.forEach((q, i) => {
          out.push(
            prompt(`race-${game.id}-${i + 1}`, "game", "game", q.prompt.en, {
              promptBn: q.prompt.bn,
              acceptable: q.acceptableAnswers,
              modelAnswer: q.acceptableAnswers[0] ?? "",
              meta: { race: 30 },
            })
          );
        });
        break;
      case "finishIt":
        game.starters.forEach((s, i) => {
          out.push(
            prompt(`finish-${game.id}-${i + 1}`, "game", "game", `Finish it: ${s.starter}`, {
              acceptable: s.acceptableAnswers,
              modelAnswer: s.acceptableAnswers[0] ?? "",
              meta: { countdown: 3 },
            })
          );
        });
        break;
      case "numberPingPong":
        game.pairs.forEach((pair, i) => {
          out.push(
            prompt(`number-${game.id}-${i + 1}`, "game", "number", pair.prompt.en, {
              promptBn: pair.prompt.bn,
              acceptable: [pair.expected],
              modelAnswer: pair.expected,
              meta: { number: pair.expected, pronunciation: true },
            })
          );
        });
        break;
      case "spellItFast":
        game.names.forEach((name, i) => {
          out.push(
            prompt(`spell-${game.id}-${i + 1}`, "game", "spell", `Spell ${name.name}.`, {
              acceptable: [name.spelled],
              modelAnswer: name.spelled,
              meta: { spell: name.spelled, pronunciation: true },
            })
          );
        });
        break;
    }
  }

  out.push(ending(lesson));
  return out;
}

/** Lesson 9 — assemble the six-line introduction, self-check, then missions. */
export function buildChallengePrompts(lesson: ChallengeLesson): Prompt[] {
  const out: Prompt[] = [intro(lesson)];

  out.push(
    prompt("template", "learn", "watch", lesson.template.title.en, {
      promptBn: lesson.template.title.bn,
      meta: {
        lines: lesson.template.lines.map((l) => ({ key: l.key, prompt: l.prompt })),
      },
    })
  );

  lesson.template.lines.forEach((line, i) => {
    out.push(
      prompt(`line-${i + 1}`, "learn", "fillGap", `Say line ${i + 1}: ${line.prompt.en}`, {
        promptBn: line.prompt.bn,
        acceptable: [line.example],
        modelAnswer: line.example,
        meta: { line: { key: line.key, prompt: line.prompt } },
      })
    );
  });

  lesson.threeC.forEach((c) => {
    out.push(
      prompt(`3c-${c.id}`, "challenge", "watch", `${c.label.en}: ${c.question.en}`, {
        promptBn: c.question.bn,
        meta: { threeC: { id: c.id, label: c.label, question: c.question } },
      })
    );
  });

  lesson.missions.forEach((m) => {
    out.push(
      prompt(`mission-${m.id}`, "mission", "mission", `${m.title.en}. ${m.instruction.en}`, {
        promptBn: m.instruction.bn,
        acceptable: m.acceptableAnswers,
        modelAnswer: m.acceptableAnswers[0] ?? "",
        meta: { mission: { id: m.id, title: m.title, instruction: m.instruction } },
      })
    );
  });

  out.push(ending(lesson));
  return out;
}

/** Lesson 10 — fix traps, fill gaps, reading T/F, form, speaking, Can-Do. */
export function buildCheckPrompts(lesson: CheckLesson): Prompt[] {
  const out: Prompt[] = [intro(lesson)];

  lesson.fixTraps.forEach((item, i) => {
    out.push(
      prompt(`fix-${i + 1}`, "fixTrap", "fixTrap", `Fix this sentence: ${item.wrong}`, {
        promptBn: item.explanation.bn,
        acceptable: [item.right],
        modelAnswer: item.right,
        trapId: item.trapId,
        meta: { trap: { wrong: item.wrong, right: item.right, explanation: item.explanation } },
      })
    );
  });

  lesson.fillGaps.forEach((item, i) => {
    out.push(
      prompt(`gap-${i + 1}`, "fillGap", "fillGap", `${item.prompt.en} Say the full line.`, {
        promptBn: item.prompt.bn,
        acceptable: item.answers,
        modelAnswer: item.answers[0] ?? "",
        meta: { template: item.template },
      })
    );
  });

  out.push(
    prompt("reading", "reading", "watch", lesson.reading.title.en, {
      promptBn: lesson.reading.title.bn,
      meta: { passage: lesson.reading.text },
    })
  );

  lesson.reading.items.forEach((item) => {
    const answer = item.answer ? "true" : "false";
    out.push(
      prompt(`reading-${item.id}`, "reading", "trueFalse", `${item.statement.en} True or false?`, {
        promptBn: item.statement.bn,
        acceptable: [answer],
        modelAnswer: answer,
        meta: { explanation: item.explanation },
      })
    );
  });

  out.push(
    prompt("form", "form", "watch", lesson.form.title.en, {
      promptBn: lesson.form.title.bn,
      meta: {
        fields: lesson.form.fields.map((f) => ({ key: f.key, label: f.label })),
      },
    })
  );

  lesson.form.fields.forEach((field, i) => {
    out.push(
      prompt(`form-${field.key}`, "form", "formItem", `${field.label.en} Say your answer.`, {
        promptBn: field.label.bn,
        acceptable: field.acceptableAnswers,
        modelAnswer: field.acceptableAnswers[0] ?? "",
      })
    );
  });

  out.push(
    prompt("speaking-task", "speaking", "speaking", lesson.speakingTask.prompt.en, {
      promptBn: lesson.speakingTask.prompt.bn,
      acceptable: lesson.speakingTask.acceptableAnswers,
      modelAnswer: lesson.speakingTask.acceptableAnswers[0] ?? "",
    })
  );

  out.push(
    prompt("can-do", "canDo", "canDo", "Tick what you can now do, then finish.", {
      meta: { canDo: lesson.canDo },
    })
  );

  out.push(ending(lesson));
  return out;
}

/** Single entry point used by routes, the engine and the public API. */
export function buildLessonPrompts(lesson: Lesson): Prompt[] {
  switch (lesson.type) {
    case "express":
      return buildExpressPrompts(lesson);
    case "story":
      return buildStoryPrompts(lesson);
    case "game":
      return buildGamePrompts(lesson);
    case "challenge":
      return buildChallengePrompts(lesson);
    case "check":
      return buildCheckPrompts(lesson);
  }
}
