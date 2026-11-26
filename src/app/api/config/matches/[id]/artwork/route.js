import { json, requireOperator, requireReader } from '../../../../../../modules/auth/route-guard';
import { maxArtworkBytes } from '../../../../../../modules/config/lib/artwork';
import { getArtwork, removeArtwork, saveArtwork } from '../../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const notFound = () => json({ error: 'Pertandingan tidak ditemukan.' }, 404);

/** Public: /stats in vMix loads it. The URL carries ?v=<updated>, so it can be cached forever. */
export async function GET(request, { params }) {
  const denied = requireReader(request);
  if (denied) return denied;
  const art = await getArtwork((await params).id);
  if (!art) return json({ error: 'Artwork tidak ada.' }, 404);
  return new Response(art.content, {
    headers: { 'Content-Type': art.contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}

/** Body is the raw image. The type is checked from the bytes, not from Content-Type. */
export async function PUT(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  if (Number(request.headers.get('content-length') ?? 0) > maxArtworkBytes) {
    return json({ error: 'File lebih dari 4 MB.' }, 413);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  const result = await saveArtwork((await params).id, bytes);
  if (!result) return notFound();
  return json(result, result.error ? 400 : 200);
}

export async function DELETE(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const match = await removeArtwork((await params).id);
  return match ? json({ match }) : notFound();
}
