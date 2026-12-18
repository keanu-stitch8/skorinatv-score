import { defaultStandingsSource } from '../lib/match';

/**
 * The standings source a form saves: the operator's pick, or for a new match the default from its sources (the official
 * site its stats come from, else BetsAPI when a BetsAPI match is picked, else none), like `lineupFor`.
 */
export function standingsFor(form) {
  if (form.standingsSource != null) return form.standingsSource;
  return defaultStandingsSource(form) ?? '';
}
