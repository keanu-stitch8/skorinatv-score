/**
 * Parsers for aseanutdfc.com match pages (official ASEAN United FC site, data by Opta). The site has no JSON API:
 * everything is server-rendered HTML, so these read the markup and return null for a page that is not a match.
 * A match is stored as `{tournament}/{id}`, e.g. "asean-club-championship/d2cx60lkh9ghb52hcrm1ma2ok", because
 * its URLs need both.
 */

export const aseanBase = 'https://aseanutdfc.com';

const matchKey = /^([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]{10,40})$/;

/** Whether a stored ASEAN match ID has the `{tournament}/{id}` shape. */
export function isAseanMatchId(value) {
  return typeof value === 'string' && matchKey.test(value);
}

/**
 * "https://aseanutdfc.com/asean-club-championship/match/d2cx…/details" (any tab, with or without host) →
 * "asean-club-championship/d2cx…". An ID already in that shape is returned as is. Anything else is null.
 */
export function aseanMatchId(input) {
  const text = String(input ?? '').trim();
  if (isAseanMatchId(text)) return text;
  const found = /^(?:https?:\/\/(?:www\.)?aseanutdfc\.com)?\/?([a-z0-9]+(?:-[a-z0-9]+)*)\/match\/([a-z0-9]{10,40})(?:\/[a-z]*)?\/?(?:[?#].*)?$/i.exec(text);
  return found ? `${found[1].toLowerCase()}/${found[2].toLowerCase()}` : null;
}

/**
 * URL of one tab of a stored match: `details`, `stats` or `lineups`. The site's robots.txt disallows its `live` paths, so the
 * live tab (`live/scores`, `live/timeline`) is not read. The site caches the tabs for 5 minutes at Cloudflare;
 * a `fresh` token (any number, e.g. the time) adds `?_=` so the read skips that cache and reaches the site itself.
 */
export function aseanUrl(id, tab, fresh) {
  const [, tournament, match] = matchKey.exec(id);
  const url = `${aseanBase}/${tournament}/match/${match}/${tab}`;
  return fresh === undefined ? url : `${url}?_=${fresh}`;
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/**
 * Site IDs of both teams on the details page: the first two `/team/{id}/details` links in its header (`mid-part`), home
 * first. The standings page names teams by the same IDs.
 * @returns {{homeId: string | null, awayId: string | null}}
 */
export function aseanTeamIds(html) {
  const page = String(html ?? '');
  const start = page.indexOf('class="mid-part"');
  const ids = start < 0 ? [] : [...page.slice(start).matchAll(/\/team\/([a-z0-9]+)\/details/g)].map((found) => found[1]);
  return { homeId: ids[0] ?? null, awayId: ids[1] ?? null };
}

/** Tag-free, entity-decoded, whitespace-collapsed text. Shared with the ileague.id parser. */
export function text(html) {
  return String(html ?? '')
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name) => {
      if (name[0] === '#') {
        const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
        return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
      }
      return entities[name.toLowerCase()] ?? whole;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function goals(value) {
  return /^\d{1,2}$/.test(value) ? Number(value) : null;
}

function number(value) {
  const parsed = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * The `/stats` fragment: score and every stat row, keyed by the site's label ("Possession (%)", "Corners").
 * Percent rows are progress bars (`aria-valuenow`), counts are segments (`data-value`). A row the site marks
 * "— unavailable" is left out. Before kickoff the score is "-" and there are no rows.
 * @returns {{home: number | null, away: number | null, rows: Map<string, {home: number, away: number}>} | null}
 */
export function parseAseanStats(html) {
  const score = (side) => new RegExp(`id="stats-${side}-score"[^>]*>([^<]*)<`).exec(html ?? '');
  const homeScore = score('home');
  const awayScore = score('away');
  if (!homeScore || !awayScore) return null;

  const rows = new Map();
  const bars = /class="innr-btm-stts-dv"[^>]*>[\s\S]*?aria-valuenow="([^"]*)"[\s\S]*?<p>([^<]+)<\/p>[\s\S]*?aria-valuenow="([^"]*)"/g;
  for (const [, home, label, away] of html.matchAll(bars)) {
    if (number(home) !== null && number(away) !== null) rows.set(text(label), { home: number(home), away: number(away) });
  }
  const segments = /class="segment player1"[^>]*data-value="([^"]*)"[\s\S]*?<p class="segment-data">([^<]+)<\/p>[\s\S]*?class="segment player2"[^>]*data-value="([^"]*)"/g;
  for (const [, home, label, away] of html.matchAll(segments)) {
    if (number(home) !== null && number(away) !== null) rows.set(text(label), { home: number(home), away: number(away) });
  }

  return { home: goals(text(homeScore[1])), away: goals(text(awayScore[1])), rows };
}

/**
 * Status text under the score on the details page: "FT", "HT", a minute such as "67'" or "45+2'", or a kickoff
 * `<time>` before the match. Seen on the site: the kickoff time, "Playing" (no minute, 10 Dec 2026) and FT; the
 * rest follows how scoreboards write them.
 * @returns {{status: string, minute: string | null}}
 */
function detailsStatus(block) {
  if (/<time\b/i.test(block)) return { status: 'Scheduled', minute: null };
  const value = text(block).toUpperCase();
  if (/^(FT|FULL[ -]?TIME|ENDED|FINISHED)$/.test(value)) return { status: 'FT', minute: null };
  if (/^(AET|AFTER EXTRA TIME)$/.test(value)) return { status: 'AET', minute: null };
  if (/^(PEN|PENS|AP|AFTER PENALTIES)$/.test(value)) return { status: 'PENS', minute: null };
  if (/^(HT|HALF[ -]?TIME)$/.test(value)) return { status: 'HT', minute: null };
  if (/^(POSTPONED|CANCELL?ED|ABANDONED)$/.test(value)) return { status: 'Cancelled', minute: null };
  const minute = /^(\d{1,3})'?\s*(?:\+\s*(\d{1,2})'?)?$/.exec(value);
  if (minute) return { status: 'LIVE', minute: minute[2] ? `${minute[1]}+${minute[2]}` : minute[1] };
  if (/^(LIVE|PLAYING|1ST HALF|2ND HALF|IN PLAY)$/.test(value)) return { status: 'LIVE', minute: null };
  return { status: 'Scheduled', minute: null };
}

/** Longest competition the match form takes. */
const competitionMax = 60;

const capitalize = (word) => word.charAt(0).toUpperCase() + word.slice(1);
/** Abbreviations the site uses in tournament names, kept in capitals. */
const abbreviation = /^(asean|aff|msig|u-?\d+)$/i;
const nameWord = (word) => (abbreviation.test(word) ? word.toUpperCase() : capitalize(word.toLowerCase()));

/** "asean-club-championship" → "ASEAN Club Championship". Abbreviations such as "asean" or "u23" are written in capitals. */
function tournamentName(slug) {
  return slug.split('-').map(nameWord).join(' ');
}

/**
 * Official tournament name (from the URL) with the sponsor name, year and stage (from the page title):
 * "asean-club-championship" + "SHOPEE CUP™ 2026: … - Group B" → "ASEAN Club Championship Shopee Cup 2026 · Group B".
 * A name longer than the form takes drops the official part: "Shopee Cup 2026 · Group B".
 */
function competition(title, slug) {
  const found = /^(.+?)\s+(\d{4}(?:\/\d{2,4})?):.*\s-\s(.+)$/.exec(title);
  if (!found) return '';
  const brand = found[1].replace(/[™®]/g, '').trim().split(/\s+/).map(nameWord).join(' ');
  const short = `${brand} ${found[2]} · ${found[3].trim()}`;
  if (!slug) return short;
  const full = `${tournamentName(slug)} ${short}`;
  return full.length <= competitionMax ? full : short;
}

/**
 * The details page: teams (short names), kickoff, competition, score and status. The site caches this page for
 * 5 minutes, so its status can be that late.
 * @returns {{home: string, away: string, kickoffAt: string | null, competition: string,
 *   homeScore: number | null, awayScore: number | null, status: string, minute: string | null} | null}
 */
export function parseAseanDetails(html) {
  const page = String(html ?? '');
  const middle = /class="mid-part"[\s\S]*?class="team-fp"[^>]*>\s*<h4>([\s\S]*?)<\/h4>[\s\S]*?class="score-inside-mid-part"[^>]*>\s*<p>([^<]*)<\/p>\s*<div class="scr-dtl-insd"[^>]*>\s*<h3>([\s\S]*?)<\/h3>[\s\S]*?<\/div>\s*<p>([^<]*)<\/p>[\s\S]*?class="team-fp team-fp-rvrs"[^>]*>\s*<h4>([\s\S]*?)<\/h4>/.exec(page);
  if (!middle) return null;
  const [, home, homeScore, status, awayScore, away] = middle;
  const kickoff = /data-match-kickoff="([^"]+)"/.exec(page)?.[1];
  const title = text(/<title>([\s\S]*?)<\/title>/i.exec(page)?.[1]);
  const slug = /property="og:url" content="https?:\/\/[^/"]+\/([a-z0-9-]+)\/match\//.exec(page)?.[1];
  return {
    home: text(home),
    away: text(away),
    kickoffAt: kickoff && !Number.isNaN(Date.parse(kickoff)) ? new Date(kickoff).toISOString() : null,
    competition: competition(title, slug),
    homeScore: goals(text(homeScore)),
    awayScore: goals(text(awayScore)),
    ...detailsStatus(status),
  };
}
