/**
 * The line-up source a form saves: the operator's pick, or for a new match the official site its stats come from
 * (aseanutdfc.com or ileague.id), else BetsAPI when a BetsAPI match is picked, else MilkLife when its score or stats come
 * from MilkLife, else none.
 */
export function lineupFor(form) {
  if (form.lineupSource != null) return form.lineupSource;
  if (form.statsSource === 'asean' && form.aseanMatchId) return 'asean';
  if (form.statsSource === 'ileague' && form.ileagueMatchId) return 'ileague';
  if (form.betsapiEventId) return 'betsapi';
  return (form.scoreSource === 'milklife' || form.statsSource === 'milklife') && form.milklifeMatchId ? 'milklife' : '';
}
