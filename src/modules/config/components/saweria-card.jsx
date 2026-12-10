'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QrCodeIcon, UploadIcon } from 'lucide-react';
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
    <GlassCard>
      <CardHeading icon={QrCodeIcon} title="Saweria" />
      <p className="m-0 mb-4 text-sm text-muted-foreground">Gambar ini tampil di kartu QR pada <code>/reaction/saweria</code> dan berlaku untuk semua laga.</p>
      <div className="grid max-w-xs gap-2">
        <div className="flex h-44 items-center justify-center overflow-hidden rounded-2xl border border-border bg-black/40 p-3">
          {url
            ? <img src={url} alt="QR Saweria" className="max-h-full max-w-full object-contain" />
            : <span className="text-center text-xs text-muted-foreground">Belum ada QR Saweria</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <label className={change.isPending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
              <UploadIcon aria-hidden="true" />{url ? 'Ganti' : 'Upload'}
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
            <Button type="button" variant="ghost" size="sm" className="rounded-full" aria-label="Hapus QR Saweria"
              disabled={change.isPending} onClick={() => change.mutate(null)}>
              Hapus
            </Button>
          )}
        </div>
        {change.isPending && <p className="m-0 text-xs text-muted-foreground" role="status">{change.variables ? 'Mengunggah…' : 'Menghapus…'}</p>}
        {change.error && <p className="m-0 text-xs text-destructive" role="alert">{change.error.message}</p>}
        <p className="m-0 text-xs text-muted-foreground">PNG atau JPEG, maksimal 4 MB.</p>
      </div>
    </GlassCard>
  );
}
