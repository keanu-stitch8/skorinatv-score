import { json, requireOperator } from '../../../../modules/auth/route-guard';
import { getPolling, savePolling } from '../../../../modules/config/queries/polling-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Global polling settings (/config/global, tab Polling). */
export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  return json({ polling: await getPolling() });
}

/** Body: the settings, each a number or empty for the default. */
export async function PUT(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const result = await savePolling(await request.json().catch(() => ({})));
  return json(result, result.errors ? 400 : 200);
}
