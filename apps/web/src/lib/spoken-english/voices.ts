/**
 * Character configuration for the teacher simulator.
 *
 * Locked product decision: ONE Azure teacher voice speaks every line
 * (`AZURE_SPEECH_VOICE` in `/api/tts`). Characters still have distinct
 * personalities so the LLM can stay in role during roleplay; they do not get
 * distinct voices in v1.
 */
export type CharacterId = "rafi" | "sara" | "mr_tom" | "lucky_khala" | "officer";

export type Character = {
  id: CharacterId;
  name: string;
  personality: string;
};

export const CHARACTERS: Record<CharacterId, Character> = {
  rafi: {
    id: "rafi",
    name: "Rafi",
    personality: "A friendly Bangladeshi learner like the student. Short, simple English.",
  },
  sara: {
    id: "sara",
    name: "Sara",
    personality: "Warm and encouraging. Asks simple questions and waits for the learner.",
  },
  mr_tom: {
    id: "mr_tom",
    name: "Mr. Tom",
    personality: "A polite office manager. Speaks slowly and clearly, never impatient.",
  },
  lucky_khala: {
    id: "lucky_khala",
    name: "Lucky Khala",
    personality: "A caring neighbour. Uses familiar, homely examples and gentle praise.",
  },
  officer: {
    id: "officer",
    name: "Officer",
    personality: "A calm government officer. Asks one short question at a time.",
  },
};

export const DEFAULT_CHARACTER: CharacterId = "sara";

export function getCharacter(id: unknown): Character {
  if (typeof id === "string" && id in CHARACTERS) {
    return CHARACTERS[id as CharacterId];
  }
  return CHARACTERS[DEFAULT_CHARACTER];
}
