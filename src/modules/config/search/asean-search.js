import { fetchAseanPage } from '../../score/api/asean.js';
import { parseAseanDetails } from '../../score/mappers/asean-page.js';

/** Schedule fields of an aseanutdfc.com details page, or null when the page is not a match. */
export function toAseanResult(html, id) {
  const details = parseAseanDetails(html);
  if (!details || !details.home || !details.away) return null;
  return {
    id,
    home: details.home,
    away: details.away,
    kickoffAt: details.kickoffAt,
    competition: details.competition,
    status: details.status,
  };
}

/** One aseanutdfc.com match by its `{tournament}/{match}` ID. The site has no quota. */
export async function searchAsean(id) {
  try {
    const page = await fetchAseanPage(id, 'details');
    if (page.status === 404) return { notFound: true, error: 'Laga tidak ditemukan di aseanutdfc.com.' };
    if (!page.ok) return { error: `ASEAN United FC mengembalikan HTTP ${page.status}.` };
    const result = toAseanResult(page.html, id);
    return result ? { result } : { notFound: true, error: 'Halaman itu bukan halaman laga aseanutdfc.com.' };
  } catch {
    return { error: 'ASEAN United FC belum bisa dihubungi.' };
  }
}
