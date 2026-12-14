import { requestOrigin } from '../../../modules/auth/operator-auth';
import { json, requireReader } from '../../../modules/auth/route-guard';
import { toVmixLineupRow } from '../../../modules/lineup/mappers/vmix-lineup';
import { getLineup } from '../../../modules/lineup/queries/lineup-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Line-ups of the active match. `?format=vmix` returns one row for the GT title. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  const snapshot = await getLineup();
  if (new URL(request.url).searchParams.get('format') === 'vmix') {
    return json([toVmixLineupRow(snapshot, requestOrigin(request))]);
  }
  return json(snapshot);
}
