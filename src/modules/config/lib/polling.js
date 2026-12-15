/**
 * Global polling settings (/config/global, tab Polling). Each is a whole number within its range; empty means the
 * default. Score and stats have no single default: empty keeps each source's own interval.
 * @typedef {{scheduledSeconds: number, scoreSeconds: number | null, statsSeconds: number | null, lineupSeconds: number,
 *   afterFtSeconds: number}} Polling
 */
export const pollingFields = [
  {
    key: 'scheduledSeconds', label: 'Jadwal (sebelum kickoff)', unit: 'detik', min: 10, max: 300, fallback: 30,
    hint: 'Skor dicek selama laga belum mulai, dan setelah FT sampai polling berhenti.',
  },
  {
    key: 'scoreSeconds', label: 'Skor saat live', unit: 'detik', min: 5, max: 60, fallback: null,
    hint: 'Saat babak berjalan dan HT. Kosong: BetsAPI, ASEAN, MilkLife 5 dtk; SportAPI 6; ESPN 10.',
  },
  {
    key: 'statsSeconds', label: 'Statistik', unit: 'detik', min: 10, max: 120, fallback: null,
    hint: 'Kosong: 20 dtk; aseanutdfc.com 15, ileague.id 30.',
  },
  {
    key: 'lineupSeconds', label: 'Lineup', unit: 'detik', min: 30, max: 600, fallback: 60,
    hint: 'Lineup rilis sekitar satu jam sebelum kickoff dan jarang berubah.',
  },
  {
    key: 'afterFtSeconds', label: 'Lama dicek setelah FT', unit: 'detik', min: 0, max: 10_800, fallback: 3600,
    hint: 'Lalu skor berhenti dicek, statistik dan lineup disimpan. 3600 = 1 jam; 0: berhenti saat FT.',
  },
];

/** @type {Polling} */
export const defaultPolling = Object.fromEntries(pollingFields.map((field) => [field.key, field.fallback]));

/** Saved settings with defaults for what is missing or out of range (an older or hand-edited value). */
export function resolvePolling(saved) {
  return Object.fromEntries(pollingFields.map(({ key, min, max, fallback }) => {
    const value = saved?.[key];
    return [key, Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback];
  }));
}

/**
 * The form's input: numbers or numeric strings, empty for the default.
 * @returns {{value: Polling} | {errors: Record<string, string>}}
 */
export function parsePolling(input) {
  const errors = {};
  const value = {};
  for (const { key, min, max, fallback, unit } of pollingFields) {
    const raw = String(input?.[key] ?? '').trim();
    if (!raw) {
      value[key] = fallback;
      continue;
    }
    const number = Number(raw);
    if (!/^\d+$/.test(raw) || number < min || number > max) errors[key] = `Isi ${min}–${max} ${unit}.`;
    else value[key] = number;
  }
  return Object.keys(errors).length ? { errors } : { value };
}

/** Milliseconds a finished match is still read: score, stats and line-ups. */
export const settleMsOf = (polling) => (polling?.afterFtSeconds ?? defaultPolling.afterFtSeconds) * 1000;
