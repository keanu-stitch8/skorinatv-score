import { cn } from 'cn';

export function GlassCard({ className, as: Tag = 'section', ...props }) {
  return (
    <Tag
      className={cn(
        'min-w-0 rounded-3xl border border-border bg-card p-5 text-card-foreground backdrop-blur-xl',
        'shadow-[inset_0_1px_rgb(255_255_255/0.02),0_24px_60px_-36px_rgba(0,0,0,.6)] dark:border-white/[0.125]',
        'dark:[background:linear-gradient(120deg,rgb(255_255_255/0.02),transparent),var(--card)]',
        className,
      )}
      {...props}
    />
  );
}

/** Round icon tile and the card title, with optional actions on the right. */
export function CardHeading({ icon: Icon, title, level = 2, className, children }) {
  const Heading = `h${level}`;
  return (
    <div className={cn('mb-4 flex min-w-0 items-center gap-3', className)}>
      {Icon && (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground/[0.055]">
          <Icon className="size-[18px] text-primary dark:text-[#ff7080]" aria-hidden="true" />
        </span>
      )}
      <Heading className="m-0 min-w-0 truncate text-[19px] font-bold tracking-tight">{title}</Heading>
      {children && <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
