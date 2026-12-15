'use client';

import { Button } from '@/components/shadcn/button';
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
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Tema tampilan">
      {options.map(({ value, label, icon: Icon }) => (
        <Button
          key={value}
          type="button"
          aria-pressed={theme === value}
          onClick={() => choose(value)}
          variant={theme === value ? 'default' : 'outline'}
          aria-label={label}
          className="max-sm:w-action max-sm:px-0"
        >
          <Icon aria-hidden="true" />
          <span className="max-sm:sr-only">{label}</span>
        </Button>
      ))}
    </div>
  );
}
