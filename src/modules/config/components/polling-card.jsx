'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcwIcon, SaveIcon, TimerIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { defaultPolling, pollingFields } from '../lib/polling';
import { getJson, sendJson } from './use-matches';

const pollingKey = ['polling'];
const toForm = (polling) => Object.fromEntries(pollingFields.map(({ key }) => [key, polling?.[key] == null ? '' : String(polling[key])]));

/**
 * /config/global, tab Polling: how often score, stats and line-ups are read, and how long after full-time. Shared by
 * every match; empty is the default.
 * @param {{initial: import('../lib/polling.js').Polling}} props
 */
export function PollingCard({ initial }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: pollingKey, queryFn: () => getJson('/api/config/polling'), initialData: { polling: initial } });
  const [form, setForm] = useState(() => toForm(data.polling));
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: (value) => sendJson('/api/config/polling', 'PUT', value),
    onMutate: () => {
      setErrors({});
      setSaved(false);
    },
    onSuccess: (result) => {
      queryClient.setQueryData(pollingKey, result);
      setForm(toForm(result.polling));
      setSaved(true);
    },
    onError: (error) => setErrors(error.fields ?? {}),
  });
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data.polling));

  return (
    <GlassCard className="grid max-w-[880px] gap-5 p-[26px]">
      <CardHeading icon={TimerIcon} title="Polling" className="mb-0" />
      <p className="m-0 -mt-2 text-[15px] text-foreground/80">
        Berlaku untuk semua laga dan langsung dipakai (paling lama 5 detik). Kosongkan untuk memakai angka default.
      </p>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(form);
        }}
      >
        {pollingFields.map(({ key, label, unit, min, max, fallback, hint }) => (
          <div key={key} className="grid gap-x-6 gap-y-1.5 border-t border-border pt-4 md:grid-cols-[260px_180px_minmax(0,1fr)] md:items-center">
            <label htmlFor={`polling-${key}`} className="text-[15.5px] font-bold">{label}</label>
            <div className="flex items-center gap-2">
              <Input
                id={`polling-${key}`}
                inputMode="numeric"
                className="h-11 w-24 text-right text-base tabular-nums"
                value={form[key]}
                placeholder={fallback == null ? 'Sumber' : String(fallback)}
                aria-invalid={Boolean(errors[key])}
                aria-describedby={`polling-${key}-hint`}
                onChange={(event) => {
                  setSaved(false);
                  setForm((current) => ({ ...current, [key]: event.target.value }));
                }}
              />
              <span className="text-sm text-muted-foreground">{unit}</span>
            </div>
            <p id={`polling-${key}-hint`} className="m-0 text-[13.5px] text-muted-foreground">
              {errors[key] ? <span className="text-destructive">{errors[key]}</span> : `${hint} Batas ${min}–${max}.`}
            </p>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Button type="submit" disabled={save.isPending || !dirty}><SaveIcon aria-hidden="true" />Simpan</Button>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setForm(toForm(defaultPolling))}>
            <RotateCcwIcon aria-hidden="true" />Kembalikan default
          </Button>
          <p className="m-0 text-sm text-muted-foreground" role="status">
            {save.isError && !Object.keys(errors).length ? <span className="text-destructive">{save.error.message}</span>
              : saved ? 'Tersimpan.' : dirty ? 'Belum disimpan.' : ''}
          </p>
        </div>
      </form>
    </GlassCard>
  );
}
