'use client';

import {
  CircleCheckIcon, CircleDashedIcon, EllipsisIcon, EyeIcon, ImagesIcon, Maximize2Icon, ScanIcon, Trash2Icon, UploadIcon,
} from 'lucide-react';
import { useState } from 'react';
import { eventName } from '@/components/output/event-name';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';
import { Spinner } from '@/components/shadcn/spinner';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { panel as lineupPanel } from '@/modules/lineup/lib/lineup-layout';
import { logo as scoreLogo, names, panel as scorePanel, status, teamX } from '@/modules/score/lib/score-layout';
import { artwork, logo as statsLogo, panel, scoreBoxes, status as statsStatus } from '@/modules/stats/lib/stats-layout';
import { publicMatch } from '../lib/match';
import { PreviewFrame, PreviewLoading } from './preview-frame';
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

/** Uploads (PUT) or removes (DELETE) one file of the match at `path`. */
export function useUpload(path) {
  const upload = useConfigAction(async (file) => {
    const response = await fetch(path, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error || 'Upload gagal.');
    return body;
  });
  const remove = useConfigAction(() => sendJson(path, 'DELETE'));
  return { upload, remove, error: upload.error || remove.error };
}

/** "Ganti" (or "Upload") button with a hidden file input for PNG or JPEG. */
export function UploadButton({ upload, has, label }) {
  return (
    <Button asChild variant="outline">
      <label className={upload.isPending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
        {upload.isPending ? <Spinner aria-hidden="true" /> : <UploadIcon aria-hidden="true" />}
        {upload.isPending ? 'Mengunggah…' : has ? 'Ganti' : 'Upload'}
        <input
          type="file"
          disabled={upload.isPending}
          accept="image/png,image/jpeg"
          className="sr-only"
          aria-label={label}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) upload.mutate(file);
          }}
        />
      </label>
    </Button>
  );
}

/** ⋯ menu with one destructive action. */
export function MoreMenu({ label, action, onAction, disabled }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="icon" aria-label={label}><EllipsisIcon aria-hidden="true" /></Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-1.5">
        <Button type="button" variant="ghost" className="w-full justify-start text-destructive" disabled={disabled} onClick={onAction}>
          <Trash2Icon aria-hidden="true" />{action}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

const outputs = { score: '/score', stats: '/stats', lineup: '/lineup · cadangan' };
const short = { score: 'Skor', stats: 'Statistik', lineup: 'Lineup' };

function GuideImage({ url, alt, children }) {
  const [state, setState] = useState('loading');
  return (
    <>
      <img
        src={url}
        alt={alt}
        className="absolute inset-0 size-full"
        onLoad={() => setState('ready')}
        onError={() => setState('failed')}
      />
      {state === 'ready' ? children : <PreviewLoading failed={state === 'failed'} />}
    </>
  );
}

/** What the preview frames show: the output itself (`pratinjau`) or the bare artwork with what the output draws. */
function Frame({ match, kind, mode, version }) {
  const spec = kinds[kind];
  if (mode === 'pratinjau') {
    const src = `/pratinjau/${match.id}/${kind}?v=${version}`;
    return <PreviewFrame key={src} src={src} title={`Pratinjau ${spec.title.toLowerCase()}`} />;
  }
  const url = spec.url(match);
  const guides = (
    <div aria-hidden="true">
      <Guide left={eventName.left} top={eventName.centerY - eventGuideHeight / 2} width={eventName.width} height={eventGuideHeight} />
      <spec.Guides />
    </div>
  );
  if (url) {
    return <GuideImage key={url} url={url} alt={`${spec.title} ${match.homeName} vs ${match.awayName}`}>{guides}</GuideImage>;
  }
  return (
    <>
      <p className="absolute inset-0 m-0 grid place-items-center p-4 text-center text-xs text-muted-foreground">{spec.empty}</p>
      {guides}
    </>
  );
}

function ArtworkSlot({ match, kind, mode, version }) {
  const spec = kinds[kind];
  const url = spec.url(match);
  const { upload, remove, error } = useUpload(`/api/config/matches/${match.id}/${spec.path}`);
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-2.5">
      <div className="flex items-center gap-2">
        <p className="m-0 text-base font-bold">{short[kind]}</p>
        {url
          ? <CircleCheckIcon className="size-4 text-ok" aria-label="Sudah ada" />
          : <CircleDashedIcon className="size-4 text-muted-foreground" aria-label="Belum ada" />}
        <span className="ml-auto text-[13px] text-muted-foreground tabular-nums">{artwork.width} × {artwork.height}</span>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-border bg-black/40" style={{ aspectRatio: `${artwork.width} / ${artwork.height}` }}>
        <Frame match={match} kind={kind} mode={mode} version={version} />
        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" size="icon" variant="ghost" aria-label={`Perbesar ${spec.title.toLowerCase()}`} className="absolute right-2 bottom-2 border-white/30 bg-black/60 text-white hover:bg-black/80 hover:text-white dark:hover:bg-black/80">
              <Maximize2Icon className="size-4" aria-hidden="true" />
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[min(90vw,1280px)] gap-3">
            <DialogTitle>{spec.title}</DialogTitle>
            <DialogDescription>{mode === 'pratinjau' ? 'Tampilan output dengan data laga ini sebelum kickoff.' : spec.guides}</DialogDescription>
            <div className="relative overflow-hidden rounded-xl border border-border bg-black" style={{ aspectRatio: `${artwork.width} / ${artwork.height}` }}>
              <Frame match={match} kind={kind} mode={mode} version={version} />
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="flex items-center gap-2">
        <code className="mr-auto truncate text-[13px] text-muted-foreground">{outputs[kind]}</code>
        <UploadButton upload={upload} has={Boolean(url)} label={`Upload ${spec.title.toLowerCase()}`} />
        {url && <MoreMenu label={`Menu ${spec.title.toLowerCase()}`} action="Hapus artwork" disabled={remove.isPending} onAction={() => remove.mutate()} />}
      </div>
      {error && <p className="m-0 text-xs text-destructive" role="alert">{error.message}</p>}
    </div>
  );
}

/** Settings that change how an output looks, hashed: a new value gives the preview frames a new URL. */
function versionOf(match) {
  const text = [
    match.homeName, match.awayName, match.competition, match.kickoffAt, match.homeColor, match.awayColor, match.hosts?.length,
    match.homeLogoUpdatedAt, match.awayLogoUpdatedAt, match.artworkUpdatedAt, match.scoreArtworkUpdatedAt, match.lineupArtworkUpdatedAt,
  ].join('|');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(36);
}

/**
 * The three artworks of the match side by side. Pratinjau shows each output drawn with this match (score and stats
 * before kickoff); Garis panduan shows the bare artwork with dashed outlines of what the output draws on it.
 */
export function ArtworkGallery({ match }) {
  const [mode, setMode] = useState('pratinjau');
  const version = versionOf(match);
  return (
    <GlassCard className="px-[23px]">
      <CardHeading icon={ImagesIcon} title="Artwork" className="max-sm:flex-wrap">
        <span className="hidden text-[13px] text-muted-foreground xl:inline">16:9 · PNG atau JPEG tanpa logo tim · Maks. 4 MB</span>
        <div className="flex gap-1.5" role="group" aria-label="Mode pratinjau">
          {[['pratinjau', 'Pratinjau', EyeIcon], ['guides', 'Garis panduan', ScanIcon]].map(([value, label, Icon]) => (
            <Button variant="toggle"
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              <Icon aria-hidden="true" />{label}
            </Button>
          ))}
        </div>
      </CardHeading>
      <div className="grid gap-4 md:grid-cols-3">
        {['score', 'stats', 'lineup'].map((kind) => <ArtworkSlot key={kind} match={match} kind={kind} mode={mode} version={version} />)}
      </div>
      {mode === 'guides' && <p className="m-0 mt-3 text-xs text-muted-foreground">Garis merah menandai yang digambar output di atas artwork. Tanpa artwork lineup, /lineup memakai artwork skor.</p>}
    </GlassCard>
  );
}
