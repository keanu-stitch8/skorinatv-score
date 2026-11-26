import { json, readJson, requireOperator } from '../../../../modules/auth/route-guard';
import { createMatch, listMatches } from '../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  return json(await listMatches());
}

export async function POST(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await createMatch(body.data);
  return result.errors ? json(result, 422) : json(result, 201);
}
