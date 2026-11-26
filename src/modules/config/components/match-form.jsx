'use client';

import { CalendarDaysIcon, CopyPlusIcon, RadioIcon, Trash2Icon, UsersIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Label } from '@/components/shadcn/label';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { defaultColors, kickoffParts, matchTitle } from '../lib/match';
import { ArtworkCard } from './artwork-card';
import { ConfirmButton } from './confirm-button';
import { SourcePicker } from './source-picker';
import { sendJson, useConfigAction } from './use-matches';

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
  };
}

function Field({ id, label, error, children }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p id={`${id}-error`} className="m-0 text-sm text-destructive">{error}</p>}
    </div>
  );
}

function TeamFields({ side, title, form, errors, set }) {
  const name = `${side}Name`;
  const color = `${side}Color`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
      <Field id={name} label={title} error={errors[name]}>
        <Input id={name} value={form[name]} maxLength={40} required aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined} onChange={(event) => set(name, event.target.value)} />
      </Field>
      <Field id={color} label="Warna" error={errors[color]}>
        <input id={color} type="color" value={form[color]} onChange={(event) => set(color, event.target.value.toUpperCase())} className="h-10 w-14 cursor-pointer rounded-xl border border-input bg-transparent p-1" />
      </Field>
    </div>
  );
}

/** Create or edit one match. `match` is null for a new one. */
export function MatchForm({ match, active, onSaved, onDeleted, onActivate }) {
  const [form, setForm] = useState(() => initialForm(match));
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const save = useConfigAction((data) => (match
    ? sendJson(`/api/config/matches/${match.id}`, 'PATCH', data)
    : sendJson('/api/config/matches', 'POST', data)));
  const duplicate = useConfigAction(() => sendJson(`/api/config/matches/${match.id}/duplicate`, 'POST'));
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}`, 'DELETE'));
  const errors = save.error?.fields ?? {};

  function submit(event) {
    event.preventDefault();
    save.mutate(form, { onSuccess: (body) => onSaved(body.match.id) });
  }

  return (
    <div className="grid gap-4">
      <form onSubmit={submit} className="grid gap-4" aria-label={match ? `Edit ${matchTitle(match)}` : 'Pertandingan baru'}>
        <h1 className="m-0 text-2xl font-semibold tracking-tight">{match ? matchTitle(match) : 'Pertandingan baru'}</h1>

        <GlassCard className="grid gap-4">
          <CardHeading icon={UsersIcon} title="Tim" />
          <TeamFields side="home" title="Kandang (kiri)" form={form} errors={errors} set={set} />
          <TeamFields side="away" title="Tamu (kanan)" form={form} errors={errors} set={set} />
        </GlassCard>

        <GlassCard className="grid gap-4">
          <CardHeading icon={CalendarDaysIcon} title="Jadwal" />
          <Field id="competition" label="Kompetisi" error={errors.competition}>
            <Input id="competition" value={form.competition} maxLength={60} placeholder="mis. FIFA Matchday" onChange={(event) => set('competition', event.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="date" label="Tanggal (WIB)" error={errors.kickoff}>
              <Input id="date" type="date" value={form.date} required aria-invalid={Boolean(errors.kickoff)} onChange={(event) => set('date', event.target.value)} />
            </Field>
            <Field id="time" label="Jam kickoff (WIB)">
              <Input id="time" type="time" value={form.time} required onChange={(event) => set('time', event.target.value)} />
            </Field>
          </div>
        </GlassCard>

        <GlassCard className="grid gap-4">
          <CardHeading icon={RadioIcon} title="Sumber data" />
          <SourcePicker
            kind="sportapi"
            title="Skor (SportAPI)"
            id={form.sportapiFixtureId}
            label={form.sportapiLabel}
            date={form.date}
            error={errors.sportapiFixtureId}
            onChange={({ id, label }) => setForm((current) => ({ ...current, sportapiFixtureId: id, sportapiLabel: label }))}
          />
          <SourcePicker
            kind="espn"
            title="Statistik (ESPN)"
            id={form.espnEventId}
            label={form.espnLabel}
            date={form.date}
            error={errors.espnEventId}
            onChange={({ id, label }) => setForm((current) => ({ ...current, espnEventId: id, espnLabel: label }))}
          />
          <p className="m-0 text-xs text-muted-foreground">Tanpa SportAPI, skor diatur manual. Tanpa ESPN, panel statistik menampilkan "–".</p>
        </GlassCard>

        {save.error && !save.error.fields && <p className="m-0 text-sm text-destructive" role="alert">{save.error.message}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" className="rounded-full" disabled={save.isPending}>{match ? 'Simpan' : 'Buat pertandingan'}</Button>
          {match && !active && (
            <ConfirmButton
              title={`Jadikan ${matchTitle(match)} aktif?`}
              description="Videotron dan grafik statistik langsung pindah ke laga ini."
              confirmLabel="Jadikan aktif"
              onConfirm={() => onActivate(match.id)}
            >
              Jadikan aktif
            </ConfirmButton>
          )}
          {match && (
            <Button type="button" variant="outline" className="rounded-full" disabled={duplicate.isPending} onClick={() => duplicate.mutate(undefined, { onSuccess: (body) => onSaved(body.match.id) })}>
              <CopyPlusIcon aria-hidden="true" />Duplikat
            </Button>
          )}
          {match && !active && (
            <ConfirmButton
              variant="destructive"
              title={`Hapus ${matchTitle(match)}?`}
              description="Pengaturan, artwork, dan skor laga ini dihapus permanen."
              confirmLabel="Hapus"
              onConfirm={() => remove.mutateAsync().then(onDeleted)}
            >
              <Trash2Icon aria-hidden="true" />Hapus
            </ConfirmButton>
          )}
        </div>
        {duplicate.error && <p className="m-0 text-sm text-destructive" role="alert">{duplicate.error.message}</p>}
      </form>

      {match
        ? <ArtworkCard match={match} />
        : <GlassCard><p className="m-0 text-sm text-muted-foreground">Simpan pertandingan dulu untuk meng-upload artwork statistik.</p></GlassCard>}
    </div>
  );
}
