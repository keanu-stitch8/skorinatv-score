import { json, readJson, requireOperator } from '../../../../../modules/auth/route-guard';
import { deleteMatch, updateMatch } from '../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const notFound = () => json({ error: 'Pertandingan tidak ditemukan.' }, 404);

export async function PATCH(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await updateMatch((await params).id, body.data);
  if (!result) return notFound();
  return json(result, result.errors ? 422 : 200);
}

export async function DELETE(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const result = await deleteMatch((await params).id);
  if (!result) return notFound();
  return json(result, result.error ? 409 : 200);
}
