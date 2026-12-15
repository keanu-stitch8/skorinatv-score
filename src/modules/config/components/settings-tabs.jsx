'use client';

import { Button } from '@/components/shadcn/button';

/** Tab bar of a settings page (/matches of a match, /config). `tabs` are `{key, label, icon}`. */
export function SettingsTabs({ tabs, tab, onTab, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex h-16 items-center gap-2 overflow-x-auto overflow-y-hidden border-b border-border px-1">
      {tabs.map(({ key, label: text, icon: Icon }) => (
        <Button
          variant="outline"
          key={key}
          type="button"
          role="tab"
          id={`tab-${key}`}
          aria-controls={`panel-${key}`}
          aria-selected={tab === key}
          onClick={() => onTab(key)}
          className="text-muted-foreground aria-selected:border-primary/60 aria-selected:bg-primary/10 aria-selected:text-foreground aria-selected:hover:bg-primary/15 aria-selected:[&_svg]:text-primary"
        >
          <Icon aria-hidden="true" />{text}
        </Button>
      ))}
    </div>
  );
}

/** A tab's content stays mounted while hidden, so an unsaved form survives a look at another tab. */
export function TabPanel({ name, tab, children }) {
  return (
    <div role="tabpanel" id={`panel-${name}`} aria-labelledby={`tab-${name}`} hidden={tab !== name} className="grid gap-4">
      {children}
    </div>
  );
}

/** Keeps `?tab=` in the URL for a reload, without a server round trip. The first tab has none. */
export function rememberTab(key, first) {
  const url = new URL(window.location.href);
  if (key === first) url.searchParams.delete('tab');
  else url.searchParams.set('tab', key);
  window.history.replaceState(null, '', url);
}
