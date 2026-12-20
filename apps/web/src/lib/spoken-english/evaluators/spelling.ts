import { normalize } from "./normalize.ts";

const LETTER_WORDS: Record<string, string> = {
  aye: "a",
  bee: "b",
  be: "b",
  see: "c",
  sea: "c",
  dee: "d",
  ee: "e",
  eff: "f",
  gee: "g",
  aitch: "h",
  eye: "i",
  jay: "j",
  kay: "k",
  ell: "l",
  em: "m",
  en: "n",
  oh: "o",
  owe: "o",
  pee: "p",
  cue: "q",
  queue: "q",
  are: "r",
  ar: "r",
  ess: "s",
  tee: "t",
  tea: "t",
  you: "u",
  vee: "v",
  doubleu: "w",
  ex: "x",
  why: "y",
  zee: "z",
  zed: "z",
};

function toLetter(token: string): string | null {
  if (/^[a-z]$/.test(token)) return token;
  if (LETTER_WORDS[token]) return LETTER_WORDS[token];
  return null;
}

/**
 * Collapse spoken spelling into a compact uppercase string.
 * Handles "r a f i", "R-A-F-I", "h a double s a n", "B for ball".
 */
export function parseSpelledName(text: string): string | null {
  const raw = text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!raw) return null;

  const parts = raw.split(" ").filter(Boolean);
  let out = "";
  let i = 0;
  while (i < parts.length) {
    const part = parts[i];

    if (part === "double" && i + 1 < parts.length) {
      const next = toLetter(parts[i + 1]);
      if (next) {
        out += next + next;
        i += 2;
        continue;
      }
    }

    // "b for ball" / "b as in ball" -> take B
    const letter = toLetter(part);
    if (letter) {
      out += letter;
      i++;
      // skip "for/as/in <word>"
      if (i < parts.length && (parts[i] === "for" || parts[i] === "as")) {
        i++; // skip for/as
        if (i < parts.length && parts[i] === "in") i++;
        if (i < parts.length) i++; // skip the example word
      } else if (i < parts.length && parts[i] === "in") {
        // unlikely, but safe
        i++;
      }
      continue;
    }

    // if it's a whole word like "rafi" (already spelled out as a name), treat as letters only when
    // every char is a letter and we have no other signal; better to ignore stray words.
    // but "double" was handled; ignore common filler words
    if (["my", "name", "is", "it", "spell", "spelling", "letters"].includes(part)) {
      i++;
      continue;
    }

    // A compact token like "rafi" might be the user typing the name directly; accept only when
    // the whole input is just that single token.
    if (parts.length === 1 && /^[a-z]{2,}$/.test(part)) {
      return part.toUpperCase();
    }

    i++;
  }

  return out.length > 0 ? out.toUpperCase() : null;
}

export function spelledNameMatches(spoken: string, expected: string): boolean {
  const said = parseSpelledName(spoken);
  const want = normalize(expected).replace(/[^a-z]/g, "").toUpperCase();
  return !!said && !!want && said === want;
}
