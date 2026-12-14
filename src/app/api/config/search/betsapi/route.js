import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { betsapiEventId } from '../../../../../modules/config/lib/match';
import { searchBetsapi } from '../../../../../modules/config/search/betsapi-search';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const id = betsapiEventId(params.get('id'));
  const home = params.get('home')?.trim();
  const away = params.get('away')?.trim();
  const date = params.get('date') ?? '';
  if (params.has('id') && !id) return json({ error: 'Tempel ID atau URL laga BetsAPI yang valid.' }, 400);
  if (!id) {
    if (!home || !away) return json({ error: 'Isi nama kedua tim.' }, 400);
    const day = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
      return json({ error: 'Tanggal tidak valid.' }, 400);
    }
  }
  const result = await searchBetsapi({ id, home, away, date });
  return json(result, result.error ? 502 : 200);
}
