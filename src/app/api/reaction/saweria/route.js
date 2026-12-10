import { json, requireReader } from '../../../../modules/auth/route-guard';
import { saweriaInfo } from '../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Lets the Saweria overlay check whether its image changed without loading image bytes. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;
  return json(await saweriaInfo());
}
