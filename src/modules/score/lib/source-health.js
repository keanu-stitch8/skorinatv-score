/**
 * Health of the active match's three sources (score, stats, line-up) for the dashboard's "Status sumber" card.
 * `state` is one of: ok, late (no successful read for three intervals while the match is on), error, paused
 * (polling switched off), waiting (no data yet), warn (data, but incomplete), final (after full-time), off (no
 * source). `age` is how long ago the source was last read successfully; reading a cache does not reset it. Once the
 * source is no longer read (an hour after full-time) `stamp` gives the fixed time instead ("Disimpan 19.26"), so a
 * growing age does not look like polling.
 * @typedef {{state: 'ok' | 'late' | 'error' | 'paused' | 'waiting' | 'warn' | 'final' | 'off', label: string, detail: string | null, age: string | null, stamp?: string}} Health
 */

/** "2 dtk lalu", "3 mnt 18 dtk lalu", "60 mnt lalu"; null without a time. */
export function ageLabel(at, now = Date.now()) {
  if (!at) return null;
  const seconds = Math.max(0, Math.floor((now - Date.parse(at)) / 1000));
  if (seconds < 60) return `${seconds} dtk lalu`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 10 ? `${minutes} mnt ${seconds % 60} dtk lalu` : `${minutes} mnt lalu`;
}

const clock = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });
/** "19.26" (WIB), or null without a time. */
export const clockLabel = (at) => (at ? clock.format(new Date(at)) : null);

const stopped = (label, detail, at, verb) => ({ state: 'final', label, detail, age: null, ...(at && { stamp: `${verb} ${clockLabel(at)}` }) });
const afterFt = 'Masih dicek sampai batas setelah FT (tab Polling).';

/** The score status during which a source is read at its live interval. Before kickoff the polls are slower. */
const isOn = (score) => score?.status === 'LIVE' || score?.status === 'HT';
const isOver = (score) => ['FT', 'AET', 'PENS'].includes(score?.status);
const late = (at, intervalMs, now) => Boolean(at) && now - Date.parse(at) > 3 * intervalMs;

/**
 * @param {{source: string | null, polling: boolean, error: string | null, checkedAt: string | null, interval: number,
 *   settled?: boolean, score: {status: string}, live?: {status: string} | null}} snapshot The score snapshot; `checkedAt` is its last
 *   successful read, `interval` in seconds. Lateness follows the feed's own status, not a manual one.
 * @returns {Health}
 */
export function scoreHealth(snapshot, now = Date.now()) {
  const { source, polling, error, checkedAt, interval } = snapshot;
  const score = snapshot.live ?? snapshot.score;
  const age = ageLabel(checkedAt, now);
  if (!source) return { state: 'off', label: 'Manual', detail: 'Skor diisi operator.', age: null };
  if (snapshot.settled) return stopped('Selesai', 'Polling sudah berhenti setelah FT.', checkedAt, 'Terakhir dicek');
  if (!polling) return { state: 'paused', label: 'Berhenti', detail: 'Polling dimatikan; skor tidak diperbarui.', age };
  if (error) return { state: 'error', label: 'Error', detail: error, age };
  if (!checkedAt) return { state: 'waiting', label: 'Menunggu', detail: 'Belum ada bacaan.', age: null };
  if (isOver(score)) return { state: 'final', label: 'Selesai', detail: afterFt, age };
  if (isOn(score) && late(checkedAt, interval * 1000, now)) {
    return { state: 'late', label: 'Telat', detail: `Lebih dari ${3 * interval} detik tanpa bacaan baru.`, age };
  }
  return { state: 'ok', label: 'Normal', detail: `Polling tiap ${interval} dtk.`, age };
}

/**
 * @param {{source: string | null, pending?: boolean, available?: boolean, error?: string | null, successAt?: string | null,
 *   intervalMs?: number, final?: boolean, savedAt?: string}} stats A `getStats()` result.
 * @param {{status: string}} score
 * @returns {Health}
 */
export function statsHealth(stats, score, now = Date.now()) {
  if (stats.pending) return { state: 'waiting', label: 'Memuat', detail: null, age: null };
  if (!stats.source) return { state: 'off', label: 'Tanpa', detail: 'Laga ini tanpa sumber statistik.', age: null };
  const age = ageLabel(stats.successAt, now);
  if (stats.final) return stopped('Tersimpan', 'Sumber tidak dicek lagi.', stats.savedAt, 'Disimpan');
  if (stats.error) {
    return { state: 'error', label: 'Error', detail: stats.available ? `${stats.error} Grafik memakai data terakhir.` : stats.error, age };
  }
  if (!stats.available) return { state: 'waiting', label: 'Menunggu', detail: 'Angka muncul setelah kickoff.', age };
  if (isOver(score)) return { state: 'final', label: 'Selesai', detail: `${afterFt} Lalu disimpan.`, age };
  // The dashboard asks every 15 seconds, so nothing is fresher than that.
  const intervalMs = Math.max(stats.intervalMs ?? 20_000, 15_000);
  if (isOn(score) && late(stats.successAt, intervalMs, now)) {
    return { state: 'late', label: 'Telat', detail: `Lebih dari ${(3 * intervalMs) / 1000} detik tanpa bacaan baru.`, age };
  }
  return { state: 'ok', label: 'Terhubung', detail: `Cek tiap ${intervalMs / 1000} dtk.`, age };
}

/**
 * @param {{source: string | null, available?: boolean, error?: string | null, successAt?: string | null,
 *   intervalMs?: number, lineup?: {home: {starters: unknown[]}, away: {starters: unknown[]}} | null}} result A `getLineup()` result.
 * @returns {Health}
 */
/** Seconds between line-up reads (the Polling tab, 60 by default). */
export const lineupSeconds = (result) => Math.round((result?.intervalMs ?? 60_000) / 1000);

export function lineupHealth(result, now = Date.now()) {
  if (!result.source) return { state: 'off', label: 'Tanpa', detail: 'Laga ini tanpa sumber lineup.', age: null };
  const age = ageLabel(result.successAt, now);
  if (result.final) return stopped('Tersimpan', 'Sumber tidak dicek lagi.', result.savedAt, 'Disimpan');
  if (result.error && !result.lineup) return { state: 'error', label: 'Error', detail: result.error, age };
  if (!result.available || !result.lineup) {
    return { state: 'waiting', label: 'Belum rilis', detail: `Biasanya rilis 30–60 menit sebelum kickoff. Dicek tiap ${lineupSeconds(result)} dtk.`, age };
  }
  const home = result.lineup.home.starters.length;
  const away = result.lineup.away.starters.length;
  const detail = `Starter ${home}/11 · ${away}/11`;
  if (home < 11 || away < 11) return { state: 'warn', label: 'Sebagian', detail, age };
  return { state: 'ok', label: 'Lengkap', detail, age };
}

/** Health of the standings feed (`/api/standings`): the table read, saved after the match, or why there is none. */
export function standingsHealth(result) {
  if (!result?.source) return { state: 'off', label: 'Tanpa', detail: 'Laga ini tanpa sumber klasemen.', age: null };
  if (result.final) return stopped('Tersimpan', 'Klasemen sesudah laga ini. Sumber tidak dicek lagi.', result.savedAt, 'Disimpan');
  if (result.error && !result.standings) return { state: 'error', label: 'Error', detail: result.error, age: null };
  if (!result.available || !result.standings) return { state: 'waiting', label: 'Belum ada', detail: 'Klasemen belum tersedia.', age: null };
  const detail = [`${result.standings.rows.length} tim`, result.standings.group && `Grup ${result.standings.group}`].filter(Boolean).join(' · ');
  if (result.error) return { state: 'warn', label: 'Data lama', detail: `${detail} · ${result.error}`, age: null };
  if (result.pending) return { state: 'waiting', label: 'Menunggu update', detail: 'Klasemen belum memuat hasil laga ini.', age: null };
  return { state: 'ok', label: 'Terhubung', detail, age: null };
}
