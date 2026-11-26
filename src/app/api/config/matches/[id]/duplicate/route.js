import { json, requireOperator } from '../../../../../../modules/auth/route-guard';
import { duplicateMatch } from '../../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const result = await duplicateMatch((await params).id);
  return result ? json(result, 201) : json({ error: 'Pertandingan tidak ditemukan.' }, 404);
}
