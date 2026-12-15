'use client';

import { cn } from 'cn';
import {
  BracesIcon, ChartNoAxesColumnIcon, CheckIcon, CopyIcon, GlobeIcon, LinkIcon, MonitorIcon, Table2Icon, UsersIcon, VideoIcon,
} from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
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
  const [filter, setFilter] = useState('all');
  const groups = [
    {
      title: 'Skor', icon: MonitorIcon,
      outputs: [
        { label: 'Grafik skor', path: '/score' },
        { label: 'Videotron', path: '/scoreboard' },
        { label: 'Skor', path: '/api/score?format=vmix', json: true },
      ],
    },
    {
      title: 'Statistik', icon: ChartNoAxesColumnIcon,
      outputs: [
        { label: 'Grafik statistik', path: '/stats' },
        { label: 'Statistik GT', path: '/api/stats?format=vmix', json: true },
      ],
    },
    {
      title: 'Lineup', icon: UsersIcon,
      outputs: [
        { label: 'Starting XI', path: '/lineup' },
        { label: 'Cadangan', path: '/lineup/cadangan' },
        { label: 'Lineup GT', path: '/api/lineup?format=vmix', json: true },
      ],
    },
    {
      title: 'Live reaction', icon: VideoIcon,
      outputs: [
        { label: 'Overlay host', path: '/reaction' },
        { label: 'QR Saweria', path: '/reaction/saweria' },
        { label: 'Live reaction GT', path: '/api/reaction?format=vmix', json: true },
      ],
    },
  ];
  const columns = [
    { title: `Statistik GT (${statsColumns.length}${statsSource ? `, ${providerLabel[statsSource]}` : ', tanpa statistik'})`, columns: statsColumns },
    { title: `Lineup GT (${lineupColumns.length})`, columns: lineupColumns },
    { title: `Live reaction GT (${reactionColumns.length})`, columns: reactionColumns },
  ];

  async function copy(url) {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied((value) => (value === url ? null : value)), 1500);
  }

  const shown = (output) => filter === 'all' || (filter === 'json') === Boolean(output.json);

  return (
    <GlassCard id="vmix" className="scroll-mt-6 p-[22px]">
      <CardHeading icon={LinkIcon} title="URL vMix">
        <div className="flex rounded-full border border-border bg-secondary p-[3px]" role="group" aria-label="Jenis input">
          {[['all', 'Semua'], ['browser', 'Browser'], ['json', 'JSON']].map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
              className={cn('h-[31px] rounded-full px-3.5 text-[13px] font-semibold', filter === value ? 'bg-foreground/15 text-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {label}
            </button>
          ))}
        </div>
      </CardHeading>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11.5px] font-bold tracking-[0.12em] text-muted-foreground uppercase">
              <th className="py-2.5 pr-3 font-bold">Grup</th><th className="py-2.5 pr-3 font-bold">Output</th>
              <th className="py-2.5 pr-3 font-bold">Input</th><th className="py-2.5 pr-3 font-bold">URL</th><th className="py-2.5 text-right font-bold">Salin</th>
            </tr>
          </thead>
          {groups.map(({ title, icon: Icon, outputs }) => {
            const rows = outputs.filter(shown);
            if (!rows.length) return null;
            return (
              <tbody key={title} className="border-t border-border">
                {rows.map((output, index) => {
                  const url = `${origin}${output.path}`;
                  return (
                    <tr key={output.path}>
                      <td className="py-1.5 pr-3 align-top">
                        {index === 0 && <span className="flex items-center gap-2.5 pt-2 text-[15px] font-bold"><Icon className="size-4 text-muted-foreground" aria-hidden="true" />{title}</span>}
                      </td>
                      <td className="py-1.5 pr-3 text-[15px]">{output.label}</td>
                      <td className="py-1.5 pr-3">
                        {output.json
                          ? <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-blue-400/10 px-2.5 text-xs font-bold text-cool"><BracesIcon className="size-3.5" aria-hidden="true" />JSON</span>
                          : <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-foreground/[0.06] px-2.5 text-xs font-bold text-foreground/80"><GlobeIcon className="size-3.5" aria-hidden="true" />Browser</span>}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-[13px] break-all">{url}</td>
                      <td className="py-1.5 text-right">
                        <Button type="button" variant="outline" size="icon" aria-label={`Salin URL ${output.label}`} onClick={() => copy(url)}>
                          {copied === url ? <CheckIcon /> : <CopyIcon />}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="m-0 text-sm text-muted-foreground">URL tetap sama saat laga aktif berganti.</p>
        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" variant="outline"><Table2Icon aria-hidden="true" />Kolom GT laga aktif</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogTitle>Kolom GT laga aktif</DialogTitle>
            <DialogDescription>Nama kolom Data Source untuk title vMix GT. Kolom statistik mengikuti sumber statistik laga aktif.</DialogDescription>
            {columns.map((group) => (
              <section key={group.title} className="grid gap-1.5">
                <h3 className="m-0 text-sm font-bold">{group.title}</h3>
                <p className="m-0 font-mono text-xs leading-relaxed break-words text-muted-foreground">{group.columns.join(', ')}</p>
              </section>
            ))}
          </DialogContent>
        </Dialog>
      </div>
    </GlassCard>
  );
}
