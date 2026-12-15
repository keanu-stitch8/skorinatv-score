import { CardHeading, GlassCard } from '@/components/shell/glass-card';

/** Reserve the same heading height with or without an action button. */
export function SettingsCard({ id, icon, title, actions, description, children }) {
  return (
    <GlassCard id={id} className="grid scroll-mt-6 grid-cols-1 content-start gap-5 p-4 sm:p-6">
      <header className="grid gap-3">
        <CardHeading icon={icon} title={title} className="mb-0 min-h-10 max-sm:flex-wrap">
          {actions}
        </CardHeading>
        {description && <p className="m-0 text-[15px] leading-[22px] text-foreground/80">{description}</p>}
      </header>
      {children}
    </GlassCard>
  );
}
