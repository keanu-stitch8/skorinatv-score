import { cn } from 'cn';
import { ChartColumnIcon, ListIcon, MonitorIcon, SettingsIcon, TrophyIcon, UsersIcon, VideoIcon } from 'lucide-react';
import Link from 'next/link';

const items = [
  { key: 'score', href: '/', label: 'Skor', icon: TrophyIcon },
  { key: 'config', href: '/config', label: 'Pertandingan', icon: ListIcon },
  { key: 'stats', href: '/stats', label: 'Grafik statistik (tab baru)', icon: ChartColumnIcon, external: true },
  { key: 'score-graphic', href: '/score', label: 'Grafik skor (tab baru)', icon: MonitorIcon, external: true },
  { key: 'lineup', href: '/lineup', label: 'Lineup (tab baru)', icon: UsersIcon, external: true },
  { key: 'reaction', href: '/reaction', label: 'Live reaction (tab baru)', icon: VideoIcon, external: true },
  { key: 'global', href: '/config/global', label: 'Pengaturan global (Saweria, URL vMix)', icon: SettingsIcon },
];

export function Sidebar({ current }) {
  return (
    <nav
      aria-label="Navigasi operator"
      className="fixed top-1/2 left-4 z-40 hidden -translate-y-1/2 flex-col gap-2 rounded-full border border-border bg-card p-2 backdrop-blur-xl sm:flex"
    >
      {items.map(({ key, href, label, icon: Icon, external }) => {
        const className = cn(
          'grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
          current === key && 'bg-foreground text-background hover:bg-foreground hover:text-background',
        );
        return external ? (
          <a key={key} href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} className={className}>
            <Icon className="size-5" aria-hidden="true" />
          </a>
        ) : (
          <Link key={key} href={href} title={label} aria-label={label} aria-current={current === key ? 'page' : undefined} className={className}>
            <Icon className="size-5" aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
