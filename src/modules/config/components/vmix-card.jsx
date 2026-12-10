'use client';

import { CheckIcon, CopyIcon, LinkIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { providerLabel } from '@/modules/config/lib/match';
import { gtBaseColumns, gtColumn, layersFor, vmixField } from '@/modules/stats/lib/catalog';

const outputs = [
  { label: 'Videotron (Web Browser)', path: '/scoreboard' },
  { label: 'Grafik statistik (Web Browser)', path: '/stats' },
  { label: 'Skor (Data Source JSON)', path: '/api/score?format=vmix' },
  { label: 'Statistik GT (Data Source JSON)', path: '/api/stats?format=vmix' },
  { label: 'Live reaction (Web Browser 3840×2160 atau 1920×1080)', path: '/reaction' },
  { label: 'Live reaction GT (Data Source JSON)', path: '/api/reaction?format=vmix' },
];

/** @param {{statsSource: 'espn' | 'milklife' | 'asean' | null}} props Stats source of the active match. */
export function VmixCard({ statsSource }) {
  const columns = [...gtBaseColumns, ...layersFor(statsSource).flatMap(({ layer }) => [gtColumn('home', layer), gtColumn('away', layer)])].map(vmixField);
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '');
  const [copied, setCopied] = useState(null);

  async function copy(url) {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied((value) => (value === url ? null : value)), 1500);
  }

  return (
    <GlassCard id="vmix" className="scroll-mt-6">
      <CardHeading icon={LinkIcon} title="URL vMix" />
      <p className="m-0 mb-4 text-sm text-muted-foreground">Semua URL selalu mengikuti pertandingan aktif. Setup vMix cukup sekali.</p>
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
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted-foreground">
          Kolom GT title laga aktif ({columns.length}{statsSource ? `, statistik ${providerLabel[statsSource]}` : ', tanpa statistik'})
        </summary>
        <p className="m-0 mt-2 font-mono text-xs leading-relaxed break-words">{columns.join(', ')}</p>
      </details>
    </GlassCard>
  );
}
