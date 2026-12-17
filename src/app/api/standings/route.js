import { json, requireReader } from '../../../modules/auth/route-guard';
import { toVmixStandingsRow } from '../../../modules/standings/mappers/vmix-standings';
import { getStandings } from '../../../modules/standings/queries/standings-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Standings of the active match's league. `?format=vmix` returns one row for the GT title. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  const snapshot = await getStandings();
  if (new URL(request.url).searchParams.get('format') === 'vmix') return json([toVmixStandingsRow(snapshot)]);
  return json(snapshot);
}
