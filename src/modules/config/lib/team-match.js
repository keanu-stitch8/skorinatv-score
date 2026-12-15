/** Words that say nothing about which team it is: club suffixes, women's and youth labels. */
const noise = new Set(['fc', 'sc', 'cf', 'club', 'women', 'womens', 'woman', 'w', 'putri', 'wanita', 'timnas']);
const youth = /^u\d{2}$/;

/** "Atlético Madrid FC" → ["atletico", "madrid"]. Lower case, no accents or punctuation, no noise words. */
export function teamTokens(name) {
  return String(name ?? '')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(\w)[-'’](\w)/g, '$1$2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !noise.has(word) && !youth.test(word));
}

/**
 * Orders search results by how many words of the form's team names they share, best first. Ties keep
 * their order. The top result is copied with `best: true` when it shares at least one word.
 */
export function rankByTeams(results, home, away) {
  const wanted = new Set([...teamTokens(home), ...teamTokens(away)]);
  const scored = results.map((result, index) => {
    const words = new Set([...teamTokens(result.home), ...teamTokens(result.away)]);
    return { result, index, score: [...words].filter((word) => wanted.has(word)).length };
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map(({ result, score }, position) => (position === 0 && score > 0 ? { ...result, best: true } : result));
}

const shares = (a, b) => {
  const words = new Set(teamTokens(a));
  return teamTokens(b).some((word) => words.has(word));
};

/**
 * How a provider's match lines up with the form's teams, side by side: `match` (both sides share a word), `swapped`
 * (home and away the other way round), `partial` (one side only) or `none`.
 * @returns {'match' | 'swapped' | 'partial' | 'none'}
 */
export function compareTeams(home, away, result) {
  const straight = [shares(home, result.home), shares(away, result.away)];
  if (straight.every(Boolean)) return 'match';
  if (shares(home, result.away) && shares(away, result.home)) return 'swapped';
  return straight.some(Boolean) ? 'partial' : 'none';
}
