import { reactionClock } from '../../score/lib/periods.js';
import { toVmixScoreRow } from '../../score/mappers/vmix-score.js';

const slots = [0, 1, 2, 3];

export const reactionColumns = [
  'host1-name.Text',
  'host1-ig.Text',
  'host2-name.Text',
  'host2-ig.Text',
  'host3-name.Text',
  'host3-ig.Text',
  'host4-name.Text',
  'host4-ig.Text',
  'home-name.Text',
  'away-name.Text',
  'home-score.Text',
  'away-score.Text',
  'home-logo.Source',
  'away-logo.Source',
  'match-clock.Text',
  'match-additional-time.Text',
  'match-period.Text',
];

/**
 * One row for the live reaction GT title. Columns are GT field names: layer + ".Text", or + ".Source" for
 * images, so vMix Auto mapping binds by name. Logos become absolute URLs on `origin`. The uploaded artwork
 * belongs to the browser overlay only.
 * @param {{match: ReturnType<typeof import('../../config/lib/match.js').publicMatch>, score: object}} snapshot
 */
export function toVmixReactionRow({ match, score }, origin, now) {
  const hosts = match?.hosts ?? [];
  const { period, clock, additionalTime } = reactionClock(score, now);
  const logo = (url) => (url ? new URL(url, origin).href : '');
  return {
    ...Object.fromEntries(slots.flatMap((i) => [
      [`host${i + 1}-name.Text`, hosts[i]?.name.toUpperCase() ?? ''],
      [`host${i + 1}-ig.Text`, hosts[i] ? `@${hosts[i].ig}` : ''],
    ])),
    'home-name.Text': match?.homeName ?? '',
    'away-name.Text': match?.awayName ?? '',
    ...toVmixScoreRow(score),
    'home-logo.Source': logo(match?.homeLogoUrl),
    'away-logo.Source': logo(match?.awayLogoUrl),
    'match-clock.Text': clock,
    'match-additional-time.Text': additionalTime,
    'match-period.Text': period.toUpperCase(),
  };
}
