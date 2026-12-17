import { isAseanMatchId } from '../../score/mappers/asean-page.js';
import { isIleagueMatchId } from '../../stats/mappers/ileague-page.js';

const zone = 'Asia/Jakarta';
export const defaultColors = { home: '#2F6BFF', away: '#E5364D' };

/** Persib vs FC Seoul, 25 November 2026. Migration 0002 and the local file store insert exactly this. */
export const seedMatch = {
  id: '00000000-0000-4000-8000-000000002511',
  homeName: 'Persib Bandung',
  awayName: 'FC Seoul',
  homeColor: '#1A5FF0',
  awayColor: '#D8182C',
  competition: 'AFC Champions League Two',
  kickoffAt: '2026-11-25T12:15:00.000Z',
  sportapiFixtureId: '18612737',
  sportapiLabel: 'Persib Bandung vs FC Seoul',
  espnEventId: '401912753',
  espnLabel: 'Persib Bandung vs FC Seoul',
  milklifeMatchId: null,
  milklifeLabel: null,
  aseanMatchId: null,
  aseanLabel: null,
  betsapiEventId: null,
  betsapiLabel: null,
  ileagueMatchId: null,
  ileagueLabel: null,
  scoreSource: 'sportapi',
  statsSource: 'espn',
  lineupSource: null,
  standingsSource: null,
};

const hexColor = /^#[0-9a-f]{6}$/i;
const numericId = /^\d{1,15}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const scoreSources = ['manual', 'sportapi', 'espn', 'milklife', 'asean', 'betsapi'];
/** I.League (ileague.id) serves stats only: its page score is not live. */
export const statsSources = ['espn', 'milklife', 'asean', 'betsapi', 'ileague'];
/** Line-ups reuse the match picked for score or stats, so they have no search of their own. */
export const lineupSources = ['betsapi', 'asean', 'ileague', 'milklife'];
/** Standings reuse the match picked for score or stats too: the official site's table, or BetsAPI's league table. */
export const standingsSources = ['asean', 'ileague', 'betsapi'];

/**
 * The standings source of a match that has not picked one: the official site its stats come from (aseanutdfc.com or
 * ileague.id), else BetsAPI when it has a BetsAPI event, else none. Migration 0017 backfills stored matches the same way.
 */
export function defaultStandingsSource({ statsSource, aseanMatchId, ileagueMatchId, betsapiEventId }) {
  if (statsSource === 'asean' && aseanMatchId) return 'asean';
  if (statsSource === 'ileague' && ileagueMatchId) return 'ileague';
  return betsapiEventId ? 'betsapi' : null;
}
export const providerLabel = { sportapi: 'SportAPI', espn: 'ESPN', milklife: 'MilkLife', asean: 'ASEAN United FC', betsapi: 'BetsAPI', ileague: 'I.League' };
export const idField = { sportapi: 'sportapiFixtureId', espn: 'espnEventId', milklife: 'milklifeMatchId', asean: 'aseanMatchId', betsapi: 'betsapiEventId', ileague: 'ileagueMatchId' };
export const labelField = { sportapi: 'sportapiLabel', espn: 'espnLabel', milklife: 'milklifeLabel', asean: 'aseanLabel', betsapi: 'betsapiLabel', ileague: 'ileagueLabel' };
const idPattern = { sportapi: numericId, espn: numericId, milklife: uuid, asean: { test: (id) => isAseanMatchId(id.toLowerCase()) }, betsapi: /^\d+$/, ileague: { test: isIleagueMatchId } };
const idError = {
  sportapi: 'Fixture ID SportAPI harus angka.',
  espn: 'Event ID ESPN harus angka.',
  milklife: 'ID laga MilkLife harus UUID.',
  asean: 'Tempel URL halaman laga aseanutdfc.com.',
  betsapi: 'Event ID BetsAPI harus angka.',
  ileague: 'Tempel URL halaman laga ileague.id.',
};
const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const dateLabel = new Intl.DateTimeFormat('id-ID', { timeZone: zone, day: 'numeric', month: 'long', year: 'numeric' });
const timeLabel = new Intl.DateTimeFormat('id-ID', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** WIB date and time of a kickoff, as the form shows them. */
export function kickoffParts(kickoffAt) {
  const parts = Object.fromEntries(partsFormat.formatToParts(new Date(kickoffAt)).map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** "29 November 2026 · 19.00 WIB" */
export function kickoffLabel(kickoffAt) {
  const date = new Date(kickoffAt);
  return `${dateLabel.format(date)} · ${timeLabel.format(date)} WIB`;
}

/** Like `kickoffLabel`, but a kickoff on today's WIB date reads "Today · 19.00 WIB". */
export function listKickoffLabel(kickoffAt, now = new Date()) {
  if (kickoffParts(kickoffAt).date !== kickoffParts(now).date) return kickoffLabel(kickoffAt);
  return `Today · ${timeLabel.format(new Date(kickoffAt))} WIB`;
}

export function matchTitle(match) {
  return `${match.homeName} vs ${match.awayName}`;
}

const clubWords = new Set(['FC', 'AFC', 'SC', 'CF', 'AC', 'FK', 'SK', 'CD', 'CLUB', 'UNITED']);

/**
 * A team name short enough for the top bar: initials for three words or more ("Johor Darul Ta'zim" → "JDT"),
 * else the first word ("Persib Bandung" → "Persib"). Club words like FC are skipped.
 */
export function shortTeam(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter((word) => word && !clubWords.has(word.toUpperCase()));
  if (!words.length) return String(name ?? '').trim();
  if (words.length >= 3) return words.map((word) => word[0].toUpperCase()).join('');
  return words[0];
}

/** "Persib vs JDT". */
export function shortTitle(match) {
  return `${shortTeam(match.homeName)} vs ${shortTeam(match.awayName)}`;
}

/**
 * Validates the match form. Kickoff arrives as a WIB date (YYYY-MM-DD) and time (HH:MM).
 * @returns {{value: object} | {errors: Record<string, string>}}
 */
export function parseMatchInput(input) {
  const source = input && typeof input === 'object' ? input : {};
  const errors = {};

  const homeName = clean(source.homeName);
  const awayName = clean(source.awayName);
  if (!homeName || homeName.length > 40) errors.homeName = 'Isi nama tim kandang, maksimal 40 karakter.';
  if (!awayName || awayName.length > 40) errors.awayName = 'Isi nama tim tamu, maksimal 40 karakter.';

  const competition = clean(source.competition);
  if (competition.length > 60) errors.competition = 'Nama kompetisi maksimal 60 karakter.';

  const color = (side) => {
    const value = clean(source[`${side}Color`]);
    if (!value) return defaultColors[side];
    if (!hexColor.test(value)) {
      errors[`${side}Color`] = 'Gunakan warna format #RRGGBB.';
      return null;
    }
    return value.toUpperCase();
  };
  const homeColor = color('home');
  const awayColor = color('away');

  const date = clean(source.date);
  const time = clean(source.time);
  let kickoffAt = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)) {
    const parsed = new Date(`${date}T${time}:00+07:00`);
    // Round trip rejects dates that JavaScript would roll over, such as 31 February.
    if (!Number.isNaN(parsed.getTime())) {
      const back = kickoffParts(parsed);
      if (back.date === date && back.time === time) kickoffAt = parsed.toISOString();
    }
  }
  if (!kickoffAt) errors.kickoff = 'Isi tanggal dan jam kickoff yang valid.';

  // Forms from before sources existed send only IDs; read them the way migration 0005 backfills.
  const rawId = (kind) => clean(source[idField[kind]]) || null;
  const scoreSource = source.scoreSource === undefined
    ? (rawId('sportapi') ? 'sportapi' : 'manual')
    : clean(source.scoreSource);
  const statsSource = source.statsSource === undefined
    ? (rawId('espn') ? 'espn' : null)
    : clean(source.statsSource) || null;
  if (!scoreSources.includes(scoreSource)) errors.scoreSource = 'Pilih sumber skor.';
  else if (scoreSource !== 'manual' && !rawId(scoreSource)) {
    errors.scoreSource = `Pilih laga ${providerLabel[scoreSource]} untuk sumber skor.`;
  }
  if (statsSource && !statsSources.includes(statsSource)) errors.statsSource = 'Pilih sumber statistik.';
  else if (statsSource && !rawId(statsSource)) {
    errors.statsSource = `Pilih laga ${providerLabel[statsSource]} untuk sumber statistik.`;
  }
  // Forms from before the line-up source read BetsAPI when score or stats use it: line-ups then came from that event.
  const lineupSource = source.lineupSource === undefined
    ? (scoreSource === 'betsapi' || statsSource === 'betsapi' ? 'betsapi' : null)
    : clean(source.lineupSource) || null;
  if (lineupSource && !lineupSources.includes(lineupSource)) errors.lineupSource = 'Pilih sumber lineup.';
  else if (lineupSource && !rawId(lineupSource)) {
    errors.lineupSource = `Pilih laga ${providerLabel[lineupSource]} dulu di sumber skor atau statistik.`;
  }

  // Forms from before the standings source get the default (`defaultStandingsSource`), from the IDs another source keeps.
  const betsapiUsed = [scoreSource, statsSource, lineupSource].includes('betsapi');
  const standingsSource = source.standingsSource === undefined
    ? defaultStandingsSource({
      statsSource, aseanMatchId: rawId('asean'), ileagueMatchId: rawId('ileague'), betsapiEventId: betsapiUsed ? rawId('betsapi') : null,
    })
    : clean(source.standingsSource) || null;
  if (standingsSource && !standingsSources.includes(standingsSource)) errors.standingsSource = 'Pilih sumber klasemen.';
  else if (standingsSource && !rawId(standingsSource)) {
    errors.standingsSource = `Pilih laga ${providerLabel[standingsSource]} dulu di sumber skor atau statistik.`;
  }

  // An ID that no source uses is dropped, together with its label.
  const used = (kind) => kind === scoreSource || kind === statsSource || kind === lineupSource || kind === standingsSource;
  const ids = {};
  for (const kind of Object.keys(idField)) {
    const id = used(kind) ? rawId(kind) : null;
    if (id && !idPattern[kind].test(id)) errors[idField[kind]] = idError[kind];
    ids[kind] = kind === 'milklife' || kind === 'asean' ? id?.toLowerCase() ?? null : id;
  }
  const label = (kind) => (ids[kind] ? clean(source[labelField[kind]]).slice(0, 120) || null : null);

  if (Object.keys(errors).length) return { errors };
  return {
    value: {
      homeName, awayName, homeColor, awayColor, competition, kickoffAt,
      sportapiFixtureId: ids.sportapi, sportapiLabel: label('sportapi'),
      espnEventId: ids.espn, espnLabel: label('espn'),
      milklifeMatchId: ids.milklife, milklifeLabel: label('milklife'),
      aseanMatchId: ids.asean, aseanLabel: label('asean'),
      betsapiEventId: ids.betsapi, betsapiLabel: label('betsapi'),
      ileagueMatchId: ids.ileague, ileagueLabel: label('ileague'),
      scoreSource, statsSource, lineupSource, standingsSource,
    },
  };
}

/** "2026-womens-international-friendly" → "Womens International Friendly". ESPN search gives a season slug. */
function leagueName(kind, league) {
  const text = String(league ?? '').trim();
  if (kind !== 'espn') return text;
  return text.replace(/^\d{4}(-\d{2,4})?-/, '').split('-').filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
}

/** Form fields for the provider ID and label of a picked search result. */
export function sourceFromResult(kind, result) {
  return { [idField[kind]]: String(result.id), [labelField[kind]]: `${result.home} vs ${result.away}` };
}

/**
 * Form fields from a match picked in the schedule step: teams, competition, WIB kickoff, the provider ID,
 * and default sources (score from that provider, stats too when it serves stats).
 */
export function scheduleFromResult(kind, result) {
  const kickoff = result.kickoffAt ?? result.kickoffUtc;
  return {
    homeName: result.home,
    awayName: result.away,
    competition: (result.competition ?? leagueName(kind, result.league)).slice(0, 60),
    ...(kickoff && !Number.isNaN(Date.parse(kickoff)) ? kickoffParts(kickoff) : {}),
    ...sourceFromResult(kind, result),
    scoreSource: kind,
    statsSource: statsSources.includes(kind) ? kind : null,
  };
}

/** The part of a match that every score snapshot carries to the outputs. */
export function publicMatch(match) {
  if (!match) return null;
  const logoUrl = (side) => {
    const updatedAt = match[`${side}LogoUpdatedAt`];
    return updatedAt ? `/api/config/matches/${match.id}/logo/${side}?v=${Date.parse(updatedAt)}` : null;
  };
  return {
    id: match.id,
    homeName: match.homeName,
    awayName: match.awayName,
    homeColor: match.homeColor,
    awayColor: match.awayColor,
    competition: match.competition,
    kickoffAt: match.kickoffAt,
    kickoffLabel: kickoffLabel(match.kickoffAt),
    scoreSource: match.scoreSource,
    statsSource: match.statsSource,
    lineupSource: match.lineupSource ?? null,
    standingsSource: match.standingsSource ?? null,
    sportapi: match.scoreSource === 'sportapi',
    espn: match.statsSource === 'espn',
    milklife: match.scoreSource === 'milklife' || match.statsSource === 'milklife',
    asean: match.scoreSource === 'asean' || match.statsSource === 'asean',
    betsapi: match.scoreSource === 'betsapi' || match.statsSource === 'betsapi',
    artworkUrl: match.artworkUpdatedAt
      ? `/api/config/matches/${match.id}/artwork?v=${Date.parse(match.artworkUpdatedAt)}`
      : null,
    scoreArtworkUrl: match.scoreArtworkUpdatedAt
      ? `/api/config/matches/${match.id}/score-artwork?v=${Date.parse(match.scoreArtworkUpdatedAt)}`
      : null,
    lineupArtworkUrl: match.lineupArtworkUpdatedAt
      ? `/api/config/matches/${match.id}/lineup-artwork?v=${Date.parse(match.lineupArtworkUpdatedAt)}`
      : null,
    hosts: match.hosts ?? [],
    homeLogoUrl: logoUrl('home'),
    awayLogoUrl: logoUrl('away'),
  };
}

/** "Atlético Madrid" → "atletico-madrid". Accents are dropped, anything else that is not a letter or digit becomes "-". */
export function slugify(text) {
  return String(text ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function basePath(match) {
  const { date } = kickoffParts(match.kickoffAt);
  const day = `${date.slice(8, 10)}${date.slice(5, 7)}${date.slice(0, 4)}`;
  const team = (name) => slugify(name) || 'tim';
  return `/matches/${day}/${slugify(match.competition) || 'tanpa-kompetisi'}/${team(match.homeName)}-vs-${team(match.awayName)}`;
}

/**
 * Readable settings URL, `/matches/{ddmmyyyy}/{competition}/{home}-vs-{away}`, computed from the data and never stored.
 * Twins that share a path get "-2", "-3" in the order they were made: `createdAt` when known, else list order
 * (the stores list by kickoff, then creation). A match missing from `matches` counts as the newest.
 */
export function matchPath(match, matches) {
  const base = basePath(match);
  const listed = matches.some((other) => other.id === match.id) ? matches : [...matches, match];
  const twins = listed
    .map((other, index) => ({ other, index }))
    .filter(({ other }) => basePath(other) === base)
    .sort((a, b) => (a.other.createdAt && b.other.createdAt
      ? a.other.createdAt.localeCompare(b.other.createdAt) || a.index - b.index
      : a.index - b.index));
  const rank = twins.findIndex(({ other }) => other.id === match.id);
  return rank > 0 ? `${base}-${rank + 1}` : base;
}

/**
 * What a `/matches/...` path opens: `{ id }`, `'new'` for `/matches/baru`, or null when nothing matches.
 * An empty path opens the active match, or the first one when none is active.
 */
export function resolveMatchPath(slug, matches, activeId) {
  const parts = slug ?? [];
  if (!parts.length) {
    const id = matches.some((match) => match.id === activeId) ? activeId : matches[0]?.id;
    return id ? { id } : 'new';
  }
  if (parts.length === 1 && parts[0] === 'baru') return 'new';
  if (parts.length !== 3) return null;
  const path = `/matches/${parts.join('/')}`;
  const found = matches.find((match) => matchPath(match, matches) === path);
  return found ? { id: found.id } : null;
}
