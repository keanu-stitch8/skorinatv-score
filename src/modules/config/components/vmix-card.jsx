'use client';

import { CheckIcon, CopyIcon, LinkIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { providerLabel } from '@/modules/config/lib/match';
import { lineupColumns } from '@/modules/lineup/mappers/vmix-lineup';
import { reactionColumns } from '@/modules/reaction/mappers/vmix-reaction';
import { gtBaseColumns, gtColumn, layersFor, vmixField } from '@/modules/stats/lib/catalog';

/** @param {{statsSource: 'espn' | 'milklife' | 'asean' | 'betsapi' | 'ileague' | null}} props Stats source of the active match. */
export function VmixCard({ statsSource }) {
  const statsColumns = [...gtBaseColumns, ...layersFor(statsSource).flatMap(({ layer }) => [gtColumn('home', layer), gtColumn('away', layer)])].map(vmixField);
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '');
  const [copied, setCopied] = useState(null);
  const groups = [
    {
      title: 'Skor',
      description: 'Grafik skor, videotron LED, dan skor untuk title vMix.',
      outputs: [
        { label: 'Grafik skor (Web Browser)', path: '/score' },
        { label: 'Videotron (Web Browser)', path: '/scoreboard' },
        { label: 'Skor (Data Source JSON)', path: '/api/score?format=vmix' },
      ],
    },
    {
      title: 'Statistik',
      description: 'Grafik statistik dan title GT statistik.',
      outputs: [
        { label: 'Grafik statistik (Web Browser)', path: '/stats' },
        { label: 'Statistik GT (Data Source JSON)', path: '/api/stats?format=vmix' },
      ],
      details: {
        summary: `Kolom GT title laga aktif (${statsColumns.length}${statsSource ? `, statistik ${providerLabel[statsSource]}` : ', tanpa statistik'})`,
        columns: statsColumns,
      },
    },
    {
      title: 'Lineup',
      description: 'Starting XI dan cadangan kedua tim per posisi, otomatis dari BetsAPI. Dua input terpisah.',
      outputs: [
        { label: 'Starting XI (Web Browser 1920×1080 atau 3840×2160)', path: '/lineup' },
        { label: 'Cadangan (Web Browser 1920×1080 atau 3840×2160)', path: '/lineup/cadangan' },
        { label: 'Lineup GT (Data Source JSON)', path: '/api/lineup?format=vmix' },
      ],
      details: {
        summary: `Kolom GT lineup (${lineupColumns.length})`,
        columns: lineupColumns,
      },
    },
    {
      title: 'Live reaction',
      description: 'Overlay host di atas empat kamera, transparan.',
      outputs: [
        { label: 'Live reaction (Web Browser 3840×2160 atau 1920×1080)', path: '/reaction' },
        { label: 'Kartu QR Saweria (Web Browser), taruh di atas running text', path: '/reaction/saweria' },
        { label: 'Live reaction GT (Data Source JSON)', path: '/api/reaction?format=vmix' },
      ],
      details: {
        summary: `Kolom GT live reaction (${reactionColumns.length})`,
        columns: reactionColumns,
      },
    },
  ];

  async function copy(url) {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied((value) => (value === url ? null : value)), 1500);
  }

  return (
    <GlassCard id="vmix" className="scroll-mt-6">
      <CardHeading icon={LinkIcon} title="URL vMix" />
      <p className="m-0 mb-4 text-sm text-muted-foreground">Skor, statistik, lineup, dan data live reaction mengikuti pertandingan aktif. Setup vMix cukup sekali.</p>
      <div className="divide-y divide-border">
        {groups.map(({ title, description, outputs, details }) => (
          <section key={title} className="py-4 first:pt-0 last:pb-0">
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="m-0 mt-1 mb-3 text-sm text-muted-foreground">{description}</p>
            <div className="grid gap-3">
              {outputs.map(({ label, path }) => {
                const url = `${origin}${path}`;
                return (
                  <div key={path} className="grid gap-1.5">
                    <span className="text-sm">{label}</span>
                    <div className="flex gap-2">
                      <Input readOnly value={url} aria-label={label} onFocus={(event) => event.target.select()} />
                      <Button type="button" variant="outline" size="icon" className="shrink-0 rounded-full" aria-label={`Salin ${label}`} onClick={() => copy(url)}>
                        {copied === url ? <CheckIcon /> : <CopyIcon />}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            {details && (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-muted-foreground">{details.summary}</summary>
                <p className="m-0 mt-2 font-mono text-xs leading-relaxed break-words">{details.columns.join(', ')}</p>
              </details>
            )}
          </section>
        ))}
      </div>
    </GlassCard>
  );
}
