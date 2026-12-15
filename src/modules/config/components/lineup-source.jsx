/**
 * The line-up source a form saves: the operator's pick, or for a new match the official site its stats come from
 * (aseanutdfc.com or ileague.id), else BetsAPI when a BetsAPI match is picked, else none.
 */
export function lineupFor(form) {
  if (form.lineupSource != null) return form.lineupSource;
  if (form.statsSource === 'asean' && form.aseanMatchId) return 'asean';
  if (form.statsSource === 'ileague' && form.ileagueMatchId) return 'ileague';
  return form.betsapiEventId ? 'betsapi' : '';
}
