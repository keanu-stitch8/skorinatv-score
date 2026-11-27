import { fetchMilklifeMatch } from '../../score/api/milklife.js';
import { mapMilklifeMatch, titleCase } from '../../score/mappers/milklife-match.js';

/**
 * Schedule fields of a MilkLife `vpertandingan` response (with `collect=lapangan`), or null when the
 * response is not this match. `plandate` is already UTC.
 */
export function toMilklifeResult(payload, id) {
  const live = mapMilklifeMatch(payload, id);
  if (!live) return null;
  const data = payload.data;
  const event = typeof data.event === 'string' ? titleCase(data.event.replaceAll('-', ' ')) : null;
  return {
    id,
    home: live.homeTeam ?? '',
    away: live.awayTeam ?? '',
    kickoffAt: typeof data.plandate === 'string' ? data.plandate : null,
    competition: [event, data.roundKat, titleCase(data.kategori)].filter(Boolean).join(' · '),
    venue: data.lapangan?.nama ?? null,
    status: live.status,
  };
}

/** One MilkLife match by its UUID. MilkLife has no quota, so nothing is cached. */
export async function searchMilklife(rawId) {
  const id = String(rawId).toLowerCase();
  try {
    const response = await fetchMilklifeMatch(id, { venue: true });
    if (response.status === 404) return { notFound: true, error: 'Laga MilkLife tidak ditemukan.' };
    if (!response.ok) return { error: `MilkLife mengembalikan HTTP ${response.status}.` };
    const result = toMilklifeResult(await response.json(), id);
    return result ? { result } : { notFound: true, error: 'Laga MilkLife tidak ditemukan.' };
  } catch {
    return { error: 'MilkLife belum bisa dihubungi.' };
  }
}
