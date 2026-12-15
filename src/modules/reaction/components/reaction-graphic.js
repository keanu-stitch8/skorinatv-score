'use client';

import Crest from '@/components/output/crest';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { useClockNow } from '../../score/components/use-live-clock';
import { useScore } from '../../score/components/use-score';
import { reactionClock } from '../../score/lib/periods';
import { canvas, fonts, hostX, logo, teamNameBox, text } from '../lib/reaction-layout';
import DonationTicker from './donation-ticker';
import { FitText } from './fit-text';

/**
 * The root layout paints <html> dark (class and inline color-scheme). vMix keys the camera boxes through
 * the page's alpha, so this page must be transparent: `!important` beats the inline style, and an unlayered
 * rule beats Tailwind's layered utilities.
 */
const transparentPage = 'html,body{background:transparent!important;color-scheme:normal!important}';

/**
 * A team name in the bar beside the score: in a box with room for two lines (`teamNameBox`), so a long name breaks
 * over two instead of being squeezed. Home is right-aligned to the score box, away left-aligned.
 */
function TeamName({ side, children }) {
  const spec = text.teamName;
  const { left, top, width, height } = teamNameBox(side);
  return (
    <div className="absolute flex flex-col justify-center" style={{ left, top, width, height, alignItems: side === 'home' ? 'flex-end' : 'flex-start' }}>
      <span
        className="text-white uppercase"
        style={{
          fontFamily: fonts[spec.font],
          fontWeight: spec.weight,
          fontSize: spec.size,
          lineHeight: spec.lineHeight,
          letterSpacing: spec.faux,
          WebkitTextStroke: `${spec.faux}px white`,
          textShadow: spec.shadow,
          textAlign: spec.align[side],
          textWrap: 'balance',
        }}
      >
        {children}
      </span>
    </div>
  );
}

/**
 * @param {{
 *   initial: import('../../score/types/scoreboard.js').ScoreboardSnapshot,
 *   initialDonationFeed: import('../lib/donations.js').DonationFeed,
 * }} props
 */
export default function ReactionGraphic({ initial, initialDonationFeed }) {
  const { snapshot } = useScore(initial);
  const { match, score } = snapshot;
  const scale = useCanvasScale(canvas);
  const { period, clock, additionalTime } = reactionClock(score, useClockNow(score));
  const hosts = match?.hosts ?? [];

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden">
      <style>{transparentPage}</style>
      <main
        className="relative shrink-0 overflow-hidden"
        style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
        aria-label={match ? `Live reaction ${match.homeName} vs ${match.awayName}` : 'Live reaction'}
      >
        <img src="/reaction/background.png" alt="" className="absolute inset-0 size-full" />
        {match && (
          <>
            {hostX.map((x, i) => (
              <div key={x}>
                <FitText x={x} spec={text.hostName}>{hosts[i]?.name.toUpperCase()}</FitText>
                <FitText x={x} spec={text.hostIg}>{hosts[i] && `@${hosts[i].ig}`}</FitText>
              </div>
            ))}
            <Crest url={match.homeLogoUrl} {...logo} x={logo.x.home} />
            <Crest url={match.awayLogoUrl} {...logo} x={logo.x.away} />
            <TeamName side="home">{match.homeName}</TeamName>
            <TeamName side="away">{match.awayName}</TeamName>
            <FitText x={text.score.x.home} spec={text.score}>{String(score.home ?? '–')}</FitText>
            <FitText x={text.score.x.away} spec={text.score}>{String(score.away ?? '–')}</FitText>
            <FitText x={text.clock.x} spec={text.clock}>{[clock, additionalTime].filter(Boolean).join('  ')}</FitText>
            <FitText x={text.period.x} spec={text.period}>{period.toUpperCase()}</FitText>
          </>
        )}
        <DonationTicker initial={initialDonationFeed} />
      </main>
    </div>
  );
}
