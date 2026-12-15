import { cn } from 'cn';
import { ChartColumnIcon, ListIcon, MonitorIcon, SlidersHorizontalIcon, TrophyIcon, UsersIcon, VideoIcon } from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';

const items = [
  { key: 'score', href: '/', label: 'Kontrol siaran', icon: TrophyIcon },
  { key: 'config', href: '/config', label: 'Pertandingan', icon: ListIcon },
  { key: 'global', href: '/config/global', label: 'Pengaturan global (Saweria, URL vMix)', icon: SlidersHorizontalIcon },
  { key: 'stats', href: '/stats', label: 'Grafik statistik (tab baru)', icon: ChartColumnIcon, external: true, divider: true },
  { key: 'score-graphic', href: '/score', label: 'Grafik skor (tab baru)', icon: MonitorIcon, external: true },
  { key: 'lineup', href: '/lineup', label: 'Lineup (tab baru)', icon: UsersIcon, external: true },
  { key: 'reaction', href: '/reaction', label: 'Live reaction (tab baru)', icon: VideoIcon, external: true },
];

/** Operator pages, then the on-air graphics (each opens in a new tab). */
export function Sidebar({ current }) {
  return (
    <nav
      aria-label="Navigasi operator"
      className="fixed top-1/2 left-[19px] z-40 hidden -translate-y-1/2 flex-col items-center gap-[7px] rounded-full border border-border bg-card p-2 backdrop-blur-xl sm:flex dark:border-white/[0.125]"
    >
      {items.map(({ key, href, label, icon: Icon, external, divider }) => {
        const className = cn(
          'grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground dark:text-[#b6c1d4]',
          current === key && 'bg-foreground text-background hover:bg-foreground hover:text-background dark:text-[#131b2b]',
        );
        const icon = <Icon className="size-[21px]" aria-hidden="true" />;
        return (
          <Fragment key={key}>
            {divider && <hr className="m-1 w-[27px] border-0 border-b border-border" />}
            {external ? (
              <a href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} className={className}>{icon}</a>
            ) : (
              <Link href={href} title={label} aria-label={label} aria-current={current === key ? 'page' : undefined} className={className}>{icon}</Link>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
