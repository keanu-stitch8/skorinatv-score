/**
 * Parsers for ileague.id match pages (official site of the Indonesian leagues). The site has no JSON API, so these
 * read the server-rendered HTML. A match is stored as the path after `/result/detail/`, e.g.
 * "BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_", with the site's own capitals.
 * Only the stats are used: the score on the page is not live (it read 0:0 while the match was 3–2).
 */
import { text } from '../../score/mappers/asean-page.js';
import { statNumber } from '../lib/catalog.js';

export const ileagueBase = 'https://www.ileague.id';

const segment = '[A-Za-z0-9_.-]+';
const matchKey = new RegExp(`^(${segment})/(\\d{4}-\\d{2}-\\d{2})/(${segment})/(${segment})$`);

/** Whether a stored I.League match ID has the `{competition}/{YYYY-MM-DD}/{home}/{away}` shape. */
export function isIleagueMatchId(value) {
  return typeof value === 'string' && matchKey.test(value);
}

/**
 * "https://www.ileague.id/result/detail/BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_" (with or
 * without host, query or hash) → "BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_". An ID already in
 * that shape is returned as is. Anything else is null.
 */
export function ileagueMatchId(input) {
  const value = String(input ?? '').trim();
  if (isIleagueMatchId(value)) return value;
  const found = new RegExp(`^(?:https?://(?:www\\.)?ileague\\.id)?/result/detail/(${segment}/\\d{4}-\\d{2}-\\d{2}/${segment}/${segment})/?(?:[?#].*)?$`, 'i').exec(value);
  return found && isIleagueMatchId(found[1]) ? found[1] : null;
}

export function ileagueUrl(id) {
  return `${ileagueBase}/result/detail/${id}`;
}

/**
 * The "Match Stats" tab: label → `{home, away}`, in page order. Each row is three spans, home value, label, away
 * value; their `left`/`right` classes are swapped on the first row, so the DOM order is used. Before kickoff the
 * labels are there with empty values (null). A page without the block (an unknown URL opens the home page) is null.
 * @returns {Map<string, {home: number | null, away: number | null}> | null}
 */
export function parseIleagueStats(html) {
  const page = String(html ?? '');
  const start = page.indexOf('class="row match-stats"');
  if (start < 0) return null;
  const list = /<ul>([\s\S]*?)<\/ul>/.exec(page.slice(start));
  if (!list) return null;
  const rows = new Map();
  for (const [, item] of list[1].matchAll(/<li>([\s\S]*?)<\/li>/g)) {
    const spans = [...item.matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map((span) => text(span[1]));
    if (spans.length !== 3 || !spans[1]) continue;
    rows.set(spans[1], { home: statNumber(spans[0]), away: statNumber(spans[2]) });
  }
  return rows.size ? rows : null;
}

/**
 * Teams and competition from the title ("… Lengkap BRI SUPER LEAGUE 2026-27, PERSIB BANDUNG vs PSS SLEMAN"), kickoff
 * from the ID's date and "Kick Off <b>19:00 WIB</b>". Null for a page that is not a match.
 * @returns {{home: string, away: string, competition: string, kickoffAt: string | null} | null}
 */
export function parseIleagueDetails(html, id) {
  const page = String(html ?? '');
  if (!page.includes('class="row match-stats"')) return null;
  const title = text(/<title>([\s\S]*?)<\/title>/i.exec(page)?.[1]);
  const found = /Lengkap\s+(.+?),\s*(.+?)\s+vs\s+(.+)$/i.exec(title);
  if (!found) return null;
  const date = matchKey.exec(id ?? '')?.[2];
  const time = /Kick Off\s*<b>\s*(\d{2})[:.](\d{2})\s*WIB/i.exec(page);
  const kickoff = date && time ? new Date(`${date}T${time[1]}:${time[2]}:00+07:00`) : null;
  return {
    home: found[2].trim(),
    away: found[3].trim(),
    competition: found[1].trim(),
    kickoffAt: kickoff && !Number.isNaN(kickoff.getTime()) ? kickoff.toISOString() : null,
  };
}
