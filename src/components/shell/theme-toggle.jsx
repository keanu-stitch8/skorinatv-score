'use client';

import { cn } from 'cn';
import { MoonIcon, SunIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { themeKey } from './theme';

function subscribe(callback) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

const currentTheme = () => document.documentElement.dataset.theme ?? 'dark';

const options = [
  { value: 'light', label: 'Terang', icon: SunIcon },
  { value: 'dark', label: 'Gelap', icon: MoonIcon },
];

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => 'dark');

  function choose(value) {
    const root = document.documentElement;
    root.dataset.theme = value;
    root.style.colorScheme = value;
    try {
      localStorage.setItem(themeKey, value);
    } catch {
      // Private mode: the theme just is not remembered.
    }
  }

  return (
    <div className="flex shrink-0 items-center rounded-full border border-border bg-secondary p-[3px]" role="group" aria-label="Tema tampilan">
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          onClick={() => choose(value)}
          className={cn(
            'flex h-[31px] items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors',
            theme === value ? 'bg-primary text-white dark:bg-[#d71831]' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          <span className="max-sm:sr-only">{label}</span>
        </button>
      ))}
    </div>
  );
}
