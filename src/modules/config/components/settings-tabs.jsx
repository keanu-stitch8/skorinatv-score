'use client';

import { cn } from 'cn';

/** Tab bar of a settings page (/config of a match, /config/global). `tabs` are `{key, label, icon}`. */
export function SettingsTabs({ tabs, tab, onTab, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex h-16 gap-7 overflow-x-auto overflow-y-hidden border-b border-border px-1">
      {tabs.map(({ key, label: text, icon: Icon }) => (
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
          <Icon className="size-[18px]" aria-hidden="true" />{text}
        </button>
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
