'use client';

import { ImageIcon, UploadIcon } from 'lucide-react';
import { eventName } from '@/components/output/event-name';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { digits, names, panel as scorePanel, status } from '@/modules/score/lib/score-layout';
import { artwork, panel, scoreBoxes, status as statsStatus } from '@/modules/stats/lib/stats-layout';
import { publicMatch } from '../lib/match';
import { sendJson, useConfigAction } from './use-matches';

const scoreBox = scoreBoxes.box;
const eventGuideHeight = 52;
const pct = (value, total) => `${(value / total) * 100}%`;
const rect = (left, top, width, height) => ({
  left: pct(left, artwork.width), top: pct(top, artwork.height),
  width: pct(width, artwork.width), height: pct(height, artwork.height),
});

/** Box of one centred status line (`spec` from a layout), from a cap height above the baseline to the descender. */
const line = (spec) => rect(960 - spec.maxWidth / 2, spec.baseline - spec.fontSize, spec.maxWidth, spec.fontSize * 1.3);

/** Dashed outlines where /stats draws the scores, the match status and the statistics panel. */
function StatsGuides() {
  return (
    <div aria-hidden="true">
      <span className="absolute rounded-md border-2 border-dashed border-primary" style={line(statsStatus)} />
      {[scoreBoxes.left, scoreBoxes.right].map((x) => (
        <span key={x} className="absolute rounded-md border-2 border-dashed border-primary" style={rect(x - scoreBox.width / 2, scoreBoxes.y - scoreBox.height / 2, scoreBox.width, scoreBox.height)} />
      ))}
      <span className="absolute rounded-xl border-2 border-dashed border-primary" style={rect(panel.left, panel.top, panel.width, panel.height)} />
    </div>
  );
}

/** Dashed outlines where /score draws the team names, the two digits and the status (the colon belongs to the artwork). */
function ScoreGuides() {
  const digit = { width: 130, height: 210 };
  return (
    <div aria-hidden="true">
      <span className="absolute rounded-md border-2 border-dashed border-primary" style={line(status)} />
      {[names.edge.home - names.maxWidth, names.edge.away].map((left) => (
        <span key={left} className="absolute rounded-md border-2 border-dashed border-primary" style={rect(left, names.baseline - names.fontSize, names.maxWidth, names.fontSize * 1.3)} />
      ))}
      {[digits.edge.home - digit.width, digits.edge.away].map((left) => (
        <span key={left} className="absolute rounded-md border-2 border-dashed border-primary" style={rect(left, digits.baseline + 4 - digit.height, digit.width, digit.height)} />
      ))}
      <span className="absolute rounded-xl border-2 border-dashed border-primary/50" style={rect(scorePanel.left, scorePanel.top, scorePanel.width, scorePanel.height)} />
    </div>
  );
}

const kinds = {
  stats: {
    title: 'Artwork statistik',
    path: 'artwork',
    url: (match) => publicMatch(match).artworkUrl,
    empty: 'Belum ada artwork. Grafik /stats memakai latar generik.',
    guides: 'Garis oranye menandai nama event, kotak skor, status laga, dan panel statistik.',
    Guides: StatsGuides,
  },
  score: {
    title: 'Artwork skor',
    path: 'score-artwork',
    url: (match) => publicMatch(match).scoreArtworkUrl,
    empty: 'Belum ada artwork. Grafik /score memakai latar generik.',
    guides: 'Garis oranye menandai nama event, nama tim, angka skor, dan status laga yang digambar /score. Titik dua ikut di artwork.',
    Guides: ScoreGuides,
  },
};

/** Upload, preview and removal of one artwork of the match: `stats` for /stats, `score` for /score. */
export function ArtworkCard({ match, kind = 'stats' }) {
  const spec = kinds[kind];
  const upload = useConfigAction(async (file) => {
    const response = await fetch(`/api/config/matches/${match.id}/${spec.path}`, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error || 'Upload gagal.');
    return body;
  });
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}/${spec.path}`, 'DELETE'));
  const url = spec.url(match);
  const error = upload.error || remove.error;

  return (
    <GlassCard>
      <CardHeading icon={ImageIcon} title={spec.title} />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-black/40" style={{ aspectRatio: `${artwork.width} / ${artwork.height}` }}>
        {url
          ? <img src={url} alt={`${spec.title} ${match.homeName} vs ${match.awayName}`} className="absolute inset-0 size-full" />
          : <p className="absolute inset-0 m-0 grid place-items-center p-4 text-center text-sm text-muted-foreground">{spec.empty}</p>}
        <span
          aria-hidden="true"
          title="Nama event"
          className="absolute rounded-md border-2 border-dashed border-primary"
          style={rect(eventName.left, eventName.centerY - eventGuideHeight / 2, eventName.width, eventGuideHeight)}
        />
        <spec.Guides />
      </div>
      <p className="m-0 mt-3 text-xs text-muted-foreground">
        PNG atau JPEG dengan rasio {artwork.width}×{artwork.height} (misalnya {artwork.width}×{artwork.height} atau {artwork.width * 2}×{artwork.height * 2}), maksimal 4 MB.
        {spec.guides}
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
