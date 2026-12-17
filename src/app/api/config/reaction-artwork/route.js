import { json, requireOperator } from '../../../../modules/auth/route-guard';
import { reactionArtworkInfo } from '../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  return json(await reactionArtworkInfo(new URL(request.url).searchParams.get('match')));
}
