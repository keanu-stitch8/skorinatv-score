'use client';

import { ArrowDownIcon, ClockIcon, RadioIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { kickoffParts, matchTitle, publicMatch, shortTitle } from '../lib/match';
import { readiness } from '../lib/readiness';
import { TeamCrest } from './team-crest';

const dayFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' });
const when = (kickoffAt) => `${dayFormat.format(new Date(kickoffAt))} · ${kickoffParts(kickoffAt).time.replace(':', '.')} WIB`;

/**
 * "Aktifkan laga ini?": names the match on air now and the one after, and what is still missing (a line-up not
 * released yet does not block). Focus starts on Batal.
 */
export function ActivateDialog({ match, current, onActivate }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const view = publicMatch(match);
  const missing = readiness(match).items.filter((item) => item.state === 'warn');

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onActivate(match.id);
      setOpen(false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); setError(null); }}>
      <DialogTrigger asChild>
        <Button type="button"><RadioIcon aria-hidden="true" />Aktifkan</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-w-[558px] gap-0 rounded-3xl p-7" onOpenAutoFocus={(event) => { event.preventDefault(); document.getElementById('activate-cancel')?.focus(); }}>
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-foreground/[0.055]"><RadioIcon className="size-[18px] text-[#ff7080]" aria-hidden="true" /></span>
          <DialogTitle className="text-2xl font-bold tracking-tight">Aktifkan laga ini?</DialogTitle>
          <DialogClose asChild>
            <button type="button" className="ml-auto grid size-8 place-items-center rounded-full text-muted-foreground hover:text-foreground" aria-label="Tutup"><XIcon className="size-4" /></button>
          </DialogClose>
        </div>
        <DialogDescription className="mt-3 text-[15px] text-foreground/85">
          Semua grafik, videotron, overlay dan data vMix akan langsung berpindah ke pertandingan baru.
        </DialogDescription>
        <div className="mt-5 rounded-2xl border border-border p-5">
          <p className="m-0 text-[11.5px] font-bold tracking-[0.12em] text-muted-foreground uppercase">Output sekarang</p>
          {current ? (
            <>
              <p className="m-0 mt-2 font-bold">{matchTitle(current)}</p>
              <p className="m-0 mt-0.5 text-[13px] text-muted-foreground">{when(current.kickoffAt)}</p>
            </>
          ) : <p className="m-0 mt-2 text-muted-foreground">Belum ada laga aktif</p>}
          <div className="my-3 flex items-center gap-3 text-muted-foreground">
            <ArrowDownIcon className="size-4" aria-hidden="true" /><span className="h-px flex-1 bg-border" />
          </div>
          <p className="m-0 text-[11.5px] font-bold tracking-[0.12em] text-muted-foreground uppercase">Output setelah aktivasi</p>
          <div className="mt-2 flex items-center gap-4">
            <TeamCrest url={view.homeLogoUrl} name={match.homeName} color={match.homeColor} size={38} />
            <div className="min-w-0">
              <p className="m-0 text-lg font-bold">{matchTitle(match)}</p>
              <p className="m-0 mt-0.5 text-sm text-muted-foreground">{[match.competition, when(match.kickoffAt)].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
        </div>
        {missing.length > 0 && (
          <div className="mt-4 flex gap-3 rounded-2xl bg-amber-400/[0.07] p-4 text-sm text-warn">
            <ClockIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="m-0"><b>Belum lengkap:</b> {missing.map((item) => `${item.label} (${item.detail.toLowerCase()})`).join(', ')}. Laga tetap bisa diaktifkan.</p>
          </div>
        )}
        {error && <p className="m-0 mt-3 text-sm text-destructive" role="alert">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <DialogClose asChild><Button id="activate-cancel" variant="outline">Batal</Button></DialogClose>
          <Button onClick={confirm} disabled={busy}><RadioIcon aria-hidden="true" />Aktifkan {shortTitle(match)}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
