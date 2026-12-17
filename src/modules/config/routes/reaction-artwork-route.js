import { json, requireOperator, requireReader } from '../../auth/route-guard';
import { maxArtworkBytes } from '../lib/artwork';
import { reactionArtworkImage, removeReactionArtwork, saveReactionArtwork } from '../queries/config-query';

const tooLarge = () => json({ error: 'File lebih dari 4 MB.' }, 413);

/** @param {'global' | 'match'} scope */
export function reactionArtworkRoute(scope) {
  const matchId = (id) => (scope === 'match' ? id : null);
  const notFound = () => json({ error: scope === 'match' ? 'Pertandingan tidak ditemukan.' : 'Slot tidak dikenal.' }, 404);

  return {
    async GET(request, { params }) {
      const denied = requireReader(request);
      if (denied) return denied;
      const { id, slot } = await params;
      const image = await reactionArtworkImage(matchId(id), slot);
      if (!image) return json({ error: 'Artwork tidak ada.' }, 404);
      const versioned = new URL(request.url).searchParams.get('v') === String(Date.parse(image.updatedAt));
      return new Response(image.content, {
        headers: {
          'Content-Type': image.contentType,
          'Cache-Control': versioned ? 'public, max-age=31536000, immutable' : 'no-store',
        },
      });
    },

    async PUT(request, { params }) {
      const denied = await requireOperator(request, { write: true });
      if (denied) return denied;
      if (Number(request.headers.get('content-length') ?? 0) > maxArtworkBytes) return tooLarge();
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.byteLength > maxArtworkBytes) return tooLarge();
      const { id, slot } = await params;
      const result = await saveReactionArtwork(matchId(id), slot, bytes);
      if (!result) return notFound();
      return json(result, result.error ? 400 : 200);
    },

    async DELETE(request, { params }) {
      const denied = await requireOperator(request, { write: true });
      if (denied) return denied;
      const { id, slot } = await params;
      const result = await removeReactionArtwork(matchId(id), slot);
      return result ? json(result) : notFound();
    },
  };
}
