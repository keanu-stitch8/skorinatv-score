import { json, requireOperator, requireReader } from '../../../../../../../modules/auth/route-guard';
import { maxLogoBytes } from '../../../../../../../modules/config/lib/artwork';
import { getLogo, removeLogo, saveLogo } from '../../../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const notFound = () => json({ error: 'Pertandingan tidak ditemukan.' }, 404);

/** Public: /reaction and the vMix GT title load it. The URL carries ?v=<updated>, so it can be cached forever. */
export async function GET(request, { params }) {
  const denied = requireReader(request);
  if (denied) return denied;
  const { id, side } = await params;
  const logo = await getLogo(id, side);
  if (!logo) return json({ error: 'Logo tidak ada.' }, 404);
  return new Response(logo.content, {
    headers: { 'Content-Type': logo.contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}

/** Body is the raw image. The type is checked from the bytes, not from Content-Type. */
export async function PUT(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  if (Number(request.headers.get('content-length') ?? 0) > maxLogoBytes) {
    return json({ error: 'File lebih dari 4 MB.' }, 413);
  }
  const { id, side } = await params;
  const result = await saveLogo(id, side, new Uint8Array(await request.arrayBuffer()));
  if (!result) return notFound();
  return json(result, result.error ? 400 : 200);
}

export async function DELETE(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const { id, side } = await params;
  const match = await removeLogo(id, side);
  return match ? json({ match }) : notFound();
}
