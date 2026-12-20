import { normalize } from "./normalize.ts";

const WORD_TO_NUM: Record<string, number> = {
  zero: 0,
  oh: 0,
  o: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

/** Extract the number a learner said. Handles "thirteen", "30", "double seven". */
export function parseSpokenNumber(text: string): number | null {
  const n = normalize(text).replace(/-/g, " ");
  if (!n) return null;

  const double = n.match(/\bdouble\s+([a-z0-9]+)\b/);
  if (double) {
    const digit = parseTokenNumber(double[1]);
    if (digit !== null && digit >= 0 && digit <= 9) return Number(`${digit}${digit}`);
  }

  const parts = n.split(" ").filter(Boolean);
  // direct numeric token (e.g. "30", "13")
  const numeric = parts.find((p) => /^\d+$/.test(p));
  if (numeric) return Number(numeric);

  // word numbers: support "twenty four"
  const values = parts
    .map((p) => WORD_TO_NUM[p])
    .filter((v): v is number => typeof v === "number");
  if (values.length === 0) return null;
  if (values.length === 1) return values[0];
  // e.g. twenty + four
  if (values[0] >= 20 && values[0] % 10 === 0 && values[1] < 10) return values[0] + values[1];
  // sequence of digits like "one seven" -> not a single number; caller should use digit sequence
  return null;
}

function parseTokenNumber(token: string): number | null {
  if (/^\d$/.test(token)) return Number(token);
  return WORD_TO_NUM[token] ?? null;
}

/** Parse a sequence of spoken digits ("zero one seven..." / "0 1 7" / "double seven"). */
export function parseDigitSequence(text: string): string | null {
  const n = normalize(text).replace(/-/g, " ");
  if (!n) return null;
  const parts = n.split(" ").filter(Boolean);
  let out = "";
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part === "double" && i + 1 < parts.length) {
      const d = parseTokenNumber(parts[i + 1]);
      if (d === null || d > 9) return null;
      out += String(d) + String(d);
      i++;
      continue;
    }
    if (/^\d+$/.test(part)) {
      out += part;
      continue;
    }
    const d = parseTokenNumber(part);
    if (d === null || d > 9) {
      // ignore non-digit words (e.g. "my number is")
      continue;
    }
    out += String(d);
  }
  return out.length > 0 ? out : null;
}

export function numbersMatch(spoken: string, expected: number): boolean {
  return parseSpokenNumber(spoken) === expected;
}

export function digitSequencesMatch(spoken: string, expected: string): boolean {
  const said = parseDigitSequence(spoken);
  const want = expected.replace(/\D/g, "");
  return !!said && !!want && said === want;
}
