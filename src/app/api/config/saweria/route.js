import { json, requireOperator, requireReader } from '../../../../modules/auth/route-guard';
import { maxLogoBytes } from '../../../../modules/config/lib/artwork';
import { getSaweria, removeSaweria, saveSaweria } from '../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Public image for /reaction/saweria. Its versioned URL can be cached. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;
  const image = await getSaweria();
  if (!image) return json({ error: 'QR Saweria tidak ada.' }, 404);
  const versioned = new URL(request.url).searchParams.get('v') === String(Date.parse(image.updatedAt));
  return new Response(image.content, {
    headers: {
      'Content-Type': image.contentType,
      'Cache-Control': versioned ? 'public, max-age=31536000, immutable' : 'no-store',
    },
  });
}

/** Body is the raw image. The type is checked from the bytes. */
export async function PUT(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  if (Number(request.headers.get('content-length') ?? 0) > maxLogoBytes) {
    return json({ error: 'File lebih dari 4 MB.' }, 413);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > maxLogoBytes) return json({ error: 'File lebih dari 4 MB.' }, 413);
  const result = await saveSaweria(bytes);
  return json(result, result.error ? 400 : 200);
}

export async function DELETE(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  return json(await removeSaweria());
}
