'use client';

import {
  BracesIcon, ChartNoAxesColumnIcon, CheckIcon, CopyIcon, GlobeIcon, LinkIcon, ListOrderedIcon, MonitorIcon, Table2Icon, UsersIcon, VideoIcon,
} from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { providerLabel } from '@/modules/config/lib/match';
import { lineupColumns } from '@/modules/lineup/mappers/vmix-lineup';
import { reactionColumns } from '@/modules/reaction/mappers/vmix-reaction';
import { standingsColumns } from '@/modules/standings/mappers/vmix-standings';
import { gtBaseColumns, gtColumn, layersFor, vmixField } from '@/modules/stats/lib/catalog';
import { SettingsCard } from './settings-card';
import { SettingsTable } from './settings-table';

/** @param {{statsSource: 'espn' | 'milklife' | 'asean' | 'betsapi' | 'ileague' | null}} props Stats source of the active match. */
export function VmixCard({ statsSource }) {
  const statsColumns = [...gtBaseColumns, ...layersFor(statsSource).flatMap(({ layer }) => [gtColumn('home', layer), gtColumn('away', layer)])].map(vmixField);
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '');
  const [copied, setCopied] = useState(null);
  const [filter, setFilter] = useState('all');
  const groups = [
    {
      title: 'Live reaction', icon: VideoIcon,
      outputs: [
        { label: 'Kamera host', path: '/reaction' },
        { label: 'Bar bawah', path: '/bottom' },
        { label: 'Live reaction GT', path: '/api/reaction?format=vmix', json: true },
      ],
    },
    {
      title: 'Skor', icon: MonitorIcon,
      outputs: [
        { label: 'Grafik skor', path: '/score' },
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
      title: 'Klasemen', icon: ListOrderedIcon,
      outputs: [
        { label: 'Grafik klasemen', path: '/standings' },
        { label: 'Klasemen GT', path: '/api/standings?format=vmix', json: true },
      ],
    },
  ];
  const columns = [
    { title: `Live reaction GT (${reactionColumns.length})`, columns: reactionColumns },
    { title: `Statistik GT (${statsColumns.length}${statsSource ? `, ${providerLabel[statsSource]}` : ', tanpa statistik'})`, columns: statsColumns },
    { title: `Lineup GT (${lineupColumns.length})`, columns: lineupColumns },
    { title: `Klasemen GT (${standingsColumns.length})`, columns: standingsColumns },
  ];

  async function copy(url) {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied((value) => (value === url ? null : value)), 1500);
  }

  const shown = (output) => filter === 'all' || (filter === 'json') === Boolean(output.json);

  return (
    <SettingsCard id="vmix" icon={LinkIcon} title="Streaming" description="1920×1080 · vMix"
      actions={(
        <div className="flex gap-1.5" role="group" aria-label="Jenis input">
          {[['all', 'Semua'], ['browser', 'Browser'], ['json', 'JSON']].map(([value, label]) => (
            <Button key={value} variant="toggle" type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}
            </Button>
          ))}
        </div>
      )}>
      <SettingsTable label="URL vMix" headers={['Grup', 'Output', 'Input', 'URL', 'Salin']} className="min-w-[640px]">
        {groups.map(({ title, icon: Icon, outputs }) => {
          const rows = outputs.filter(shown);
          if (!rows.length) return null;
          return (
            <tbody key={title}>
              {rows.map((output, index) => {
                const url = `${origin}${output.path}`;
                return (
                  <tr key={output.path}>
                    <td className="align-top">
                      {index === 0 && <span className="flex items-center gap-2.5 pt-2 text-[15px] font-bold"><Icon className="size-4 text-muted-foreground" aria-hidden="true" />{title}</span>}
                    </td>
                    <td className="text-[15px]">{output.label}</td>
                    <td>
                      {output.json
                        ? <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-blue-400/10 px-2.5 text-xs font-bold text-cool"><BracesIcon className="size-3.5" aria-hidden="true" />JSON</span>
                        : <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-foreground/[0.06] px-2.5 text-xs font-bold text-foreground/80"><GlobeIcon className="size-3.5" aria-hidden="true" />Browser</span>}
                    </td>
                    <td className="font-mono text-[13px] break-all">{url}</td>
                    <td>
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
      </SettingsTable>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="grid gap-1 text-sm">
          <p className="m-0">Tumpuk /bottom di atas /reaction untuk tampilan gabungan.</p>
          <p className="m-0 text-muted-foreground">URL tetap sama saat laga aktif berganti.</p>
        </div>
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
    </SettingsCard>
  );
}
