import { cn } from 'cn';

export function GlassCard({ className, as: Tag = 'section', ...props }) {
  return (
    <Tag
      className={cn(
        'min-w-0 rounded-3xl border border-border bg-card p-5 text-card-foreground backdrop-blur-xl',
        'shadow-[0_24px_60px_-36px_rgba(0,0,0,.65)]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeading({ icon: Icon, title, level = 2, children }) {
  const Heading = `h${level}`;
  return (
    <div className="mb-4 flex min-w-0 items-center gap-3">
      {Icon && (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary">
          <Icon className="size-4 text-primary" aria-hidden="true" />
        </span>
      )}
      <Heading className="m-0 min-w-0 truncate text-base font-semibold">{title}</Heading>
      {children && <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
