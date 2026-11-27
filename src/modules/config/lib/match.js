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
  scoreSource: 'sportapi',
  statsSource: 'espn',
};

const hexColor = /^#[0-9a-f]{6}$/i;
const numericId = /^\d{1,15}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const scoreSources = ['manual', 'sportapi', 'espn', 'milklife'];
export const statsSources = ['espn', 'milklife'];
export const providerLabel = { sportapi: 'SportAPI', espn: 'ESPN', milklife: 'MilkLife' };
export const idField = { sportapi: 'sportapiFixtureId', espn: 'espnEventId', milklife: 'milklifeMatchId' };
export const labelField = { sportapi: 'sportapiLabel', espn: 'espnLabel', milklife: 'milklifeLabel' };
const idPattern = { sportapi: numericId, espn: numericId, milklife: uuid };
const idError = {
  sportapi: 'Fixture ID SportAPI harus angka.',
  espn: 'Event ID ESPN harus angka.',
  milklife: 'ID laga MilkLife harus UUID.',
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

/** "29/11", for the match pills. */
export function shortKickoff(kickoffAt) {
  const { date } = kickoffParts(kickoffAt);
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function matchTitle(match) {
  return `${match.homeName} vs ${match.awayName}`;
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

  // An ID that neither source uses is dropped, together with its label.
  const used = (kind) => kind === scoreSource || kind === statsSource;
  const ids = {};
  for (const kind of Object.keys(idField)) {
    const id = used(kind) ? rawId(kind) : null;
    if (id && !idPattern[kind].test(id)) errors[idField[kind]] = idError[kind];
    ids[kind] = kind === 'milklife' ? id?.toLowerCase() ?? null : id;
  }
  const label = (kind) => (ids[kind] ? clean(source[labelField[kind]]).slice(0, 120) || null : null);

  if (Object.keys(errors).length) return { errors };
  return {
    value: {
      homeName, awayName, homeColor, awayColor, competition, kickoffAt,
      sportapiFixtureId: ids.sportapi, sportapiLabel: label('sportapi'),
      espnEventId: ids.espn, espnLabel: label('espn'),
      milklifeMatchId: ids.milklife, milklifeLabel: label('milklife'),
      scoreSource, statsSource,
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
    competition: (kind === 'milklife' ? result.competition : leagueName(kind, result.league)).slice(0, 60),
    ...(kickoff && !Number.isNaN(Date.parse(kickoff)) ? kickoffParts(kickoff) : {}),
    ...sourceFromResult(kind, result),
    scoreSource: kind,
    statsSource: statsSources.includes(kind) ? kind : null,
  };
}

/** The part of a match that every score snapshot carries to the outputs. */
export function publicMatch(match) {
  if (!match) return null;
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
    sportapi: match.scoreSource === 'sportapi',
    espn: match.statsSource === 'espn',
    milklife: match.scoreSource === 'milklife' || match.statsSource === 'milklife',
    artworkUrl: match.artworkUpdatedAt
      ? `/api/config/matches/${match.id}/artwork?v=${Date.parse(match.artworkUpdatedAt)}`
      : null,
  };
}
