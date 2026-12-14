'use client';

import { ImageIcon, UploadIcon } from 'lucide-react';
import { eventName } from '@/components/output/event-name';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { panel as lineupPanel } from '@/modules/lineup/lib/lineup-layout';
import { logo as scoreLogo, names, panel as scorePanel, status, teamX } from '@/modules/score/lib/score-layout';
import { artwork, logo as statsLogo, panel, scoreBoxes, status as statsStatus } from '@/modules/stats/lib/stats-layout';
import { publicMatch } from '../lib/match';
import { sendJson, useConfigAction } from './use-matches';

const scoreBox = scoreBoxes.box;
const eventGuideHeight = 52;
const pct = (value, total) => `${(value / total) * 100}%`;

/** Dashed outline of something an output draws, in artwork pixels. */
function Guide({ left, top, width, height, className = 'rounded-md' }) {
  return (
    <span
      className={`absolute border-2 border-dashed border-primary ${className}`}
      style={{ left: pct(left, artwork.width), top: pct(top, artwork.height), width: pct(width, artwork.width), height: pct(height, artwork.height) }}
    />
  );
}

/** Box of one line centred on `x` (`spec` from a layout), from a cap height above the baseline to the descender. */
const line = (spec, x = 960) => ({ left: x - spec.maxWidth / 2, top: spec.baseline - spec.fontSize, width: spec.maxWidth, height: spec.fontSize * 1.3 });
const crest = (logo, x) => ({ left: x - logo.width / 2, top: logo.y - logo.height / 2, width: logo.width, height: logo.height });

/** Where /stats draws the crests, the scores, the match status and the statistics panel. */
function StatsGuides() {
  return (
    <>
      <Guide {...line(statsStatus)} />
      {Object.values(statsLogo.x).map((x) => <Guide key={x} {...crest(statsLogo, x)} />)}
      {[scoreBoxes.left, scoreBoxes.right].map((x) => (
        <Guide key={x} left={x - scoreBox.width / 2} top={scoreBoxes.y - scoreBox.height / 2} {...scoreBox} />
      ))}
      <Guide {...panel} className="rounded-xl" />
    </>
  );
}

/** Where /score draws the team names, the crests, the score panel and the status. */
function ScoreGuides() {
  const { left, top, width, height } = scorePanel;
  return (
    <>
      <Guide {...line(status)} />
      {Object.values(teamX).map((x) => (
        <span key={x}>
          <Guide {...line(names, x)} />
          <Guide {...crest(scoreLogo, x)} />
        </span>
      ))}
      <Guide left={left} top={top} width={width} height={height} className="rounded-xl" />
    </>
  );
}

/** Where /lineup draws both team panels. */
function LineupGuides() {
  const { top, bottom, side, gap } = lineupPanel;
  const width = (artwork.width - 2 * side - gap) / 2;
  return [side, side + width + gap].map((left) => (
    <Guide key={left} left={left} top={top} width={width} height={artwork.height - top - bottom} className="rounded-xl" />
  ));
}

const kinds = {
  stats: {
    title: 'Artwork statistik',
    path: 'artwork',
    url: (match) => publicMatch(match).artworkUrl,
    empty: 'Belum ada artwork. Grafik /stats memakai latar generik.',
    guides: 'Garis oranye menandai nama event, logo, kotak skor, status laga, dan panel statistik.',
    Guides: StatsGuides,
  },
  score: {
    title: 'Artwork skor',
    path: 'score-artwork',
    url: (match) => publicMatch(match).scoreArtworkUrl,
    empty: 'Belum ada artwork. Grafik /score memakai latar generik.',
    guides: 'Garis oranye menandai yang digambar /score: nama event, nama tim, logo, kotak skor, dan status laga. Artwork cukup berupa latar polos.',
    Guides: ScoreGuides,
  },
  lineup: {
    title: 'Artwork lineup',
    path: 'lineup-artwork',
    url: (match) => publicMatch(match).lineupArtworkUrl,
    empty: 'Belum ada artwork. /lineup memakai artwork skor.',
    guides: 'Garis oranye menandai nama event dan panel kedua tim. Opsional: tanpa ini /lineup memakai artwork skor.',
    Guides: LineupGuides,
  },
};

/** Upload, preview and removal of one artwork of the match: `stats` for /stats, `score` for /score, `lineup` for /lineup. */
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
        <div aria-hidden="true">
          <Guide
            left={eventName.left}
            top={eventName.centerY - eventGuideHeight / 2}
            width={eventName.width}
            height={eventGuideHeight}
          />
          <spec.Guides />
        </div>
      </div>
      <p className="m-0 mt-3 text-xs text-muted-foreground">
        PNG atau JPEG dengan rasio {artwork.width}×{artwork.height} (misalnya {artwork.width}×{artwork.height} atau {artwork.width * 2}×{artwork.height * 2}), maksimal 4 MB, tanpa logo tim.
        {' '}{spec.guides}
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
