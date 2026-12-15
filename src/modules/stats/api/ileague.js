import 'server-only';

import { ileagueUrl } from '../mappers/ileague-page.js';

/**
 * One ileague.id match page as `{ok, status, html}`. The page is about 250 KB and served `no-store`, sometimes in
 * about 3 seconds, so the timeout is longer than the JSON sources'. The stats query reuses a read for 30 seconds.
 * @param {string} id `{competition}/{YYYY-MM-DD}/{home}/{away}`
 */
export async function fetchIleaguePage(id) {
  const response = await fetch(ileagueUrl(id), {
    cache: 'no-store', signal: AbortSignal.timeout(8000), headers: { accept: 'text/html' },
  });
  return { ok: response.ok, status: response.status, html: response.ok ? await response.text() : '' };
}
