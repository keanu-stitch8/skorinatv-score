export const periods = {
  Scheduled: 'Pra-laga',
  LIVE: 'Live',
  HT: 'HT',
  FT: 'FT',
  AET: 'AET',
  PENS: 'PENS',
  Postponed: 'Ditunda',
  Cancelled: 'Dibatalkan',
  Suspended: 'Dihentikan sementara',
};

/** Halves with the minute each one ends at. Later minutes are added time of that half. */
const halves = [
  { label: '1ST', end: 45 },
  { label: '2ND', end: 90 },
  { label: 'ET1', end: 105 },
  { label: 'ET2', end: 120 },
];

/** 5243 → "87:23". */
function clockTime(seconds, pad = 2) {
  return `${String(Math.floor(seconds / 60)).padStart(pad, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Half, time and added time of a live score, shown next to the "Live" status and never inside it. Null without a
 * minute. With a clock start and `now`, or a stopped clock's `clockSeconds`, there are seconds ("87:23", then "90:00" and "+3:05"), else only minutes
 * ("88'", then "90'" and "+4").
 * @returns {{half: string, time: string, added: string | null} | null}
 */
export function liveClock({ status, minute, clockStart, clockSeconds }, now = null) {
  const [, base, extra] = (status === 'LIVE' && /^(\d+)(?:\+(\d+))?/.exec(minute ?? '')) || [];
  if (!base) return null;
  const half = halves.find(({ end }) => Number(base) <= end) ?? halves.at(-1);
  // A running clock counts from its start; a stopped one (BetsAPI) holds the time it stopped at.
  const seconds = clockStart && now !== null ? Math.max(0, Math.floor((now - Date.parse(clockStart)) / 1000))
    : Number.isInteger(clockSeconds) ? clockSeconds : null;
  if (seconds === null) return { half: half.label, time: `${base}'`, added: extra ? `+${extra}` : null };

  const over = seconds - half.end * 60;
  return {
    half: half.label,
    time: clockTime(Math.min(seconds, half.end * 60)),
    added: over > 0 ? `+${clockTime(over, 1)}` : null,
  };
}

/** FIFA Laws of the Game wording. Outputs show it in capitals. */
const halfPeriods = { '1ST': 'first half', '2ND': 'second half', ET1: 'extra time first half', ET2: 'extra time second half' };
const statusPeriods = {
  HT: 'half-time', FT: 'full-time', AET: 'after extra time', PENS: 'penalties',
  Postponed: 'postponed', Cancelled: 'cancelled', Suspended: 'suspended',
};

/**
 * Period, match clock ("67 : 12" or "67'") and additional time ("+2:15" or "+4") for /reaction and its vMix row.
 * A live score without a minute (manual, or ASEAN when the feed sends none) is only "live".
 * @returns {{period: string, clock: string, additionalTime: string}}
 */
export function reactionClock(score, now = null) {
  if (score.status !== 'LIVE') return { period: statusPeriods[score.status] ?? '', clock: '', additionalTime: '' };
  const live = liveClock(score, now);
  if (!live) return { period: 'live', clock: '', additionalTime: '' };
  return { period: halfPeriods[live.half], clock: live.time.replace(':', ' : '), additionalTime: live.added ?? '' };
}

export const manualPeriods = ['Scheduled', 'LIVE', 'HT', 'FT'];

/**
 * Status line under the /score digits: empty before the match (its date and time are already under the competition
 * name), then the period with its clock
 * ("first half · 67 : 12 +2:15"), "half-time", "full-time" and so on. Outputs show it in capitals.
 * @param {{status: string, minute?: string | null, clockStart?: string | null}} score
 */
export function scoreStatus(score, now = null) {
  if (score.status === 'Scheduled') return '';
  const { period, clock, additionalTime } = reactionClock(score, now);
  return [period, [clock, additionalTime].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
}
