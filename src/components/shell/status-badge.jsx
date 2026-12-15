import { cn } from 'cn';

/** Pill colours of the operator panel: green ok, amber waiting/late, blue checking, grey off, rose error. */
export const tones = {
  ok: 'bg-emerald-400/10 text-ok',
  warn: 'bg-amber-400/10 text-warn',
  cool: 'bg-blue-400/10 text-cool',
  off: 'bg-foreground/5 text-muted-foreground',
  error: 'bg-rose-500/15 text-destructive',
};

/** A status pill: icon and text in one tone, never colour alone. */
export function StatusBadge({ tone = 'off', icon: Icon, className, children }) {
  return (
    <span className={cn('inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-bold whitespace-nowrap', tones[tone], className)}>
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

/** "AKTIF" of the match that is on air. */
export function ActiveBadge({ icon: Icon, className }) {
  return (
    <StatusBadge tone="ok" icon={Icon} className={cn('text-[11px] tracking-[0.08em]', className)}>AKTIF</StatusBadge>
  );
}
