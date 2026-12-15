import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchIleague } from '../../../../../modules/config/search/ileague-search';
import { ileagueMatchId } from '../../../../../modules/stats/mappers/ileague-page';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** `?url=<ileague.id match URL>`: one match, for the stats source. The operator pastes the page like for ASEAN. */
export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const id = ileagueMatchId(new URL(request.url).searchParams.get('url'));
  if (!id) return json({ error: 'Tempel URL halaman laga ileague.id.' }, 400);
  const found = await searchIleague(id);
  if (found.result) return json(found.result);
  return json({ error: found.error }, found.notFound ? 404 : 502);
}
