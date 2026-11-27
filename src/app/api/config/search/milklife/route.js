import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchMilklife } from '../../../../../modules/config/search/milklife-search';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `?id=<uuid>`: one MilkLife match, since MilkLife has no public schedule per date. */
export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get('id')?.trim() ?? '';
  if (!uuid.test(id)) return json({ error: 'ID laga MilkLife harus UUID.' }, 400);
  const found = await searchMilklife(id);
  if (found.result) return json(found.result);
  return json({ error: found.error }, found.notFound ? 404 : 502);
}
