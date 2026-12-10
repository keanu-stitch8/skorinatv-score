'use client';

import { UploadIcon, UsersIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Label } from '@/components/shadcn/label';
import { NativeSelect } from '@/components/shadcn/native-select';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { hostRoster, maxHosts } from '../lib/hosts';
import { publicMatch } from '../lib/match';
import { sendJson, useConfigAction, useMatches } from './use-matches';

const blankRow = { name: '', ig: '' };

/** Form rows for the stored hosts. IG is shown with "@", as operators type it; the server strips it. */
function rowsOf(hosts) {
  return Array.from({ length: maxHosts }, (_, i) => (hosts?.[i] ? { name: hosts[i].name, ig: `@${hosts[i].ig}` } : blankRow));
}

function HostRow({ index, row, errors, roster, onChange }) {
  const id = (field) => `host-${index}-${field}`;
  const error = (field) => errors?.[`hosts.${index}.${field}`];
  const field = (name, label, props) => (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id(name)} className="sr-only">{label}</Label>
      <Input
        id={id(name)}
        value={row[name]}
        aria-invalid={Boolean(error(name))}
        aria-describedby={error(name) ? `${id(name)}-error` : undefined}
        onChange={(event) => onChange({ ...row, [name]: event.target.value })}
        {...props}
      />
      {error(name) && <p id={`${id(name)}-error`} className="m-0 text-xs text-destructive">{error(name)}</p>}
    </div>
  );

  // The picker shows the roster host whose IG is in the row, so it stays in step with typing.
  const picked = roster.find((host) => `@${host.ig}`.toLowerCase() === row.ig.trim().toLowerCase())?.ig ?? '';

  return (
    <fieldset className="m-0 grid gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-medium">
        Host {index + 1}{index === maxHosts - 1 && <span className="font-normal text-muted-foreground"> (opsional)</span>}
      </legend>
      {roster.length > 0 && (
        <NativeSelect
          value={picked}
          aria-label={`Pilih host ${index + 1} dari daftar`}
          className="rounded-full"
          onChange={(event) => {
            const host = roster.find((item) => item.ig === event.target.value);
            onChange(host ? { name: host.name, ig: `@${host.ig}` } : blankRow);
          }}
        >
          <option value="">{picked ? 'Kosongkan' : 'Pilih host…'}</option>
          {roster.map((host) => <option key={host.ig} value={host.ig}>{host.name} · @{host.ig}</option>)}
        </NativeSelect>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {field('name', `Nama host ${index + 1}`, { placeholder: 'Nama', maxLength: 24 })}
        {field('ig', `IG host ${index + 1}`, { placeholder: '@username', maxLength: 60, autoCapitalize: 'none', spellCheck: false })}
      </div>
    </fieldset>
  );
}

function LogoSlot({ match, side }) {
  const url = publicMatch(match)[`${side}LogoUrl`];
  const team = side === 'home' ? match.homeName : match.awayName;
  const upload = useConfigAction(async (file) => {
    const response = await fetch(`/api/config/matches/${match.id}/logo/${side}`, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error || 'Upload gagal.');
    return body;
  });
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}/logo/${side}`, 'DELETE'));
  const error = upload.error || remove.error;

  return (
    <div className="grid min-w-0 gap-2">
      <span className="truncate text-sm font-medium">{side === 'home' ? 'Home' : 'Away'} · {team}</span>
      <div className="flex h-44 items-center justify-center overflow-hidden rounded-2xl border border-border bg-black/40 p-3">
        {url
          ? <img src={url} alt={`Logo ${team}`} className="max-h-full max-w-full object-contain" />
          : <span className="text-center text-xs text-muted-foreground">Belum ada logo</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <label className={upload.isPending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
            <UploadIcon aria-hidden="true" />{url ? 'Ganti' : 'Upload'}
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              aria-label={`Upload logo ${team}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) upload.mutate(file);
              }}
            />
          </label>
        </Button>
        {url && <Button type="button" variant="ghost" size="sm" className="rounded-full" disabled={remove.isPending} onClick={() => remove.mutate()}>Hapus</Button>}
      </div>
      {upload.isPending && <p className="m-0 text-xs text-muted-foreground" role="status">Mengunggah…</p>}
      {error && <p className="m-0 text-xs text-destructive" role="alert">{error.message}</p>}
    </div>
  );
}

/** Hosts and team logos of the /reaction overlay. Mount with `key={match.id}` so switching matches resets the form. */
export function ReactionCard({ match }) {
  const [rows, setRows] = useState(() => rowsOf(match.hosts));
  const [saved, setSaved] = useState(false);
  const save = useConfigAction((hosts) => sendJson(`/api/config/matches/${match.id}/hosts`, 'PUT', { hosts }));
  const errors = save.error?.fields;
  // Shares the match list the config page already loads; hosts saved on any match become picker options.
  const roster = hostRoster(useMatches().data?.matches);

  function change(index, row) {
    setRows((current) => current.map((old, i) => (i === index ? row : old)));
    setSaved(false);
  }

  function submit(event) {
    event.preventDefault();
    save.mutate(rows, { onSuccess: () => setSaved(true) });
  }

  return (
    <GlassCard>
      <CardHeading icon={UsersIcon} title="Live reaction" />
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <p className="m-0 text-sm text-muted-foreground">
          Nama dan IG host di bawah kotak kamera <code>/reaction</code>. Pilih host yang pernah disimpan dari daftar, atau ketik host baru. Host 1–3 wajib bila ada yang diisi. Kosongkan semua untuk laga tanpa live reaction.
        </p>
        {rows.map((row, i) => <HostRow key={i} index={i} row={row} errors={errors} roster={roster} onChange={(next) => change(i, next)} />)}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" className="rounded-full" disabled={save.isPending}>Simpan host</Button>
          {saved && !save.isPending && <span className="text-sm text-muted-foreground" role="status">Host tersimpan.</span>}
          {save.error && <span className="text-sm text-destructive" role="alert">{errors?.hosts ?? save.error.message}</span>}
        </div>
      </form>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <LogoSlot match={match} side="home" />
        <LogoSlot match={match} side="away" />
      </div>
      <p className="m-0 mt-3 text-xs text-muted-foreground">PNG atau JPEG, maksimal 4 MB. PNG berlatar transparan paling rapi.</p>
    </GlassCard>
  );
}
