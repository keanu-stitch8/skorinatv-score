'use client';

import { PencilIcon, ShieldIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { publicMatch } from '../lib/match';
import { MoreMenu, UploadButton, useUpload } from './artwork-card';
import { initialForm } from './match-wizard';
import { sendJson, useConfigAction } from './use-matches';

const checker = 'repeating-conic-gradient(rgb(255 255 255 / 0.07) 0 25%, transparent 0 50%) 0 0 / 14px 14px';

/** Team colour with a picker; a change is saved after the picker settles. */
function TeamColor({ match, side }) {
  const field = `${side}Color`;
  const [value, setValue] = useState(match[field]);
  const save = useConfigAction((color) => sendJson(`/api/config/matches/${match.id}`, 'PATCH', { ...initialForm(match), [field]: color }));
  const [seen, setSeen] = useState(match[field]);
  if (seen !== match[field]) {
    setSeen(match[field]);
    setValue(match[field]);
  }

  useEffect(() => {
    if (value === match[field]) return undefined;
    const timer = setTimeout(() => save.mutate(value), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" className="tabular-nums">
        <label>
          <span className="size-4 rounded-[4px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]" style={{ background: value }} aria-hidden="true" />
          {value.toUpperCase()}
          <PencilIcon aria-hidden="true" />
          <input type="color" value={value} onChange={(event) => setValue(event.target.value.toUpperCase())} className="sr-only" aria-label={`Warna ${match[`${side}Name`]}`} />
        </label>
      </Button>
      {save.isPending && <span className="text-xs font-normal text-muted-foreground">Menyimpan…</span>}
      {save.error && <span className="text-xs font-normal text-destructive" role="alert">{save.error.message}</span>}
    </div>
  );
}

function TeamRow({ match, side }) {
  const url = publicMatch(match)[`${side}LogoUrl`];
  const team = match[`${side}Name`];
  const { upload, remove, error } = useUpload(`/api/config/matches/${match.id}/logo/${side}`);
  return (
    <div className="grid gap-2 rounded-2xl border border-border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid size-[74px] shrink-0 place-items-center overflow-hidden rounded-xl p-1.5" style={{ background: checker }}>
          {url ? <img src={url} alt={`Logo ${team}`} className="size-full min-h-0 object-contain" /> : <span className="text-center text-[11px] text-muted-foreground">Belum ada logo</span>}
        </div>
        <div className="min-w-32 flex-1">
          <p className="m-0 text-[13px] text-muted-foreground">{side === 'home' ? 'Kandang · Kiri' : 'Tamu · Kanan'}</p>
          <p className="m-0 mt-0.5 truncate text-base font-bold">{team}</p>
          <div className="mt-1"><TeamColor match={match} side={side} /></div>
        </div>
        <div className="ml-auto flex gap-2">
          <UploadButton upload={upload} has={Boolean(url)} label={`Upload logo ${team}`} />
          {url && <MoreMenu label={`Menu logo ${team}`} action="Hapus logo" disabled={remove.isPending} onAction={() => remove.mutate()} />}
        </div>
      </div>
      {error && <p className="m-0 text-xs text-destructive" role="alert">{error.message}</p>}
    </div>
  );
}

/** Team logos and colours, used by /score, /stats, /reaction and /lineup. Artwork carries no club logos. */
export function LogoCard({ match }) {
  return (
    <GlassCard className="px-[23px]">
      <CardHeading icon={ShieldIcon} title="Logo & warna tim">
        <span className="hidden text-[13px] text-muted-foreground lg:inline">PNG transparan disarankan · Maks. 4 MB per logo</span>
      </CardHeading>
      <div className="grid gap-4 md:grid-cols-2">
        <TeamRow match={match} side="home" />
        <TeamRow match={match} side="away" />
      </div>
    </GlassCard>
  );
}
