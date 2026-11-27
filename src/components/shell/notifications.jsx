'use client';

import { useQuery } from '@tanstack/react-query';
import { BellIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';

const lowQuota = 200;

function warningsOf(snapshot, connectionError, stats) {
  const warnings = [];
  if (connectionError) warnings.push(connectionError);
  if (snapshot.match?.sportapi && snapshot.polling && snapshot.error) warnings.push(`SportAPI: ${snapshot.error}`);
  const remaining = snapshot.quota?.remaining;
  if (snapshot.match?.sportapi && remaining != null && remaining < lowQuota) {
    warnings.push(`Kuota SportAPI tinggal ${remaining} request.`);
  }
  if (snapshot.storageError) warnings.push(snapshot.storageError);
  if (stats?.error) warnings.push(`ESPN: ${stats.error}`);
  return warnings;
}

export function Notifications({ snapshot, connectionError }) {
  const espn = Boolean(snapshot.match?.espn);
  const { data: stats } = useQuery({
    queryKey: ['stats'],
    queryFn: ({ signal }) => fetch('/api/stats', { cache: 'no-store', signal }).then((response) => response.json()),
    enabled: espn,
    refetchInterval: 30_000,
    retry: false,
  });
  const warnings = warningsOf(snapshot, connectionError, espn ? stats : null);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifikasi, ${warnings.length} peringatan`}
          className="relative grid size-10 shrink-0 place-items-center rounded-full border border-border bg-secondary"
        >
          <BellIcon className="size-4" aria-hidden="true" />
          {warnings.length > 0 && (
            <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              {warnings.length}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent>
        <p className="m-0 mb-2 text-sm font-semibold">Notifikasi</p>
        {warnings.length ? (
          <ul className="m-0 grid list-none gap-2 p-0">
            {warnings.map((warning) => (
              <li key={warning} className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{warning}</li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">Semua aman.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
