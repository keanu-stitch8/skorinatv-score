import { fetchIleaguePage } from '../../stats/api/ileague.js';
import { parseIleagueDetails } from '../../stats/mappers/ileague-page.js';

/** One ileague.id match by its `{competition}/{date}/{home}/{away}` ID. The site has no quota. */
export async function searchIleague(id) {
  try {
    const page = await fetchIleaguePage(id);
    if (page.status === 404) return { notFound: true, error: 'Laga tidak ditemukan di ileague.id.' };
    if (!page.ok) return { error: `I.League mengembalikan HTTP ${page.status}.` };
    const details = parseIleagueDetails(page.html, id);
    // An unknown match path opens the home page with HTTP 200.
    if (!details) return { notFound: true, error: 'Halaman itu bukan halaman laga ileague.id.' };
    return { result: { id, ...details } };
  } catch {
    return { error: 'I.League belum bisa dihubungi.' };
  }
}
