import { json, readJson, requireOperator } from '../../../../../../modules/auth/route-guard';
import { saveHosts } from '../../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Body `{hosts: [{name, ig}]}`. Kept out of the match form so its validation stays as it is. */
export async function PUT(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await saveHosts((await params).id, body.data?.hosts);
  if (!result) return json({ error: 'Pertandingan tidak ditemukan.' }, 404);
  return json(result, result.errors ? 422 : 200);
}
