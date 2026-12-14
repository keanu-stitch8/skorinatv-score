import { json, requireOperator, requireReader } from '../../auth/route-guard';
import { maxArtworkBytes } from '../lib/artwork';
import { getArtwork, removeArtwork, saveArtwork } from '../queries/config-query';

const notFound = () => json({ error: 'Pertandingan tidak ditemukan.' }, 404);

/**
 * GET, PUT and DELETE for one artwork of a match: `stats` (/stats), `score` (/score and /lineup) or `lineup-4x3` (/lineup?size=4x3).
 * GET is public because vMix loads the outputs; the URL carries ?v=<updated>, so it can be cached forever.
 * PUT takes the raw image; its type is checked from the bytes, not from Content-Type.
 */
export function artworkRoute(kind) {
  return {
    async GET(request, { params }) {
      const denied = requireReader(request);
      if (denied) return denied;
      const art = await getArtwork((await params).id, kind);
      if (!art) return json({ error: 'Artwork tidak ada.' }, 404);
      return new Response(art.content, {
        headers: { 'Content-Type': art.contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
      });
    },

    async PUT(request, { params }) {
      const denied = await requireOperator(request, { write: true });
      if (denied) return denied;
      if (Number(request.headers.get('content-length') ?? 0) > maxArtworkBytes) {
        return json({ error: 'File lebih dari 4 MB.' }, 413);
      }
      const bytes = new Uint8Array(await request.arrayBuffer());
      const result = await saveArtwork((await params).id, bytes, kind);
      if (!result) return notFound();
      return json(result, result.error ? 400 : 200);
    },

    async DELETE(request, { params }) {
      const denied = await requireOperator(request, { write: true });
      if (denied) return denied;
      const match = await removeArtwork((await params).id, kind);
      return match ? json({ match }) : notFound();
    },
  };
}
