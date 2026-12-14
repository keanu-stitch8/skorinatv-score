import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchBetsapi } from '../../../../../modules/config/search/betsapi-search';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const date = new URL(request.url).searchParams.get('date') ?? '';
  const day = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    return json({ error: 'Tanggal tidak valid.' }, 400);
  }
  const result = await searchBetsapi(date);
  return json(result, result.error ? 502 : 200);
}
