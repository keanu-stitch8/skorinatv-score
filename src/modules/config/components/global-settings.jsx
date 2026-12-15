'use client';

import { SaweriaCard } from './saweria-card';
import { useMatches } from './use-matches';
import { VmixCard } from './vmix-card';

/** /config/global: the Saweria QR for every match and the vMix URLs, whose GT columns follow the active match. */
export function GlobalSettings({ initialMatches, initialSaweria }) {
  const { data } = useMatches(initialMatches);
  const active = data.matches.find((match) => match.id === data.activeId);
  return (
    <div className="grid gap-5">
      <div className="px-0.5">
        <h1 className="m-0 text-[28px] font-bold tracking-[-0.025em]">Pengaturan global</h1>
        <p className="m-0 mt-1.5 text-[15px] text-foreground/80">QR Saweria dan URL vMix berlaku untuk semua pertandingan.</p>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[331px_minmax(0,1fr)]">
        <SaweriaCard initial={initialSaweria} />
        <VmixCard statsSource={active?.statsSource ?? null} />
      </div>
    </div>
  );
}
