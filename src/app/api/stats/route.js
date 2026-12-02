import { json, requireReader } from '../../../modules/auth/route-guard';
import { getScore } from '../../../modules/score/queries/score-query';
import { toVmixStatsRow } from '../../../modules/stats/mappers/vmix-stats';
import { getStats } from '../../../modules/stats/queries/stats-query';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** `?format=vmix` returns one row whose columns are the GT title's field names (PSD layer + ".Text"). */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  if (new URL(request.url).searchParams.get('format') === 'vmix') {
    const [snapshot, stats] = await Promise.all([getScore(), getStats()]);
    return json([toVmixStatsRow(snapshot.score, stats, snapshot.match)]);
  }
  return json(await getStats());
}
