import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchEspn } from '../../../../../modules/config/search/espn-search';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const date = new URL(request.url).searchParams.get('date') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'Tanggal tidak valid.' }, 400);
  const result = await searchEspn(date);
  return json(result, result.error ? 502 : 200);
}
