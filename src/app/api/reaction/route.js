import { requestOrigin } from '../../../modules/auth/operator-auth';
import { json, requireReader } from '../../../modules/auth/route-guard';
import { toVmixReactionRow } from '../../../modules/reaction/mappers/vmix-reaction';
import { getReaction } from '../../../modules/reaction/queries/reaction-query';
import { getScore } from '../../../modules/score/queries/score-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Live reaction data of the active match. `?format=vmix` returns one row for the GT title. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  if (new URL(request.url).searchParams.get('format') === 'vmix') {
    const snapshot = await getScore();
    return json([toVmixReactionRow(snapshot, requestOrigin(request), Date.now())]);
  }
  return json(await getReaction());
}
