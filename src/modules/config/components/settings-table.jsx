import { cn } from 'cn';

/** Both settings tables have a right-aligned action column and a rule above each group. */
export function SettingsTable({ label, headers, className, children }) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className={cn(
        'w-full border-collapse text-sm [&_tbody]:border-t [&_tbody]:border-border',
        '[&_td]:py-1.5 [&_td:not(:last-child)]:pr-3 [&_td:last-child]:text-right',
        className,
      )}>
        <thead>
          <tr className="text-left text-[11.5px] tracking-[0.12em] text-muted-foreground uppercase">
            {headers.map((header) => (
              <th key={header} scope="col" className="py-2.5 pr-3 font-bold last:pr-0 last:text-right">{header}</th>
            ))}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  );
}
