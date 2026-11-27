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

  const sportapiFixtureId = clean(source.sportapiFixtureId) || null;
  if (sportapiFixtureId && !numericId.test(sportapiFixtureId)) errors.sportapiFixtureId = 'Fixture ID SportAPI harus angka.';
  const espnEventId = clean(source.espnEventId) || null;
  if (espnEventId && !numericId.test(espnEventId)) errors.espnEventId = 'Event ID ESPN harus angka.';
  const label = (value, id) => (id ? clean(value).slice(0, 120) || null : null);

  if (Object.keys(errors).length) return { errors };
  return {
    value: {
      homeName, awayName, homeColor, awayColor, competition, kickoffAt,
      sportapiFixtureId, sportapiLabel: label(source.sportapiLabel, sportapiFixtureId),
      espnEventId, espnLabel: label(source.espnLabel, espnEventId),
    },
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
    sportapi: Boolean(match.sportapiFixtureId),
    espn: Boolean(match.espnEventId),
    artworkUrl: match.artworkUpdatedAt
      ? `/api/config/matches/${match.id}/artwork?v=${Date.parse(match.artworkUpdatedAt)}`
      : null,
  };
}
