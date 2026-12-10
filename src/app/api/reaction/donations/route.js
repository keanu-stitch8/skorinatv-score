import { json, requireReader } from '../../../../modules/auth/route-guard';
import { getDonations } from '../../../../modules/reaction/queries/donations-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;
  return json(await getDonations());
}
