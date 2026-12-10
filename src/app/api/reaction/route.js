import { requestOrigin } from '../../../modules/auth/operator-auth';
import { json, requireReader } from '../../../modules/auth/route-guard';
import { toVmixReactionRow } from '../../../modules/reaction/mappers/vmix-reaction';
import { reactionClock } from '../../../modules/score/lib/periods';
import { getScore } from '../../../modules/score/queries/score-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Live reaction data of the active match. `?format=vmix` returns one row for the GT title. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  const snapshot = await getScore();
  const now = Date.now();
  if (new URL(request.url).searchParams.get('format') === 'vmix') {
    return json([toVmixReactionRow(snapshot, requestOrigin(request), now)]);
  }
  return json({
    match: snapshot.match,
    score: snapshot.score,
    hosts: snapshot.match?.hosts ?? [],
    ...reactionClock(snapshot.score, now),
  });
}
