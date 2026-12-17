'use client';

import { LayoutGridIcon, TimerIcon, UsersIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { HostDirectory } from './host-directory';
import { PollingCard } from './polling-card';
import { ReactionArtworkCard } from './reaction-artwork-card';
import { SaweriaCard } from './saweria-card';
import { rememberTab, SettingsTabs, TabPanel } from './settings-tabs';
import { useMatches } from './use-matches';
import { VmixCard } from './vmix-card';

const tabs = [
  { key: 'umum', label: 'Umum', icon: LayoutGridIcon },
  { key: 'polling', label: 'Polling', icon: TimerIcon },
  { key: 'hosts', label: 'Host', icon: UsersIcon },
];

/**
 * /config: settings shared by every match. Umum holds the Saweria QR, reaction artwork and vMix URLs (whose GT columns follow
 * the active match), Polling how often the sources are read, Host the reusable live reaction profiles.
 */
export function GlobalSettings({ initialMatches, initialSaweria, initialPolling, initialTab }) {
  const { data } = useMatches(initialMatches);
  const active = data.matches.find((match) => match.id === data.activeId);
  const [tab, setTab] = useState(() => (tabs.some(({ key }) => key === initialTab) ? initialTab : 'umum'));
  const panels = useRef(null);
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
          // Keep the tab bar in place when a shorter panel would clamp the current scroll position.
          const area = panels.current;
          area.style.minHeight = window.scrollY > 0 ? `calc(100dvh - ${area.getBoundingClientRect().top}px)` : '';
          setTab(key);
          rememberTab(key, 'umum');
        }}
      />
      <div ref={panels} className="min-w-0">
        <TabPanel name="umum" tab={tab}>
          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[331px_minmax(0,1fr)]">
            <SaweriaCard initial={initialSaweria} />
            <ReactionArtworkCard />
          </div>
          <VmixCard statsSource={active?.statsSource ?? null} />
        </TabPanel>
        <TabPanel name="polling" tab={tab}>
          <PollingCard initial={initialPolling} />
        </TabPanel>
        <TabPanel name="hosts" tab={tab}>
          {tab === 'hosts' && <HostDirectory />}
        </TabPanel>
      </div>
    </div>
  );
}
