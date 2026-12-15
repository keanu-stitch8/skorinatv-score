/**
 * The line-up source a form saves: the operator's pick, or for a new match ASEAN when stats come from aseanutdfc.com,
 * else BetsAPI when a BetsAPI match is picked, else none.
 */
export function lineupFor(form) {
  if (form.lineupSource != null) return form.lineupSource;
  if (form.statsSource === 'asean' && form.aseanMatchId) return 'asean';
  return form.betsapiEventId ? 'betsapi' : '';
}
