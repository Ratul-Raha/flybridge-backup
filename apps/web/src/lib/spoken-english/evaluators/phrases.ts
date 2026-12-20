import { normalize, tokens } from "./normalize.ts";

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

/** How much of the target's content is present in the spoken answer (0..1). */
export function phraseCoverage(spoken: string, target: string): number {
  const said = tokens(spoken);
  const want = tokens(target);
  if (want.length === 0) return 0;
  if (said.length === 0) return 0;

  const remaining = [...said];
  let hits = 0;
  for (const word of want) {
    const idx = remaining.findIndex(
      (candidate) => candidate === word || (word.length > 3 && levenshtein(candidate, word) <= 1)
    );
    if (idx !== -1) {
      hits++;
      remaining.splice(idx, 1);
    }
  }
  return hits / want.length;
}

/** True when the spoken answer clearly contains the target phrase. */
export function matchesPhrase(spoken: string, target: string, threshold = 0.72): boolean {
  const said = normalize(spoken);
  const want = normalize(target);
  if (!said || !want) return false;
  if (said === want) return true;
  if (said.includes(want) || want.includes(said)) return true;
  return phraseCoverage(said, want) >= threshold;
}

/** Best match from a set of acceptable answers. */
export function bestPhraseMatch(spoken: string, targets: string[]) {
  let best = { target: targets[0] ?? "", score: 0, passed: false };
  for (const target of targets) {
    const score = phraseCoverage(spoken, target);
    const passed = matchesPhrase(spoken, target);
    if (score > best.score) best = { target, score, passed };
  }
  return best;
}
