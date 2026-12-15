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
 * URL of one tab of a stored match: `details`, `stats` or `live/scores` (the JSON the live tab polls, never cached).
 * The site caches `details` and `stats` for 5 minutes at Cloudflare;
 * a `fresh` token (any number, e.g. the time) adds `?_=` so the read skips that cache and reaches the site itself.
 */
export function aseanUrl(id, tab, fresh) {
  const [, tournament, match] = matchKey.exec(id);
  const url = `${aseanBase}/${tournament}/match/${match}/${tab}`;
  return fresh === undefined ? url : `${url}?_=${fresh}`;
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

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

/** Opta `periodId` of the halves (first, second, extra time 1 and 2) with the minute each ends at. */
const halfEnds = { 1: 45, 2: 90, 3: 105, 4: 120 };
/** Opta `periodId` of the breaks: half-time and extra-time half-time. */
const breakPeriods = [10, 12];

/** Whole goals from the JSON, which sends numbers or numeric strings. */
function count(value) {
  const parsed = typeof value === 'string' && /^\d{1,3}$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Minute of a live half from Opta's `matchTime`: "67", or "45+2" past the end of the half (whether the feed sends
 * 47 or the half's end as the minute). Null outside a half or without a time.
 */
function liveMinute(matchTime, periodId) {
  const time = count(matchTime);
  const end = halfEnds[periodId];
  if (time === null || !end || time === 0) return null;
  return time > end ? `${end}+${time - end}` : String(time);
}

/**
 * The `/live/scores` JSON the site's live tab polls (`no-store`, past Cloudflare): score, Opta `matchStatus`
 * ("Fixture", "Playing", "Played", …), `periodId` and `matchTime` (the minute, null at the breaks). The score
 * follows the site's own rule: the extra-time pair once extra time or penalties have goals, else the score.
 * @returns {{home: number | null, away: number | null, status: string, minute: string | null} | null}
 */
export function parseAseanScores(body) {
  let match;
  try {
    match = (typeof body === 'string' ? JSON.parse(body) : body)?.match;
  } catch {
    return null;
  }
  if (!match || typeof match.matchStatus !== 'string') return null;

  const [etHome, etAway, penHome, penAway] = [match.et_home, match.et_away, match.pen_home, match.pen_away].map((value) => count(value) ?? 0);
  const extraTime = etHome > 0 || etAway > 0;
  const penalties = penHome > 0 || penAway > 0;
  const pair = extraTime || penalties;
  const home = pair ? etHome : count(match.home_score_fe) ?? count(match.home_score);
  const away = pair ? etAway : count(match.away_score_fe) ?? count(match.away_score);
  const periodId = Number(match.periodId);

  let status;
  let minute = null;
  switch (match.matchStatus) {
    case 'Fixture': status = 'Scheduled'; break;
    case 'Playing':
      status = breakPeriods.includes(periodId) ? 'HT' : periodId === 16 ? 'Scheduled' : 'LIVE';
      if (status === 'LIVE') minute = liveMinute(match.matchTime, periodId);
      break;
    case 'Played':
    case 'Awarded': status = penalties ? 'PENS' : extraTime ? 'AET' : 'FT'; break;
    case 'Postponed': status = 'Postponed'; break;
    case 'Suspended': status = 'Suspended'; break;
    case 'Cancelled':
    case 'Canceled':
    case 'Abandoned': status = 'Cancelled'; break;
    default: return null;
  }
  return { home, away, status, minute };
}

const squash = (name) => text(name).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Which side a commentary team name is on. The commentary writes full names ("Persib Bandung") and the header the
 * short ones ("Persib"), so the order of a score line ("Lion City Sailors 1, Persib Bandung 0") decides first,
 * then a name that starts with (or is the start of) one header name only.
 */
function sideOf(name, order, header) {
  const value = squash(name);
  if (order) {
    if (value === order.home) return 'home';
    if (value === order.away) return 'away';
  }
  const matches = (short) => short && (value === short || value.startsWith(`${short} `) || short.startsWith(`${value} `));
  const home = matches(header.home);
  const away = matches(header.away);
  return home && !away ? 'home' : away && !home ? 'away' : null;
}

/**
 * The `/live/timeline` fragment (`no-store`, past Cloudflare): every commentary event with its team, counted per
 * side. Shots missed, blocked and saved and the cards match the stats tab at full time (checked on Persib vs Shan
 * United) and are current while live, when the stats tab leaves rows such as "Shots on target" out. Goals are
 * not counted here: the fragment lists them apart, so they come from the score.
 * @returns {{home: TimelineCounts, away: TimelineCounts} | null}
 * @typedef {{missed: number, blocked: number, saved: number, yellow: number, red: number}} TimelineCounts
 */
export function parseAseanTimeline(html) {
  const page = String(html ?? '');
  const names = [...page.matchAll(/class="cntry-dtl[^"]*"[\s\S]*?<h3>([\s\S]*?)<\/h3>/g)].map((found) => squash(found[1]));
  if (names.length < 2) return null;
  const header = { home: names[0], away: names[1] };

  const events = [...page.matchAll(/class="comm-part-001"[\s\S]*?<p>([\s\S]*?)<\/p>/g)].map((found) => text(found[1]));
  const scoreLine = events.map((line) => /^(?:Goal!|[A-Za-z ]+ ends,|Second Half begins)\s*(.+?) \d+, (.+?) \d+\.?(?:\s|$)/.exec(line)).find(Boolean);
  const order = scoreLine ? { home: squash(scoreLine[1]), away: squash(scoreLine[2]) } : null;

  const blank = () => ({ missed: 0, blocked: 0, saved: 0, yellow: 0, red: 0 });
  const counts = { home: blank(), away: blank() };
  for (const line of events) {
    const kind = /^(?:Attempt|Penalty) missed[.!]/.test(line) ? 'missed'
      : /^Attempt blocked\./.test(line) ? 'blocked'
        : /^(?:Attempt|Penalty) saved[.!]/.test(line) ? 'saved'
          : /is shown the (?:second yellow|red) card/i.test(line) ? 'red'
            : /is shown the yellow card/i.test(line) ? 'yellow'
              : null;
    const team = kind && /\(([^()]+)\)/.exec(line)?.[1];
    const side = team ? sideOf(team, order, header) : null;
    if (side) counts[side][kind] += 1;
  }
  return counts;
}

/**
 * The stats tab with the shot, save and card rows taken from the timeline and the score: shots on target =
 * saved attempts + goals, saves = the other side's saved attempts, shot accuracy = on target / all shots (the
 * site's own figure at full time). Without a timeline the stats tab is returned as it is.
 * @param {ReturnType<typeof parseAseanStats>} stats
 * @param {ReturnType<typeof parseAseanTimeline>} timeline
 * @param {{home: number | null, away: number | null} | null} score Goals, from the live scores JSON.
 */
export function withAseanTimeline(stats, timeline, score) {
  if (!stats || !timeline) return stats;
  const home = score?.home ?? stats.home;
  const away = score?.away ?? stats.away;
  if (home === null || away === null) return stats;

  const { home: h, away: a } = timeline;
  const onTarget = { home: h.saved + home, away: a.saved + away };
  const shots = { home: onTarget.home + h.missed + h.blocked, away: onTarget.away + a.missed + a.blocked };
  const accuracy = (side) => (shots[side] ? (onTarget[side] / shots[side]) * 100 : 0);
  const rows = new Map(stats.rows);
  rows.set('Shots on target', onTarget);
  rows.set('Shots off target', { home: h.missed, away: a.missed });
  rows.set('Blocked Shots', { home: h.blocked, away: a.blocked });
  rows.set('Shot Accuracy (%)', { home: accuracy('home'), away: accuracy('away') });
  rows.set('Saves', { home: a.saved, away: h.saved });
  rows.set('Yellow Cards', { home: h.yellow, away: a.yellow });
  rows.set('Red Cards', { home: h.red, away: a.red });
  return { home, away, rows };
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
