import { json, readJson, requireOperator } from '../../../../modules/auth/route-guard';
import { setActiveMatch } from '../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function PUT(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await setActiveMatch(body.data?.matchId);
  return result ? json(result) : json({ error: 'Pertandingan tidak ditemukan.' }, 404);
}
