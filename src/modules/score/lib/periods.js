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

/** "Babak 2" from minute "67". Added time ("45+2") stays in the half it belongs to. */
function halfLabel(minute) {
  const base = Number.parseInt(minute, 10);
  if (base <= 45) return 'Babak 1';
  return base <= 90 ? 'Babak 2' : 'Perpanjangan waktu';
}

/**
 * Half and minute of a live score, shown next to the "Live" status and never inside it. Null without a minute.
 * @returns {{half: string, minute: string} | null}
 */
export function liveClock({ status, minute }) {
  if (status !== 'LIVE' || !/^\d/.test(minute ?? '')) return null;
  return { half: halfLabel(minute), minute: `${minute}'` };
}

export const manualPeriods = ['Scheduled', 'LIVE', 'HT', 'FT'];
