export const periods = {
  Scheduled: 'Pra-laga',
  LIVE: 'Live',
  HT: 'Babak pertama selesai',
  FT: 'Pertandingan selesai',
  AET: 'Selesai setelah perpanjangan waktu',
  PENS: 'Selesai setelah adu penalti',
  Postponed: 'Ditunda',
  Cancelled: 'Dibatalkan',
  Suspended: 'Dihentikan sementara',
};

/** Halves with the minute each one ends at. Later minutes are added time of that half. */
const halves = [
  { label: 'Babak 1', end: 45 },
  { label: 'Babak 2', end: 90 },
  { label: 'Perpanjangan waktu 1', end: 105 },
  { label: 'Perpanjangan waktu 2', end: 120 },
];

/** 5243 → "87:23". */
function clockTime(seconds, pad = 2) {
  return `${String(Math.floor(seconds / 60)).padStart(pad, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Half, time and added time of a live score, shown next to the "Live" status and never inside it. Null without a
 * minute. With a clock start and `now` there are seconds ("87:23", then "90:00" and "+3:05"), else only minutes
 * ("88'", then "90'" and "+4").
 * @returns {{half: string, time: string, added: string | null} | null}
 */
export function liveClock({ status, minute, clockStart }, now = null) {
  const [, base, extra] = (status === 'LIVE' && /^(\d+)(?:\+(\d+))?/.exec(minute ?? '')) || [];
  if (!base) return null;
  const half = halves.find(({ end }) => Number(base) <= end) ?? halves.at(-1);
  if (!clockStart || now === null) return { half: half.label, time: `${base}'`, added: extra ? `+${extra}` : null };

  const seconds = Math.max(0, Math.floor((now - Date.parse(clockStart)) / 1000));
  const over = seconds - half.end * 60;
  return {
    half: half.label,
    time: clockTime(Math.min(seconds, half.end * 60)),
    added: over > 0 ? `+${clockTime(over, 1)}` : null,
  };
}

export const manualPeriods = ['Scheduled', 'LIVE', 'HT', 'FT'];
