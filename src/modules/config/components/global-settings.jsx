'use client';

import { SaweriaCard } from './saweria-card';
import { useMatches } from './use-matches';
import { VmixCard } from './vmix-card';

/** /config/global: the Saweria QR for every match and the vMix URLs, whose GT columns follow the active match. */
export function GlobalSettings({ initialMatches, initialSaweria }) {
  const { data } = useMatches(initialMatches);
  const active = data.matches.find((match) => match.id === data.activeId);
  return (
    <div className="mx-auto grid max-w-4xl gap-4">
      <div>
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Pengaturan global</h1>
        <p className="m-0 mt-1 text-sm text-muted-foreground">Berlaku untuk semua laga. Pengaturan per laga ada di halaman Pertandingan.</p>
      </div>
      <SaweriaCard initial={initialSaweria} />
      <VmixCard statsSource={active?.statsSource ?? null} />
    </div>
  );
}
