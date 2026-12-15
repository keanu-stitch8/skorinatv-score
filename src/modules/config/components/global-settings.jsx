'use client';

import { LayoutGridIcon, TimerIcon } from 'lucide-react';
import { useState } from 'react';
import { PollingCard } from './polling-card';
import { SaweriaCard } from './saweria-card';
import { rememberTab, SettingsTabs, TabPanel } from './settings-tabs';
import { useMatches } from './use-matches';
import { VmixCard } from './vmix-card';

const tabs = [
  { key: 'umum', label: 'Umum', icon: LayoutGridIcon },
  { key: 'polling', label: 'Polling', icon: TimerIcon },
];

/**
 * /config/global: settings shared by every match. Umum holds the Saweria QR and the vMix URLs (whose GT columns follow
 * the active match), Polling how often the sources are read. `?tab=polling` opens that tab.
 */
export function GlobalSettings({ initialMatches, initialSaweria, initialPolling, initialTab }) {
  const { data } = useMatches(initialMatches);
  const active = data.matches.find((match) => match.id === data.activeId);
  const [tab, setTab] = useState(() => (tabs.some(({ key }) => key === initialTab) ? initialTab : 'umum'));
  return (
    <div className="grid gap-5">
      <div className="px-0.5">
        <h1 className="m-0 text-[28px] font-bold tracking-[-0.025em]">Pengaturan global</h1>
        <p className="m-0 mt-1.5 text-[15px] text-foreground/80">Berlaku untuk semua pertandingan.</p>
      </div>
      <SettingsTabs
        tabs={tabs}
        tab={tab}
        label="Bagian pengaturan global"
        onTab={(key) => {
          setTab(key);
          rememberTab(key, 'umum');
        }}
      />
      <TabPanel name="umum" tab={tab}>
        <div className="grid items-start gap-5 xl:grid-cols-[331px_minmax(0,1fr)]">
          <SaweriaCard initial={initialSaweria} />
          <VmixCard statsSource={active?.statsSource ?? null} />
        </div>
      </TabPanel>
      <TabPanel name="polling" tab={tab}>
        <PollingCard initial={initialPolling} />
      </TabPanel>
    </div>
  );
}
