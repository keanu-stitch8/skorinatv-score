'use client';

import { useMatches } from '@/modules/config/components/use-matches';
import { useScore } from '@/modules/score/components/use-score';
import { MatchPills } from './match-pills';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';

/** Havena-style frame: blurred artwork of the active match behind glass cards, sidebar, top bar and match pills. */
export function OperatorShell({ current, initialScore, initialMatches, logout = false, children }) {
  const { snapshot, connectionError } = useScore(initialScore, { pauseWhenHidden: true });
  const { data } = useMatches(initialMatches);
  const artwork = snapshot.match?.artworkUrl;

  return (
    <div className="relative min-h-screen">
      <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden bg-background dark:bg-[linear-gradient(90deg,var(--background),var(--popover))]">
        {artwork && <img src={artwork} alt="" className="size-full scale-110 object-cover opacity-35 blur-2xl" />}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_10%,var(--background)_78%)]" />
      </div>
      <Sidebar current={current} />
      <div className="mx-auto flex min-h-screen max-w-[88rem] flex-col gap-5 px-4 pt-4 pb-28 sm:pr-6 sm:pl-24">
        <TopBar snapshot={snapshot} connectionError={connectionError} matches={data.matches} logout={logout} />
        <main className="flex-1">{children}</main>
      </div>
      <MatchPills matches={data.matches} activeId={data.activeId} />
    </div>
  );
}
