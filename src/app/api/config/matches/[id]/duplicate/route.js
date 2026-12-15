import { json, readJson, requireOperator } from '../../../../../../modules/auth/route-guard';
import { duplicateMatch, duplicateWith } from '../../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const notFound = () => json({ error: 'Pertandingan tidak ditemukan.' }, 404);

/**
 * Without a body: a copy for the next leg (same teams, kickoff and hosts). With `{match, copy}`: a new match from the
 * form in `match`, taking from the old one what `copy` names (logos per side, hosts, artwork).
 */
export async function POST(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const { id } = await params;
  const text = await request.clone().text();
  if (!text.trim()) {
    const result = await duplicateMatch(id);
    return result ? json(result, 201) : notFound();
  }
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await duplicateWith(id, body.data?.match, body.data?.copy);
  if (!result) return notFound();
  return json(result, result.errors ? 422 : 201);
}
