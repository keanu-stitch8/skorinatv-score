import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchAsean } from '../../../../../modules/config/search/asean-search';
import { aseanMatchId } from '../../../../../modules/score/mappers/asean-page';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** `?url=<aseanutdfc.com match URL>`: one match. The site's schedule has no date search, so the operator pastes the page. */
export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const id = aseanMatchId(new URL(request.url).searchParams.get('url'));
  if (!id) return json({ error: 'Tempel URL halaman laga aseanutdfc.com.' }, 400);
  const found = await searchAsean(id);
  if (found.result) return json(found.result);
  return json({ error: found.error }, found.notFound ? 404 : 502);
}
