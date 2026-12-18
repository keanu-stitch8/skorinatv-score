'use client';

import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, ChevronLeftIcon, ClockIcon, CopyPlusIcon, PlusIcon, ShieldCheckIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { cn } from 'cn';
import { GlassCard } from '@/components/shell/glass-card';
import { defaultColors, idField, kickoffLabel, kickoffParts, matchTitle, providerLabel } from '../lib/match';
import { lineupFor } from './lineup-source';
import { defaultReuse, logoSources, ReuseCard } from './reuse-card';
import { Nudge, ScheduleStep, suggestionFor } from './schedule-step';
import { SourceOverview } from './source-overview';
import { SourcesStep } from './sources-step';
import { standingsFor } from './standings-source';
import { sendJson, useConfigAction } from './use-matches';

/** Form values of a stored match (a new one when null), the shape the match API takes. */
export function initialForm(match) {
  const kickoff = match ? kickoffParts(match.kickoffAt) : { date: '', time: '19:00' };
  return {
    homeName: match?.homeName ?? '',
    awayName: match?.awayName ?? '',
    homeColor: match?.homeColor ?? defaultColors.home,
    awayColor: match?.awayColor ?? defaultColors.away,
    competition: match?.competition ?? '',
    date: kickoff.date,
    time: kickoff.time,
    sportapiFixtureId: match?.sportapiFixtureId ?? '',
    sportapiLabel: match?.sportapiLabel ?? '',
    espnEventId: match?.espnEventId ?? '',
    espnLabel: match?.espnLabel ?? '',
    milklifeMatchId: match?.milklifeMatchId ?? '',
    milklifeLabel: match?.milklifeLabel ?? '',
    aseanMatchId: match?.aseanMatchId ?? '',
    aseanLabel: match?.aseanLabel ?? '',
    betsapiEventId: match?.betsapiEventId ?? '',
    betsapiLabel: match?.betsapiLabel ?? '',
    ileagueMatchId: match?.ileagueMatchId ?? '',
    ileagueLabel: match?.ileagueLabel ?? '',
    scoreSource: match?.scoreSource ?? 'manual',
    statsSource: match?.statsSource ?? '',
    // null until the operator picks: a new match then follows its sources (lineupFor).
    lineupSource: match ? match.lineupSource ?? '' : null,
    // null until the operator picks: a new match then follows its sources (standingsFor).
    standingsSource: match ? match.standingsSource ?? '' : null,
  };
}

/** The form of a copy: teams, colours, competition and kickoff time of the old match; a new date and sources to pick. */
function duplicateForm(source) {
  const form = initialForm(null);
  return {
    ...form,
    homeName: source.homeName, awayName: source.awayName, homeColor: source.homeColor, awayColor: source.awayColor,
    competition: source.competition ?? '', time: kickoffParts(source.kickoffAt).time, scoreSource: 'manual',
  };
}

/** Part of the form that holds a server error field, so a failed save opens it. */
function partOf(fields, form) {
  const keys = Object.keys(fields ?? {});
  if (keys.some((key) => ['homeName', 'awayName', 'homeColor', 'awayColor', 'competition', 'kickoff'].includes(key))) return { view: 'schedule' };
  if (keys.includes('scoreSource') || keys.includes(idField[form.scoreSource])) return { view: 'sources', focus: 'score' };
  if (keys.includes('lineupSource')) return { view: 'sources', focus: 'lineup' };
  if (keys.includes('standingsSource')) return { view: 'sources', focus: 'standings' };
  if (keys.length) return { view: 'sources', focus: 'stats' };
  return null;
}

/** Errors the browser can tell before saving: the schedule, then each source row. */
function formError(form) {
  if (!form.homeName.trim() || !form.awayName.trim()) return { view: 'schedule', message: 'Isi nama kedua tim dulu.' };
  if (!form.date || !form.time) return { view: 'schedule', message: 'Isi tanggal dan jam kickoff dulu.' };
  if (form.scoreSource !== 'manual' && !form[idField[form.scoreSource]]) {
    return { view: 'sources', focus: 'score', message: `Pilih laga ${providerLabel[form.scoreSource]} untuk sumber skor.` };
  }
  if (form.statsSource && !form[idField[form.statsSource]]) {
    return { view: 'sources', focus: 'stats', message: `Pilih laga ${providerLabel[form.statsSource]} untuk sumber statistik.` };
  }
  const lineup = lineupFor(form);
  if (lineup && !form[idField[lineup]]) {
    return { view: 'sources', focus: 'lineup', message: `Pilih laga ${providerLabel[lineup]} dulu di sumber skor atau statistik untuk lineup.` };
  }
  const standings = standingsFor(form);
  if (standings && !form[idField[standings]]) {
    return { view: 'sources', focus: 'standings', message: `Pilih laga ${providerLabel[standings]} dulu di sumber skor atau statistik untuk klasemen.` };
  }
  return null;
}

function Stepper({ view }) {
  const done = view === 'sources';
  return (
    <ol className="m-0 flex list-none items-center gap-3 p-0" aria-label="Langkah">
      <li className="flex items-center gap-2.5 text-base font-bold" aria-current={done ? undefined : 'step'}>
        <span className={cn('grid size-8 place-items-center rounded-full text-sm', done ? 'border border-emerald-300/30 bg-emerald-400/10 text-ok' : 'bg-primary text-white')}>
          {done ? <CheckIcon className="size-4" aria-hidden="true" /> : 1}
        </span>Pilih laga
      </li>
      <li aria-hidden="true" className="h-px w-16 bg-border" />
      <li className={cn('flex items-center gap-2.5 text-base font-bold', !done && 'text-muted-foreground')} aria-current={done ? 'step' : undefined}>
        <span className={cn('grid size-8 place-items-center rounded-full text-sm', done ? 'bg-primary text-white' : 'border border-border')}>2</span>Hubungkan sumber
      </li>
    </ol>
  );
}

/** Bottom bar of the form: the way back, a note on what happens, the main action. */
function FooterBar({ back, note, children }) {
  return (
    <GlassCard className="flex flex-wrap items-center gap-4 px-[26px] py-4">
      {back}
      <span className="hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
      <p className="m-0 flex min-w-0 flex-1 items-center gap-2.5 text-[15px] text-foreground/80">
        <ShieldCheckIcon className="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />{note}
      </p>
      {children}
    </GlassCard>
  );
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Asks, when a saved match gets other team names, whether to keep it and save a new match instead. */
function RenameDialog({ match, data, onClose, onCreate, onOverwrite, pending }) {
  return (
    <Dialog open={Boolean(data)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle>Nama tim berubah</DialogTitle>
        <DialogDescription>
          {data && `${matchTitle(match)} menjadi ${matchTitle({ homeName: data.homeName.trim(), awayName: data.awayName.trim() })}. `}
          Untuk laga lain, simpan sebagai laga baru supaya laga ini beserta logo, artwork, dan host-nya tetap ada.
        </DialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose asChild><Button variant="ghost">Batal</Button></DialogClose>
          <Button variant="outline" disabled={pending} onClick={onOverwrite}>Timpa laga ini</Button>
          <Button disabled={pending} onClick={onCreate}>Simpan sebagai laga baru</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A new match in two steps (Pilih laga, Hubungkan sumber), or the Data tab of a saved one: an overview of its
 * sources where Edit jadwal and Ganti open the same two forms. `match` is null for a new one. `onDirtyChange` hears
 * whether the form differs from what is saved; `current` is the match on air, named before a new one is created.
 */
export function MatchWizard({ match, active = false, current = null, duplicateOf = null, onSaved, onCancel, onDirtyChange }) {
  const editing = Boolean(match);
  const [form, setForm] = useState(() => (duplicateOf ? duplicateForm(duplicateOf) : initialForm(match)));
  const [reuse, setReuse] = useState(() => (duplicateOf ? defaultReuse(duplicateOf) : null));
  const [baseline, setBaseline] = useState(form);
  const [renaming, setRenaming] = useState(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  // A saved match starts on the overview (null); a new one on the schedule.
  const [view, setView] = useState(editing ? null : 'schedule');
  const [focus, setFocus] = useState('stats');
  const [picked, setPicked] = useState(null);
  const [localError, setLocalError] = useState(null);
  const set = (patch) => setForm((value) => ({ ...value, ...patch }));
  const suggested = suggestionFor(form.competition)?.stats;

  const save = useConfigAction((data) => {
    if (match) return sendJson(`/api/config/matches/${match.id}`, 'PATCH', data);
    if (duplicateOf) {
      const from = logoSources(duplicateOf, data);
      const logos = Object.fromEntries(['home', 'away'].filter((side) => reuse[side] && from[side]).map((side) => [side, from[side]]));
      // A borrowed logo brings its team's colour.
      const colors = Object.fromEntries(Object.entries(logos).map(([side, old]) => [`${side}Color`, duplicateOf[`${old}Color`]]));
      return sendJson(`/api/config/matches/${duplicateOf.id}/duplicate`, 'POST', {
        match: { ...data, ...colors }, copy: { logos, hosts: reuse.hosts, artwork: reuse.artwork },
      });
    }
    return sendJson('/api/config/matches', 'POST', data);
  });
  const create = useConfigAction((data) => sendJson('/api/config/matches', 'POST', data));
  const errors = save.error?.fields ?? create.error?.fields ?? {};

  function open(part) {
    setLocalError(null);
    setView(part.view);
    if (part.focus) setFocus(part.focus);
  }

  /** New match: from the schedule to the sources, with the official stats site of the competition ready. */
  function toSources() {
    const error = formError(form);
    if (error?.view === 'schedule') return setLocalError(error.message);
    if (suggested && (!form.statsSource || form.statsSource === form.scoreSource) && !form[idField[suggested]]) {
      set({ statsSource: suggested });
      setFocus('stats');
    } else setFocus(error?.focus ?? 'stats');
    open({ view: 'sources', focus: undefined });
  }

  function submit(input = form) {
    // Colours are edited in Tampilan, so the stored ones win over this form's copy.
    const data = { ...input, lineupSource: lineupFor(input), standingsSource: standingsFor(input), ...(match && { homeColor: match.homeColor, awayColor: match.awayColor }) };
    const error = formError(data);
    if (error) {
      open(error);
      return setLocalError(error.message);
    }
    setLocalError(null);
    if (editing && (!sameName(data.homeName, match.homeName) || !sameName(data.awayName, match.awayName))) {
      return setRenaming(data);
    }
    store(save, data, input);
  }

  /** Saves with `action` (PATCH of this match, or POST of a new one) and opens the match that comes back. */
  function store(action, data, input = form) {
    action.mutate(data, {
      onSuccess: (body) => {
        setRenaming(null);
        setBaseline(input);
        if (editing) setView(null);
        onSaved(body.match);
      },
      onError: (error) => {
        setRenaming(null);
        const part = partOf(error.fields, data);
        if (part) open(part);
      },
    });
  }

  /** Leaves a part of a saved match without saving: the form goes back to what is stored. */
  function cancel() {
    setForm(baseline);
    setLocalError(null);
    save.reset();
    setView(null);
  }

  if (editing && view === null) {
    return <SourceOverview match={match} form={form} active={active} onEdit={(part) => open(part === 0 ? { view: 'schedule' } : { view: 'sources', focus: ['score', 'stats', 'lineup', 'standings'][part - 1] })} />;
  }

  const messages = [localError, ...[save.error, create.error].filter((error) => error && !error.fields).map((error) => error.message)].filter(Boolean);

  return (
    <div className="grid gap-5">
      <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="grid gap-5" aria-label={match ? `Edit ${matchTitle(match)}` : 'Pertandingan baru'}>
        {editing ? (
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" size="icon" aria-label="Kembali ke sumber data" onClick={cancel}><ArrowLeftIcon aria-hidden="true" /></Button>
            <h3 className="m-0 text-lg font-bold">{view === 'schedule' ? 'Edit jadwal' : 'Ganti sumber'}</h3>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <Button type="button" variant="outline" size="icon" aria-label="Kembali ke daftar pertandingan" onClick={onCancel}><ArrowLeftIcon aria-hidden="true" /></Button>
            <h1 className="m-0 text-[28px] font-bold tracking-[-0.025em]">{duplicateOf ? 'Duplikat pertandingan' : 'Pertandingan baru'}</h1>
            <div className="ml-auto">
              {duplicateOf && view === 'schedule'
                ? <p className="m-0 flex items-center gap-2 text-[15px] text-foreground/80"><CopyPlusIcon className="size-4" aria-hidden="true" />Dari {matchTitle(duplicateOf)} · {kickoffLabel(duplicateOf.kickoffAt).replace(/ · .*$/, '')}</p>
                : <Stepper view={view} />}
            </div>
          </div>
        )}

        {view === 'schedule' && (
          <ScheduleStep
            form={form} errors={errors} set={set} picked={picked} onPicked={setPicked} initialTab={editing ? match.scoreSource : 'betsapi'}
            {...(duplicateOf && {
              title: 'Pilih jadwal baru',
              aside: <ReuseCard source={duplicateOf} form={form} reuse={reuse} onChange={(patch) => setReuse((value) => ({ ...value, ...patch }))} />,
              note: (
                <Nudge icon={ShieldCheckIcon} title="Laga asal tetap utuh.">
                  Skor, jam berjalan, ID sumber dan status aktif dari laga asal tidak ikut disalin.
                </Nudge>
              ),
            })}
          />
        )}
        {view === 'sources' && (
          <SourcesStep form={form} set={(patch) => { set(patch); setLocalError(null); }} focus={focus} onFocus={setFocus} errors={errors} suggestedStats={suggested} match={match}>
            <div className="mt-2 flex items-start gap-3 rounded-2xl bg-foreground/[0.04] px-4 py-3.5 text-sm text-foreground/80">
              <ClockIcon className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
              <p className="m-0"><b className="block text-foreground">Lineup tidak menghambat persiapan.</b>Setelah laga aktif, dashboard mengecek lineup tiap 60 detik secara default (Pengaturan global › Polling) sampai kedua tim lengkap.</p>
            </div>
          </SourcesStep>
        )}

        {messages.map((message) => <p key={message} className="m-0 text-sm text-destructive" role="alert">{message}</p>)}

        {!editing && view === 'schedule' && (
          <FooterBar
            back={<Button type="button" variant="ghost" className="text-muted-foreground" onClick={onCancel}>Batal</Button>}
            note={duplicateOf
              ? (suggestionFor(form.competition) ? `Sumber resmi akan disarankan ulang untuk ${form.competition}.` : 'ID sumber laga asal tidak ikut; pilih ulang di langkah berikutnya.')
              : 'Memilih jadwal akan mengisi detail laga dan sumber skor.'}
          >
            <Button type="button" onClick={toSources}>Lanjut ke sumber<ArrowRightIcon aria-hidden="true" /></Button>
          </FooterBar>
        )}
        {!editing && view === 'sources' && (
          <FooterBar
            back={<Button type="button" variant="ghost" className="text-muted-foreground" onClick={() => open({ view: 'schedule' })}><ChevronLeftIcon aria-hidden="true" />Kembali</Button>}
            note={current ? `Laga baru tidak langsung aktif. Output vMix tetap menampilkan ${matchTitle(current)}.` : 'Laga baru tidak langsung aktif. Aktifkan dari halaman laga.'}
          >
            <Button type="submit" disabled={save.isPending}><PlusIcon aria-hidden="true" />Buat pertandingan</Button>
          </FooterBar>
        )}
        {editing && (
          <FooterBar
            back={<Button type="button" variant="ghost" className="text-muted-foreground" onClick={cancel}>Batal</Button>}
            note={active ? 'Setelah disimpan, output siaran langsung memakai sumber baru.' : 'Laga ini tidak aktif; output siaran tidak berubah.'}
          >
            {dirty && <span className="text-sm text-warn" role="status">Belum disimpan</span>}
            <Button type="submit" disabled={save.isPending || !dirty}><CheckIcon aria-hidden="true" />Simpan</Button>
          </FooterBar>
        )}
      </form>
      {match && (
        <RenameDialog
          match={match}
          data={renaming}
          pending={save.isPending || create.isPending}
          onClose={() => setRenaming(null)}
          onOverwrite={() => store(save, renaming)}
          onCreate={() => store(create, renaming)}
        />
      )}
    </div>
  );
}
