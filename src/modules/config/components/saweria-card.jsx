'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRightIcon, InfoIcon, QrCodeIcon, UploadIcon } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { getJson, sendJson } from './use-matches';

const saweriaKey = ['saweria'];
const imagePath = '/api/config/saweria';

/** @param {File | null} file */
async function changeSaweria(file) {
  if (!file) return sendJson(imagePath, 'DELETE');
  const response = await fetch(imagePath, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || 'Upload gagal.');
  return body;
}

/** @param {{initial: import('../services/config-service.js').SaweriaInfo}} props */
export function SaweriaCard({ initial }) {
  const client = useQueryClient();
  const { data: { url } } = useQuery({
    queryKey: saweriaKey,
    queryFn: () => getJson('/api/reaction/saweria'),
    initialData: initial,
  });
  const change = useMutation({
    mutationFn: changeSaweria,
    onSuccess: async (info) => {
      await client.cancelQueries({ queryKey: saweriaKey });
      client.setQueryData(saweriaKey, info);
    },
  });

  return (
    <GlassCard className="grid gap-4 p-[22px]">
      <CardHeading icon={QrCodeIcon} title="QR Saweria" className="mb-0" />
      <p className="m-0 text-[15px] text-foreground/85">Kartu donasi untuk overlay live reaction. Pasang di atas pita teks berjalan.</p>
      <div className="grid justify-items-center gap-3 rounded-2xl border border-border bg-black/10 p-5">
        <div className="grid aspect-square w-full max-w-[204px] place-items-center overflow-hidden rounded-xl bg-white p-2">
          {url
            ? <img src={url} alt="QR Saweria" className="max-h-full max-w-full object-contain" />
            : <span className="text-center text-xs text-slate-500">Belum ada QR Saweria</span>}
        </div>
        <p className="m-0 text-[13px] text-muted-foreground">{url ? 'QR yang tampil di siaran' : 'Upload QR dari dashboard Saweria'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline">
          <label className={change.isPending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
            <UploadIcon aria-hidden="true" />{url ? 'Ganti QR' : 'Upload QR'}
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              aria-label="Upload QR Saweria"
              disabled={change.isPending}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) change.mutate(file);
              }}
            />
          </label>
        </Button>
        {url && (
          <Button type="button" variant="ghost" className="text-muted-foreground" aria-label="Hapus QR Saweria"
            disabled={change.isPending} onClick={() => change.mutate(null)}>
            Hapus
          </Button>
        )}
        <a href="/reaction/saweria" target="_blank" rel="noreferrer" className="ml-auto flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowUpRightIcon className="size-4" aria-hidden="true" />Buka kartu
        </a>
      </div>
      <p className="m-0 -mt-1 text-[13px] text-muted-foreground">PNG atau JPEG · Maks. 4 MB</p>
      {change.isPending && <p className="m-0 text-xs text-muted-foreground" role="status">{change.variables ? 'Mengunggah…' : 'Menghapus…'}</p>}
      {change.error && <p className="m-0 text-xs text-destructive" role="alert">{change.error.message}</p>}
      <div className="flex gap-3 rounded-2xl bg-foreground/[0.04] p-4 text-sm text-foreground/80">
        <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="m-0">QR baru langsung menggantikan gambar di <b className="text-foreground">/reaction/saweria</b>, termasuk saat siaran aktif.</p>
      </div>
    </GlassCard>
  );
}
