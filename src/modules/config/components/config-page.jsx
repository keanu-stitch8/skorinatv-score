'use client';

import { cn } from 'cn';
import { DatabaseIcon, ImageIcon, VideoIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { GlassCard } from '@/components/shell/glass-card';
import { matchPath } from '../lib/match';
import { ArtworkCard } from './artwork-card';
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
    <div role="tablist" aria-label="Bagian pengaturan laga" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border">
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
            '-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors',
            tab === key ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="size-4" aria-hidden="true" />{label}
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
  const selected = creating ? null : data.matches.find((match) => match.id === current)
    ?? data.matches.find((match) => match.id === data.activeId) ?? data.matches[0] ?? null;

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

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <MatchList matches={data.matches} activeId={data.activeId} selectedId={selected?.id ?? null} onSelect={select} />
      <div className="grid min-w-0 content-start gap-4">
        {selected ? (
          <>
            <MatchHeader
              key={selected.id}
              match={selected}
              active={selected.id === data.activeId}
              onActivate={(id) => activate.mutateAsync(id)}
              onDuplicated={open}
              onDeleted={() => {
                setDirty(false);
                setCurrent(data.activeId ?? 'new');
                router.replace('/config', { scroll: false });
              }}
              onOpenTab={showTab}
            />
            <MatchTabs tab={tab} onTab={showTab} />
            <TabPanel name="data" tab={tab}>
              <MatchWizard key={selected.id} match={selected} onSaved={open} onDirtyChange={onDirtyChange} />
            </TabPanel>
            <TabPanel name="tampilan" tab={tab}>
              <LogoCard match={selected} />
              <ArtworkCard match={selected} kind="score" />
              <ArtworkCard match={selected} />
              <ArtworkCard match={selected} kind="lineup" />
            </TabPanel>
            <TabPanel name="reaction" tab={tab}>
              <ReactionCard key={selected.id} match={selected} />
            </TabPanel>
          </>
        ) : (
          <>
            <MatchWizard key="new" match={null} onSaved={open} onDirtyChange={onDirtyChange} />
            <GlassCard>
              <p className="m-0 text-sm text-muted-foreground">Logo tim, artwork, dan host live reaction diisi setelah pertandingan disimpan, di tab Tampilan dan Live reaction.</p>
            </GlassCard>
          </>
        )}
      </div>
      <DiscardDialog
        open={leaving !== undefined}
        onCancel={() => setLeaving(undefined)}
        onDiscard={() => {
          const target = leaving;
          setLeaving(undefined);
          open(target);
        }}
      />
    </div>
  );
}
