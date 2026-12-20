/**
 * Text normalisation shared by every evaluator.
 *
 * Speech-to-text output is noisy: casing, punctuation, contractions and filler
 * words all vary. Everything downstream compares normalised text only.
 */

const CONTRACTIONS: Record<string, string> = {
  "i'm": "i am",
  "im": "i am",
  "you're": "you are",
  "we're": "we are",
  "they're": "they are",
  "he's": "he is",
  "she's": "she is",
  "it's": "it is",
  "that's": "that is",
  "there's": "there is",
  "what's": "what is",
  "where's": "where is",
  "who's": "who is",
  "let's": "let us",
  "don't": "do not",
  "doesn't": "does not",
  "didn't": "did not",
  "can't": "cannot",
  "won't": "will not",
  "isn't": "is not",
  "aren't": "are not",
  "wasn't": "was not",
  "weren't": "were not",
  "haven't": "have not",
  "hasn't": "has not",
  "i'd": "i would",
  "i'll": "i will",
  "i've": "i have",
};

const FILLERS = new Set(["um", "uh", "er", "ah", "hmm", "hm", "eh"]);

/** Lowercase, strip punctuation, expand contractions, drop fillers. */
export function normalize(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  return cleaned
    .split(" ")
    .map((word) => CONTRACTIONS[word] ?? word)
    .join(" ")
    .split(" ")
    .filter((word) => word.length > 0 && !FILLERS.has(word))
    .join(" ");
}

/** Word tokens of a normalised string. */
export function tokens(text: string): string[] {
  const normalized = normalize(text);
  return normalized ? normalized.split(" ") : [];
}
