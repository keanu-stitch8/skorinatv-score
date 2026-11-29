'use client';

import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { gtBaseColumns, gtColumn, layersFor } from '@/modules/stats/lib/catalog';
import { providerLabel } from '../lib/match';

const example = (entry) => (entry.percent ? '64%' : '12');

/** GT layers a stats source fills, for the designer. Copy gives one "home-x<tab>away-x" line per layer. */
export function StatsLayers({ source }) {
  const [copied, setCopied] = useState(false);
  const layers = layersFor(source);
  if (!layers.length) return null;

  async function copy() {
    await navigator.clipboard.writeText(layers.map(({ layer }) => `${gtColumn('home', layer)}\t${gtColumn('away', layer)}`).join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-sm font-medium">Layer vMix tersedia ({layers.length}, dari {providerLabel[source]})</p>
        <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={copy}>
          {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}Salin nama layer
        </Button>
      </div>
      <p className="m-0 text-xs text-muted-foreground">Ditambah {gtBaseColumns.join(', ')}. Desainer bebas memakai sebagian layer saja.</p>
      <div className="max-h-80 overflow-auto rounded-2xl border border-border">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">No</th>
              <th className="px-3 py-2 font-medium">Statistik</th>
              <th className="px-3 py-2 font-medium">Kandang</th>
              <th className="px-3 py-2 font-medium">Tamu</th>
              <th className="px-3 py-2 font-medium">Contoh</th>
            </tr>
          </thead>
          <tbody>
            {layers.map((entry, index) => (
              <tr key={entry.layer} className="border-t border-border">
                <td className="px-3 py-1.5 tabular-nums text-muted-foreground">{index + 1}</td>
                <td className="px-3 py-1.5">{entry.label}</td>
                <td className="px-3 py-1.5 font-mono text-xs">{gtColumn('home', entry.layer)}</td>
                <td className="px-3 py-1.5 font-mono text-xs">{gtColumn('away', entry.layer)}</td>
                <td className="px-3 py-1.5 tabular-nums">{example(entry)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
