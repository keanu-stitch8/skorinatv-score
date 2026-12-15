'use client';

import { cn } from 'cn';
import { DatabaseIcon, ImageIcon, VideoIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { useLineup } from '@/modules/lineup/components/use-lineup';
import { matchPath } from '../lib/match';
import { ArtworkGallery } from './artwork-card';
import { LogoCard } from './logo-card';
import { MatchHeader } from './match-header';
import { MatchList } from './match-list';
import { MatchWizard } from './match-wizard';
import { ReactionCard } from './reaction-card';
import { sendJson, useConfigAction, useMatches } from './use-matches';

export const tabs = [
  { key: 'data', label: 'Data', icon: DatabaseIcon },
  { key: 'tampilan', label: 'Tampilan', icon: ImageIcon },
  { key: 'reaction', label: 'Live reaction', icon: VideoIcon },
];

/** `?tab=` of the URL, `data` when missing or unknown. */
export function tabOf(value) {
  return tabs.some((tab) => tab.key === value) ? value : 'data';
}

function MatchTabs({ tab, onTab }) {
  return (
    <div role="tablist" aria-label="Bagian pengaturan laga" className="flex h-16 gap-7 overflow-x-auto overflow-y-hidden border-b border-border px-1">
      {tabs.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          role="tab"
          id={`tab-${key}`}
          aria-controls={`panel-${key}`}
          aria-selected={tab === key}
          onClick={() => onTab(key)}
          className={cn(
            'relative flex items-center gap-2.5 px-2 pt-1 text-base font-bold whitespace-nowrap transition-colors',
            "after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:rounded after:content-['']",
            tab === key ? 'text-foreground after:bg-primary [&_svg]:text-[#ff6173]' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="size-[18px]" aria-hidden="true" />{label}
        </button>
      ))}
    </div>
  );
}

/** A tab's content stays mounted while hidden, so an unsaved form survives a look at another tab. */
function TabPanel({ name, tab, children }) {
  return (
    <div role="tabpanel" id={`panel-${name}`} aria-labelledby={`tab-${name}`} hidden={tab !== name} className="grid gap-4">
      {children}
    </div>
  );
}

function DiscardDialog({ open, onCancel, onDiscard }) {
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onCancel()}>
      <DialogContent>
        <DialogTitle>Buang perubahan?</DialogTitle>
        <DialogDescription>Isian di tab Data belum disimpan. Pindah sekarang membuang perubahan itu.</DialogDescription>
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost" className="rounded-full">Tetap di sini</Button></DialogClose>
          <Button variant="destructive" className="rounded-full" onClick={onDiscard}>Buang perubahan</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Match settings: the list on the left; on the right the header with the "Siap siaran" checklist and the Data,
 * Tampilan and Live reaction tabs of the open match, or the new-match form. `selection` is the match ID the URL
 * opens, or 'new'. The server resolves it from the path; `initialTab` comes from `?tab=`.
 */
export function ConfigPage({ initialMatches, selection, initialTab }) {
  const { data } = useMatches(initialMatches);
  const router = useRouter();
  const activate = useConfigAction((id) => sendJson('/api/config/active', 'PUT', { matchId: id }));

  // Follows the URL: a click switches at once, and a later navigation (sidebar, ⌘K) brings a new `selection`.
  const [current, setCurrent] = useState(selection);
  const [seen, setSeen] = useState(selection);
  const [tab, setTab] = useState(() => tabOf(initialTab));
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState(undefined);
  if (seen !== selection) {
    setSeen(selection);
    setCurrent(selection);
  }

  const creating = current === 'new';
  const lineup = useLineup(undefined, { pauseWhenHidden: true });
  const selected = creating ? null : data.matches.find((match) => match.id === current)
    ?? data.matches.find((match) => match.id === data.activeId) ?? data.matches[0] ?? null;

  // The checklist of the active match follows its feeds: a line-up source with no line-up yet is "Belum rilis".
  const lineupWaiting = selected && selected.id === data.activeId && lineup?.match?.id === selected.id && lineup.source && !lineup.available;
  const live = lineupWaiting ? { lineup: { state: 'wait', detail: 'Belum rilis' } } : undefined;

  // Closing or reloading the tab with an unsaved form asks first.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const onDirtyChange = useCallback((value) => setDirty(value), []);

  /** Opens a match (a record, which may be newer than the list) or the new-match form, on the Data tab. */
  function open(match) {
    setDirty(false);
    setCurrent(match?.id ?? 'new');
    setTab('data');
    if (!match) return router.replace('/config/baru', { scroll: false });
    // matchPath counts a match missing from the list as the newest, which a just-created one is.
    const list = data.matches.map((item) => (item.id === match.id ? match : item));
    router.replace(matchPath(match, list), { scroll: false });
  }

  /** Opens another match from the list, asking first when the Data form has unsaved changes. */
  function select(id) {
    const match = id ? data.matches.find((item) => item.id === id) ?? null : null;
    if (id && id === selected?.id) return;
    if (dirty) return setLeaving(match);
    open(match);
  }

  /** Switches tab without a server round trip: the History API keeps `?tab=` in the URL for a reload. */
  function showTab(key) {
    setTab(key);
    const url = new URL(window.location.href);
    if (key === 'data') url.searchParams.delete('tab');
    else url.searchParams.set('tab', key);
    window.history.replaceState(null, '', url);
  }

  const onAir = data.matches.find((match) => match.id === data.activeId) ?? null;
  const discard = (
    <DiscardDialog
      open={leaving !== undefined}
      onCancel={() => setLeaving(undefined)}
      onDiscard={() => {
        const target = leaving;
        setLeaving(undefined);
        open(target);
      }}
    />
  );

  // A new match takes the whole width, like the mockup: no list beside the two steps.
  if (!selected) {
    return (
      <>
        <MatchWizard key="new" match={null} current={onAir} onSaved={open} onDirtyChange={onDirtyChange} onCancel={() => select(onAir?.id ?? data.matches[0]?.id ?? null)} />
        {discard}
      </>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[302px_minmax(0,1fr)]">
      <MatchList matches={data.matches} activeId={data.activeId} selectedId={selected.id} onSelect={select} />
      <div className="grid min-w-0 content-start gap-[18px]">
        <MatchHeader
          key={selected.id}
          match={selected}
          active={selected.id === data.activeId}
          current={onAir}
          live={live}
          onActivate={(id) => activate.mutateAsync(id)}
          onDeleted={() => {
            setDirty(false);
            setCurrent(data.activeId ?? 'new');
            router.replace('/config', { scroll: false });
          }}
          onOpenTab={showTab}
        />
        <MatchTabs tab={tab} onTab={showTab} />
        <TabPanel name="data" tab={tab}>
          <MatchWizard key={selected.id} match={selected} active={selected.id === data.activeId} onSaved={open} onDirtyChange={onDirtyChange} />
        </TabPanel>
        <TabPanel name="tampilan" tab={tab}>
          <LogoCard match={selected} />
          <ArtworkGallery match={selected} />
        </TabPanel>
        <TabPanel name="reaction" tab={tab}>
          <ReactionCard key={selected.id} match={selected} active={selected.id === data.activeId} />
        </TabPanel>
      </div>
      {discard}
    </div>
  );
}
