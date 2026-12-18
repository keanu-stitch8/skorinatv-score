import { kickoffParts, providerLabel } from './match.js';

/**
 * "Siap siaran" checklist of a match, from its stored settings (not from the health of its feeds). `state` is `ok`,
 * `warn` or `off` (no stats, line-up or standings source on purpose: shown, but left out of `total`). `tab` is the /matches tab
 * that fixes the item.
 * @returns {{ready: number, total: number, items: Array<{key: string, label: string, state: 'ok' | 'warn' | 'off', detail: string, tab: string}>}}
 */
export function readiness(match) {
  const source = (kind, none) => (match[`${kind}Source`]
    ? { state: 'ok', detail: providerLabel[match[`${kind}Source`]] ?? match[`${kind}Source`] }
    : { state: 'off', detail: none });

  const logos = ['home', 'away'].filter((side) => match[`${side}LogoUpdatedAt`]).length;
  const missingArtwork = [['Skor', match.scoreArtworkUpdatedAt], ['Statistik', match.artworkUpdatedAt]]
    .filter(([, updatedAt]) => !updatedAt).map(([label]) => label);
  const hosts = match.hosts?.length ?? 0;

  const items = [
    {
      key: 'score', label: 'Skor', tab: 'data', state: 'ok',
      detail: match.scoreSource && match.scoreSource !== 'manual' ? providerLabel[match.scoreSource] : 'Manual',
    },
    { key: 'stats', label: 'Statistik', tab: 'data', ...source('stats', 'Tanpa statistik') },
    { key: 'lineup', label: 'Lineup', tab: 'data', ...source('lineup', 'Tanpa lineup') },
    { key: 'standings', label: 'Klasemen', tab: 'data', ...source('standings', 'Tanpa klasemen') },
    {
      key: 'logo', label: 'Logo', tab: 'tampilan', state: logos === 2 ? 'ok' : 'warn',
      detail: logos === 2 ? 'Dua tim' : logos === 1 ? '1 dari 2' : 'Belum ada',
    },
    {
      key: 'artwork', label: 'Artwork', tab: 'tampilan', state: missingArtwork.length ? 'warn' : 'ok',
      detail: missingArtwork.length
        ? `${missingArtwork.length === 2 ? 'Skor dan statistik' : missingArtwork[0]} belum ada`
        : match.lineupArtworkUpdatedAt ? 'Skor, statistik, lineup' : 'Skor, statistik',
    },
    { key: 'host', label: 'Host', tab: 'reaction', state: hosts ? 'ok' : 'warn', detail: hosts ? `${hosts} host` : 'Belum diisi' },
  ];
  const counted = items.filter((item) => item.state !== 'off');
  return { ready: counted.filter((item) => item.state === 'ok').length, total: counted.length, items };
}

/**
 * Matches for the /matches list: the active one first in its own group, then the rest by WIB kickoff day: today's (by
 * time), upcoming (soonest first), earlier (latest first). Empty groups are left out.
 * @template {{id: string, kickoffAt: string}} T
 * @param {T[]} matches
 * @param {Date} [now]
 * @param {string | null} [activeId]
 * @returns {Array<{label: string, matches: T[]}>}
 */
export function groupMatches(matches, now = new Date(), activeId = null) {
  const today = kickoffParts(now).date;
  const time = (match) => Date.parse(match.kickoffAt);
  const day = (match) => kickoffParts(match.kickoffAt).date;
  const rest = matches.filter((match) => match.id !== activeId);
  const groups = [
    { label: 'Aktif', matches: matches.filter((match) => match.id === activeId) },
    { label: 'Hari ini', matches: rest.filter((match) => day(match) === today).sort((a, b) => time(a) - time(b)) },
    { label: 'Akan datang', matches: rest.filter((match) => day(match) > today).sort((a, b) => time(a) - time(b)) },
    { label: 'Sebelumnya', matches: rest.filter((match) => day(match) < today).sort((a, b) => time(b) - time(a)) },
  ];
  return groups.filter((group) => group.matches.length);
}
