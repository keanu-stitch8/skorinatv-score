'use client';

import { ImageIcon, UploadIcon } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { artwork, panel, scoreBoxes } from '@/modules/stats/lib/stats-layout';
import { publicMatch } from '../lib/match';
import { sendJson, useConfigAction } from './use-matches';

const scoreBox = { width: 120, height: 92 };
const pct = (value, total) => `${(value / total) * 100}%`;
const rect = (left, top, width, height) => ({
  left: pct(left, artwork.width), top: pct(top, artwork.height),
  width: pct(width, artwork.width), height: pct(height, artwork.height),
});

/** Dashed outlines where /stats draws the scores and the statistics panel. */
function Guides() {
  return (
    <div aria-hidden="true">
      {[scoreBoxes.left, scoreBoxes.right].map((x) => (
        <span key={x} className="absolute rounded-md border-2 border-dashed border-primary" style={rect(x - scoreBox.width / 2, scoreBoxes.y - scoreBox.height / 2, scoreBox.width, scoreBox.height)} />
      ))}
      <span className="absolute rounded-xl border-2 border-dashed border-primary" style={rect(panel.left, panel.top, panel.width, panel.height)} />
    </div>
  );
}

export function ArtworkCard({ match }) {
  const upload = useConfigAction(async (file) => {
    const response = await fetch(`/api/config/matches/${match.id}/artwork`, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error || 'Upload gagal.');
    return body;
  });
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}/artwork`, 'DELETE'));
  const url = publicMatch(match).artworkUrl;
  const error = upload.error || remove.error;

  return (
    <GlassCard>
      <CardHeading icon={ImageIcon} title="Artwork statistik" />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-black/40" style={{ aspectRatio: `${artwork.width} / ${artwork.height}` }}>
        {url
          ? <img src={url} alt={`Artwork statistik ${match.homeName} vs ${match.awayName}`} className="absolute inset-0 size-full" />
          : <p className="absolute inset-0 m-0 grid place-items-center p-4 text-center text-sm text-muted-foreground">Belum ada artwork. Grafik /stats memakai latar generik.</p>}
        <Guides />
      </div>
      <p className="m-0 mt-3 text-xs text-muted-foreground">
        PNG atau JPEG dengan rasio {artwork.width}×{artwork.height} (misalnya {artwork.width}×{artwork.height} atau {artwork.width * 2}×{artwork.height * 2}), maksimal 4 MB.
        Garis oranye menandai kotak skor dan panel statistik.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <label className={upload.isPending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
            <UploadIcon aria-hidden="true" />{url ? 'Ganti artwork' : 'Upload artwork'}
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) upload.mutate(file);
              }}
            />
          </label>
        </Button>
        {url && <Button type="button" variant="ghost" size="sm" className="rounded-full" disabled={remove.isPending} onClick={() => remove.mutate()}>Hapus artwork</Button>}
      </div>
      {upload.isPending && <p className="m-0 mt-2 text-sm text-muted-foreground" role="status">Mengunggah…</p>}
      {error && <p className="m-0 mt-2 text-sm text-destructive" role="alert">{error.message}</p>}
    </GlassCard>
  );
}
