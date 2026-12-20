import { normalize } from "./normalize.ts";

export type TrapRule = {
  id: string;
  lesson: number;
  pattern: RegExp;
  right: string;
};

export const TRAP_RULES: TrapRule[] = [
  {
    id: "myself-intro",
    lesson: 1,
    pattern: /\bmyself\s+[a-z]+/i,
    right: "I'm Rafi.",
  },
  {
    id: "how-is-place",
    lesson: 2,
    // "How is Rangpur?" is wrong; "How is your mother?" is fine.
    pattern: /\bhow is (?!(your|his|her|he|she|it|the|this|that|everyone|everybody)\b)[a-z]+\??$/i,
    right: "What's Rangpur like?",
  },
  {
    id: "my-age-is",
    lesson: 3,
    pattern: /\bmy age is\b/i,
    right: "I'm twenty-four.",
  },
  {
    id: "name-spelling",
    lesson: 4,
    pattern: /\bname spelling\b/i,
    right: "It's R-A-F-I.",
  },
  {
    id: "cousin-brother",
    lesson: 5,
    pattern: /\bcousin (brother|sister)\b/i,
    right: "He's my cousin.",
  },
  {
    id: "four-brothers",
    lesson: 5,
    pattern: /\bwe are \w+ brothers and sisters\b/i,
    right: "There are four of us.",
  },
  {
    id: "do-job",
    lesson: 6,
    pattern: /\bi do (a )?job\b/i,
    right: "I work at a bank.",
  },
];

export function detectTraps(transcript: string, lesson: number): TrapRule[] {
  const text = normalize(transcript);
  return TRAP_RULES.filter((rule) => rule.lesson <= lesson && rule.pattern.test(text));
}
