import { KeyboardIcon } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { Kbd, KbdGroup } from '@/components/shadcn/kbd';

export function ScoreButton({ label, shortcut, increment, ...props }) {
  return (
    <Button
      type="button"
      variant={increment ? 'default' : 'outline'}
      size="sm"
      className="justify-between max-[38rem]:px-2.5"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      {...props}
    >
      {increment ? '+1' : '−1'}
      <KbdGroup aria-hidden="true">
        <KeyboardIcon className="size-3.5" />
        <Kbd className={increment ? 'bg-black/15 text-current' : undefined}>{shortcut}</Kbd>
      </KbdGroup>
    </Button>
  );
}
