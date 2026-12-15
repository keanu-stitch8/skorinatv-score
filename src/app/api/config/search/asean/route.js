import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchAsean } from '../../../../../modules/config/search/asean-search';
import { aseanMatchId } from '../../../../../modules/score/mappers/asean-page';
import { searchAseanDate } from '../../../../../modules/config/search/date-search';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** `?url=<aseanutdfc.com match URL>`: one match; `?date=` lists a day's matches from the tournament's match list. */
export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  // `?date=YYYY-MM-DD[&home=…&away=…]`: every match of that WIB day, the form's teams first.
  const date = params.get('date');
  if (date !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'Tanggal tidak valid.' }, 400);
    const found = await searchAseanDate(date, params.get('home') ?? '', params.get('away') ?? '');
    return found.error ? json({ error: found.error }, 502) : json(found);
  }
  const id = aseanMatchId(params.get('url'));
  if (!id) return json({ error: 'Tempel URL halaman laga aseanutdfc.com.' }, 400);
  const found = await searchAsean(id);
  if (found.result) return json(found.result);
  return json({ error: found.error }, found.notFound ? 404 : 502);
}
