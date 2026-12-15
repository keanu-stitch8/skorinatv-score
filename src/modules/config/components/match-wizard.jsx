'use client';

import { BarChart3Icon, RadioIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { cn } from 'cn';
import { defaultColors, idField, kickoffParts, matchTitle, providerLabel, statsSources } from '../lib/match';
import { ScheduleStep } from './schedule-step';
import { SourceStep } from './source-step';
import { LineupSource, lineupFor } from './lineup-source';
import { StatsLayers } from './stats-layers';
import { sendJson, useConfigAction } from './use-matches';

const steps = ['Jadwal', 'Skor', 'Statistik', 'Lineup'];

const scoreOptions = [
  { value: 'sportapi', label: 'SportAPI', note: 'Ada menit. Memakai kuota harian.' },
  { value: 'espn', label: 'ESPN', note: 'Tanpa kuota. Menit kadang kosong.' },
  { value: 'milklife', label: 'MilkLife', note: 'Tanpa kuota. Menit dihitung dari jam mulai babak. HT bisa perlu ditekan manual.' },
  { value: 'asean', label: 'ASEAN United FC', note: 'Tanpa kuota, cek tiap 5 detik. Tanpa menit; HT/FT bisa telat hingga 5 menit.' },
  { value: 'betsapi', label: 'BetsAPI', note: 'Menit dan detik saat jam berjalan. Memakai kuota per jam.' },
  { value: 'manual', label: 'Manual', note: 'Operator mengisi skor sendiri.' },
];

const statsOptions = [
  { value: 'espn', label: 'ESPN', note: 'Hingga 23 statistik.' },
  { value: 'milklife', label: 'MilkLife', note: '17 statistik, mulai kickoff.' },
  { value: 'asean', label: 'ASEAN United FC', note: '12 statistik (Opta), tiap 15 detik.' },
  { value: 'betsapi', label: 'BetsAPI', note: 'Hingga 11 statistik. Berbagi kuota per jam dengan skor.' },
  { value: 'ileague', label: 'I.League', note: '14 statistik dari ileague.id (Super League), termasuk pelanggaran dan offside. Tiap 30 detik.' },
  { value: '', label: 'Tanpa statistik', note: 'Grafik hanya nama tim dan skor.' },
];

function initialForm(match) {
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
  };
}

/** Step that holds a server error field, so a failed save opens it. A provider ID belongs to the source using it. */
function stepOf(fields, form) {
  const keys = Object.keys(fields ?? {});
  if (keys.some((key) => ['homeName', 'awayName', 'homeColor', 'awayColor', 'competition', 'kickoff'].includes(key))) return 0;
  if (keys.includes('scoreSource') || keys.includes(idField[form.scoreSource])) return 1;
  if (keys.includes('lineupSource')) return 3;
  if (keys.length) return 2;
  return null;
}

/** Errors the browser can tell before saving, so a new match does not move on with a gap. */
function stepError(step, form) {
  if (step === 0) {
    if (!form.homeName.trim() || !form.awayName.trim()) return 'Isi nama kedua tim dulu.';
    if (!form.date || !form.time) return 'Isi tanggal dan jam kickoff dulu.';
  }
  if (step === 1 && form.scoreSource !== 'manual' && !form[idField[form.scoreSource]]) {
    return `Pilih laga ${providerLabel[form.scoreSource]} untuk sumber skor.`;
  }
  if (step === 2 && form.statsSource && !form[idField[form.statsSource]]) {
    return `Pilih laga ${providerLabel[form.statsSource]} untuk sumber statistik.`;
  }
  const lineup = lineupFor(form);
  if (step === 3 && lineup && !form[idField[lineup]]) {
    return `Pilih laga ${providerLabel[lineup]} dulu di sumber skor atau statistik untuk lineup.`;
  }
  return null;
}

function Stepper({ step, reachable, onStep }) {
  return (
    <ol className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4" aria-label="Langkah">
      {steps.map((label, index) => (
        <li key={label}>
          <button
            type="button"
            disabled={!reachable(index)}
            aria-current={step === index ? 'step' : undefined}
            onClick={() => onStep(index)}
            className={cn(
              'flex w-full items-center gap-2 rounded-2xl border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              step === index ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary',
            )}
          >
            <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold', step >= index ? 'bg-primary text-primary-foreground' : 'bg-secondary')}>{index + 1}</span>
            {label}
          </button>
        </li>
      ))}
    </ol>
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
          <DialogClose asChild><Button variant="ghost" className="rounded-full">Batal</Button></DialogClose>
          <Button variant="outline" className="rounded-full" disabled={pending} onClick={onOverwrite}>Timpa laga ini</Button>
          <Button className="rounded-full" disabled={pending} onClick={onCreate}>Simpan sebagai laga baru</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Create or edit a match in four steps: schedule, score source, stats source, line-up source. `match` is null for a new one.
 * `onDirtyChange` hears whether the form differs from what is saved.
 */
export function MatchWizard({ match, onSaved, onDirtyChange }) {
  const editing = Boolean(match);
  const [form, setForm] = useState(() => initialForm(match));
  const [baseline, setBaseline] = useState(form);
  const [renaming, setRenaming] = useState(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState(editing ? 3 : 0);
  const [picked, setPicked] = useState(null);
  const [localError, setLocalError] = useState(null);
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  const save = useConfigAction((data) => (match
    ? sendJson(`/api/config/matches/${match.id}`, 'PATCH', data)
    : sendJson('/api/config/matches', 'POST', data)));
  const create = useConfigAction((data) => sendJson('/api/config/matches', 'POST', data));
  const errors = save.error?.fields ?? create.error?.fields ?? {};

  function go(index) {
    setLocalError(null);
    setStep(index);
    setVisited((current) => Math.max(current, index));
  }

  function next() {
    const error = stepError(step, form);
    if (error) return setLocalError(error);
    go(step + 1);
  }

  function submit(input = form) {
    const data = { ...input, lineupSource: lineupFor(input) };
    // A new match is checked step by step; an edit can jump anywhere, so check every step.
    for (const index of [0, 1, 2, 3]) {
      const error = stepError(index, data);
      if (error) {
        go(index);
        return setLocalError(error);
      }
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
        onSaved(body.match);
      },
      onError: (error) => {
        setRenaming(null);
        const target = stepOf(error.fields, data);
        if (target !== null) go(target);
      },
    });
  }

  function selectScore(value) {
    set({ scoreSource: value });
    // Stats follow the score provider until the operator picks them, like the schedule step does.
    if (!editing && visited < 2 && statsSources.includes(value)) set({ statsSource: value });
    setLocalError(null);
  }

  const last = step === 3;
  const sourceError = (key) => errors[key] ?? errors[idField[form[key]]] ?? (step === (key === 'scoreSource' ? 1 : 2) ? localError : null);

  return (
    <div className="grid gap-4">
      <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="grid gap-4" aria-label={match ? `Edit ${matchTitle(match)}` : 'Pertandingan baru'}>
        {match ? <h2 className="sr-only">Data {matchTitle(match)}</h2> : <h1 className="m-0 text-2xl font-semibold tracking-tight">Pertandingan baru</h1>}
        <Stepper step={step} reachable={(index) => editing || index <= visited} onStep={go} />

        {step === 0 && (
          <ScheduleStep
            form={form}
            errors={errors}
            set={set}
            picked={picked}
            onPicked={setPicked}
            initialTab={editing ? match.scoreSource : 'espn'}
          />
        )}
        {step === 1 && (
          <SourceStep
            title="Sumber skor"
            icon={RadioIcon}
            options={scoreOptions}
            value={form.scoreSource}
            onSelect={selectScore}
            form={form}
            set={set}
            error={sourceError('scoreSource')}
          />
        )}
        {step === 2 && (
          <SourceStep
            title="Sumber statistik"
            icon={BarChart3Icon}
            options={statsOptions}
            value={form.statsSource}
            onSelect={(value) => { set({ statsSource: value }); setLocalError(null); }}
            form={form}
            set={set}
            error={sourceError('statsSource')}
          >
            <StatsLayers source={form.statsSource || null} />
          </SourceStep>
        )}
        {step === 3 && (
          <LineupSource
            form={form}
            value={lineupFor(form)}
            onSelect={(value) => { set({ lineupSource: value }); setLocalError(null); }}
            error={errors.lineupSource ?? localError}
          />
        )}

        {step === 0 && localError && <p className="m-0 text-sm text-destructive" role="alert">{localError}</p>}
        {[save.error, create.error].map((error) => error && !error.fields && <p key={error.message} className="m-0 text-sm text-destructive" role="alert">{error.message}</p>)}

        <div className="flex flex-wrap items-center gap-2">
          {step > 0 && <Button type="button" variant="outline" className="rounded-full" onClick={() => go(step - 1)}>Kembali</Button>}
          {!editing && !last && <Button type="button" className="rounded-full" onClick={next}>Lanjut</Button>}
          {editing && !last && <Button type="button" variant="outline" className="rounded-full" onClick={() => go(step + 1)}>Langkah berikutnya</Button>}
          {!editing && step === 2 && (
            <Button type="button" variant="outline" className="rounded-full" onClick={() => { set({ statsSource: '' }); setLocalError(null); go(3); }}>
              Lewati statistik
            </Button>
          )}
          {!editing && last && (
            <Button type="submit" className="ml-auto rounded-full" disabled={save.isPending}>Buat pertandingan</Button>
          )}
          {editing && (
            <div className="ml-auto flex items-center gap-3">
              {dirty && <span className="text-sm text-muted-foreground" role="status">Belum disimpan</span>}
              <Button type="submit" className="rounded-full" disabled={save.isPending || !dirty}>Simpan</Button>
            </div>
          )}
        </div>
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
