'use client';

import { ShieldIcon, UploadIcon } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { publicMatch } from '../lib/match';
import { sendJson, useConfigAction } from './use-matches';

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

/** Team logos of the match, uploaded once and used by /score, /stats, /reaction and /lineup. */
export function LogoCard({ match }) {
  return (
    <GlassCard>
      <CardHeading icon={ShieldIcon} title="Logo tim" />
      <p className="m-0 mb-4 text-sm text-muted-foreground">
        Dipakai di grafik skor, statistik, live reaction, dan lineup. Artwork tidak perlu berisi logo tim.
      </p>
      <div className="grid grid-cols-2 gap-4">
        <LogoSlot match={match} side="home" />
        <LogoSlot match={match} side="away" />
      </div>
      <p className="m-0 mt-3 text-xs text-muted-foreground">PNG atau JPEG, maksimal 4 MB. Paling rapi PNG berlatar transparan, sisi panjang minimal 500 px, tanpa ruang kosong di tepi.</p>
    </GlassCard>
  );
}
