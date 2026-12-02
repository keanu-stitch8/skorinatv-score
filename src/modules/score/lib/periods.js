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

/** Status for operators. Live with a known minute: "Babak 2 · 67'". */
export function statusText({ status, minute }) {
  if (status === 'LIVE' && /^\d/.test(minute ?? '')) return `${halfLabel(minute)} · ${minute}'`;
  return periods[status] ?? status;
}

export const manualPeriods = ['Scheduled', 'LIVE', 'HT', 'FT'];
