'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownIcon, ArrowUpIcon, AtSignIcon, CheckIcon, EllipsisIcon, EraserIcon, InfoIcon, Maximize2Icon, MonitorPlayIcon,
  PencilIcon, UsersIcon, ChevronsUpDownIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { Input } from '@/components/shadcn/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { filterHosts, maxHosts } from '../lib/hosts';
import { PreviewFrame } from './preview-frame';
import { ReactionArtworkCard, useReactionArtwork } from './reaction-artwork-card';
import { hostsKey, useHosts } from './use-hosts';
import { sendJson, useConfigAction } from './use-matches';

const blankRow = { name: '', ig: '' };
const filled = (row) => Boolean(row.name.trim() || row.ig.replace('@', '').trim());

/** Form rows for the stored hosts. IG is shown with "@", as operators type it; the server strips it. */
function rowsOf(hosts) {
  return Array.from({ length: maxHosts }, (_, i) => (hosts?.[i] ? { name: hosts[i].name, ig: `@${hosts[i].ig}` } : blankRow));
}
const countOf = (rows) => {
  const used = rows.filter(filled).length;
  return used === 0 ? 0 : filled(rows[3]) ? 4 : 3;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function HostPicker({ index, directory, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const options = filterHosts(directory.data?.hosts ?? [], search);
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); setSearch(''); }}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="absolute top-[5px] right-[5px]" aria-label={`Pilih host kamera ${index + 1}`}>
          <ChevronsUpDownIcon aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid gap-2 p-2">
        <Input type="search" aria-label="Cari host" placeholder="Cari nama atau Instagram" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="grid max-h-60 grid-cols-1 gap-1 overflow-y-auto">
          {options.map((host) => (
            <Button key={host.id} variant="ghost" className="w-full justify-between" onClick={() => {
              onChange({ name: host.name, ig: `@${host.ig}` });
              setOpen(false);
            }}>
              <span className="truncate">{host.name}</span><span className="truncate text-muted-foreground">@{host.ig}</span>
            </Button>
          ))}
          {!options.length && <p role="status" className="p-3 text-center text-sm text-muted-foreground">
            {directory.isPending ? 'Memuat…' : directory.isError ? 'Database host gagal dimuat.' : 'Host tidak ditemukan.'}
          </p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function HostRow({ index, row, count, errors, directory, onChange, onMove }) {
  const error = (field) => errors?.[`hosts.${index}.${field}`];
  return (
    <li className="grid grid-cols-[38px_minmax(0,1fr)_minmax(0,1fr)_34px] items-start gap-3 py-2.5">
      <span className="mt-1.5 grid size-[30px] place-items-center rounded-full border border-border text-sm font-bold">{index + 1}</span>
      <div className="relative grid gap-1">
        <Input
          value={row.name}
          maxLength={24}
          placeholder="Nama host"
          aria-label={`Nama host kamera ${index + 1}`}
          aria-invalid={Boolean(error('name'))}
          className="h-11 rounded-xl bg-black/20 pr-10 text-[15px]"
          onChange={(event) => {
            const name = event.target.value;
            const known = (directory.data?.hosts ?? []).filter((host) => host.name.toLowerCase() === name.trim().toLowerCase());
            onChange({ name, ig: known.length === 1 && !row.ig.replace('@', '').trim() ? `@${known[0].ig}` : row.ig });
          }}
        />
        <HostPicker index={index} directory={directory} onChange={onChange} />
        {error('name') && <p className="m-0 text-xs text-destructive">{error('name')}</p>}
      </div>
      <div className="grid gap-1">
        <div className="relative">
          <AtSignIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={row.ig.replace(/^@/, '')}
            maxLength={60}
            placeholder="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-label={`Instagram host kamera ${index + 1}`}
            aria-invalid={Boolean(error('ig'))}
            className="h-11 rounded-xl bg-black/20 pl-9 text-[15px]"
            onChange={(event) => onChange({ ...row, ig: `@${event.target.value.replace(/^@/, '')}` })}
          />
        </div>
        {error('ig') && <p className="m-0 text-xs text-destructive">{error('ig')}</p>}
      </div>
      <Popover>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="icon" className="mt-[5px]" aria-label={`Menu kamera ${index + 1}`}><EllipsisIcon aria-hidden="true" /></Button>
        </PopoverTrigger>
        <PopoverContent className="grid w-48 gap-1.5 p-1.5">
          <Button type="button" variant="ghost" className="w-full justify-start" disabled={index === 0} onClick={() => onMove(index, -1)}><ArrowUpIcon aria-hidden="true" />Geser ke kiri</Button>
          <Button type="button" variant="ghost" className="w-full justify-start" disabled={index === count - 1} onClick={() => onMove(index, 1)}><ArrowDownIcon aria-hidden="true" />Geser ke kanan</Button>
          <Button type="button" variant="ghost" className="w-full justify-start" onClick={() => onChange(blankRow)}><EraserIcon aria-hidden="true" />Kosongkan</Button>
        </PopoverContent>
      </Popover>
    </li>
  );
}

/** The /reaction overlay drawn with the hosts as typed (saved or not). Camera boxes stay transparent. */
function OverlayPreview({ match, rows }) {
  const [hosts, setHosts] = useState(rows);
  const { data } = useReactionArtwork(match.id, false);
  // Let typing settle before the frame reloads.
  useEffect(() => {
    const timer = setTimeout(() => setHosts(rows), 500);
    return () => clearTimeout(timer);
  }, [rows]);
  const draft = hosts.filter(filled).map((row) => ({ name: row.name.trim(), ig: row.ig.replace(/^@/, '').trim() }));
  const artwork = data?.match[draft.length] ?? data?.global[draft.length];
  const params = new URLSearchParams({ hosts: JSON.stringify(draft), v: artwork?.updatedAt ?? '' });
  const src = `/pratinjau/${match.id}/reaction?${params}`;
  return <PreviewFrame key={src} src={src} title="Pratinjau overlay live reaction" transparent />;
}

const checker = 'repeating-conic-gradient(#3a4458 0 25%, #2a3242 0 50%) 0 0 / 16px 16px';

/**
 * Hosts of the /reaction overlay: none, three or four, in camera order left to right, with the overlay drawn from the
 * draft beside them. Mount with `key={match.id}` so switching matches resets the form.
 */
export function ReactionCard({ match, active = false, visible }) {
  const stored = rowsOf(match.hosts);
  const [rows, setRows] = useState(stored);
  const [count, setCount] = useState(() => countOf(stored));
  const [reordered, setReordered] = useState(false);
  const [review, setReview] = useState(false);
  const save = useConfigAction((hosts) => sendJson(`/api/config/matches/${match.id}/hosts`, 'PUT', { hosts }));
  const errors = save.error?.fields;
  const client = useQueryClient();
  const directory = useHosts(visible && count > 0);
  const draft = rows.map((row, i) => (i < count ? row : blankRow));
  const changed = !same(draft, stored);

  function change(index, row) {
    setRows((current) => current.map((old, i) => (i === index ? row : old)));
  }

  function move(index, step) {
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });
    setReordered(true);
  }

  function apply() {
    save.mutate(draft, {
      onSuccess: () => {
        client.invalidateQueries({ queryKey: hostsKey });
        setReview(false);
        setReordered(false);
      },
      onError: () => setReview(false),
    });
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]">
      <GlassCard className="grid gap-0 p-[22px]">
        <CardHeading icon={UsersIcon} title="Host siaran" className="mb-3 max-sm:flex-wrap">
          <div className="flex gap-1.5" role="group" aria-label="Jumlah host">
            {[[0, 'Tanpa host'], [3, '3 host'], [4, '4 host']].map(([value, label]) => (
              <Button key={value} variant="toggle" type="button" aria-pressed={count === value} onClick={() => setCount(value)}>
                {label}
              </Button>
            ))}
          </div>
        </CardHeading>
        <p className="m-0 text-sm text-foreground/80">
          {count ? 'Pilih dari daftar atau ketik nama baru. Urutan mengikuti kamera dari kiri ke kanan.' : 'Laga ini tanpa live reaction: kotak host di /reaction kosong.'}
        </p>
        {count > 0 && (
          <>
            <div className="mt-5 grid grid-cols-[38px_minmax(0,1fr)_minmax(0,1fr)_34px] gap-3 text-[11.5px] font-bold tracking-[0.12em] text-muted-foreground uppercase">
              <span>Kam.</span><span>Nama host</span><span>Instagram</span><span />
            </div>
            <ul className="m-0 mt-1 list-none p-0">
              {rows.slice(0, count).map((row, i) => (
                <HostRow key={i} index={i} row={row} count={count} errors={errors} directory={directory} onChange={(next) => change(i, next)} onMove={move} />
              ))}
            </ul>
            {directory.isError && <p role="alert" className="text-sm text-warn">Database host gagal dimuat. Nama dan Instagram tetap bisa diisi manual.</p>}
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
          {changed
            ? <span className="flex items-center gap-2 text-[15px] font-semibold text-warn"><PencilIcon className="size-4" aria-hidden="true" />Draf{reordered && ' · Urutan diubah'}</span>
            : <span className="flex items-center gap-2 text-sm text-muted-foreground"><CheckIcon className="size-4 text-ok" aria-hidden="true" />Tersimpan</span>}
          {save.error && <span className="text-sm text-destructive" role="alert">{errors?.hosts ?? (errors ? 'Periksa isian host.' : save.error.message)}</span>}
          <Dialog open={review} onOpenChange={setReview}>
            <DialogTrigger asChild>
              <Button type="button" className="ml-auto" disabled={!changed || save.isPending}><CheckIcon aria-hidden="true" />Tinjau perubahan</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogTitle>Simpan host?</DialogTitle>
              <DialogDescription>{active ? 'Laga ini sedang aktif: overlay di vMix langsung berganti.' : 'Laga ini tidak aktif; overlay siaran tidak berubah.'}</DialogDescription>
              <ol className="m-0 grid list-none gap-2 p-0">
                {draft.map((row, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2 text-sm">
                    <span className="font-bold text-muted-foreground">Kam. {i + 1}</span>
                    <span className="font-semibold">{filled(row) ? row.name : '—'}</span>
                    {filled(row) && <span className="text-muted-foreground">{row.ig}</span>}
                    {!same(row, stored[i]) && <span className="ml-auto text-xs font-semibold text-warn">Berubah</span>}
                  </li>
                ))}
              </ol>
              <div className="flex justify-end gap-2">
                <DialogClose asChild><Button variant="outline">Batal</Button></DialogClose>
                <Button onClick={apply} disabled={save.isPending}>Simpan host</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </GlassCard>

      <ReactionArtworkCard matchId={match.id} hostCount={match.hosts?.length ?? 0} />

      <GlassCard className="grid gap-4 p-[22px] xl:col-start-2 xl:row-start-1 xl:row-span-2">
        <CardHeading icon={MonitorPlayIcon} title="Pratinjau" className="mb-0">
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button" variant="ghost" className="text-muted-foreground"><Maximize2Icon aria-hidden="true" />Perbesar</Button>
            </DialogTrigger>
            <DialogContent className="max-w-[min(90vw,1280px)] gap-3">
              <DialogTitle>Overlay /reaction</DialogTitle>
              <DialogDescription>Kotak berpola menunjukkan area kamera yang transparan di vMix.</DialogDescription>
              <div className="relative aspect-video overflow-hidden rounded-xl" style={{ background: checker }}><OverlayPreview match={match} rows={draft} /></div>
            </DialogContent>
          </Dialog>
        </CardHeading>
        <div className="relative aspect-video overflow-hidden rounded-xl" style={{ background: checker }}>
          <OverlayPreview match={match} rows={draft} />
        </div>
        <div className="flex justify-between text-sm">
          <b className="text-base">Overlay /reaction</b><span className="text-muted-foreground">16:9 · Transparan</span>
        </div>
        <div className="flex gap-3 rounded-2xl bg-foreground/[0.04] p-4 text-sm text-foreground/80">
          <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="m-0">
            <b className="block text-foreground">{active ? 'Laga ini sedang aktif' : 'Laga ini tidak aktif'}</b>
            {active ? 'Perubahan nama dan urutan host tampil di vMix setelah dikonfirmasi. ' : 'Host tampil di vMix setelah laga diaktifkan. '}
            Kotak berpola menunjukkan area kamera transparan.
          </p>
        </div>
      </GlassCard>
    </div>
  );
}
