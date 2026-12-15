'use client';

import { useMatches } from '@/modules/config/components/use-matches';
import { useScore } from '@/modules/score/components/use-score';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';

/** Operator frame: navy backdrop with a red glow, sidebar on the left and the top bar above glass cards. */
export function OperatorShell({ current, initialScore, initialMatches, logout = false, children }) {
  const { snapshot, connectionError } = useScore(initialScore, { pauseWhenHidden: true });
  const { data } = useMatches(initialMatches);

  return (
    <div className="relative min-h-screen">
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-background dark:bg-[radial-gradient(ellipse_54%_72%_at_86%_-7%,#681d3461,transparent),radial-gradient(ellipse_64%_74%_at_38%_0%,#243455a3,transparent),linear-gradient(115deg,#070d1a,#0b1220_47%,#060b15)]"
      />
      <Sidebar current={current} />
      <div className="mx-auto flex min-h-screen max-w-[90rem] flex-col gap-5 px-4 pt-5 pb-8 sm:pr-[34px] sm:pl-[102px]">
        <TopBar snapshot={snapshot} connectionError={connectionError} matches={data.matches} logout={logout} />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
